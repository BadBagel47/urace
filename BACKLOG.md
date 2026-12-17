# BACKLOG

IDs: B- (bug), F- (feature), D- (planning/design). Priority: High, Medium, Low.

## Open

| ID | Type | Priority | Status | Description |
|----|------|----------|--------|-------------|
| F-004 | Feature | Medium | In progress (2026-12-16, main) | City racing loop and arcade HUD: selectable city circuit with checkpoints, lap timer, ghost/best lap, AI opponent cars following lane waypoints, and mobile/accessibility-compliant race HUD. |
| F-005 | Feature | Medium | In progress (2026-12-16, main) | Vehicle roster, ambient traffic, and police chases: data-driven `VehicleSpec` roster (coupe, wagon, van, bike), lane-following city traffic, speed traps and police pursuit AI, plus optional getaway/delivery jobs. |
| F-006 | Feature | Low | In progress (2026-12-16, main) | Seasons, day/night lighting, and in-browser editor: summer/autumn/winter/night presets (puddles, falling leaves, snow, headlights/streetlights) and a live road/city/track editor with instant playtesting. |
| F-007 | Feature | Low | In progress (2026-12-16, main) | Online multiplayer/co-op and replays: compact snapshot protocol over WebSockets (e.g. Cloudflare Durable Objects) and broadcast/director replay playback built on the fixed-timestep simulation. |

## Proposed runs

Snapshot 2026-12-16. Prioriterat för: spelbart så snabbt som möjligt.

- **A** – strong model, high level – City racing loop, AI rivals, and race HUD
  - F-004 – Add checkpoints, lap timer, ghost lap, AI opponent racers following lane waypoints, and race HUD.
- **B** – strong model, high level – More vehicles, city traffic, and police chases
  - F-005 – Add multiple vehicle profiles, ambient city traffic, speed traps, police pursuits, and getaway jobs.
- **C** – standard model, medium level – Seasons, night mode, and map editor
  - F-006 – Add season/weather/time-of-day presets and an in-browser city/track editor.
- **D** – strong model, high level – Online multiplayer and replays
  - F-007 – Add WebSocket multiplayer sync and broadcast/director replay playback.

## Done

| ID | Type | Done | Description |
|----|------|------|-------------|
| D-001 | Design | 2026-12-16 | Confirmed English product language, own arcade design with `WEB.md` basics and system fonts, and starting with the modular `Harbor District` city + drivable loop. |
| D-002 | Planning | 2026-12-16 | Chose automatic GitHub Pages deployment from `main` and added `.github/workflows/deploy-pages.yml` (awaiting one-time Pages activation in repository settings). |
| F-001 | Feature | 2026-12-16 | Project scaffold and `WEB.md` baseline: Vite + TypeScript + Three.js + `crashcat`, headless 60 Hz fixed-timestep simulation loop, accessible HUD with touch controls and native `<dialog>`, unit tests, and production build. |
| F-002 | Feature | 2026-12-16 | Slide-first vehicle physics and camera: `crashcat` rolling sphere body + decoupled low-poly coupe rig with 6 paint schemes, velocity-lead deadzone camera, persistent `DriftMarks`, pooled tire smoke, and procedural Web Audio. |
| F-003 | Feature | 2026-12-16 | Modular `GridMap` city block and see-through buildings: 10x10 `Harbor District` generator (instanced architecture, kerbs, tire barriers, park trees, waterfront, `crashcat` colliders, road graph) and Bayer-dither see-through shader. |
