/**
 * Pure, isomorphic helpers — safe to import from both client and server code.
 * Must never import Node built-ins, Prisma, or secrets.
 */
import type { RecaptchaAdminStatus, RecaptchaVersion } from "./types";

export function isInvalidKeyError(errorCodes: string[]): boolean {
  return errorCodes.some((c) =>
    ["invalid-input-secret", "invalid-keys", "invalid-site-key", "missing-input-secret"].includes(c),
  );
}

export function versionLabel(version: RecaptchaVersion): "v2" | "v3" {
  return version === "V2" ? "v2" : "v3";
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
