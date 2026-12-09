import { z } from "zod";

import { isCareerCvPublicUrl } from "./career-cv-upload";

const optionalPortfolioUrl = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().trim().url("Enter a valid portfolio or LinkedIn URL").max(500).optional(),
);

/** Fields from the apply form (CV path is attached after upload). */
export const careerApplicationFieldsSchema = z.object({
  jobId: z.string().trim().min(1, "Please select a valid role").max(120),
  name: z.string().trim().min(1, "Full name is required").max(120),
  email: z.string().trim().email("Valid email is required").max(254),
  phone: z.string().trim().min(1, "Phone number is required").max(40),
  currentCity: z.string().trim().min(1, "Current city is required").max(120),
  /** Optional portfolio / LinkedIn URL */
  resume: optionalPortfolioUrl,
  cvFileName: z.string().trim().max(255).optional(),
  message: z.string().trim().max(5000).optional(),
  recaptchaToken: z.string().optional(),
  /** Honeypot — must be empty */
  website: z.string().optional(),
});

export const careerApplicationFormSchema = careerApplicationFieldsSchema.extend({
  /** Stored CV reference. New files use private/career-cvs/. Legacy files use /uploads/career-cvs/. */
  cvUrl: z
    .string()
    .trim()
    .min(1, "Please upload your CV")
    .max(500)
    .refine(isCareerCvPublicUrl, "Invalid CV upload"),
});

export type CareerApplicationFieldsInput = z.infer<typeof careerApplicationFieldsSchema>;
export type CareerApplicationFormInput = z.infer<typeof careerApplicationFormSchema>;
