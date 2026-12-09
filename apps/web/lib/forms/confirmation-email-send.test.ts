import { beforeEach, describe, expect, it, vi } from "vitest";

const mockBuildUserConfirmationEmail = vi.fn();
const mockSendMailViaSmtp = vi.fn();

vi.mock("./confirmation-email-build.server", () => ({
  buildUserConfirmationEmail: (...args: unknown[]) => mockBuildUserConfirmationEmail(...args),
}));

vi.mock("@/lib/smtp/send-mail", () => ({
  sendMailViaSmtp: (...args: unknown[]) => mockSendMailViaSmtp(...args),
}));

const submission = {
  name: "Ada Lovelace",
  email: " User@Gmail.COM ",
  phone: "+1 555 0100",
  subject: "Home Popup Consultation",
  message: "Home popup selections:\nStep 1: CRM & ERP",
  companyName: null,
};

describe("sendUserConfirmationMail", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockBuildUserConfirmationEmail.mockResolvedValue({
      subject: "We received your request",
      text: "Thank you Ada",
      html: "<p>Thank you Ada</p>",
      attachments: [{ filename: "header.png", path: "/tmp/header.png", cid: "header@cid" }],
    });
  });

  it("sends plain text confirmation first for external deliverability", async () => {
    mockSendMailViaSmtp.mockResolvedValueOnce({ messageId: "msg-1", accepted: ["user@gmail.com"], rejected: [] });

    const { sendUserConfirmationMail } = await import("./confirmation-email-send.server");
    await sendUserConfirmationMail(submission);

    expect(mockSendMailViaSmtp).toHaveBeenCalledOnce();
    expect(mockSendMailViaSmtp.mock.calls[0]?.[0]).toEqual({
      to: "user@gmail.com",
      subject: "We received your request",
      text: "Thank you Ada",
    });
  });

  it("falls back to HTML when plain text send fails", async () => {
    mockSendMailViaSmtp
      .mockRejectedValueOnce(new Error("relay rejected"))
      .mockResolvedValueOnce({ messageId: "msg-2", accepted: ["user@gmail.com"], rejected: [] });

    const { sendUserConfirmationMail } = await import("./confirmation-email-send.server");
    await sendUserConfirmationMail(submission);

    expect(mockSendMailViaSmtp).toHaveBeenCalledTimes(2);
    expect(mockSendMailViaSmtp.mock.calls[1]?.[0]).toMatchObject({
      to: "user@gmail.com",
      html: "<p>Thank you Ada</p>",
    });
  });
});
