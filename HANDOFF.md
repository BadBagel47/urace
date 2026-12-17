# HANDOFF

Rules version: 1.18
Inventory: 2026-12-16
Project language: English (product text and README; decided 2026-12-16 in D-001).
Publishing method: GitHub Pages via GitHub Actions from `main` (decided 2026-12-16 in D-002; awaiting user's one-time Pages activation in repository settings).

## Current state

- 2026-12-16: Completed run groups **A–C** (`F-004`, `F-005`, `F-006`) and the Replay Director + network snapshot protocol portion of **D** (`F-007`):
  - **F-004:** Circuit Race mode with 3-2-1 countdown, checkpoint loop, 3-lap timer, best-lap ghost car, 3 AI opponent racers, and live race HUD.
  - **F-005:** 4 data-driven vehicles (`Apex Coupe`, `245 Estate`, `Harbor Van`, inward-leaning `Volt Bike`), ambient traffic, speed traps, BFS police pursuits with sirens and bust/escape meters, and Getaway pickup/safehouse mode.
  - **F-006:** Seasonal/time presets (`Summer`, `Autumn`, `Winter`, `Night`) with rain/leaves/snow particles, puddles, winter traction scaling, night windows/lamps/headlights, and the native `<dialog>` City Editor with validated JSON import/export.
  - **F-007 (partial):** 30-second `ReplayBuffer` with Broadcast/Isometric/Chase cameras, timeline scrubbing, and slow-motion playback, plus compact network snapshot protocol (`src/sim/protocol.ts`). Live online multiplayer awaits user decision **Q8** (`BadBagel47/network-kit` v0.22).
  - Verified with `npm run typecheck`, `npm test` (10/10 Vitest tests across 3 files), `npm run build`, and headless browser checks across 1280x720 and 390x844 (0 console/shader/page errors). Not yet tested on a physical phone; live GitHub Pages site awaits user's one-time activation.

## Next steps

1. Get user answer on **Q8** (`F-007` live multiplayer via `BadBagel47/network-kit`) and go-ahead on `B-001` (Dependabot PR #1 dev-dependency update).
2. User enables GitHub Pages (`Source: GitHub Actions`) and CodeQL default setup in repository settings; verify live site URL once active.

## Documentation map

- [README.md](README.md) – project overview, modes, controls, and local build/test commands.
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
  - Reviewed `BadBagel47/network-kit` v0.22 (public repo) as the user's shared Cloudflare Workers Free plan multiplayer room server + browser client (`client/`, `server/`, `docs/INTEGRATION.md`).
  - Cannot read private repo `BadBagel47/trythis-infra` (HTTP 403) or modify GitHub repository settings via API (HTTP 403).

## Pending adaptation

None.
