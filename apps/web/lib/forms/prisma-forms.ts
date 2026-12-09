import { prisma } from "@repo/db";

/** Prisma error code when a table does not exist (migration not applied). */
export const PRISMA_TABLE_MISSING = "P2021";

export function isPrismaTableMissingError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    String((err as { code: unknown }).code) === PRISMA_TABLE_MISSING
  );
}

export function isSmtpPrismaReady(): boolean {
  const client = prisma as unknown as { smtpSettings?: { findUnique: unknown } };
  return Boolean(client.smtpSettings?.findUnique);
}

export function isFormSubmissionPrismaReady(): boolean {
  const client = prisma as unknown as { formSubmission?: { findMany: unknown } };
  return Boolean(client.formSubmission?.findMany);
}

export function isRecaptchaPrismaReady(): boolean {
  const client = prisma as unknown as { recaptchaSettings?: { findUnique: unknown } };
  return Boolean(client.recaptchaSettings?.findUnique);
}

export function isFormConfirmationEmailTemplatePrismaReady(): boolean {
  const client = prisma as unknown as { formConfirmationEmailTemplate?: { findUnique: unknown } };
  return Boolean(client.formConfirmationEmailTemplate?.findUnique);
}

/** @deprecated Use feature-specific helpers instead */
export function isFormPrismaReady(): boolean {
  return isSmtpPrismaReady() && isFormSubmissionPrismaReady() && isRecaptchaPrismaReady();
}

export function getFormFeatureErrorMessage(err: unknown): string {
  if (isPrismaTableMissingError(err)) {
    return "Database tables are missing. Run: npm run db:deploy (from the repo root).";
  }
  if (!isFormPrismaReady()) {
    return "Prisma client is out of date. Run: npm run db:generate — then restart the dev server.";
  }
  if (err instanceof Error) return err.message;
  return "An unexpected database error occurred.";
}
