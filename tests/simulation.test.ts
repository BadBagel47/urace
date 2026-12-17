import { describe, expect, it } from 'vitest';
import { HARBOR_GRID_MAP } from '../src/sim/cityMap.ts';
import { FIXED_DT, GameSimulation } from '../src/sim/simulation.ts';
import type { VehicleInput } from '../src/sim/types.ts';

const IDLE_INPUT: VehicleInput = {
  steer: 0,
  throttle: 0,
  handbrake: false,
  touchActive: false,
  touchX: 0,
  touchZ: 0,
};

describe('GameSimulation with crashcat physics', () => {
  it('accelerates forward, turns, powerslides with handbrake, and resets cleanly', () => {
    const sim = new GameSimulation(HARBOR_GRID_MAP);
    const start = sim.getSnapshot();

    expect(start.x).toBeCloseTo(HARBOR_GRID_MAP.spawn.x, 3);
    expect(start.z).toBeCloseTo(HARBOR_GRID_MAP.spawn.z, 3);
    expect(start.worldSpeed).toBeLessThan(0.1);

    // Accelerate straight east for 1 second (60 steps)
    let snap = start;
    for (let i = 0; i < 60; i++) {
      snap = sim.step({ ...IDLE_INPUT, throttle: 1 }, FIXED_DT);
    }

    expect(snap.x).toBeGreaterThan(start.x + 2.5);
    expect(snap.worldSpeed).toBeGreaterThan(4.0);
    expect(snap.displayKmh).toBeGreaterThan(25);

    // Steer left + handbrake to initiate a drift
    const yawBefore = snap.yaw;
    let peakDrift = 0;
    for (let i = 0; i < 35; i++) {
      snap = sim.step(
        { ...IDLE_INPUT, throttle: 1, steer: -1, handbrake: true },
        FIXED_DT,
      );
      if (snap.driftIntensity > peakDrift) {
        peakDrift = snap.driftIntensity;
      }
    }

    expect(snap.yaw).not.toBeCloseTo(yawBefore, 1);
    expect(peakDrift).toBeGreaterThan(0.75);

    // Reset restores spawn position and clears speed
    const resetSnap = sim.reset().player;
    expect(resetSnap.x).toBeCloseTo(HARBOR_GRID_MAP.spawn.x, 3);
    expect(resetSnap.z).toBeCloseTo(HARBOR_GRID_MAP.spawn.z, 3);
    expect(resetSnap.worldSpeed).toBeLessThan(0.05);
    expect(resetSnap.driftIntensity).toBe(0);
  });

  it('prevents driving through city building colliders without NaN', () => {
    const sim = new GameSimulation(HARBOR_GRID_MAP);
    // Turn north directly from south avenue toward inner building block
    let snap = sim.getSnapshot();
    for (let i = 0; i < 25; i++) {
      snap = sim.step({ ...IDLE_INPUT, throttle: 0.6, steer: -1 }, FIXED_DT);
    }
    for (let i = 0; i < 120; i++) {
      snap = sim.step({ ...IDLE_INPUT, throttle: 1 }, FIXED_DT);
      expect(Number.isFinite(snap.x)).toBe(true);
      expect(Number.isFinite(snap.y)).toBe(true);
      expect(Number.isFinite(snap.z)).toBe(true);
    }

    // Should stay bounded inside the city map
    expect(Math.abs(snap.x)).toBeLessThan(52);
    expect(Math.abs(snap.z)).toBeLessThan(52);
  });
});
