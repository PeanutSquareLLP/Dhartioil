import type { RecaptchaSettingsPublic } from "./settings";
import { isInvalidKeyError, verifyRecaptchaToken } from "./verify";
import { getRecaptchaSettingsWithSecret, isRecaptchaConfigured } from "./settings";

export type RecaptchaAdminStatus = "disabled" | "connected" | "invalid_key" | "not_configured";

export function deriveRecaptchaStatus(settings: RecaptchaSettingsPublic | null): RecaptchaAdminStatus {
  if (!settings?.enabled) return "disabled";
  if (!settings.siteKey?.trim() || !settings.hasSecretKey) return "not_configured";
  return "not_configured";
}

export async function resolveRecaptchaStatusWithTest(
  testToken?: string | null,
): Promise<{ status: RecaptchaAdminStatus; message?: string }> {
  const settings = await getRecaptchaSettingsWithSecret();
  if (!settings?.enabled) {
    return { status: "disabled" };
  }

  if (!isRecaptchaConfigured(settings)) {
    return { status: "not_configured", message: "Site key and secret key are required when enabled." };
  }

  if (!testToken?.trim()) {
    return { status: "not_configured", message: "Run a test verification to confirm keys." };
  }

  const result = await verifyRecaptchaToken({ token: testToken.trim() });
  if (result.ok) {
    return { status: "connected" };
  }

  if (isInvalidKeyError(result.errorCodes)) {
    return { status: "invalid_key", message: result.message };
  }

  return { status: "invalid_key", message: result.message };
}

export function statusLabel(status: RecaptchaAdminStatus): string {
  switch (status) {
    case "disabled":
      return "Disabled";
    case "connected":
      return "Connected";
    case "invalid_key":
      return "Invalid Key";
    case "not_configured":
      return "Not Configured";
    default:
      return status;
  }
}
