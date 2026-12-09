import { describe, expect, it } from "vitest";
import { assertSafeRasterImage } from "./media-upload-path";
import { sanitizeUploadedSvg, SVG_UPLOAD_ERROR } from "./svg-upload-sanitize";

function svg(body: string, attrs = ""): Buffer {
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg"${attrs}>${body}</svg>`, "utf8");
}

describe("sanitizeUploadedSvg", () => {
  it("keeps a simple logo path", () => {
    const clean = sanitizeUploadedSvg(
      svg('<path d="M4 4h16v16H4z" fill="#ff0000" stroke="black" stroke-width="2"/>', ' viewBox="0 0 24 24"'),
    ).toString("utf8");
    expect(clean).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(clean).toContain('viewBox="0 0 24 24"');
    expect(clean).toContain('d="M4 4h16v16H4z"');
    expect(clean).toContain('fill="#ff0000"');
  });

  it("rejects script no matter the casing, spacing, or encoding", () => {
    const samples = [
      svg('<script>alert("xss")</script><circle cx="50" cy="50" r="40"/>'),
      svg("<SCRIPT>alert(1)</SCRIPT>"),
      svg("<ScRiPt>alert(1)</ScRiPt>"),
      svg("<scr&#105;pt>alert(1)</script>"),
      svg("<s c r i p t>alert(1)</script>"),
      svg("<!-- script --><circle cx=\"1\" cy=\"1\" r=\"1\"/>", " onload=\"alert(1)\""),
      svg('<a href="javascript:alert(1)"><path d="M1 1h2v2H1z"/></a>'),
      svg('<path d="M0 0h1v1H0z" fill="java&#115;cript:alert(1)"/>'),
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h1v1H0z" fill="%6Aavascript:alert(1)"/></svg>', "utf8"),
      svg('<path d="M0 0h1v1H0z" fill="java\\6A avascript:alert(1)"/>'),
    ];
    for (const sample of samples) {
      expect(() => sanitizeUploadedSvg(sample)).toThrow(SVG_UPLOAD_ERROR);
    }
  });

  it("keeps ordinary words that contain the letters script", () => {
    const clean = sanitizeUploadedSvg(svg("<title>Product description</title><rect width=\"4\" height=\"4\"/>")).toString("utf8");
    expect(clean).toContain("Product description");
    expect(clean).toContain("<rect");
  });

  it("encodes single and double quotes in text", () => {
    const clean = sanitizeUploadedSvg(
      svg("<style>text { font-family: \"Arial\", 'Helvetica' }</style>"),
    ).toString("utf8");
    expect(clean).toContain("&quot;Arial&quot;");
    expect(clean).toContain("&apos;Helvetica&apos;");
    expect(clean).not.toContain("\"Arial\"");
    expect(clean).not.toContain("'Helvetica'");
  });

  it("rejects doctype and entity declarations", () => {
    const doctyped = Buffer.from(
      `<!DOCTYPE svg [<!ENTITY x "x">]><svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h1v1H0z"/></svg>`,
      "utf8",
    );
    expect(() => sanitizeUploadedSvg(doctyped)).toThrow(SVG_UPLOAD_ERROR);
  });

  it("rejects embedded HTML in foreignObject", () => {
    const embedded = svg(
      '<foreignObject width="10" height="10"><div xmlns="http://www.w3.org/1999/xhtml"><script>alert(1)</script></div></foreignObject>',
    );
    expect(() => sanitizeUploadedSvg(embedded)).toThrow(SVG_UPLOAD_ERROR);
  });

  it("drops external image references", () => {
    const clean = sanitizeUploadedSvg(
      svg('<image href="https://evil.example/a.svg" width="10" height="10"/><rect width="4" height="4" fill="url(https://evil.example/a.png)"/>'),
    ).toString("utf8");
    expect(clean).not.toContain("https://");
    expect(clean).not.toContain("<image");
    expect(clean).toContain("<rect");
    expect(clean).not.toContain("fill=");
  });

  it("rejects an SVG renamed from a binary file", () => {
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    );
    expect(() => assertSafeRasterImage(png, "logo.svg")).toThrow(SVG_UPLOAD_ERROR);
  });
});
