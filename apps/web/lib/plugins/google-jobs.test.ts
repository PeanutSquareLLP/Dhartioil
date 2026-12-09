import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  buildJobPostingJsonLd,
  DEFAULT_GOOGLE_JOBS_SETTINGS,
  isRemoteJob,
  mapEmploymentType,
  parseGoogleJobsForm,
  parseGoogleJobsSettings,
  serializeJsonLd,
  toJobDescriptionHtml,
  validateJobPosting,
  type GoogleJobInput,
} from "@peanutsquare/plugin-google-jobs";
import { parseServiceAccount, publishUrlNotification, readServiceAccountFromEnv } from "@peanutsquare/plugin-google-jobs/server";

const now = new Date("2026-10-15T12:00:00Z");
const settings = parseGoogleJobsSettings({
  enabled: true,
  orgName: "Peanut Square LLP",
  orgSameAs: "https://www.peanutsquare.com",
  orgLogo: "/logo.png",
  streetAddress: "1 Example Road",
  addressLocality: "Ahmedabad",
  addressRegion: "Gujarat",
  postalCode: "380015",
  addressCountry: "IN",
  defaultValidityDays: 30,
});
const opts = { siteUrl: "https://sas.peanutsquare.com", url: "https://sas.peanutsquare.com/careers/apply?job=plant-operator", directApply: true, now };
const job: GoogleJobInput = {
  slug: "plant-operator",
  title: "Plant Operator",
  description: "<p>Operate <strong>refinery</strong> lines.</p>",
  type: "Full-time",
  location: "Ahmedabad",
  datePosted: "2026-10-01T05:00:00Z",
  updatedAt: "2026-10-10T05:00:00Z",
  published: true,
};

describe("google-jobs JobPosting mapping", () => {
  it("maps an on-site full-time job with all required properties", () => {
    const ld = buildJobPostingJsonLd(job, settings, opts)!;
    expect(validateJobPosting(ld)).toEqual([]);
    expect(ld).toMatchObject({
      "@context": "https://schema.org/",
      "@type": "JobPosting",
      title: "Plant Operator",
      description: "<p>Operate <strong>refinery</strong> lines.</p>",
      datePosted: "2026-10-01T05:00:00.000Z",
      validThrough: "2026-11-09T05:00:00.000Z",
      employmentType: "FULL_TIME",
      directApply: true,
      identifier: { "@type": "PropertyValue", name: "Peanut Square LLP", value: "plant-operator" },
      hiringOrganization: {
        "@type": "Organization",
        name: "Peanut Square LLP",
        sameAs: "https://www.peanutsquare.com",
        logo: "https://sas.peanutsquare.com/logo.png",
      },
      jobLocation: {
        "@type": "Place",
        address: {
          "@type": "PostalAddress",
          streetAddress: "1 Example Road",
          addressLocality: "Ahmedabad",
          addressRegion: "Gujarat",
          postalCode: "380015",
          addressCountry: "IN",
        },
      },
    });
    expect(ld).not.toHaveProperty("baseSalary");
    expect(ld).not.toHaveProperty("jobLocationType");
  });

  it("uses the job's own town without the default street when it differs", () => {
    const ld = buildJobPostingJsonLd({ ...job, location: "Pune, Maharashtra" }, settings, opts)!;
    expect((ld.jobLocation as { address: Record<string, unknown> }).address).toEqual({
      "@type": "PostalAddress",
      addressLocality: "Pune",
      addressCountry: "IN",
    });
  });

  it("marks remote jobs TELECOMMUTE with applicant countries", () => {
    const ld = buildJobPostingJsonLd({ ...job, location: "Remote" }, settings, opts)!;
    expect(ld.jobLocationType).toBe("TELECOMMUTE");
    expect(ld.applicantLocationRequirements).toEqual({ "@type": "Country", name: "IN" });
    expect(ld).not.toHaveProperty("jobLocation");
    expect(validateJobPosting(ld)).toEqual([]);
    expect(isRemoteJob({ location: "Ahmedabad / Hybrid (remote 2 days)" })).toBe(false);
  });

  it("uses an explicit closing date and adds salary only when present", () => {
    const ld = buildJobPostingJsonLd(
      { ...job, validThrough: "2026-12-31T00:00:00Z", salary: { currency: "INR", minValue: 400000, maxValue: 800000, unitText: "YEAR" } },
      settings,
      opts,
    )!;
    expect(ld.validThrough).toBe("2026-12-31T00:00:00.000Z");
    expect(ld.baseSalary).toEqual({
      "@type": "MonetaryAmount",
      currency: "INR",
      value: { "@type": "QuantitativeValue", unitText: "YEAR", minValue: 400000, maxValue: 800000 },
    });
  });

  it("drops markup for drafts, closed, expired jobs and when the plugin is off", () => {
    expect(buildJobPostingJsonLd({ ...job, published: false }, settings, opts)).toBeNull();
    expect(buildJobPostingJsonLd({ ...job, closed: true }, settings, opts)).toBeNull();
    expect(buildJobPostingJsonLd({ ...job, validThrough: "2026-10-14T00:00:00Z" }, settings, opts)).toBeNull();
    expect(buildJobPostingJsonLd({ ...job, updatedAt: "2026-08-01T00:00:00Z" }, settings, opts)).toBeNull();
    expect(buildJobPostingJsonLd(job, { ...settings, enabled: false }, opts)).toBeNull();
    expect(buildJobPostingJsonLd(job, { ...settings, orgName: "" }, opts)).toBeNull();
  });

  it("maps employment types", () => {
    expect(mapEmploymentType("Full Time")).toEqual(["FULL_TIME"]);
    expect(mapEmploymentType("Internship")).toEqual(["INTERN"]);
    expect(mapEmploymentType("Contract / Part-time")).toEqual(["PART_TIME", "CONTRACTOR"]);
    expect(mapEmploymentType("Remote")).toEqual([]);
  });

  it("cleans HTML and converts plain text descriptions", () => {
    expect(toJobDescriptionHtml('<p onclick="x()">Hi</p><script>alert(1)</script><a href="javascript:x">l</a>')).toBe("<p>Hi</p><a >l</a>");
    expect(toJobDescriptionHtml("Line 1\nLine 2\n\nPara <2>")).toBe("<p>Line 1<br>Line 2</p><p>Para &lt;2&gt;</p>");
    expect(toJobDescriptionHtml("Plain <script>x</script> text")).toBe("<p>Plain &lt;script&gt;x&lt;/script&gt; text</p>");
  });

  it("serialises without allowing a </script> breakout", () => {
    const out = serializeJsonLd({ description: "</script><script>alert(1)</script>" });
    expect(out).not.toContain("</script>");
    expect(JSON.parse(out)).toEqual({ description: "</script><script>alert(1)</script>" });
  });

  it("reports missing required properties", () => {
    expect(validateJobPosting({ "@type": "JobPosting" })).toEqual([
      "title is missing",
      "description is missing",
      "datePosted is missing or invalid",
      "hiringOrganization.name is missing",
      "jobLocation (or TELECOMMUTE + applicantLocationRequirements) is missing",
    ]);
  });
});

