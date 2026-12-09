export type EmailInlineAttachment = {
  filename: string;
  path: string;
  cid: string;
};

export type ConfirmationEmailPayload = {
  subject: string;
  text: string;
  html: string;
  attachments?: EmailInlineAttachment[];
};
