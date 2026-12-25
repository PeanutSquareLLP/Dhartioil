import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next-auth", () => ({ default: () => ({ auth: vi.fn() }) }));
vi.mock("next-intl/middleware", () => ({ default: () => () => new Response("public page") }));
vi.mock("@/i18n/routing", () => ({ routing: { defaultLocale: "en" } }));
vi.mock("../i18n/routing", () => ({ routing: { defaultLocale: "en" } }));
vi.mock("../auth.config", () => ({ sharedAuthConfig: {} }));
const runSecurityGuard = vi.hoisted(() => vi.fn());
vi.mock("./security-guard", () => ({ runSecurityGuard, applySecurityHeaders: (res: Response) => res }));

import middleware from "../middleware";
import { cmsEnabled, isCmsPagePath } from "./cms-enabled";

const run = (path: string, init?: ConstructorParameters<typeof NextRequest>[1]) =>
  middleware(new NextRequest(new URL(path, "https://example.test"), init));

describe("CMS switched off", () => {
  it("is the default", () => {
    expect(cmsEnabled).toBe(false);
  });

  it.each(["/admin", "/admin/posts/1", "/login", "/en/login", "/Login", "/blog", "/blog/a-post", "/en/admin"])(
    "sends %s to the 404 page",
    async (path) => {
      const res = await run(path);
      expect(res.headers.get("x-middleware-rewrite")).toBe("https://example.test/en/closed/404");
      expect(res.headers.get("location")).toBeNull();
    },
  );

  it.each(["/api/auth/session", "/api/admin/media", "/api/v1/posts", "/api/forms/contact", "/api/cron/ai-visibility"])(
    "returns 404 for %s",
    async (path) => {
      expect((await run(path)).status).toBe(404);
    },
  );

  it("rejects server actions, which could otherwise be posted to any page", async () => {
    expect((await run("/", { method: "POST", headers: { "next-action": "abc" } })).status).toBe(404);
  });

  it("leaves public pages and the CSP report endpoint alone, without a database read", async () => {
    expect(await (await run("/")).text()).toBe("public page");
    expect((await run("/api/csp-report", { method: "POST" })).status).toBe(200);
    expect(runSecurityGuard).not.toHaveBeenCalled();
  });

  it("does not catch lookalike public paths", () => {
    expect(isCmsPagePath("/blogger")).toBe(false);
    expect(isCmsPagePath("/administration")).toBe(false);
  });
});
