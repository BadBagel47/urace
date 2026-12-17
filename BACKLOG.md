# BACKLOG

IDs: B- (bug), F- (feature), D- (planning/design). Priority: High, Medium, Low.

## Open

| ID | Type | Priority | Status | Description |
|----|------|----------|--------|-------------|
| F-007 | Feature | Low | Partial – replays & protocol done; online multiplayer waiting on user choice (Q8) | Online multiplayer/co-op over WebSockets: connect the existing fixed-timestep snapshot protocol (`src/sim/protocol.ts`) to a multiplayer room transport (proposed: `BadBagel47/network-kit` v0.22 on Cloudflare Workers Free plan, coordinating shared tokens/domains with `trythis-infra` if needed). |
| B-001 | Bug | Medium | Open | Dependabot security update PR #1 (`vitest` / `vite` dev-dependency update in `package.json` / `package-lock.json`; review and merge/apply without breaking tests or build). |

## Proposed runs

Snapshot 2026-12-16. Prioriterat för: spelbart så snabbt som möjligt.

- **A** – strong model, high level – Online multiplayer via `network-kit` – waiting on user answer
  - F-007 – Connect `urace` to room codes, share links, and host-run WebSocket rooms using `BadBagel47/network-kit` v0.22.
  - Question Q8: Should online multiplayer use your existing `BadBagel47/network-kit` (Cloudflare Workers Free plan with room codes and automatic host takeover)? Recommendation: yes — it fits `urace`'s host-run simulation cleanly and stays on your shared solution (coordinate any shared domain or deploy key with `trythis-infra` first).
- **B** – standard model, medium level – Security update for test runner
  - B-001 – Apply/merge Dependabot PR #1 updating dev-dependencies (`vitest`) and verify all tests and production build pass.

## Done

| ID | Type | Done | Description |
|----|------|------|-------------|
| D-001 | Design | 2026-12-16 | Confirmed English product language, own arcade design with `WEB.md` basics and system fonts, and starting with the modular `Harbor District` city + drivable loop. |
| D-002 | Planning | 2026-12-16 | Chose automatic GitHub Pages deployment from `main` and added `.github/workflows/deploy-pages.yml` (awaiting one-time Pages activation in repository settings). |
| F-001 | Feature | 2026-12-16 | Project scaffold and `WEB.md` baseline: Vite + TypeScript + Three.js + `crashcat`, headless 60 Hz fixed-timestep simulation loop, accessible HUD with touch controls and native `<dialog>`, unit tests, and production build. |
| F-002 | Feature | 2026-12-16 | Slide-first vehicle physics and camera: `crashcat` rolling sphere body + decoupled low-poly coupe rig with 6 paint schemes, velocity-lead deadzone camera, persistent `DriftMarks`, pooled tire smoke, and procedural Web Audio. |
| F-003 | Feature | 2026-12-16 | Modular `GridMap` city block and see-through buildings: 10x10 `Harbor District` generator (instanced architecture, kerbs, tire barriers, park trees, waterfront, `crashcat` colliders, road graph) and Bayer-dither see-through shader. |
| F-004 | Feature | 2026-12-16 | City racing loop and race HUD: 3-lap Circuit Race with 3-2-1 countdown, sequential perimeter checkpoints, best-lap ghost car, 3 AI opponent racers, and live lap/position telemetry. |
| F-005 | Feature | 2026-12-16 | Vehicle roster, ambient traffic, police chases, and getaway mode: 4 distinct vehicles (`Apex Coupe`, `245 Estate`, `Harbor Van`, inward-leaning `Volt Bike`), lane-following traffic, speed traps, BFS police pursuit AI with sirens and bust/escape meters, and Getaway pickup/safehouse jobs. |
| F-006 | Feature | 2026-12-16 | Seasons, night lighting, and in-browser City Editor: `Summer`, `Autumn`, `Winter`, and `Night` presets (puddles, rain/leaves/snow particles, winter traction scaling, night windows/lamps/headlights) and native `<dialog>` 10x10 City Editor with validated JSON import/export. |
