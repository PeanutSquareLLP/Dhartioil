import { getRecaptchaSettingsWithSecret, isRecaptchaConfigured } from "@/lib/recaptcha/settings";
import { verifyRecaptchaToken } from "@/lib/recaptcha/verify";

/**
 * Same reCAPTCHA rule as the contact form: when reCAPTCHA is configured in admin,
 * a valid token is required; when it is not configured, the form works without it.
 */
export async function verifyFormRecaptcha(
  token: string | undefined,
  ipAddress: string | null,
): Promise<boolean> {
  const recaptcha = await getRecaptchaSettingsWithSecret();
  if (!isRecaptchaConfigured(recaptcha)) return true;
  const value = token?.trim();
  if (!value) return false;
  const verified = await verifyRecaptchaToken({ token: value, remoteIp: ipAddress });
  return verified.ok;
}
