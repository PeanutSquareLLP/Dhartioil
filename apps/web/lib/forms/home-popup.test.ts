import { describe, expect, it } from "vitest";

import {
  createDefaultHomePopupSettings,
  HOME_POPUP_STEP_COUNT,
  HOME_POPUP_TAB_STEP_COUNT,
  homePopupSettingsSchema,
  parseHomePopupSettings,
} from "./home-popup-schema";
import { formatPopupSelectionsMessage } from "./home-popup-config";
import { popupConsultationFormSchema } from "./popup-consultation-schema";

describe("homePopupSettingsSchema", () => {
  it("accepts default settings with five steps (4 tabs + form)", () => {
    const defaults = createDefaultHomePopupSettings();
    const parsed = homePopupSettingsSchema.safeParse(defaults);
    expect(parsed.success).toBe(true);
    expect(parsed.success && parsed.data.steps).toHaveLength(HOME_POPUP_STEP_COUNT);
    expect(parsed.success && parsed.data.steps[0]?.options).toHaveLength(1);
    expect(parsed.success && parsed.data.steps[3]?.options).toHaveLength(4);
    expect(parsed.success && parsed.data.steps[4]?.options).toHaveLength(0);
  });

  it("accepts custom option counts on tab steps", () => {
    const defaults = createDefaultHomePopupSettings();
    defaults.steps[1] = {
      ...defaults.steps[1]!,
      options: [
        ...defaults.steps[1]!.options,
        { id: "step-2-option-extra", label: "Extra choice" },
      ],
    };

    const parsed = homePopupSettingsSchema.safeParse(defaults);
    expect(parsed.success).toBe(true);
    expect(parsed.success && parsed.data.steps[1]?.options).toHaveLength(3);
  });

  it("rejects tab steps with zero options", () => {
    const defaults = createDefaultHomePopupSettings();
    defaults.steps[1] = {
      ...defaults.steps[1]!,
      options: [],
    };

    const parsed = homePopupSettingsSchema.safeParse(defaults);
    expect(parsed.success).toBe(false);
  });
});

describe("parseHomePopupSettings delaySeconds", () => {
  it("keeps numeric delay values", () => {
    const defaults = createDefaultHomePopupSettings();
    const parsed = parseHomePopupSettings({ ...defaults, delaySeconds: 30 });
    expect(parsed.delaySeconds).toBe(30);
  });

  it("coerces string delay values and clamps range", () => {
    const defaults = createDefaultHomePopupSettings();
    expect(parseHomePopupSettings({ ...defaults, delaySeconds: "10" }).delaySeconds).toBe(10);
    expect(parseHomePopupSettings({ ...defaults, delaySeconds: "999" }).delaySeconds).toBe(300);
    expect(parseHomePopupSettings({ ...defaults, delaySeconds: "-5" }).delaySeconds).toBe(0);
  });

  it("falls back to 10 for invalid delay values", () => {
    const defaults = createDefaultHomePopupSettings();
    expect(parseHomePopupSettings({ ...defaults, delaySeconds: "nope" }).delaySeconds).toBe(10);
    expect(parseHomePopupSettings({ ...defaults, delaySeconds: null }).delaySeconds).toBe(10);
  });
});

describe("popupConsultationFormSchema", () => {
  it("requires consent and four tab selections", () => {
    const parsed = popupConsultationFormSchema.safeParse({
      firstName: "Ada",
      lastName: "Lovelace",
      email: "ada@example.com",
      phone: "+1 555 0100",
      consentAccepted: true,
      selections: Array.from({ length: HOME_POPUP_TAB_STEP_COUNT }, (_, index) => ({
        stepId: `step-${index + 1}`,
        optionId: `option-${index + 1}`,
        label: `Choice ${index + 1}`,
      })),
    });

    expect(parsed.success).toBe(true);
  });

  it("rejects missing consent", () => {
    const parsed = popupConsultationFormSchema.safeParse({
      firstName: "Ada",
      lastName: "Lovelace",
      email: "ada@example.com",
      phone: "+1 555 0100",
      consentAccepted: false,
      selections: Array.from({ length: HOME_POPUP_TAB_STEP_COUNT }, (_, index) => ({
        stepId: `step-${index + 1}`,
        optionId: `option-${index + 1}`,
      })),
    });

    expect(parsed.success).toBe(false);
  });
});

describe("formatPopupSelectionsMessage", () => {
  it("formats step labels for admin messages", () => {
    const message = formatPopupSelectionsMessage([
      { stepId: "step-1", optionId: "a", label: "ERP" },
      { stepId: "step-2", optionId: "b", label: "Consulting" },
    ]);

    expect(message).toContain("Step 1: ERP");
    expect(message).toContain("Step 2: Consulting");
  });
});
