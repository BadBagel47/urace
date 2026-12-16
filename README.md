# urace

An angled top-down arcade city racing game built with Three.js, TypeScript, and `crashcat` physics.

## Features

- **Slide-first arcade handling:** Decoupled rolling physics sphere with animated chassis pitch/roll, steering front wheels, handbrake powerslides, persistent dual-wheel drift marks, tire smoke, and procedural Web Audio engine/skid/impact sounds.
- **Modular city district (`Harbor District`):** Grid-driven 10x10 city generating instanced 3D architecture, racing kerbs, tire barriers, waterfront canal, alpha-cutout park trees, `crashcat` wall colliders, and a road connectivity graph from a single map definition.
- **See-through city blocks:** Camera-to-car screen-door dither cutaway shader keeps the car visible behind tall buildings.
- **Responsive controls:** Keyboard, gamepad, and coarse-pointer touch controls.

## Controls

| Input | Action |
| --- | --- |
| `W` / `S` or `Up` / `Down` | Throttle & reverse |
| `A` / `D` or `Left` / `Right` | Steer |
| `Space` | Handbrake powerslide |
| `Q` / `E` | Rotate camera 90° |
| Scroll or `+` / `-` | Zoom camera |
| `C` | Cycle car paint (6 liveries) |
| `R` | Reset to start |
| `M` | Mute or unmute sound |
| `H` / `?` | Toggle controls dialog |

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

See [docs/plan.md](docs/plan.md) for the full architecture and roadmap.