describe("google-jobs settings", () => {
  it("defaults to off with the indexing API off", () => {
    expect(parseGoogleJobsSettings(null)).toEqual(DEFAULT_GOOGLE_JOBS_SETTINGS);
    expect(DEFAULT_GOOGLE_JOBS_SETTINGS.enabled).toBe(false);
    expect(DEFAULT_GOOGLE_JOBS_SETTINGS.indexingEnabled).toBe(false);
  });

  it("parses a form post", () => {
    const s = parseGoogleJobsForm({ orgName: " PS ", defaultValidityDays: "999", remoteCountries: "in, us, xx1", addressCountry: "in" });
    expect(s).toMatchObject({ enabled: false, indexingEnabled: false, orgName: "PS", defaultValidityDays: 60, remoteCountries: ["IN", "US"], addressCountry: "IN" });
  });
});

describe("google-jobs Indexing API client", () => {
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const json = JSON.stringify({ client_email: "jobs@example.iam.gserviceaccount.com", private_key: privateKey.export({ type: "pkcs8", format: "pem" }) });

  it("rejects keys that are not service-account JSON", () => {
    expect(parseServiceAccount("{}")).toBeNull();
    expect(parseServiceAccount("not json")).toBeNull();
    expect(parseServiceAccount(json)?.client_email).toBe("jobs@example.iam.gserviceaccount.com");
  });

  it("accepts raw JSON with whitespace and surrounding quotes", () => {
    expect(parseServiceAccount(`  ${json}\n`)?.client_email).toBe("jobs@example.iam.gserviceaccount.com");
    expect(parseServiceAccount(`'${json}'`)?.client_email).toBe("jobs@example.iam.gserviceaccount.com");
  });

  it("accepts base64-encoded JSON (standard, URL-safe, wrapped, quoted)", () => {
    const b64 = Buffer.from(json).toString("base64");
    const sa = parseServiceAccount(b64)!;
    expect(sa.client_email).toBe("jobs@example.iam.gserviceaccount.com");
    expect(sa.private_key).toContain("BEGIN PRIVATE KEY");
    expect(parseServiceAccount(` "${b64}" \n`)?.client_email).toBe(sa.client_email);
    expect(parseServiceAccount(b64.replace(/(.{76})/g, "$1\n"))?.client_email).toBe(sa.client_email);
    expect(parseServiceAccount(Buffer.from(json).toString("base64url"))?.client_email).toBe(sa.client_email);
  });

  it("unescapes \\n in private_key like the insights reader", () => {
    const escaped = JSON.stringify({ client_email: "a@b.c", private_key: "-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----" });
    expect(parseServiceAccount(escaped)?.private_key).toBe("-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----");
  });

  it("rejects invalid input", () => {
    expect(parseServiceAccount(undefined)).toBeNull();
    expect(parseServiceAccount("   ")).toBeNull();
    expect(parseServiceAccount('""')).toBeNull();
    expect(parseServiceAccount("{not json")).toBeNull();
    expect(parseServiceAccount("!!!not base64!!!")).toBeNull();
    expect(parseServiceAccount(Buffer.from("hello world").toString("base64"))).toBeNull();
    expect(parseServiceAccount(Buffer.from("{}").toString("base64"))).toBeNull();
    expect(parseServiceAccount(JSON.stringify({ client_email: "a@b.c", private_key: "nope" }))).toBeNull();
  });

  it("falls back to the insights GOOGLE_SERVICE_ACCOUNT_JSON when the jobs var is unset", () => {
    const b64 = Buffer.from(json).toString("base64");
    const other = json.replace("jobs@", "jobsonly@");
    expect(readServiceAccountFromEnv({})).toEqual({ sa: null, envVar: null });
    const fb = readServiceAccountFromEnv({ GOOGLE_SERVICE_ACCOUNT_JSON: b64 });
    expect(fb.envVar).toBe("GOOGLE_SERVICE_ACCOUNT_JSON");
    expect(fb.sa?.client_email).toBe("jobs@example.iam.gserviceaccount.com");
    const blank = readServiceAccountFromEnv({ GOOGLE_JOBS_SERVICE_ACCOUNT_JSON: "  ", GOOGLE_SERVICE_ACCOUNT_JSON: b64 });
    expect(blank.envVar).toBe("GOOGLE_SERVICE_ACCOUNT_JSON");
    const both = readServiceAccountFromEnv({ GOOGLE_JOBS_SERVICE_ACCOUNT_JSON: other, GOOGLE_SERVICE_ACCOUNT_JSON: b64 });
    expect(both.envVar).toBe("GOOGLE_JOBS_SERVICE_ACCOUNT_JSON");
    expect(both.sa?.client_email).toBe("jobsonly@example.iam.gserviceaccount.com");
    const bad = readServiceAccountFromEnv({ GOOGLE_JOBS_SERVICE_ACCOUNT_JSON: "garbage", GOOGLE_SERVICE_ACCOUNT_JSON: b64 });
    expect(bad).toEqual({ sa: null, envVar: "GOOGLE_JOBS_SERVICE_ACCOUNT_JSON" });
  });

  it("sends URL_UPDATED and never throws on failure", async () => {
    const calls: { url: string; body: string }[] = [];
    const ok = (async (url: string, init: RequestInit) => {
      calls.push({ url, body: String(init.body) });
      return url.includes("oauth2")
        ? new Response(JSON.stringify({ access_token: "t", expires_in: 3600 }))
        : new Response("{}", { status: 200 });
    }) as unknown as typeof fetch;
    const sa = parseServiceAccount(json)!;
    const res = await publishUrlNotification(sa, "https://x.test/careers/apply?job=a", "URL_UPDATED", { fetchImpl: ok });
    expect(res.ok).toBe(true);
    expect(calls.at(-1)).toEqual({
      url: "https://indexing.googleapis.com/v3/urlNotifications:publish",
      body: JSON.stringify({ url: "https://x.test/careers/apply?job=a", type: "URL_UPDATED" }),
    });

    const failing = (async () => {
      throw new Error("network down");
    }) as unknown as typeof fetch;
    const sa2 = parseServiceAccount(json.replace("jobs@", "other@"))!;
    const bad = await publishUrlNotification(sa2, "https://x.test/a", "URL_DELETED", { fetchImpl: failing });
    expect(bad).toMatchObject({ ok: false, type: "URL_DELETED", error: "network down" });
  });
});
