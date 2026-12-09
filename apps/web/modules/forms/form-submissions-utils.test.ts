import { describe, expect, it } from "vitest";

import {
  buildFormSubmissionsListHref,
  buildFormSubmissionsWhere,
  parseDateInput,
  parseFormSubmissionsQuery,
} from "./form-submissions-utils";

describe("form-submissions career filters", () => {
  it("parses career filter query params", () => {
    expect(
      parseFormSubmissionsQuery({
        formType: "career",
        jobId: "job_9",
        city: "Pune",
        role: "PM",
        from: "2026-02-01",
        to: "2026-02-28",
        page: "3",
      }),
    ).toMatchObject({
      formType: "career",
      jobId: "job_9",
      city: "Pune",
      role: "PM",
      dateFrom: "2026-02-01",
      dateTo: "2026-02-28",
      page: 3,
    });
  });

  it("builds where with job/city/role/date JSON filters", () => {
    const where = buildFormSubmissionsWhere({
      formType: "career",
      jobId: "job_9",
      city: "Pune",
      role: "PM",
      dateFrom: "2026-02-01",
      dateTo: "2026-02-28",
    });

    expect(where).toEqual({
      AND: [
        { source: "career-application" },
        { metadata: { path: "$.jobId", equals: "job_9" } },
        { metadata: { path: "$.currentCity", string_contains: "Pune" } },
        { metadata: { path: "$.jobTitle", string_contains: "PM" } },
        {
          createdAt: {
            gte: parseDateInput("2026-02-01", false),
            lte: parseDateInput("2026-02-28", true),
          },
        },
      ],
    });
  });

  it("preserves career filters in list href", () => {
    expect(
      buildFormSubmissionsListHref(
        {
          formType: "career",
          jobId: "job_9",
          city: "Pune",
          role: "PM",
          dateFrom: "2026-02-01",
          dateTo: "2026-02-28",
        },
        2,
      ),
    ).toBe(
      "/admin/form-submissions?formType=career&jobId=job_9&city=Pune&role=PM&from=2026-02-01&to=2026-02-28&page=2",
    );
  });
});
