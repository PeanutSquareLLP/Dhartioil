import type { RecaptchaVersion } from "@repo/db";
import {
  isInvalidKeyError,
  versionLabel,
  verifyRecaptchaTokenWithSecret,
} from "@peanutsquare/plugin-recaptcha/server";
import type { VerifyRecaptchaResult } from "@peanutsquare/plugin-recaptcha/types";

import { getRecaptchaSettingsWithSecret } from "./settings";

export type { VerifyRecaptchaResult };
export { isInvalidKeyError, versionLabel };

export async function verifyRecaptchaToken(options: {
  token: string;
  remoteIp?: string | null;
}): Promise<VerifyRecaptchaResult> {
  const settings = await getRecaptchaSettingsWithSecret();
  if (!settings?.enabled) {
    return { ok: true };
  }

  const secret = settings.secretPlain?.trim();
  if (!secret) {
    return { ok: false, errorCodes: ["missing-secret"], message: "reCAPTCHA secret key is not configured" };
  }

  return verifyRecaptchaTokenWithSecret({
    token: options.token,
    secret,
    version: settings.version as RecaptchaVersion,
    minScore: settings.v3MinScore,
    remoteIp: options.remoteIp,
  });
}
