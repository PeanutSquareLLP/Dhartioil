/**
 * Build guard (runs in prebuild): renders every industry and city content file through the same
 * parser the pages use, and fails the build if any internal header text (meta_title, status:, ...),
 * [need:] note or banned name would appear on the page. Also checks CRLF/BOM variants of each file.
 */
import fs from "node:fs";
import path from "node:path";
import { FORBIDDEN_RENDERED, parseIndustryMarkdown } from "../lib/industry-content";
import { markdownBlocksToHtml } from "../lib/industry-content";

let failures = 0;
for (const collection of ["industries", "cities", "guides"]) {
  const dir = path.join(process.cwd(), "content", collection);
  if (!fs.existsSync(dir)) continue;
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".md"))) {
    const src = fs.readFileSync(path.join(dir, file), "utf8");
    for (const [variant, text] of [
      ["as-is", src],
      ["crlf", src.replace(/\r?\n/g, "\r\n")],
      ["bom", `\uFEFF${src}`],
    ] as const) {
      try {
        const page = parseIndustryMarkdown(file.replace(/\.md$/, ""), text);
        const html = [page.h1, page.introHtml, page.demoIntroHtml, page.footerNoteHtml, ...page.sections.map((s) => s.heading + s.html), ...page.faqs.map((f) => f.question + f.answer)].join("\n");
        const hit = FORBIDDEN_RENDERED.find((re) => re.test(html));
        if (hit) throw new Error(`renders forbidden text ${hit}`);
        if (/^-{3,}|^\+{3,}/m.test(html.replace(/<[^>]+>/g, "\n"))) throw new Error("renders a header fence");
      } catch (err) {
        failures++;
        console.error(`[check-industry-content] ${collection}/${file} (${variant}): ${(err as Error).message}`);
      }
    }
  }
}
void markdownBlocksToHtml;
if (failures) {
  console.error(`[check-industry-content] ${failures} problem(s); failing the build.`);
  process.exit(1);
}
console.log("[check-industry-content] OK");
