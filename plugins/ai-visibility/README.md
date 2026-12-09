# @peanutsquare/plugin-ai-visibility

Daily AI search visibility checks, shown in **Admin → Site insights → AI visibility**.

Every morning the plugin asks each buyer prompt (e.g. "best CRM for tile dealers in India") on:

| Engine | API | Env var |
| --- | --- | --- |
| ChatGPT | OpenAI Responses API + web search | `OPENAI_API_KEY` (model: `AI_VIS_OPENAI_MODEL`, default `gpt-5-mini`) |
| Gemini | Gemini API + Google Search grounding | `GEMINI_API_KEY` (model: `AI_VIS_GEMINI_MODEL`, default `gemini-2.5-flash`) |
| Perplexity | Sonar API | `PERPLEXITY_API_KEY` (model: `AI_VIS_PERPLEXITY_MODEL`, default `sonar`) |
| Claude | Anthropic Messages API + web search | `ANTHROPIC_API_KEY` (model: `AI_VIS_CLAUDE_MODEL`, default `claude-opus-5-5`) |
| Google AI Overviews | SerpApi (google.co.in) | `SERPAPI_API_KEY` |

For each answer it stores which brands are named and in what order, our rank (or missing), and which sites were cited.
The dashboard shows prompt ranking, citation overview, competitor share of voice, run history and a ranked fix list.

Answers from APIs are close to, but not identical with, what a signed-in person sees in the consumer apps
(personalisation, location, model version). Treat the numbers as a trend, not an exact copy of one person's screen.

## Setup

1. `bun run db:deploy` (creates `ai_prompts`, `ai_runs`, `ai_answers`).
2. Add the API keys you want to the server `.env`, plus `CRON_SECRET`. Restart (`pm2 restart ecosystem.config.cjs --update-env`).
3. Open **Admin → Site insights → AI visibility → Prompts & settings**, review the starter prompts and competitors, and save.
4. Press **Run now** for a baseline.
5. Schedule the daily run (06:00 IST) in the server crontab:

```
30 0 * * * curl -fsS -X POST -H "x-cron-secret: $CRON_SECRET" https://sas.peanutsquare.com/api/cron/ai-visibility
```

The endpoint returns 202 immediately and the run continues in the background. Running it twice on the same day replaces that day's answers.

## Cost control

Calls per run = active prompts (capped by "Max prompts per run") × active engines. Switch engines off in settings or remove their key to skip them.

## Dev

`INSIGHTS_FIXTURE=1` (non-production only) shows example data.
