import { z } from "zod";

export const contactFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  email: z.string().trim().email("Valid email is required").max(254),
  phone: z.string().trim().min(1, "Phone is required").max(40),
  message: z.string().trim().min(1, "Message is required").max(5000),
  recaptchaToken: z.string().optional(),
  website: z.string().optional(),
});

export type ContactFormInput = z.infer<typeof contactFormSchema>;

export const CONTACT_FORM_SUBJECT = "Contact Form";
