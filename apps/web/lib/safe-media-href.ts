import { z } from "zod";

/** Absolute http(s) URL or safe root-relative path (e.g. `/uploads/...`). Empty string clears the field. */
export const safeMediaHrefSchema = z.string().superRefine((val, ctx) => {
  if (val === "") return;
  if (/^https?:\/\//i.test(val)) {
    const parsed = z.string().url().safeParse(val);
    if (!parsed.success) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Invalid URL" });
    }
    return;
  }
  if (!val.startsWith("/")) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Use a full URL or a path starting with / (e.g. /uploads/…)",
    });
    return;
  }
  if (val.startsWith("//")) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Protocol-relative URLs are not allowed" });
    return;
  }
  if (val.includes("..")) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Path cannot contain .." });
  }
});
