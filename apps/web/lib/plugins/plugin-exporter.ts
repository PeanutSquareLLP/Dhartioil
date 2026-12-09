import fs from "node:fs";
import path from "node:path";
import { crc32, deflateRawSync } from "node:zlib";
import { isPluginId, PLUGIN_IDS, resolveMonorepoRoot, type PluginId } from "./catalog";
import { generatePluginReadme, generateSuiteReadme } from "./plugin-readmes";

export interface ZipFileEntry {
  path: string;
  content: Buffer | string;
}

/**
 * Creates a standard PKZip archive buffer from a list of files using native node:zlib.
 * Zero external dependencies.
 */
export function createZipArchive(files: ZipFileEntry[]): Buffer {
  const localHeaders: Buffer[] = [];
  const centralHeaders: Buffer[] = [];
  let offset = 0;

  for (const file of files) {
    const rawData = typeof file.content === "string" ? Buffer.from(file.content, "utf8") : file.content;
    const uncompressedSize = rawData.length;
    const crc = crc32(rawData);
    const compressed = deflateRawSync(rawData);
    const compressedSize = compressed.length;
    const normalizedPath = file.path.replace(/\\/g, "/").replace(/^\/+/, "");
    const nameBuf = Buffer.from(normalizedPath, "utf8");

    // Local Header (30 bytes + name)
    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // version needed: 2.0
    local.writeUInt16LE(0x0800, 6); // bit 11: UTF-8 file names
    local.writeUInt16LE(8, 8);  // compression method: Deflate
    local.writeUInt16LE(0, 10); // mod time
    local.writeUInt16LE(0, 12); // mod date
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressedSize, 18);
    local.writeUInt32LE(uncompressedSize, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28); // extra field length
    nameBuf.copy(local, 30);

    localHeaders.push(local, compressed);

    // Central Directory Header (46 bytes + name)
    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4); // version made by
    central.writeUInt16LE(20, 6); // version needed
    central.writeUInt16LE(0x0800, 8); // bit 11: UTF-8 file names
    central.writeUInt16LE(8, 10); // method: Deflate
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressedSize, 20);
    central.writeUInt32LE(uncompressedSize, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30); // extra len
    central.writeUInt16LE(0, 32); // comment len
    central.writeUInt16LE(0, 34); // disk start
    central.writeUInt16LE(0, 36); // internal attrs
    central.writeUInt32LE(0, 38); // external attrs
    central.writeUInt32LE(offset, 42); // relative offset of local header
    nameBuf.copy(central, 46);

    centralHeaders.push(central);
    offset += local.length + compressed.length;
  }

  const centralSize = centralHeaders.reduce((acc, h) => acc + h.length, 0);

  // End of Central Directory Record (22 bytes)
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);  // disk number
  eocd.writeUInt16LE(0, 6);  // disk with central dir
  eocd.writeUInt16LE(files.length, 8);  // entries on this disk
  eocd.writeUInt16LE(files.length, 10); // total entries
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20); // comment length

  return Buffer.concat([...localHeaders, ...centralHeaders, eocd]);
}

const IGNORED_NAMES = new Set([
  "node_modules",
  ".turbo",
  "dist",
  ".git",
  ".DS_Store",
  "Thumbs.db",
  ".next",
]);

function isIgnoredEntry(name: string): boolean {
  if (IGNORED_NAMES.has(name)) return true;
  const lower = name.toLowerCase();
  if (lower.startsWith(".env")) return true;
  if (lower.endsWith(".log")) return true;
  if (
    lower.endsWith(".pem") ||
    lower.endsWith(".key") ||
    lower.endsWith(".secret") ||
    lower.endsWith(".crt") ||
    lower.endsWith(".cert")
  ) {
    return true;
  }
  return false;
}

function isPathInside(root: string, candidate: string): boolean {
  const relative = path.relative(root, candidate);
  if (relative === "") return true;
  if (path.isAbsolute(relative)) return false;
  return relative !== ".." && !relative.startsWith(`..${path.sep}`);
}

function resolvePluginDirectory(pluginId: PluginId): string {
  const pluginsRoot = path.join(resolveMonorepoRoot(), "plugins");
  const realPluginsRoot = fs.realpathSync(pluginsRoot);
  const pluginDir = path.join(realPluginsRoot, pluginId);
  if (!fs.existsSync(pluginDir)) {
    throw new Error("Plugin package was not found");
  }
  const realPluginDir = fs.realpathSync(pluginDir);
  if (!isPathInside(realPluginsRoot, realPluginDir)) {
    throw new Error("Plugin package was not found");
  }
  return realPluginDir;
}

