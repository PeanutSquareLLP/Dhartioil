import { activeTheme } from "@/modules/themes/registry";

export const revalidate = 3600;

/** llms.txt body comes from the active site theme (modules/themes/<theme>/seo/llms.ts). */
export async function GET(): Promise<Response> {
  return new Response(await activeTheme.llmsTxt(), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
