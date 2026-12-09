import { describe, expect, it, vi } from "vitest";

import { CONFIRMATION_EMAIL_LAYOUT } from "./confirmation-email-layout";
import {
  applyConfirmationHtmlPlaceholders,
  applyConfirmationPlaceholders,
  getDefaultConfirmationEmailTemplate,
  toAbsoluteEmailAssetUrl,
  wrapConfirmationEmailHtml,
} from "./confirmation-email-template";

describe("applyConfirmationPlaceholders", () => {
  it("replaces all placeholders", () => {
    const result = applyConfirmationPlaceholders("Hi {{name}} from {{companyName}}", {
      name: "Alex",
      email: "a@b.com",
      phone: "1",
      subject: "S",
      message: "M",
      companyName: "Acme",
    });
    expect(result).toBe("Hi Alex from Acme");
  });

  it("uses empty string for missing company", () => {
    const result = applyConfirmationPlaceholders("{{companyName}}", {
      name: "Alex",
      email: "a@b.com",
      phone: "1",
      subject: "S",
      message: "M",
    });
    expect(result).toBe("");
  });
});

describe("applyConfirmationHtmlPlaceholders", () => {
  it("escapes HTML and converts message newlines to br", () => {
    const result = applyConfirmationHtmlPlaceholders("<p>{{message}}</p>", {
      name: "Alex",
      email: "a@b.com",
      phone: "1",
      subject: "S",
      message: "Line 1\nLine 2 & more",
    });
    expect(result).toBe("<p>Line 1<br>Line 2 &amp; more</p>");
  });
});

describe("toAbsoluteEmailAssetUrl", () => {
  it("returns null for empty", () => {
    expect(toAbsoluteEmailAssetUrl(null)).toBeNull();
  });

  it("prefixes relative upload paths", () => {
    const url = toAbsoluteEmailAssetUrl("/uploads/2026/05/22/test.png");
    expect(url).toMatch(/\/uploads\/2026\/05\/22\/test\.png$/);
  });
});

describe("getDefaultConfirmationEmailTemplate", () => {
  it("includes subject, title, and bodies", () => {
    const t = getDefaultConfirmationEmailTemplate();
    expect(t.subject.length).toBeGreaterThan(0);
    expect(t.title).toContain("{{name}}");
    expect(t.htmlBody.length).toBeGreaterThan(0);
    expect(t.textBody).toContain("{{name}}");
  });
});

describe("CONFIRMATION_EMAIL_LAYOUT", () => {
  it("uses brand canvas background", () => {
    expect(CONFIRMATION_EMAIL_LAYOUT.canvasBackground).toBe("#F8F6FA");
  });
});

describe("wrapConfirmationEmailHtml", () => {
  it("embeds canvas background in outgoing HTML", () => {
    const html = wrapConfirmationEmailHtml(
      '<h1 style="color:#0072bc;">Hello</h1>',
      "<p>Body</p>",
      null,
    );
    expect(html).toContain("#F8F6FA");
    expect(html).toContain("Hello");
    expect(html).toContain("Body");
  });

  it("embeds resolved header image src when SITE_URL is set", () => {
    vi.stubEnv("SITE_URL", "https://peanutsquare.com");
    const html = wrapConfirmationEmailHtml(
      "<h1>Hi</h1>",
      "<p>Body</p>",
      "/uploads/2026/05/22/banner.png",
    );
    expect(html).toContain("https://peanutsquare.com/uploads/2026/05/22/banner.png");
    vi.unstubAllEnvs();
  });
});
