# BACKLOG

IDs: B- (bug), F- (feature), D- (planning/design). Priority: High, Medium, Low.

## Open

| ID | Type | Priority | Status | Description |
|----|------|----------|--------|-------------|
| D-001 | Design | High | In progress (2026-12-16, main) | Confirm project language (English default vs. Swedish), design base (`WEB.md` point 9: own design vs. waiting for `trythis-design` v1, not yet published), and starting scope (small modular city block with racing vs. pure racing circuit first). |
| D-002 | Planning | High | In progress (2026-12-16, main) | Choose publishing method (GitHub Pages vs. Cloudflare Pages; direct live publish vs. test builds before `main`) and configure automatic deployment. |
| F-001 | Feature | High | In progress (2026-12-16, main) | Project scaffold and `WEB.md` baseline: Vite + TypeScript + Three.js + `crashcat`, headless 60 Hz fixed-timestep simulation loop separated from rendering, full-viewport responsive UI shell with all `WEB.md` basics and self-hosted/system fonts, automated unit tests and production build check. |
| F-002 | Feature | High | In progress (2026-12-16, main) | Slide-first vehicle physics and camera: `crashcat` rolling sphere body + decoupled low-poly car rig (body roll/pitch, steering front wheels, per-car palette recoloring), velocity-lead deadzone camera, persistent `DriftMarks` skid ribbons, tire smoke particles, and procedural Web Audio engine/skid sound. |
| F-003 | Feature | High | In progress (2026-12-16, main) | Modular `GridMap` city block and see-through buildings: data-driven grid city builder (roads, 90° corners, intersections, sidewalks, low-poly palette buildings, alpha-cutout trees/props) generating both instanced 3D meshes and `crashcat` colliders from one map definition, plus camera cutaway/see-through shader for occluding buildings. |
| F-004 | Feature | Medium | Open | City racing loop and arcade HUD: selectable city circuit with checkpoints, lap timer, ghost/best lap, AI opponent cars following lane waypoints, and mobile/accessibility-compliant arcade HUD. |
| F-005 | Feature | Medium | Open | Vehicle roster, ambient traffic, and police chases: data-driven `VehicleSpec` roster (coupe, wagon, van, bike), lane-following city traffic, speed traps and police pursuit AI, plus optional getaway/delivery jobs. |
| F-006 | Feature | Low | Open | Seasons, day/night lighting, and in-browser editor: summer/autumn/winter/night presets (puddles, falling leaves, snow, headlights/streetlights) and a live road/city/track editor with instant playtesting. |
| F-007 | Feature | Low | Open | Online multiplayer/co-op and replays: compact snapshot protocol over WebSockets (e.g. Cloudflare Durable Objects) and broadcast/director replay playback built on the fixed-timestep simulation. |

## Proposed runs

Snapshot 2026-12-16. Prioriterat för: spelbart så snabbt som möjligt.

- **A** – standard model, medium level – Project scaffold, decisions, and publishing
  - D-001 – Record language, design base, and starting scope choices.
  - D-002 – Set up chosen automatic publishing workflow.
  - F-001 – Create runnable Vite + TypeScript + Three.js + `crashcat` project shell with 60 Hz headless loop, tests, and `WEB.md` baseline.
  - Question: English or Swedish for game text and README? Recommendation: English (default for new projects), unless you want a Swedish-themed city.
  - Question: Own game design or wait for the shared base design (`trythis-design`, not yet published)? Recommendation: own design with all `WEB.md` basics built in.
  - Question: Start with a small modular city block + circuit (A–C) or a pure closed race track first? Recommendation: small modular city block right away so city collisions and see-through buildings shape the base from day one.
  - Question: Publish automatically via GitHub Pages, Cloudflare Pages, or test builds first? Recommendation: GitHub Pages for a fast start on this public repo (can move to Cloudflare Pages later for online co-op).
- **B** – strong model, high level – Slide-first driving feel, vehicle, and camera – builds on A
  - F-002 – Implement `crashcat` slide-first vehicle physics, recolorable low-poly car rig, velocity-lead camera, persistent skidmarks, tire smoke, and procedural engine/skid audio.
- **C** – strong model, high level – Modular city with see-through buildings – builds on B
  - F-003 – Build the `GridMap` city generator (instanced meshes + `crashcat` colliders + lane data) with palette buildings, alpha-cutout trees, and see-through occlusion shader.
- **D** – strong model, high level – City racing loop, AI rivals, and HUD – builds on C
  - F-004 – Add checkpoints, lap timer, ghost lap, AI opponent racers, and arcade HUD.
- **E** – strong model, high level – More vehicles, city traffic, and police chases – builds on C
  - F-005 – Add multiple vehicle profiles, ambient traffic, speed traps, police pursuits, and getaway jobs.
- **F** – standard model, medium level – Seasons, night mode, and map editor – builds on C
  - F-006 – Add season/weather/time-of-day presets and an in-browser city/track editor.
- **G** – strong model, high level – Online multiplayer and replays – builds on B
  - F-007 – Add WebSocket multiplayer sync and replay camera playback.

## Done

| ID | Type | Done | Description |
|----|------|------|-------------|
