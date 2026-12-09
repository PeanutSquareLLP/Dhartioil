import { describe, expect, it } from "vitest";
import {
  DEFAULT_TAWK_SETTINGS,
  extractTawkIds,
  isTawkActive,
  parseTawkForm,
  parseTawkSettings,
} from "@peanutsquare/plugin-tawk";

const PROPERTY = "5f1a2b3c4d5e6f7a8b9c0d1e";
const WIDGET = "1abc2def3";

describe("parseTawkSettings", () => {
  it("returns the off defaults for empty input", () => {
    expect(parseTawkSettings(null)).toEqual(DEFAULT_TAWK_SETTINGS);
    expect(isTawkActive(parseTawkSettings({}))).toBe(false);
  });

  it("keeps valid IDs and lowercases the property ID", () => {
    const s = parseTawkSettings({ enabled: true, propertyId: PROPERTY.toUpperCase(), widgetId: WIDGET });
    expect(s).toEqual({ enabled: true, propertyId: PROPERTY, widgetId: WIDGET });
    expect(isTawkActive(s)).toBe(true);
  });

  it("accepts the widget ID 'default'", () => {
    expect(parseTawkSettings({ enabled: true, propertyId: PROPERTY, widgetId: "default" }).widgetId).toBe("default");
  });

  it("drops malformed IDs so the widget never loads with them", () => {
    const s = parseTawkSettings({ enabled: true, propertyId: "not-an-id", widgetId: "bad id/<script>" });
    expect(s.propertyId).toBe("");
    expect(s.widgetId).toBe("");
    expect(isTawkActive(s)).toBe(false);
  });

  it("fills both IDs from a pasted Direct Chat Link or embed URL", () => {
    expect(parseTawkSettings({ propertyId: `https://tawk.to/chat/${PROPERTY}/${WIDGET}` })).toMatchObject({
      propertyId: PROPERTY,
      widgetId: WIDGET,
    });
    expect(extractTawkIds(`https://embed.tawk.to/${PROPERTY}/default`)).toEqual({ propertyId: PROPERTY, widgetId: "default" });
    expect(extractTawkIds("https://example.com/chat")).toBeNull();
  });

  it("is not active when switched off, even with valid IDs", () => {
    expect(isTawkActive(parseTawkSettings({ enabled: false, propertyId: PROPERTY, widgetId: WIDGET }))).toBe(false);
  });
});

describe("parseTawkForm", () => {
  it("treats a missing checkbox as off and 'on' as enabled", () => {
    expect(parseTawkForm({ propertyId: PROPERTY, widgetId: WIDGET }).enabled).toBe(false);
    expect(parseTawkForm({ enabled: "on", propertyId: PROPERTY, widgetId: WIDGET }).enabled).toBe(true);
  });
});
