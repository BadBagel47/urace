# HANDOFF

Rules version: 1.18
Inventory: 2026-12-16
Project language: English (product text and README; decided 2026-12-16 in D-001).
Publishing method: GitHub Pages via GitHub Actions from `main` (decided 2026-12-16 in D-002; awaiting user's one-time Pages activation in repository settings).

## Current state

- 2026-12-16: Completed initial playable prototype run (`D-001`, `D-002`, `F-001`, `F-002`, `F-003`):
  - Vite + TypeScript + Three.js + `crashcat` project scaffold with headless 60 Hz simulation in `src/sim/`, accessible HUD (`WEB.md` basics, system fonts, touch controls, native `<dialog>`), and automated GitHub Pages workflow (`.github/workflows/deploy-pages.yml`).
  - Slide-first coupe handling with 6 paint schemes, velocity-lead deadzone camera with 90° rotation/zoom, persistent `DriftMarks`, pooled tire smoke, and procedural Web Audio.
  - 10x10 `Harbor District` modular `GridMap` city with instanced buildings, red-and-white corner kerbs, tire stacks, waterfront canal, alpha-cutout park trees, static `crashcat` colliders, road graph, and Bayer-dither see-through building shader.
  - Verified with `npm run typecheck`, `npm test` (4/4 Vitest tests passing), `npm run build`, and visual/responsive headless browser checks across 1280x720 and 390x844 viewports. Not yet tested on a physical phone; live GitHub Pages site awaits one-time settings activation by the user.

## Next steps

1. User enables GitHub Pages (`Source: GitHub Actions`) in repository settings and optionally enables CodeQL default setup now that code is present.
2. Verify live Pages deployment URL (`https://badbagel47.github.io/urace/`) once activated, and await user go-ahead on the next run group (`F-004` racing loop & AI opponents).

## Documentation map

- [README.md](README.md) – project overview, controls, and local build/test commands.
- [docs/plan.md](docs/plan.md) – full game concept, visual pipeline, modular city architecture, and web/licence guardrails.

## Decisions

- **Project language (2026-12-16, D-001 / Q4):** English for product text and README.
- **Design base (2026-12-16, D-001 / Q5):** Own arcade game design built from the start with all `WEB.md` basics and Modern Web Guidance, using system fonts (no external Google Fonts).
- **Starting scope (2026-12-16, D-001 / Q6):** Start directly with a small modular city block + drivable circuit (`Harbor District`, `A–C`) so city collisions and see-through occlusion shape the architecture from day one.
- **Publishing method (2026-12-16, D-002 / Q7):** Automatic GitHub Pages deployment from `main` via GitHub Actions (can move to Cloudflare Pages later if online multiplayer is added).

## One-time actions

- Done (verified 2026-12-16): Dependabot vulnerability alerts, Dependabot security updates, Secret scanning, and Push protection are all enabled.
- Pending (user enables once): GitHub Pages (`Settings -> Pages -> Source: GitHub Actions`) at `https://github.com/BadBagel47/urace/settings/pages`.
- Pending (user enables once, now that code exists): CodeQL default setup at `https://github.com/BadBagel47/urace/settings/security_analysis` (required for public repos).

## Environment notes

- 2026-12-16 (cloud session):
  - Repo attached via `attach_project_resource`; direct push to `main` verified working.
  - Tools available: Node 22, npm, git, `gh` CLI (authenticated as `BadBagel47`), Chrome Modern Web Guidance skill/plugin, headless browser subagent / Chrome DevTools MCP (real phone testing must be done by the user).
  - Cannot read private repo `BadBagel47/trythis-infra` (HTTP 403) or modify GitHub repository settings via API (HTTP 403).

## Pending adaptation

None.
