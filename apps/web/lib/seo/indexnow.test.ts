import { describe, expect, it, vi } from "vitest";
import { filterSiteUrls, submitToIndexNow } from "./indexnow";

const BASE = "https://sas.peanutsquare.com";
const KEY = "abc12345-key";

describe("filterSiteUrls", () => {
  it("keeps only URLs on the site's host and drops duplicates and junk", () => {
    const out = filterSiteUrls(
      [`${BASE}/pricing`, `${BASE}/pricing`, "https://evil.example/x", "not a url", `${BASE}/guides/indiamart-crm`],
      BASE,
    );
    expect(out).toEqual([`${BASE}/pricing`, `${BASE}/guides/indiamart-crm`]);
  });
});

describe("submitToIndexNow", () => {
  it("rejects a malformed key without calling the API", async () => {
    const fetchImpl = vi.fn();
    const res = await submitToIndexNow([`${BASE}/`], BASE, "bad key!", fetchImpl as unknown as typeof fetch);
    expect(res.ok).toBe(false);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("posts host, key, keyLocation and URLs", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
    const res = await submitToIndexNow([`${BASE}/pricing`], BASE, KEY, fetchImpl as unknown as typeof fetch);
    expect(res).toMatchObject({ ok: true, submitted: 1 });
    const [, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({
      host: "sas.peanutsquare.com",
      key: KEY,
      keyLocation: `${BASE}/indexnow-key.txt`,
      urlList: [`${BASE}/pricing`],
    });
  });

  it("reports a rejected batch", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response("Forbidden", { status: 403 }));
    const res = await submitToIndexNow([`${BASE}/pricing`], BASE, KEY, fetchImpl as unknown as typeof fetch);
    expect(res.ok).toBe(false);
    expect(res.status).toBe(403);
  });
});
