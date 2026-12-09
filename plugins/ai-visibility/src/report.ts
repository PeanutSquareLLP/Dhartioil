import { ENGINE_DEFS, missingEngineEnv, type VisibilitySettings } from "./config";
import { ENGINE_IDS, type AnswerRow, type EngineId, type EngineStatus, type FixItem, type PromptRankRow, type RunSummary, type VisibilityReport } from "./types";

export type ReportInput = {
  rows: AnswerRow[];
  prevRows: AnswerRow[];
  window: { start: string; end: string };
  settings: VisibilitySettings;
  runs: RunSummary[];
  env?: Record<string, string | undefined>;
  fixture?: boolean;
};

export function dayList(start: string, end: string): string[] {
  const out: string[] = [];
  const d = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`);
  while (d <= last && out.length < 400) {
    out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

const avg = (xs: number[]): number | null => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const share = (rows: AnswerRow[]): number => (rows.length ? rows.filter((r) => r.mentioned).length / rows.length : 0);

export function engineStatuses(settings: VisibilitySettings, env: Record<string, string | undefined> = process.env): EngineStatus[] {
  return ENGINE_IDS.map((id) => {
    const missing = missingEngineEnv(id, env);
    return { id, label: ENGINE_DEFS[id].label, enabled: settings.engines.includes(id), configured: missing.length === 0, missing };
  });
}

function promptRows(ok: AnswerRow[]): PromptRankRow[] {
  const byPrompt = new Map<string, AnswerRow[]>();
  for (const r of ok) byPrompt.set(r.promptId, [...(byPrompt.get(r.promptId) ?? []), r]);
  return [...byPrompt.values()].map((rs) => {
    const first = rs[0]!;
    const ranks: PromptRankRow["ranks"] = {};
    for (const engine of ENGINE_IDS) {
      const latest = rs.filter((r) => r.engine === engine).sort((a, b) => b.runDate.localeCompare(a.runDate))[0];
      if (latest) ranks[engine] = latest.ourRank;
    }
    const leaders = new Map<string, number>();
    for (const r of rs) {
      const top = r.brands.find((b) => b.rank === 1);
      if (top) leaders.set(top.name, (leaders.get(top.name) ?? 0) + 1);
    }
    const leader = [...leaders.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    return { promptId: first.promptId, prompt: first.prompt, topic: first.topic, ranks, visibility: share(rs), leader };
  });
}

function competitorRows(ok: AnswerRow[], brandName: string): VisibilityReport["competitors"] {
  const agg = new Map<string, { name: string; isUs: boolean; mentions: number; firstPlace: number; ranks: number[] }>();
  for (const r of ok) {
    for (const b of r.brands) {
      const key = b.name.toLowerCase();
      const cur = agg.get(key) ?? { name: b.name, isUs: b.isUs, mentions: 0, firstPlace: 0, ranks: [] };
      cur.mentions++;
      if (b.rank === 1) cur.firstPlace++;
      cur.ranks.push(b.rank);
      agg.set(key, cur);
    }
  }
  if (![...agg.values()].some((a) => a.isUs)) agg.set(brandName.toLowerCase(), { name: brandName, isUs: true, mentions: 0, firstPlace: 0, ranks: [] });
  return [...agg.values()]
    .map((a) => ({ name: a.name, isUs: a.isUs, mentions: a.mentions, share: ok.length ? a.mentions / ok.length : 0, firstPlace: a.firstPlace, avgRank: avg(a.ranks) }))
    .sort((a, b) => b.mentions - a.mentions || b.firstPlace - a.firstPlace)
    .slice(0, 25);
}

function domainRows(ok: AnswerRow[]): VisibilityReport["domains"] {
  const agg = new Map<string, { count: number; isOurs: boolean; prompts: Set<string> }>();
  for (const r of ok) {
    for (const c of r.citations) {
      const cur = agg.get(c.domain) ?? { count: 0, isOurs: c.isOurs, prompts: new Set<string>() };
      cur.count++;
      cur.prompts.add(r.promptId);
      agg.set(c.domain, cur);
    }
  }
  return [...agg.entries()]
    .map(([domain, a]) => ({ domain, count: a.count, isOurs: a.isOurs, prompts: a.prompts.size }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 30);
}

type FixContext = {
  ok: AnswerRow[];
  prompts: PromptRankRow[];
  competitors: VisibilityReport["competitors"];
  domains: VisibilityReport["domains"];
  perEngine: VisibilityReport["perEngine"];
  engines: EngineStatus[];
  settings: VisibilitySettings;
  runs: RunSummary[];
};

export function buildFixes(c: FixContext): FixItem[] {
  const fixes: FixItem[] = [];
  const unconfigured = c.engines.filter((e) => e.enabled && !e.configured);
  if (unconfigured.length)
    fixes.push({
      severity: "medium",
      area: "engine",
      title: `Connect ${unconfigured.map((e) => e.label).join(", ")}`,
      text: "These engines are switched on but their API keys aren't set, so they're skipped in the daily run.",
      items: unconfigured.map((e) => `${e.label}: set ${e.missing.join(", ")}`),
    });

  if (!c.ok.length) {
    fixes.push({
      severity: "high",
      area: "site",
      title: c.runs.length ? "No answers in this period" : "Run the first check",
      text: c.runs.length ? "Pick a longer date range or check the run log for errors." : "Press Run now to record a baseline. After that the check runs every morning.",
    });
    return fixes;
  }

  const missing = c.prompts.filter((p) => p.visibility === 0);
  if (missing.length)
    fixes.push({
      severity: "high",
      area: "prompt",
      title: `Not named in any answer for ${missing.length} of ${c.prompts.length} prompts`,
      text: "Write or improve a page that answers each question directly in its first 2-3 sentences, names Peanut Square SAS, and has FAQ schema. Then get it cited by the sources below.",
      items: missing.slice(0, 12).map((p) => `${p.prompt}${p.leader ? ` (now led by ${p.leader})` : ""}`),
    });

  const low = c.prompts.filter((p) => p.visibility > 0 && Object.values(p.ranks).some((r) => typeof r === "number" && r > 3));
  if (low.length)
    fixes.push({
      severity: "medium",
      area: "prompt",
      title: `Named but below #3 for ${low.length} prompts`,
      text: "AI already knows us for these. Add comparison tables, proof (case studies, numbers, reviews) and clear 'best for ceramic and tile businesses' positioning to move up.",
      items: low.slice(0, 10).map((p) => p.prompt),
    });

  const us = c.competitors.find((x) => x.isUs);
  const rival = c.competitors.filter((x) => !x.isUs).sort((a, b) => b.firstPlace - a.firstPlace)[0];
  if (rival && rival.firstPlace > (us?.firstPlace ?? 0))
    fixes.push({
      severity: rival.firstPlace >= 5 ? "high" : "medium",
      area: "competitor",
      title: `${rival.name} is ranked #1 in ${rival.firstPlace} answers`,
      text: `We're #1 in ${us?.firstPlace ?? 0}. Publish an honest "${c.settings.brandName} vs ${rival.name} for tile and ceramic businesses" page and get it listed on the comparison sites AI cites.`,
    });

  const sources = c.domains.filter((d) => !d.isOurs && d.count >= 2).slice(0, 10);
  if (sources.length)
    fixes.push({
      severity: "high",
      area: "source",
      title: "Get listed or mentioned on the sources AI trusts",
      text: "These sites are cited most for our prompts. A listing, review, article or answer on each one is the fastest way into AI answers.",
      items: sources.map((d) => `${d.domain}: cited ${d.count}× across ${d.prompts} prompts`),
    });

  const ours = c.domains.find((d) => d.isOurs);
  if (!ours)
    fixes.push({
      severity: "high",
      area: "site",
      title: `AI never cites ${c.settings.brandDomain} in this period`,
      text: "Make pages easy to quote: answer-first paragraphs, FAQ and SoftwareApplication schema, clear headings per question, and an up-to-date llms.txt.",
    });

  const silent = c.perEngine.filter((e) => e.answers >= 5 && e.visibility === 0);
  if (silent.length && silent.length < c.perEngine.length)
    fixes.push({
      severity: "medium",
      area: "engine",
      title: `Never named on ${silent.map((e) => e.label).join(", ")}`,
      text: "Other engines name us, so content exists. These engines lean on different sources (Gemini/AI Overviews: Google index and YouTube; Perplexity: Reddit and review sites; ChatGPT: Bing index).",
    });

  const byTopic = new Map<string, PromptRankRow[]>();
  for (const p of c.prompts) byTopic.set(p.topic, [...(byTopic.get(p.topic) ?? []), p]);
  const weakTopics = [...byTopic.entries()]
    .map(([topic, ps]) => ({ topic, vis: ps.reduce((a, p) => a + p.visibility, 0) / ps.length, n: ps.length }))
    .filter((t) => t.n >= 2 && t.vis < 0.2)
    .sort((a, b) => a.vis - b.vis);
  if (weakTopics.length)
    fixes.push({
      severity: "low",
      area: "prompt",
      title: "Weakest topics",
      text: "Plan a pillar page or guide for each of these topics.",
      items: weakTopics.slice(0, 6).map((t) => `${t.topic}: named in ${Math.round(t.vis * 100)}% of answers`),
    });

  const order = { high: 0, medium: 1, low: 2 } as const;
  return fixes.sort((a, b) => order[a.severity] - order[b.severity]);
}

