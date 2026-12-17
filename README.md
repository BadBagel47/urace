# urace

An angled top-down arcade city racing game built with Three.js, TypeScript, and `crashcat` physics.

## Features

- **Slide-first arcade handling & 4 vehicles:** Choose between **Apex Coupe**, **245 Estate**, **Harbor Van**, and **Volt Bike** (with inward corner lean) across 6 paint liveries, persistent dual-wheel drift marks, tire smoke, and procedural Web Audio engine/skid/siren/impact sounds.
- **Game modes:**
  - **Free Drive:** Explore the 10x10 `Harbor District` with optional ambient city traffic and speed-trap police pursuits.
  - **Circuit Race:** 3-lap race with 3-2-1 countdown, sequential checkpoints, live ranking against 3 AI rivals, and a best-lap holographic ghost.
  - **Getaway:** Pick up a crew, shake pursuing police interceptors, and reach the safehouse.
- **Seasons & time of day:** Switch live between **Summer**, **Autumn** (rain, falling leaves, puddles), **Winter** (snow, slippery traction), and **Night** (lit building windows, street lamps, and headlight cones).
- **In-browser City Editor:** Paint tiles on the 10x10 grid, import/export validated JSON maps, and drive immediately.
- **Replay Director:** Rewatch the last 30 seconds with slow-motion playback, timeline scrubbing, and **Broadcast**, **Isometric**, or **Chase** cameras.

## Controls

| Input | Action |
| --- | --- |
| `W` / `S` or `Up` / `Down` | Throttle & reverse |
| `A` / `D` or `Left` / `Right` | Steer |
| `Space` | Handbrake powerslide |
| `1` – `4` | Switch vehicle |
| `T` / `C` | Cycle season / car paint |
| `Q` / `E` & Scroll | Rotate 90° & zoom camera |
| `V` | Toggle Replay Director |
| `G` / `H` / `?` | Open Garage & Controls |
| `R` | Reset to start |
| `M` | Mute or unmute sound |

## Development

```bash
npm install
npm run dev
```

Verify types, unit tests, and production bundle:

```bash
npm run typecheck
npm test
npm run build
```

See [docs/plan.md](docs/plan.md) for architecture details.
