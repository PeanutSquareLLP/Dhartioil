import { describe, expect, it } from "bun:test";
import { SCHEMA_PRIORITY_FORM_TYPES } from "./schema-type-registry";

describe("schema-type-registry", () => {
  it("lists Article-related types first for Phase 2 forms", () => {
    expect(SCHEMA_PRIORITY_FORM_TYPES).toContain("Article");
    expect(SCHEMA_PRIORITY_FORM_TYPES).toContain("BlogPosting");
  });
});
