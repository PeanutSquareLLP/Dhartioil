import { describe, expect, it, vi } from "vitest";

import {
  formatIpWithLocation,
  lookupIpLocation,
  resolveSubmissionIpFields,
} from "./ip-location";

describe("lookupIpLocation", () => {
  it("returns empty location for loopback", () => {
    expect(lookupIpLocation("127.0.0.1")).toEqual({ city: null, country: null });
    expect(lookupIpLocation("::1")).toEqual({ city: null, country: null });
  });

  it("returns empty location for null", () => {
    expect(lookupIpLocation(null)).toEqual({ city: null, country: null });
  });
});

describe("formatIpWithLocation", () => {
  it("formats IP with city and country", () => {
    expect(formatIpWithLocation("8.8.8.8", "Mountain View", "United States")).toBe(
      "8.8.8.8 — Mountain View, United States",
    );
  });

  it("formats loopback with local development label", () => {
    expect(formatIpWithLocation("127.0.0.1", null, null)).toBe(
      "127.0.0.1 — Local development",
    );
  });

  it("uses FORM_IP_LOCALHOST_LOCATION when set", () => {
    vi.stubEnv("FORM_IP_LOCALHOST_LOCATION", "Ahmedabad, India");
    expect(formatIpWithLocation("127.0.0.1", null, null)).toBe(
      "127.0.0.1 — Ahmedabad, India",
    );
    vi.unstubAllEnvs();
  });

  it("returns em dash when IP is missing", () => {
    expect(formatIpWithLocation(null, null, null)).toBe("—");
  });
});

describe("resolveSubmissionIpFields", () => {
  it("stores IP and country (city may be absent in GeoIP DB)", () => {
    const fields = resolveSubmissionIpFields("8.8.8.8");
    expect(fields.ipAddress).toBe("8.8.8.8");
    expect(fields.ipCountry).toBe("United States");
  });
});
