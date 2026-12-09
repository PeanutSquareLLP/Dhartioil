# @peanutsquare/plugin-security

Wordfence-style request firewall for ps-cms sites. Pure TypeScript, no dependencies, no site-specific code.

- IP allowlist / blocklist (single IPs or CIDR, IPv4 and IPv6)
- Country block or allow-only mode (host supplies the country; ps-cms uses the free bundled `geoip-lite` database, no API key)
- Per-IP rate limits per path prefix (longest prefix wins, `*` fallback)
- Optional known-bad scanner user-agent blocking (search engines are not affected)
- Security header toggles (HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy)
- Monitor mode (log only) and enforce mode

## Safe defaults

Off by default. When enabled it starts in **monitor** mode, so nothing is blocked until an admin switches to enforce.
`/admin`, `/api/admin`, `/api/auth` and `/login` are protected paths: country, bot and rate rules never apply there. Only an explicit IP blocklist entry blocks them, and the allowlist always wins.
Emergency kill switch: set `SECURITY_PLUGIN_DISABLED=1` in the server env and restart.

## Usage

```ts
import { evaluateRequest, parseSecuritySettings } from "@peanutsquare/plugin-security/server";
const decision = evaluateRequest({ ip, path, method, userAgent, country }, parseSecuritySettings(saved));
```
