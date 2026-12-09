import type { VerifyRecaptchaOptions, VerifyRecaptchaResult } from "./types";

export { isInvalidKeyError, statusLabel, versionLabel } from "./utils";

const SITEVERIFY_URL = "https://www.google.com/recaptcha/api/siteverify";

type SiteverifyResponse = {
  success: boolean;
  score?: number;
  action?: string;
  challenge_ts?: string;
  hostname?: string;
  "error-codes"?: string[];
};

/**
 * Verifies a Google reCAPTCHA v2 or v3 token directly against Google's siteverify API.
 */
export async function verifyRecaptchaTokenWithSecret(
  options: VerifyRecaptchaOptions,
): Promise<VerifyRecaptchaResult> {
  const secret = options.secret?.trim();
  if (!secret) {
    return { ok: false, errorCodes: ["missing-secret"], message: "reCAPTCHA secret key is not configured" };
  }

  const token = options.token?.trim();
  if (!token) {
    return { ok: false, errorCodes: ["missing-input-response"], message: "Missing reCAPTCHA token" };
  }

  const body = new URLSearchParams({
    secret,
    response: token,
  });
  if (options.remoteIp?.trim()) {
    body.set("remoteip", options.remoteIp.trim());
  }

  let json: SiteverifyResponse;
  try {
    const res = await fetch(SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
    json = (await res.json()) as SiteverifyResponse;
  } catch (err) {
    console.error("[@peanutsquare/plugin-recaptcha] siteverify request failed", err);
    return { ok: false, errorCodes: ["network-error"], message: "reCAPTCHA verification service unavailable" };
  }

  const errorCodes = json["error-codes"] ?? [];

  if (!json.success) {
    return {
      ok: false,
      errorCodes,
      message: "reCAPTCHA verification failed",
    };
  }

  if (options.version === "V3") {
    const score = json.score ?? 0;
    const minScore = options.minScore ?? 0.5;
    if (score < minScore) {
      console.warn("[@peanutsquare/plugin-recaptcha] v3 score below threshold", { score, minScore });
      return {
        ok: false,
        errorCodes: ["low-score"],
        message: "We could not verify this submission. Please try again.",
      };
    }
    return { ok: true, score };
  }

  return { ok: true };
}

