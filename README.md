# Dharti Industries — House of Bhumi

Scroll-driven 3D marketing storefront, editorial blog, and headless CMS for **Dharti Industries — House of Bhumi**, built as a Turborepo monorepo.

| Layer | Stack |
|-------|-------|
| App | Next.js 16 (App Router, Turbopack), React 19, TypeScript |
| 3D & Scroll | Three.js (bottle showcase), Lenis |
| Monorepo | Turborepo + Bun workspaces |
| Database | MySQL + Prisma (`packages/db`) |
| Auth | NextAuth v5 (JWT + credentials + RBAC, admin-only `/admin`) |
| AI | Blog runners, SMM agents (`packages/ai`) |

## Repository layout

```
apps/
  web/              Next.js site (`modules/themes/dharti`) + admin CMS (`/admin`)
packages/
  db/               Prisma schema, migrations, RBAC catalog, seed
  auth/             NextAuth config & login throttling
  ai/               LLM clients, blog runner, SMM helpers
  seo-workbench/    SEO / GEO / AEO scoring and JSON-LD utilities
  ui/               Shared UI components
plugins/            Modular CMS plugins (consent, marketing, insights, security, tawk, recaptcha, zernio, etc.)
```

## Prerequisites

- [Bun](https://bun.sh) 1.3+ (package manager for this repo)
- Node.js 18+
- MySQL 8+ (local or hosted)

## Local development

### 1. Clone and install

```sh
git clone <repo-url> dharti
cd dharti
bun install
```

`postinstall` runs `prisma generate` automatically.

### 2. Environment

Copy the example env and adjust values:

```sh
cp .env.example .env
```

> [!IMPORTANT]
> If you already have a `.env`, do **not** overwrite it. Compare with `.env.example` and add any missing keys.

Minimum for local dev:

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | MySQL connection string |
| `AUTH_SECRET` | Long random string for JWT sessions |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | First admin user (used by seed) |
| `NEXT_PUBLIC_APP_URL` | Public app URL (`http://localhost:3000` locally) |
| `SITE_THEME` | Active theme (`"dharti"`) |
| `CMS_ENABLED` | Set to `1` to use the admin, login, blog and CMS APIs. Off by default |

See [Environment variables](#environment-variables) below for LLM, cron, email, and form settings.

### 3. Database

**First-time setup** (empty database):

```sh
bun run db:deploy    # apply all migrations
bun run db:seed      # create RBAC roles, admin user + default category
```

**After pulling new migrations** (safe, no reset):

```sh
bun run db:deploy
bun run db:generate
```

**After editing `schema.prisma` yourself:**

```sh
# Stop the dev server first (releases Prisma file locks on Windows)
bun run db:migrate
bun run dev:web
```

Prisma will prompt before any destructive reset.

### 4. Run the dev server

```sh
bun run dev          # all apps
# or
bun run dev:web      # web app only
```

Open [http://localhost:3000](http://localhost:3000). Admin UI: [http://localhost:3000/admin](http://localhost:3000/admin) (log in with seeded admin credentials).

### 5. Other dev commands

```sh
bun run lint
bun run check-types
bun run test         # unit tests (Vitest)
bun run test:e2e     # Playwright (web app)
```

## Environment variables

The app reads `.env` from the **repo root** (also `.env.local` if present). Never commit secrets.

### Core

| Variable | Notes |
|----------|-------|
| `DATABASE_URL` | `mysql://user:pass@host:3306/dbname` |
| `AUTH_SECRET` | Keep stable across deploys so existing sessions stay valid |
| `AUTH_URL` | Canonical auth origin (`http://localhost:3000` locally) |
| `NEXT_PUBLIC_APP_URL` | Canonical public URL (SEO, sitemap, blog runners) |
| `SITE_URL` | Absolute links in outgoing emails; use `https://…` in production |
| `SITE_THEME` | Active theme under `apps/web/modules/themes/` (`dharti`) |
| `SITE_NAME` | Brand name used in titles and notification emails |

### LLM / blog runners

| Variable | Notes |
|----------|-------|
| `LLM_MOCK_MODE` | `"true"` in `.env.example` — mocks AI locally without API keys |
| `LLM_DEFAULT_PROVIDER` / `LLM_DEFAULT_MODEL` | Default text model when a runner does not override |
| Provider keys | `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `OPENROUTER_API_KEY`, `GEMINI_API_KEY`, etc. |

### Production-only (recommended)

| Variable | Notes |
|----------|-------|
| `CRON_SECRET` | Protects blog-runner and SMM job endpoints (`x-cron-secret` header) |
| `SETTINGS_ENCRYPTION_KEY` | 32-byte base64 key for SMTP / reCAPTCHA secrets in admin |
| `RESEND_API_KEY` / `RESEND_FROM` | Optional failure alerts for blog generation jobs |
| `CSP_ENFORCE` | Set `"1"` to enforce Content-Security-Policy (defaults to `Report-Only`) |

Generate an encryption key:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

## Content API (external blog connector)

External systems can create and update blog posts, upload media, set SEO fields, and manage categories/tags via a Bearer API-key authenticated REST API under `/api/v1`.

- **Admin:** create, revoke, and inspect keys + request logs (IP, path, status) at [/admin/api-keys](http://localhost:3000/admin/api-keys)

## Production deployment

### Overview

**Public site only (default):** no database is needed. Leave `CMS_ENABLED` unset: `/admin`, `/login`, `/blog` and the CMS APIs return 404. On Vercel, use the Next.js preset with Root Directory `apps/web`.

**With the CMS:** set `CMS_ENABLED=1` at build time, then:

1. Provision MySQL and set `DATABASE_URL`.
2. Set all required env vars (see above).
3. Install dependencies, apply migrations, build, start.

### Deploy steps (VPS / Docker / generic Node host)

```sh
# 1. Install
bun install --frozen-lockfile

# 2. Database (non-interactive, safe for live DBs)
bun run db:deploy

# 3. First deploy only — RBAC roles, admin user + default category
bun run db:seed

# 4. Build
bun run build

# 5. Start (production Next.js server)
cd apps/web && bun run start
```

Set `NODE_ENV=production`. Set `PORT` in `.env` (default **3000**).

### Post-deploy checklist

| Item | Action |
|------|--------|
| Migrations | `bun run db:deploy` on every release that includes schema changes |
| Admin access | `bun run db:seed` once, or create an `ADMIN` user manually |
| `AUTH_SECRET` | Same value across all instances and deploys |
| `CRON_SECRET` | Set in production; use in cron `x-cron-secret` header |
| Uploads | Persist `apps/web/public/uploads/` (volume or object storage sync) |
| LLM | Set `LLM_MOCK_MODE=false` and provider API keys for live AI features |

### Background jobs (cron)

Blog runners and SMM agents use DB-backed queues. In production, call these endpoints on a schedule with header `x-cron-secret: <CRON_SECRET>`:

| Endpoint | Purpose |
|----------|---------|
| `POST /api/admin/blog-runners/jobs/process` | Enqueue due blog runners + process one pending job |
| `POST /api/admin/smm/jobs/process` | Process one SMM agent job |

Example (every 5 minutes):

```sh
curl -X POST "https://your-domain.com/api/admin/blog-runners/jobs/process" \
  -H "x-cron-secret: $CRON_SECRET"
```

If `CRON_SECRET` is unset locally, an **ADMIN** session may call these routes for testing.

### Database commands reference

| Command | When to use |
|---------|-------------|
| `bun run db:deploy` | Apply migrations (local after pull, **production every release**) |
| `bun run db:migrate` | Create + apply new migrations during development |
| `bun run db:generate` | Regenerate Prisma Client after schema/pull |
| `bun run db:seed` | Seed RBAC roles, admin + default category |
| `bun run db:push` | Prototype schema without migration files (dev only) |
| `bun run db:reset` | **Destructive** — drops and recreates DB (dev only) |

## Remote caching (optional)

Turborepo can share build cache via [Vercel Remote Cache](https://vercel.com/docs/monorepos/remote-caching):

```sh
bun exec turbo login
bun exec turbo link
```

This is optional for local development.

## Theme & Navigation (Dharti)

The active Dharti theme lives at `apps/web/modules/themes/dharti/` (`SITE_THEME="dharti"`):

- **Home (`/`):** Scroll-driven 3D bottle showcase (`site/App.tsx`, `Bottle3DStage.tsx`, `CommercialShowcaseStage.tsx`).
- **Editorial Header & Footer:** `chrome-ui.tsx` (`DhartiEditorialHeader`, `DhartiEditorialFooter`) used on `/blog` and `/blog/[slug]`.
- **Blog:** `pages/blog.tsx` and `pages/blog-post.tsx` (HTML sanitized with `sanitizeCmsHtml`, supports password-protected posts).
- **404 Page:** `site/components/NotFoundPage.tsx` wired via `theme.ts` (`dhartiTheme.NotFound`).
- **Locale Routing:** Configured as English-only (`locales: ['en']`, `localePrefix: 'as-needed'`) in `apps/web/i18n/routing.ts`.

## Changelog

| Date | Branch | Summary |
|------|--------|---------|
| 2026-12-09 | `audit/done` | Security fixes (blog XSS/password gate, login throttling, AI SSRF guard), `aria-hidden` fix, 404 wiring, admin page/menu delete actions, and leftover template/asset cleanup. |
| 2026-12-09 | `main` | Dharti CMS integration, favicon/logo fixes, unified blog header & contact form. |
