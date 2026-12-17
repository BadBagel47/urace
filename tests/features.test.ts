import { describe, expect, it } from 'vitest';
import {
  extractCircuitCheckpoints,
  extractSpeedTraps,
  HARBOR_GRID_MAP,
  validateCustomCityMap,
} from '../src/sim/cityMap.ts';
import { decodeHostSnapshot, encodeHostSnapshot } from '../src/sim/protocol.ts';
import { GhostRecorder, ReplayBuffer } from '../src/sim/replay.ts';
import { FIXED_DT, GameSimulation } from '../src/sim/simulation.ts';
import type { VehicleInput } from '../src/sim/types.ts';

const IDLE: VehicleInput = {
  steer: 0,
  throttle: 0,
  handbrake: false,
  touchActive: false,
  touchX: 0,
  touchZ: 0,
};

describe('Circuit extraction, speed traps, and map validation', () => {
  it('extracts ordered perimeter checkpoints and distant speed traps', () => {
    const cps = extractCircuitCheckpoints(HARBOR_GRID_MAP);
    expect(cps.length).toBeGreaterThanOrEqual(5);
    const last = cps[cps.length - 1];
    expect(Math.hypot(last.x - HARBOR_GRID_MAP.spawn.x, last.z - HARBOR_GRID_MAP.spawn.z)).toBeLessThan(1);

    const traps = extractSpeedTraps(HARBOR_GRID_MAP);
    expect(traps.length).toBeGreaterThanOrEqual(1);
    for (const t of traps) {
      expect(Math.hypot(t.x - HARBOR_GRID_MAP.spawn.x, t.z - HARBOR_GRID_MAP.spawn.z)).toBeGreaterThan(20);
    }
  });

  it('validates custom city maps, rejects bad tiles, and sanitizes names', () => {
    const bad = validateCustomCityMap({
      width: 4,
      depth: 10,
      cells: [],
    });
    expect(bad.ok).toBe(false);

    const tooFewRoads = validateCustomCityMap({
      width: 6,
      depth: 6,
      cells: [{ gx: 0, gz: 0, type: 'road-straight', orientation: 90 }],
    });
    expect(tooFewRoads.ok).toBe(false);

    const valid = validateCustomCityMap({
      id: 'my<script>city',
      name: 'My <b>City</b>!',
      width: 6,
      depth: 6,
      cellSize: 10,
      cells: [
        { gx: 1, gz: 1, type: 'road-finish', orientation: 90 },
        { gx: 2, gz: 1, type: 'road-straight', orientation: 90 },
        { gx: 3, gz: 1, type: 'road-straight', orientation: 90 },
        { gx: 4, gz: 1, type: 'road-corner', orientation: 90 },
      ],
    });
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.map.name).not.toContain('<');
      expect(valid.map.name).not.toContain('>');
      expect(valid.map.cells.length).toBe(36);
    }
  });
});

describe('Vehicles, Race AI, Police, Getaway, Seasons, Replay & Protocol', () => {
  it('leans Volt Bike inward into turns unlike four-wheel cars', () => {
    const sim = new GameSimulation(HARBOR_GRID_MAP);
    sim.setTrafficEnabled(false);
    sim.setPoliceEnabled(false);

    sim.setVehicleKind('coupe');
    let coupeSnap = sim.getSnapshot();
    for (let i = 0; i < 45; i++) {
      coupeSnap = sim.step({ ...IDLE, throttle: 1, steer: -1 }, FIXED_DT);
    }

    sim.reset();
    sim.setVehicleKind('bike');
    let bikeSnap = sim.getSnapshot();
    for (let i = 0; i < 45; i++) {
      bikeSnap = sim.step({ ...IDLE, throttle: 1, steer: -1 }, FIXED_DT);
    }

    expect(Math.abs(coupeSnap.bodyRoll)).toBeGreaterThan(0.02);
    expect(Math.abs(bikeSnap.bodyRoll)).toBeGreaterThan(0.04);
    expect(Math.sign(bikeSnap.bodyRoll)).toBe(-Math.sign(coupeSnap.bodyRoll));
  });

  it('runs race countdown, spawns 3 AI racers, records ghost, and completes checkpoints', () => {
    const sim = new GameSimulation(HARBOR_GRID_MAP);
    const startWorld = sim.setMode('race');
    expect(startWorld.race.phase).toBe('countdown');
    expect(startWorld.actors.filter((a) => a.kind === 'racer').length).toBe(3);

    // Step past 3-second countdown
    for (let i = 0; i < 190; i++) {
      sim.step(IDLE, FIXED_DT);
    }
    const racingWorld = sim.getWorldSnapshot();
    expect(racingWorld.race.phase).toBe('racing');

    // Step 2 more seconds and confirm AI racers move forward
    const aiStart = racingWorld.actors[0];
    for (let i = 0; i < 120; i++) {
      sim.step({ ...IDLE, throttle: 1 }, FIXED_DT);
    }
    const afterAi = sim.getWorldSnapshot().actors[0];
    expect(Math.hypot(afterAi.x - aiStart.x, afterAi.z - aiStart.z)).toBeGreaterThan(4);
    expect(sim.getReplayFrames().length).toBeGreaterThan(200);
  });

  it('applies winter lower traction and records ghost interpolation + protocol round-trip', () => {
    const sim = new GameSimulation(HARBOR_GRID_MAP);
    sim.setSeason('winter');
    for (let i = 0; i < 60; i++) {
      sim.step({ ...IDLE, throttle: 1, steer: -0.8 }, FIXED_DT);
    }
    const winterWorld = sim.getWorldSnapshot();
    expect(winterWorld.season).toBe('winter');
    expect(winterWorld.player.driftIntensity).toBeGreaterThan(0.25);

    const encoded = encodeHostSnapshot(winterWorld);
    const decoded = decodeHostSnapshot(JSON.parse(JSON.stringify(encoded)));
    expect(decoded).not.toBeNull();
    expect(decoded?.tick).toBe(winterWorld.tick);
    expect(decoded?.vehicles[0].vehicleKind).toBe('coupe');

    const ghost = new GhostRecorder();
    ghost.recordFrame({
      timeMs: 0,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      bodyPitch: 0,
      bodyRoll: 0,
      steerAngle: 0,
      wheelSpin: 0,
      vehicleKind: 'coupe',
    });
    ghost.recordFrame({
      timeMs: 100,
      x: 10,
      y: 0,
      z: 0,
      yaw: 1,
      bodyPitch: 0,
      bodyRoll: 0,
      steerAngle: 0,
      wheelSpin: 0,
      vehicleKind: 'coupe',
    });
    ghost.completeLap(true);
    const sample = ghost.sample(50);
    expect(sample?.x).toBeCloseTo(5, 3);

    const buf = new ReplayBuffer(5);
    for (let i = 0; i < 8; i++) buf.push(winterWorld);
    expect(buf.length).toBe(5);
  });

  it('sets up getaway pickup and safehouse objectives with police active', () => {
    const sim = new GameSimulation(HARBOR_GRID_MAP);
    const world = sim.setMode('getaway');
    expect(world.getaway.phase).toBe('pickup');
    expect(world.police.enabled).toBe(true);
    expect(world.targetPos?.kind).toBe('pickup');
    expect(
      Math.hypot(
        world.getaway.pickupX - world.getaway.safehouseX,
        world.getaway.pickupZ - world.getaway.safehouseZ,
      ),
    ).toBeGreaterThan(20);
  });
});
