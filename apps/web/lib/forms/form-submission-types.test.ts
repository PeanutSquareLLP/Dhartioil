import { describe, expect, it } from "vitest";

import {
  buildFormTypeWhere,
  formatSelectedOptionsForTable,
  getFormSubmissionTypeLabel,
  resolveFormSubmissionTypeFilter,
} from "./form-submission-types";

describe("form-submission-types", () => {
  it("resolves form type filter", () => {
    expect(resolveFormSubmissionTypeFilter(undefined)).toBe("all");
    expect(resolveFormSubmissionTypeFilter("popup")).toBe("popup");
    expect(resolveFormSubmissionTypeFilter("invalid")).toBe("all");
  });

  it("labels sources", () => {
    expect(getFormSubmissionTypeLabel("home-popup")).toBe("Popup Form");
    expect(getFormSubmissionTypeLabel("hero-consultation")).toBe("Book a Free Consultation");
  });

  it("builds type where clauses", () => {
    expect(buildFormTypeWhere("all")).toEqual({});
    expect(buildFormTypeWhere("popup")).toEqual({ source: { in: ["home-popup"] } });
  });

  it("formats popup selections for table", () => {
    const value = formatSelectedOptionsForTable({
      source: "home-popup",
      metadata: {
        selections: [
          { stepId: "s1", optionId: "o1", label: "CRM" },
          { stepId: "s2", optionId: "o2", label: "Sales" },
        ],
      },
      message: "",
      companyName: null,
      subject: "",
    });
    expect(value).toContain("CRM");
    expect(value).toContain("Sales");
  });
});
