import { z } from "zod";
import { safeMediaHrefSchema } from "@/lib/safe-media-href";

const optionalTitle = z
  .string()
  .trim()
  .max(200, "Site title must be 200 characters or fewer");

const optionalTagline = z
  .string()
  .trim()
  .max(300, "Tagline must be 300 characters or fewer");

export const siteIdentityFormSchema = z.object({
  siteTitle: optionalTitle,
  tagline: optionalTagline,
  logoUrl: safeMediaHrefSchema,
  footerLogoUrl: safeMediaHrefSchema,
  faviconUrl: safeMediaHrefSchema,
});

export type SiteIdentityFormValues = z.infer<typeof siteIdentityFormSchema>;
