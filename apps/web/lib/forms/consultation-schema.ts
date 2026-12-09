import { z } from "zod";

export const consultationFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  email: z.string().trim().email("Valid email is required").max(254),
  phone: z.string().trim().min(1, "Phone is required").max(40),
  companyName: z.string().trim().min(1, "Company name is required").max(200),
  subject: z.string().trim().min(1, "Subject is required").max(200),
  message: z.string().trim().min(1, "Message is required").max(5000),
  /** Honeypot — must be empty (checked separately; do not use zod refine to avoid autofill false positives) */
  website: z.string().optional(),
  /** reCAPTCHA token; required by the server only when reCAPTCHA is configured. */
  recaptchaToken: z.string().max(4000).optional(),
});

export type ConsultationFormInput = z.infer<typeof consultationFormSchema>;
