/** Minimal IPv4 / IPv6 parsing and CIDR matching with no dependencies. */

function v4ToBig(ip: string): bigint | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let n = 0n;
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null;
    const v = Number(p);
    if (v > 255) return null;
    n = (n << 8n) | BigInt(v);
  }
  return n;
}

function v6ToBig(ip: string): bigint | null {
  let s = ip.toLowerCase();
  const zone = s.indexOf("%");
  if (zone >= 0) s = s.slice(0, zone);
  const lastColon = s.lastIndexOf(":");
  if (s.includes(".") && lastColon >= 0) {
    const v4 = v4ToBig(s.slice(lastColon + 1));
    if (v4 === null) return null;
    s = `${s.slice(0, lastColon + 1)}${((v4 >> 16n) & 0xffffn).toString(16)}:${(v4 & 0xffffn).toString(16)}`;
  }
  const halves = s.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  let groups: string[];
  if (halves.length === 2) {
    const missing = 8 - head.length - tail.length;
    if (missing < 1) return null;
    groups = [...head, ...Array<string>(missing).fill("0"), ...tail];
  } else {
    groups = head;
  }
  if (groups.length !== 8) return null;
  let n = 0n;
  for (const g of groups) {
    if (!/^[0-9a-f]{1,4}$/.test(g)) return null;
    n = (n << 16n) | BigInt(parseInt(g, 16));
  }
  return n;
}

export type ParsedIp = { v: 4 | 6; n: bigint };

export function parseIp(raw: string): ParsedIp | null {
  const ip = raw.trim().replace(/^\[|\]$/g, "");
  const v4 = v4ToBig(ip);
  if (v4 !== null) return { v: 4, n: v4 };
  const v6 = v6ToBig(ip);
  if (v6 === null) return null;
  // Treat IPv4-mapped IPv6 (::ffff:a.b.c.d) as IPv4.
  if (v6 >> 32n === 0xffffn) return { v: 4, n: v6 & 0xffffffffn };
  return { v: 6, n: v6 };
}

export type Cidr = { v: 4 | 6; base: bigint; bits: number };

export function parseCidr(raw: string): Cidr | null {
  const [addr, bitsRaw] = raw.trim().split("/");
  if (!addr) return null;
  const ip = parseIp(addr);
  if (!ip) return null;
  const max = ip.v === 4 ? 32 : 128;
  const bits = bitsRaw === undefined ? max : Number(bitsRaw);
  if (!Number.isInteger(bits) || bits < 0 || bits > max) return null;
  const shift = BigInt(max - bits);
  return { v: ip.v, base: (ip.n >> shift) << shift, bits };
}

export function compileIpList(entries: string[]): Cidr[] {
  return entries.map(parseCidr).filter((c): c is Cidr => c !== null);
}

export function ipInList(ip: ParsedIp, list: Cidr[]): boolean {
  for (const c of list) {
    if (c.v !== ip.v) continue;
    const max = ip.v === 4 ? 32 : 128;
    const shift = BigInt(max - c.bits);
    if ((ip.n >> shift) << shift === c.base) return true;
  }
  return false;
}

export function isValidIpOrCidr(entry: string): boolean {
  return parseCidr(entry) !== null;
}
