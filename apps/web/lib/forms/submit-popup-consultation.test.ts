import { beforeEach, describe, expect, it, vi } from "vitest";

import { HOME_POPUP_TAB_STEP_COUNT } from "./home-popup-schema";

const mockFormSubmissionCreate = vi.fn();
const mockSendMailViaSmtp = vi.fn();
const mockSendUserConfirmationMail = vi.fn();
const mockGetSmtpSettingsWithPassword = vi.fn();
const mockResolveNotificationRecipients = vi.fn();
const mockIsRateLimited = vi.fn();

vi.mock("@/lib/forms/verify-form-recaptcha", () => ({
  verifyFormRecaptcha: async () => true,
}));

vi.mock("@repo/db", () => ({
  prisma: {
    formSubmission: {
      create: (...args: unknown[]) => mockFormSubmissionCreate(...args),
    },
  },
}));

vi.mock("@/lib/smtp/send-mail", () => ({
  sendMailViaSmtp: (...args: unknown[]) => mockSendMailViaSmtp(...args),
}));

vi.mock("@/lib/smtp/settings", () => ({
  getSmtpSettingsWithPassword: (...args: unknown[]) => mockGetSmtpSettingsWithPassword(...args),
  isSmtpConfigured: (row: { host?: string; port?: number; username?: string; passwordPlain?: string; fromEmail?: string } | null) =>
    Boolean(row?.host && row.port && row.username && row.passwordPlain && row.fromEmail),
}));

vi.mock("./resolve-notification-recipients", () => ({
  resolveNotificationRecipients: (...args: unknown[]) => mockResolveNotificationRecipients(...args),
}));

vi.mock("./confirmation-email-send.server", () => ({
  sendUserConfirmationMail: (...args: unknown[]) => mockSendUserConfirmationMail(...args),
}));

vi.mock("./spam-guard", () => ({
  isHoneypotTriggered: (value?: string) => Boolean(value?.trim()),
  isRateLimited: (...args: unknown[]) => mockIsRateLimited(...args),
}));

vi.mock("@/lib/tracking/lead-tracking.server", () => ({
  trackLeadSubmission: vi.fn(async () => "test-event-id"),
}));

function validPayload() {
  return {
    firstName: "Ada",
    lastName: "Lovelace",
    email: "ada@example.com",
    phone: "+1 555 0100",
    consentAccepted: true as const,
    selections: Array.from({ length: HOME_POPUP_TAB_STEP_COUNT }, (_, index) => ({
      stepId: `step-${index + 1}`,
      optionId: `option-${index + 1}`,
      label: `Choice ${index + 1}`,
    })),
    website: "",
  };
}

describe("submitPopupConsultation", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockIsRateLimited.mockResolvedValue(false);
    mockGetSmtpSettingsWithPassword.mockResolvedValue({
      host: "smtp.example.com",
      port: 587,
      username: "user",
      passwordPlain: "secret",
      fromEmail: "noreply@example.com",
      fromName: "PeanutSquare",
      notificationEmail: "admin@example.com",
    });
    mockResolveNotificationRecipients.mockResolvedValue(["admin@example.com"]);
    mockFormSubmissionCreate.mockResolvedValue({
      id: "sub-1",
      name: "Ada Lovelace",
      email: "ada@example.com",
      phone: "+1 555 0100",
      subject: "Home Popup Consultation",
      message: "Home popup selections:\nStep 1: Choice 1",
      companyName: null,
      createdAt: new Date("2026-05-22T10:00:00.000Z"),
    });
    mockSendUserConfirmationMail.mockResolvedValue(undefined);
    mockSendMailViaSmtp.mockResolvedValue({ messageId: "msg-1" });
  });

  it("sends admin and user emails on successful submission", async () => {
    const { submitPopupConsultation } = await import("./submit-popup-consultation");

    const result = await submitPopupConsultation(validPayload(), "127.0.0.1");

    expect(result.ok).toBe(true);
    expect(result).toEqual({ ok: true, eventId: "test-event-id" });
    expect(mockFormSubmissionCreate).toHaveBeenCalledOnce();
    expect(mockSendMailViaSmtp).toHaveBeenCalledOnce();
    expect(mockSendUserConfirmationMail).toHaveBeenCalledOnce();

    expect(mockSendMailViaSmtp.mock.calls[0]?.[0]).toMatchObject({
      to: ["admin@example.com"],
      subject: "[Dharti Industries — House of Bhumi] New popup form: Ada Lovelace",
      replyTo: "ada@example.com",
    });

    expect(mockSendUserConfirmationMail.mock.calls[0]?.[0]).toMatchObject({
      email: "ada@example.com",
      name: "Ada Lovelace",
    });
  });

  it("returns smtp_not_configured when SMTP is missing", async () => {
    mockGetSmtpSettingsWithPassword.mockResolvedValue(null);

    const { submitPopupConsultation } = await import("./submit-popup-consultation");
    const result = await submitPopupConsultation(validPayload(), "127.0.0.1");

    expect(result).toEqual({
      ok: true,
      eventId: "test-event-id",
      emailWarnings: ["smtp_not_configured"],
    });
    expect(mockSendMailViaSmtp).not.toHaveBeenCalled();
    expect(mockSendUserConfirmationMail).not.toHaveBeenCalled();
  });
});
