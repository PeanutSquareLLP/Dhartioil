/**
 * User-agent substrings of common vulnerability scanners and abusive tools.
 * Search engine and social preview bots are NOT listed, so SEO is unaffected.
 */
export const KNOWN_BAD_USER_AGENTS = [
  "sqlmap",
  "nikto",
  "nmap",
  "masscan",
  "zgrab",
  "nuclei",
  "wpscan",
  "acunetix",
  "netsparker",
  "dirbuster",
  "gobuster",
  "feroxbuster",
  "ffuf",
  "hydra",
  "jaeles",
  "openvas",
  "whatweb",
  "httrack",
  "petalbot",
  "mj12bot",
  "dotbot",
  "blexbot",
];

export function matchBadUserAgent(ua: string, extra: string[]): string | null {
  const s = ua.toLowerCase();
  for (const needle of [...KNOWN_BAD_USER_AGENTS, ...extra.map((e) => e.toLowerCase())]) {
    if (needle && s.includes(needle)) return needle;
  }
  return null;
}
