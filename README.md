# Dharti Industries — Website

Scroll-driven marketing site for Dharti / Bhumi groundnut oil, plus a standalone production `404` page.

## Stack

- React + TypeScript
- Vite
- Three.js (bottle showcase)
- Bun (package manager)

## Setup

```bash
bun install
bun run dev
```

App runs at `http://localhost:3000`.

## Scripts

| Command | Description |
| --- | --- |
| `bun run dev` | Local development server |
| `bun run build` | Production build → `dist/` |
| `bun run preview` | Preview the production build |
| `bun run lint` | TypeScript check (`tsc --noEmit`) |

## Production notes

- Build output is static files in `dist/` (`index.html` + `404.html`).
- Configure the host so unknown routes serve `404.html`.
- No environment variables are required for a standard build.
