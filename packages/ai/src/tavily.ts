export type TavilySearchResult = {
  url: string;
  title: string;
  content: string;
};

type TavilyApiResponse = {
  results?: { url?: string; title?: string; content?: string }[];
};

/** Returns empty array when `TAVILY_API_KEY` is unset or the request fails. */
export async function tavilySearch(query: string, maxResults = 5): Promise<TavilySearchResult[]> {
  const key = process.env.TAVILY_API_KEY?.trim();
  if (!key || !query.trim()) return [];

  try {
    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: key,
        query: query.trim(),
        search_depth: "basic",
        max_results: Math.min(10, Math.max(1, maxResults)),
        include_answer: false,
      }),
    });
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      console.error("[tavilySearch]", res.status, t.slice(0, 400));
      return [];
    }
    const data = (await res.json()) as TavilyApiResponse;
    const raw = data.results ?? [];
    return raw
      .map((r) => ({
        url: String(r.url ?? "").trim(),
        title: String(r.title ?? "").trim(),
        content: String(r.content ?? "").trim().slice(0, 2000),
      }))
      .filter((r) => r.url.length > 0);
  } catch (e) {
    console.error("[tavilySearch]", e);
    return [];
  }
}
