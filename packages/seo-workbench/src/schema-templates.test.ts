import { describe, expect, it } from "bun:test";
import {
  buildStarterJsonLdForType,
  createJsonLdBlockFromTemplate,
  type SchemaTemplateContext,
} from "./schema-templates";

const ctx: SchemaTemplateContext = {
  title: "Hello World",
  slug: "hello-world",
  siteBase: "https://example.com",
  excerpt: "A short summary",
  featuredImageUrl: "https://example.com/img.jpg",
  authorName: "Ada",
};

describe("buildStarterJsonLdForType", () => {
  it("returns Article with headline and url", () => {
    const d = buildStarterJsonLdForType("Article", ctx);
    expect(d["@context"]).toBe("https://schema.org");
    expect(d["@type"]).toBe("Article");
    expect(d.headline).toBe("Hello World");
    expect(d.url).toBe("https://example.com/blog/hello-world");
    expect(d.author).toEqual({ "@type": "Person", name: "Ada" });
  });

  it("falls back to requested type for unknown ids", () => {
    const d = buildStarterJsonLdForType("Dataset", ctx);
    expect(d["@type"]).toBe("Dataset");
    expect(d.url).toBe("https://example.com/blog/hello-world");
  });
});

describe("createJsonLdBlockFromTemplate", () => {
  it("returns a valid JsonLdBlock shape", () => {
    const b = createJsonLdBlockFromTemplate("BlogPosting", ctx);
    expect(b.id.length).toBeGreaterThan(4);
    expect(b.label).toBe("Blog posting");
    expect(b.data["@type"]).toBe("BlogPosting");
  });
});
