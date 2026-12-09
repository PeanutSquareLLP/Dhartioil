export type RecaptchaVersion = "V2" | "V3";

export type RecaptchaPublicConfig = {
  enabled: boolean;
  version: RecaptchaVersion;
  siteKey: string | null;
};

export type RecaptchaSettingsPublic = {
  id: string;
  enabled: boolean;
  version: RecaptchaVersion;
  siteKey: string | null;
  v3MinScore: number;
  hasSecretKey: boolean;
  updatedAt: Date;
};

export type VerifyRecaptchaResult =
  | { ok: true; score?: number }
  | { ok: false; errorCodes: string[]; message: string };

export type VerifyRecaptchaOptions = {
  token: string;
  secret: string;
  version?: RecaptchaVersion;
  minScore?: number;
  remoteIp?: string | null;
};

export type RecaptchaAdminStatus = "disabled" | "connected" | "invalid_key" | "not_configured";
