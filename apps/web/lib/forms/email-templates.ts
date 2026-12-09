import { getSiteName } from "@/lib/site-identity";

export type ConsultationSubmission = {
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  companyName?: string | null;
  createdAt: Date;
};

export function adminNotificationEmail(submission: ConsultationSubmission): { subject: string; text: string } {
  const companyLine = submission.companyName ? `Company: ${submission.companyName}\n` : "";
  return {
    subject: `[${getSiteName()}] New consultation: ${submission.name}`,
    text: [
      `A new consultation form was submitted on ${getSiteName()}.`,
      "",
      `Name: ${submission.name}`,
      `Email: ${submission.email}`,
      `Phone: ${submission.phone}`,
      companyLine.trimEnd(),
      `Subject: ${submission.subject}`,
      "",
      "Message:",
      submission.message,
      "",
      `Submitted at: ${submission.createdAt.toISOString()}`,
    ]
      .filter(Boolean)
      .join("\n"),
  };
}

export function adminPopupNotificationEmail(
  submission: ConsultationSubmission,
): { subject: string; text: string } {
  return {
    subject: `[${getSiteName()}] New popup form: ${submission.name}`,
    text: [
      `A new homepage popup form was submitted on ${getSiteName()}.`,
      "",
      `Name: ${submission.name}`,
      `Email: ${submission.email}`,
      `Phone: ${submission.phone}`,
      "",
      submission.message,
      "",
      `Submitted at: ${submission.createdAt.toISOString()}`,
    ].join("\n"),
  };
}

export function smtpTestEmail(): { subject: string; text: string } {
  return {
    subject: `${getSiteName()} SMTP test`,
    text: "This is a test email from your PeanutSquare admin SMTP settings. If you received this, SMTP is configured correctly.",
  };
}
