import { parseSchemaDocument } from "@repo/seo-workbench";

export type AdminPostsListQuery = {
  sort?: string;
  category?: string;
  tag?: string;
  author?: string;
};

export function siteHostFromEnv(): string | undefined {
  const b =
    (typeof process !== "undefined" && process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "")) ||
    (typeof process !== "undefined" && process.env.AUTH_URL?.replace(/\/$/, "")) ||
    "";
  if (!b) return undefined;
  try {
    return new URL(b.startsWith("http") ? b : `https://${b}`).hostname;
  } catch {
    return undefined;
  }
}

/** e.g. `2026/05/08 at 6:18 am` */
export function formatWpStyleDateTime(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const h24 = d.getHours();
  const am = h24 < 12;
  const h12 = h24 % 12 || 12;
  const min = String(d.getMinutes()).padStart(2, "0");
  const suf = am ? "am" : "pm";
  return `${y}/${m}/${day} at ${h12}:${min} ${suf}`;
}

export function buildListQs(base: AdminPostsListQuery, patch: Partial<AdminPostsListQuery>): string {
  const merged: AdminPostsListQuery = { ...base };
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined || v === "") {
      delete (merged as Record<string, unknown>)[k];
    } else {
      (merged as Record<string, string>)[k] = v;
    }
  }
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(merged)) {
    if (typeof v === "string" && v.length > 0) u.set(k, v);
  }
  const s = u.toString();
  return s ? `?${s}` : "";
}

/** mailto:, tel:, and fragment-only links (WP-style third stat). */
export function countSpecialLinks(html: string): number {
  const re = /<a[^>]+href=["']([^"']+)["']/gi;
  let c = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const h = (m[1] ?? "").trim();
    if (/^(mailto:|tel:)/i.test(h) || h.startsWith("#")) c += 1;
  }
  return c;
}

export function schemaTypesSummary(schema: unknown): string {
  const doc = parseSchemaDocument(schema);
  const parts = (doc.graph ?? []).map((b) => {
    const d = b.data as Record<string, unknown> | undefined;
    const t = d?.["@type"];
    if (Array.isArray(t)) return t.filter(Boolean).join(" / ");
    if (typeof t === "string") return t;
    return b.label?.trim() || "Block";
  });
  return parts.length ? parts.join(", ") : "—";
}
