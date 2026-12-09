import { z } from "zod";

export const optionalPortfolioUrl = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().trim().url("Enter a valid portfolio or LinkedIn URL").max(500).optional(),
);

export const isValidCvUrl = (url: string): boolean => {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  return (
    (trimmed.startsWith("/uploads/") || trimmed.startsWith("http://") || trimmed.startsWith("https://")) &&
    !trimmed.includes("..")
  );
};

/** Fields from the job application form */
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
  /** Stored path after CV upload */
  cvUrl: z
    .string()
    .trim()
    .min(1, "Please upload your CV")
    .max(500)
    .refine(isValidCvUrl, "Invalid CV upload"),
});

export type CareerApplicationFieldsInput = z.infer<typeof careerApplicationFieldsSchema>;
export type CareerApplicationFormInput = z.infer<typeof careerApplicationFormSchema>;

/** Job post creation and edit schemas */
export const jobPostSlugSchema = z
  .string()
  .min(1)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/i, "Use a URL-safe slug");

export const jobPostBaseSchema = z.object({
  title: z.string().min(1, "Title is required"),
  slug: jobPostSlugSchema,
  department: z.string().min(1, "Department is required"),
  location: z.string().min(1, "Location is required"),
  type: z.string().min(1, "Job type is required"),
  experience: z.string().min(1, "Experience is required"),
  description: z.string().min(1, "Description is required"),
  requirements: z.array(z.string().min(1)).default([]),
  sortOrder: z.number().int().default(0),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).default("PUBLISHED"),
});

export const jobPostCreateSchema = jobPostBaseSchema;
export const jobPostFormSchema = jobPostBaseSchema.extend({ id: z.string().optional() });
export const jobPostUpdateSchema = z.object({ id: z.string().min(1) }).and(jobPostBaseSchema.partial());

export type JobPostCreateInput = z.infer<typeof jobPostCreateSchema>;
export type JobPostFormValues = z.infer<typeof jobPostFormSchema>;
