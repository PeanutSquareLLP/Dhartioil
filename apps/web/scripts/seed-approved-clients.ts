/**
 * Upserts the six customers Nishant approved for the public /clients page.
 * NEVER add customer emails or phone numbers here.
 *
 * Dry run (default):   bun scripts/seed-approved-clients.ts
 * Write as DRAFT:      bun scripts/seed-approved-clients.ts --apply
 * Write as PUBLISHED:  bun scripts/seed-approved-clients.ts --apply --publish
 * Existing rows (matched by slug) only get missing fields filled; status is never downgraded.
 */
import { prisma } from "@repo/db";

type Approved = { name: string; slug: string; website?: string; location: string; summary: string };

const APPROVED: Approved[] = [
  { name: "canevibe", slug: "canevibe", location: "India", summary: "SAS customer." },
  { name: "Smart Lion", slug: "smart-lion", location: "India", summary: "SAS customer." },
  { name: "Pious Computer", slug: "pious-computer", location: "Ahmedabad, Gujarat", summary: "Computer and laptop repair business using SAS." },
  { name: "Aatrey Solutions", slug: "aatrey-solutions", location: "Gandhinagar, Gujarat", summary: "SAS customer in Gandhinagar." },
  { name: "Shreeji Trading", slug: "shreeji-trading", location: "Ahmedabad, Gujarat", summary: "Custom T-shirt printing business in Ahmedabad using SAS." },
  { name: "Renite Vitrified", slug: "renite-vitrified", website: "https://renitevitrified.com/", location: "Morbi, Gujarat", summary: "Vitrified tile maker in Morbi using SAS CRM and automation." },
];

const apply = process.argv.includes("--apply");
const publish = process.argv.includes("--publish");

async function main() {
  for (const c of APPROVED) {
    if (/@/.test(JSON.stringify(c))) throw new Error(`Refusing: ${c.name} contains an email-like value`);
    const existing = await prisma.client.findUnique({ where: { slug: c.slug } });
    const ai = { location: c.location, summary: c.summary };
    if (!apply) {
      console.log(`[dry-run] ${existing ? "update" : "create"} ${c.slug} (${publish ? "PUBLISHED" : "DRAFT"})`);
      continue;
    }
    if (existing) {
      await prisma.client.update({
        where: { slug: c.slug },
        data: {
          website: existing.website ?? c.website ?? null,
          ai: (existing.ai as object | null) ?? ai,
          ...(publish ? { status: "PUBLISHED" } : {}),
        },
      });
      console.log(`updated ${c.slug}`);
    } else {
      await prisma.client.create({
        data: { name: c.name, slug: c.slug, website: c.website ?? null, ai, status: publish ? "PUBLISHED" : "DRAFT" },
      });
      console.log(`created ${c.slug}`);
    }
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