/**
 * Collects distributable files. Skips links and refuses any real path
 * that resolves outside the plugin directory.
 */
function scanPluginDirectory(dir: string, archiveRoot: string): ZipFileEntry[] {
  const entries: ZipFileEntry[] = [];
  let items: fs.Dirent[];
  try {
    items = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return entries;
  }

  for (const item of items) {
    if (isIgnoredEntry(item.name)) continue;

    const fullPath = path.join(dir, item.name);
    let stat: fs.Stats;
    try {
      stat = fs.lstatSync(fullPath);
    } catch {
      continue;
    }
    if (stat.isSymbolicLink()) continue;

    let realPath: string;
    try {
      realPath = fs.realpathSync(fullPath);
    } catch {
      continue;
    }
    if (!isPathInside(archiveRoot, realPath)) continue;

    if (stat.isDirectory()) {
      entries.push(...scanPluginDirectory(realPath, archiveRoot));
    } else if (stat.isFile()) {
      try {
        entries.push({
          path: path.relative(archiveRoot, realPath).replace(/\\/g, "/"),
          content: fs.readFileSync(realPath),
        });
      } catch {
        console.error("Failed to read a plugin file during export");
      }
    }
  }

  return entries;
}

/**
 * Returns a standalone tsconfig.json that doesn't reference any monorepo packages.
 */
function getStandaloneTsConfig(): string {
  return JSON.stringify(
    {
      compilerOptions: {
        target: "ES2020",
        lib: ["DOM", "DOM.Iterable", "ESNext"],
        module: "ESNext",
        moduleResolution: "bundler",
        jsx: "react-jsx",
        strict: true,
        strictNullChecks: true,
        skipLibCheck: true,
        esModuleInterop: true,
        declaration: true,
      },
      include: ["src"],
      exclude: ["node_modules", "dist"],
    },
    null,
    2,
  );
}

/**
 * Sanitizes package.json for external consumption (removes internal @repo devDependencies).
 */
function sanitizePackageJson(rawJson: string): string {
  try {
    const pkg = JSON.parse(rawJson);
    if (pkg.devDependencies) {
      delete pkg.devDependencies["@repo/typescript-config"];
      if (!pkg.devDependencies.typescript) {
        pkg.devDependencies.typescript = "^5.0.0";
      }
    }
    pkg.private = false;
    return JSON.stringify(pkg, null, 2);
  } catch {
    return rawJson;
  }
}

function collectPluginFiles(pluginId: PluginId, pathPrefix = ""): ZipFileEntry[] {
  const pluginDir = resolvePluginDirectory(pluginId);
  const scannedFiles = scanPluginDirectory(pluginDir, pluginDir);
  const files: ZipFileEntry[] = [];

  for (const file of scannedFiles) {
    const entryPath = `${pathPrefix}${file.path}`;
    if (file.path === "package.json") {
      files.push({
        path: entryPath,
        content: sanitizePackageJson(file.content.toString("utf8")),
      });
    } else if (file.path === "tsconfig.json") {
      files.push({
        path: entryPath,
        content: getStandaloneTsConfig(),
      });
    } else {
      files.push({ path: entryPath, content: file.content });
    }
  }

  files.push({
    path: `${pathPrefix}README.md`,
    content: generatePluginReadme(pluginId),
  });

  return files;
}

export async function exportPluginZip(pluginId: string): Promise<{ buffer: Buffer; filename: string }> {
  if (!isPluginId(pluginId)) {
    throw new Error("Unknown plugin");
  }

  const buffer = createZipArchive(collectPluginFiles(pluginId));
  return { buffer, filename: `peanutsquare-plugin-${pluginId}.zip` };
}

export async function exportAllPluginsZip(): Promise<{ buffer: Buffer; filename: string }> {
  const allFiles = PLUGIN_IDS.flatMap((id) => collectPluginFiles(id, `plugins/${id}/`));
  allFiles.push({
    path: "README.md",
    content: generateSuiteReadme(),
  });

  return {
    buffer: createZipArchive(allFiles),
    filename: "peanutsquare-plugins-suite.zip",
  };
}