export function buildVisibilityReport(input: ReportInput): VisibilityReport {
  const env = input.env ?? process.env;
  const ok = input.rows.filter((r) => r.status === "ok");
  const prevOk = input.prevRows.filter((r) => r.status === "ok");
  const engines = engineStatuses(input.settings, env);

  const days = dayList(input.window.start, input.window.end);
  const series = days.map((d) => {
    const dayRows = ok.filter((r) => r.runDate === d);
    return dayRows.length ? Math.round(share(dayRows) * 1000) / 10 : 0;
  });

  const perEngine = ENGINE_IDS.map((engine: EngineId) => {
    const rs = ok.filter((r) => r.engine === engine);
    return {
      engine,
      label: ENGINE_DEFS[engine].label,
      answers: rs.length,
      visibility: share(rs),
      avgRank: avg(rs.flatMap((r) => (r.ourRank ? [r.ourRank] : []))),
      firstPlace: rs.filter((r) => r.ourRank === 1).length,
    };
  }).filter((e) => e.answers > 0 || engines.find((x) => x.id === e.engine)?.enabled);

  const prompts = promptRows(ok).sort((a, b) => a.visibility - b.visibility || a.prompt.localeCompare(b.prompt));
  const competitors = competitorRows(ok, input.settings.brandName);
  const domains = domainRows(ok);

  return {
    window: input.window,
    brandName: input.settings.brandName,
    engines,
    totals: {
      answers: ok.length,
      visibility: share(ok),
      prevVisibility: share(prevOk),
      avgRank: avg(ok.flatMap((r) => (r.ourRank ? [r.ourRank] : []))),
      firstPlace: ok.filter((r) => r.ourRank === 1).length,
      citedShare: ok.length ? ok.filter((r) => r.ourCited).length / ok.length : 0,
      series,
    },
    perEngine,
    prompts,
    competitors,
    domains,
    fixes: buildFixes({ ok, prompts, competitors, domains, perEngine, engines, settings: input.settings, runs: input.runs }),
    lastRun: input.runs[0] ?? null,
    runs: input.runs,
    fixture: !!input.fixture,
  };
}
