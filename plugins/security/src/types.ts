export type SecurityMode = "monitor" | "enforce";
export type CountryMode = "off" | "block" | "allow";

export type RateLimitRule = {
  /** Path prefix, e.g. "/api/forms". "*" matches every path. */
  path: string;
  /** Max requests per IP in the window. */
  max: number;
  windowSeconds: number;
};

export type SecuritySettings = {
  enabled: boolean;
  /** monitor = log only, enforce = block. */
  mode: SecurityMode;
  /** IPs or CIDRs that skip every rule. */
  allowIps: string[];
  /** IPs or CIDRs that are always blocked. */
  blockIps: string[];
  countryMode: CountryMode;
  /** ISO-3166 alpha-2 codes, upper case. */
  countries: string[];
  rateLimitEnabled: boolean;
  rateLimits: RateLimitRule[];
  blockBadBots: boolean;
  /** Extra user-agent substrings to block (case-insensitive). */
  extraBadUserAgents: string[];
  /** Path prefixes never blocked by country / bot / rate rules (admin login safety). */
  protectedPaths: string[];
  headers: {
    hsts: boolean;
    hstsMaxAge: number;
    frameOptions: "off" | "DENY" | "SAMEORIGIN";
    noSniff: boolean;
    referrerPolicy: string;
    permissionsPolicy: string;
    hidePoweredBy: boolean;
  };
  logRetention: number;
};

export type BlockReason = "ip_block" | "country" | "rate_limit" | "bad_bot";

export type RequestInfo = {
  ip: string | null;
  path: string;
  method: string;
  userAgent: string;
  country: string | null;
};

export type Decision =
  | { action: "allow"; matched?: undefined }
  | { action: "block" | "log"; reason: BlockReason; detail: string; retryAfter?: number };

export type BlockLogEntry = {
  at: string;
  ip: string;
  country: string | null;
  method: string;
  path: string;
  reason: BlockReason;
  detail: string;
  enforced: boolean;
  userAgent: string;
};
