import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { TawkChatLoader } from "./tawk-chat-loader";

const pathname = vi.hoisted(() => ({ value: "/apps/sample-request" }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.value }));

const PROPERTY = "5f1a2b3c4d5e6f7a8b9c0d1e";
const WIDGET = "1abc2def3";
const EMBED = `https://embed.tawk.to/${PROPERTY}/${WIDGET}`;

function tawkScripts() {
  return [...document.querySelectorAll("script")].filter((s) => s.src.startsWith("https://embed.tawk.to/"));
}

afterEach(() => {
  cleanup();
  tawkScripts().forEach((s) => s.remove());
  delete (window as unknown as Record<string, unknown>).Tawk_API;
  delete (window as unknown as Record<string, unknown>).Tawk_LoadStart;
  pathname.value = "/apps/sample-request";
});

describe("TawkChatLoader", () => {
  // The library inserts its script before the page's first <script>; real pages always have one.
  const anchor = document.createElement("script");
  anchor.id = "test-anchor";
  document.head.appendChild(anchor);

  it("injects the Tawk.to embed script for the saved IDs on public pages", () => {
    render(<TawkChatLoader settings={{ enabled: true, propertyId: PROPERTY, widgetId: WIDGET }} />);
    expect(tawkScripts().map((s) => s.src)).toEqual([EMBED]);
  });

  it("loads nothing while the plugin is off", () => {
    render(<TawkChatLoader settings={{ enabled: false, propertyId: PROPERTY, widgetId: WIDGET }} />);
    expect(tawkScripts()).toHaveLength(0);
  });

  it("loads nothing on the login page", () => {
    pathname.value = "/en/login";
    render(<TawkChatLoader settings={{ enabled: true, propertyId: PROPERTY, widgetId: WIDGET }} />);
    expect(tawkScripts()).toHaveLength(0);
  });
});
