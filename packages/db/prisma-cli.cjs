/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const dotenv = require("dotenv");

const pkgDir = __dirname;

function loadRepoRootEnv() {
  const repoRoot = path.resolve(pkgDir, "..", "..");
  for (const name of [".env", ".env.local"]) {
    const file = path.join(repoRoot, name);
    if (fs.existsSync(file)) {
      dotenv.config({ path: file, override: name === ".env.local" });
    }
  }
}

function resolveLocalPrismaBin() {
  const binName = process.platform === "win32" ? "prisma.cmd" : "prisma";
  const localBin = path.join(pkgDir, "node_modules", ".bin", binName);
  if (fs.existsSync(localBin)) return localBin;

  const repoRootBin = path.join(pkgDir, "..", "..", "node_modules", ".bin", binName);
  if (fs.existsSync(repoRootBin)) return repoRootBin;

  return null;
}

loadRepoRootEnv();

const args = process.argv.slice(2);
const prismaBin = resolveLocalPrismaBin();

const result = prismaBin
  ? spawnSync(prismaBin, args, {
      stdio: "inherit",
      cwd: pkgDir,
      env: process.env,
      shell: process.platform === "win32",
    })
  : spawnSync(process.platform === "win32" ? "npx.cmd" : "npx", ["prisma", ...args], {
      stdio: "inherit",
      cwd: pkgDir,
      env: process.env,
      shell: process.platform === "win32",
    });

if (result.error) {
  console.error(result.error);
  process.exit(1);
}

process.exit(result.status ?? 1);
