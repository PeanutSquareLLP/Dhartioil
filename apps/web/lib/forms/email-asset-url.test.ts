import { afterEach, describe, expect, it, vi } from "vitest";

import {
  normalizeEmailHtmlBodyForStorage,
  normalizeStoredEmailAssetPath,
  resolveEmailAssetUrlForDelivery,
  resolveEmailHtmlBodyAssets,
} from "./email-asset-url";

describe("normalizeStoredEmailAssetPath", () => {
  it("returns null for empty and unsafe URLs", () => {
    expect(normalizeStoredEmailAssetPath(null)).toBeNull();
    expect(normalizeStoredEmailAssetPath("")).toBeNull();
    expect(normalizeStoredEmailAssetPath("javascript:alert(1)")).toBeNull();
    expect(normalizeStoredEmailAssetPath("data:image/png;base64,abc")).toBeNull();
  });

  it("normalizes relative upload paths", () => {
    expect(normalizeStoredEmailAssetPath("uploads/2026/05/22/a.png")).toBe(
      "/uploads/2026/05/22/a.png",
    );
    expect(normalizeStoredEmailAssetPath("/uploads/2026/05/22/a.png")).toBe(
      "/uploads/2026/05/22/a.png",
    );
  });

  it("strips same-site absolute URLs to relative paths", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://peanutsquare.com");
    expect(
      normalizeStoredEmailAssetPath("https://peanutsquare.com/uploads/2026/05/22/logo.png"),
    ).toBe("/uploads/2026/05/22/logo.png");
    vi.unstubAllEnvs();
  });

  it("keeps external https URLs", () => {
    expect(normalizeStoredEmailAssetPath("https://cdn.example.com/banner.png")).toBe(
      "https://cdn.example.com/banner.png",
    );
  });

  it("rejects non-upload relative paths", () => {
    expect(normalizeStoredEmailAssetPath("/admin/secret.png")).toBeNull();
  });
});

describe("resolveEmailAssetUrlForDelivery", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("prefixes relative paths with public origin", () => {
    vi.stubEnv("SITE_URL", "https://peanutsquare.com");
    expect(resolveEmailAssetUrlForDelivery("/uploads/2026/05/22/a.png")).toBe(
      "https://peanutsquare.com/uploads/2026/05/22/a.png",
    );
  });

  it("omits header image in production when only loopback origin is available", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SITE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    vi.stubEnv("VERCEL_URL", "");
    expect(
      resolveEmailAssetUrlForDelivery("/uploads/2026/05/22/a.png", { allowLoopback: false }),
    ).toBeNull();
  });
});

describe("resolveEmailHtmlBodyAssets", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("rewrites relative img src to absolute URLs", () => {
    vi.stubEnv("SITE_URL", "https://peanutsquare.com");
    const html = '<p>Hi</p><img src="/uploads/2026/05/22/x.png" alt="">';
    const out = resolveEmailHtmlBodyAssets(html);
    expect(out).toContain('src="https://peanutsquare.com/uploads/2026/05/22/x.png"');
  });
});

describe("normalizeEmailHtmlBodyForStorage", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("stores same-site absolute img URLs as relative paths", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://peanutsquare.com");
    const html =
      '<img src="https://peanutsquare.com/uploads/2026/05/22/x.png" alt="">';
    const out = normalizeEmailHtmlBodyForStorage(html);
    expect(out).toContain('src="/uploads/2026/05/22/x.png"');
  });
});
