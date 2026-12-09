import { access, writeFile, mkdir } from "fs/promises";
import path from "path";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getWebPublicDir } from "@/lib/media-upload-path";

import {
  embedLocalImagesInEmailHtml,
  getLocalUploadFilePath,
  resolveHeaderImageForEmail,
} from "./email-inline-assets.server";

describe("getLocalUploadFilePath", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("finds files under public/uploads", async () => {
    const publicDir = getWebPublicDir();
    const rel = "uploads/2026/05/27/email-test-banner.png";
    const diskPath = path.join(publicDir, rel);
    await mkdir(path.dirname(diskPath), { recursive: true });
    await writeFile(diskPath, Buffer.from("fake-png"));

    const found = await getLocalUploadFilePath("/uploads/2026/05/27/email-test-banner.png");
    expect(found).toBe(diskPath);
  });
});

describe("resolveHeaderImageForEmail", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("embeds header as CID when file exists on disk", async () => {
    const publicDir = getWebPublicDir();
    const rel = "uploads/2026/05/27/email-header-cid.png";
    const diskPath = path.join(publicDir, rel);
    await mkdir(path.dirname(diskPath), { recursive: true });
    await writeFile(diskPath, Buffer.from("fake-png"));

    const result = await resolveHeaderImageForEmail("/uploads/2026/05/27/email-header-cid.png");
    expect(result.src).toBe("cid:ps-email-header@peanutsquare");
    expect(result.attachment?.path).toBe(diskPath);
  });

  it("falls back to https public URL when file is missing", async () => {
    vi.stubEnv("SITE_URL", "https://peanutsquare.com");
    const result = await resolveHeaderImageForEmail("/uploads/2099/01/01/missing.png");
    expect(result.src).toBe("https://peanutsquare.com/uploads/2099/01/01/missing.png");
    expect(result.attachment).toBeNull();
  });
});

describe("embedLocalImagesInEmailHtml", () => {
  it("rewrites local upload img to cid", async () => {
    const publicDir = getWebPublicDir();
    const rel = "uploads/2026/05/27/email-inline-body.png";
    const diskPath = path.join(publicDir, rel);
    await mkdir(path.dirname(diskPath), { recursive: true });
    await writeFile(diskPath, Buffer.from("fake-png"));

    const html = '<p>Hi</p><img src="/uploads/2026/05/27/email-inline-body.png" alt="">';
    const { html: out, attachments } = await embedLocalImagesInEmailHtml(html);
    expect(out).toContain('src="cid:');
    expect(attachments).toHaveLength(1);
    expect(attachments[0]?.path).toBe(diskPath);
  });
});
