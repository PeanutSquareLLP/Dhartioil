import { describe, expect, it } from "vitest";

import {
  buildCareerApplicationsWhere,
  CAREER_APPLICATION_SOURCE,
  parseCareerApplicationsFilter,
  parseDateInput,
} from "./job-post-applications";

describe("job-post-applications where builder", () => {
  it("always scopes to career-application source", () => {
    expect(buildCareerApplicationsWhere({})).toEqual({
      source: CAREER_APPLICATION_SOURCE,
    });
  });

  it("filters by jobId via JSON path equals", () => {
    expect(buildCareerApplicationsWhere({ jobId: "job_1" })).toEqual({
      AND: [
        { source: CAREER_APPLICATION_SOURCE },
        { metadata: { path: "$.jobId", equals: "job_1" } },
      ],
    });
  });

  it("filters city and role with string_contains", () => {
    expect(
      buildCareerApplicationsWhere({
        jobId: "job_1",
        city: "Ahmedabad",
        role: "Engineer",
      }),
    ).toEqual({
      AND: [
        { source: CAREER_APPLICATION_SOURCE },
        { metadata: { path: "$.jobId", equals: "job_1" } },
        { metadata: { path: "$.currentCity", string_contains: "Ahmedabad" } },
        { metadata: { path: "$.jobTitle", string_contains: "Engineer" } },
      ],
    });
  });

  it("applies createdAt range from date inputs", () => {
    const where = buildCareerApplicationsWhere({
      dateFrom: "2026-01-15",
      dateTo: "2026-01-20",
    });

    expect(where).toMatchObject({
      AND: [
        { source: CAREER_APPLICATION_SOURCE },
        {
          createdAt: {
            gte: parseDateInput("2026-01-15", false),
            lte: parseDateInput("2026-01-20", true),
          },
        },
      ],
    });
  });

  it("ignores invalid date strings", () => {
    expect(buildCareerApplicationsWhere({ dateFrom: "not-a-date", dateTo: "2026" })).toEqual({
      source: CAREER_APPLICATION_SOURCE,
    });
  });

  it("parses filter query params", () => {
    expect(
      parseCareerApplicationsFilter(
        {
          jobId: "abc",
          city: " Surat ",
          role: "Designer",
          from: "2026-03-01",
          to: "2026-03-31",
          page: "2",
        },
        { pageSize: 10 },
      ),
    ).toEqual({
      jobId: "abc",
      city: "Surat",
      role: "Designer",
      dateFrom: "2026-03-01",
      dateTo: "2026-03-31",
      page: 2,
      pageSize: 10,
    });
  });
});
