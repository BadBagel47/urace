# urace – Game & City Architecture Plan

## Concept & Inspiration

- **Reference:** Imphenzia's *NO PLATES* (`https://www.youtube.com/watch?v=iXk3iOZpGK4`), originally built on MIT-licensed `mrdoob/Starter-Kit-Racing` (Three.js + `crashcat` physics).
- **Goal:** Combine immediate, slide-first arcade racing feel around sharp 90° corners with a stylized, modular 3D city populated by distinct vehicles, traffic, police chases, and optional getaway/race modes — running smoothly in the browser and structured for future online multiplayer.

## Core Driving Feel & Camera

1. **Slide-first decoupled physics (`crashcat`):**
   - Drive each vehicle via a simple rolling physics sphere/body in `crashcat` instead of heavy wheel-collider simulation.
   - Attach a separate visual chassis rig that animates body roll, pitch, turning front wheels, and slide angle (and inward lean for two-wheelers) for crisp keyboard and gamepad control.
   - Define vehicles via data-driven `VehicleSpec` profiles (speed, grip, drift threshold, mass, sound profile, and paint slots).
2. **Angled top-down / isometric camera:**
   - Fixed perspective angle (~45° azimuth, ~35° elevation, ~40° FOV) with velocity lead clamped inside a soft deadzone circle so upcoming turns and intersections stay visible.
   - **See-through / cutaway buildings:** fade or dither tall buildings and tree canopies between the camera and the player vehicle so the car never disappears behind a city block.
3. **Tactile feedback:**
   - Persistent `DriftMarks` skid ribbons rendered via a shared ring-buffer mesh.
   - Thick tire smoke, exhaust flames, rain/leaf/snow particles, and procedural Web Audio (`AudioWorklet`) engine, skid, and impact sounds.

## Visual Pipeline (Hybrid Style)

- **Hard surfaces (vehicles, roads, buildings, bridges, kerbs, props):**
  - Chunky, readable low-poly silhouettes colored through a single shared palette texture (PixPal-style BaseColor, Emission, and Roughness/Metallic maps) to keep draw calls minimal and enable heavy `InstancedMesh` batching.
  - Per-vehicle recoloring parameters (`primary`, `secondary`, `bumpers`, `rims`, `finish`) plus emissive headlights and taillights with subtle bloom.
- **Vegetation (trees, bushes, grass, flowers):**
  - Hand-painted or stylized alpha-cutout cards (crossed planes/clusters) instead of dense 3D leaf geometry — giving rich canopies, high FPS, and simple palette swaps across seasons (summer, autumn, winter) and night.
- **Ground & atmosphere:**
  - High contrast between dark asphalt (markings, kerbs, puddles) and colorful vehicles; soft ambient occlusion / contact shadows under cars and along building bases; street lights and car headlights turning on at dusk/night.

## Modular City Architecture (`GridMap`)

1. **Single source of truth per grid cell:**
   - Represent roads, blocks, bridges, rail crossings, water, and parks on a uniform grid (e.g., 10×10 m cells: `road-straight`, `road-corner`, `road-t`, `road-cross`, `bridge`, `rail-crossing`, `water`, `park`, `building-block`).
   - One map definition automatically generates:
     1. Instanced 3D visual meshes grouped into cullable spatial chunks.
     2. Static `crashcat` wall/curb/ramp colliders (low friction on walls so cars glance cleanly off edges instead of snagging).
     3. Lane and intersection waypoint graphs for AI racers, ambient traffic, and police pathfinding.
2. **Breaking the grid visually:**
   - Vary building heights, roof shapes, and palette swatches; scatter street props (lamps, benches, trees, barriers) with slight jitter; place recognizable landmarks, bridges/overpasses, jumps, and railway crossings with moving trains.
3. **In-browser city & track editor (later phase):**
   - Draw roads/tracks, place buildings, foliage, fences, and hazards, and test-drive immediately.

## Game Modes & Multiplayer Readiness

- **Modes:** City circuit races and Hot Laps (with ghosts), AI opponents, optional police speed traps and chases, roadside crowds, and getaway/delivery jobs where route knowledge matters as much as raw speed.
- **Fixed-timestep headless simulation (60 Hz):**
  - Keep simulation logic strictly separated from Three.js rendering from day one.
  - Compact per-vehicle network state (`id`, `pos`, `vel`, `yaw`, `steer`, `drift`, `type`, `paint`) supports replays, ghosts, and future online co-op/PvP (e.g. Cloudflare Durable Objects) without rewriting physics.

## Web Quality, Privacy & Licences

- Include all `WEB.md` basics from the start (mobile tap targets, `:focus-visible`, `100dvh`, `@media (hover: hover)`, `tabular-nums`, `prefers-reduced-motion`, WCAG AA contrast).
- Use self-hosted or system fonts only (no third-party Google Fonts requests).
- Use fictional vehicle and city brand names to avoid third-party trademark issues.
- Preserve MIT/CC0 licence notices for any reused starter code or palette assets, and review Swedish Electronic Communications Act (ch. 9 s. 28 / PTS) before adding non-essential browser storage.
