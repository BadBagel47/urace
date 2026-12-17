import type { GhostFrame, WorldFrameSnapshot } from './types.ts';

export class ReplayBuffer {
  private readonly maxFrames: number;
  private frames: WorldFrameSnapshot[] = [];

  constructor(maxFrames = 1800) {
    this.maxFrames = maxFrames;
  }

  push(snapshot: WorldFrameSnapshot): void {
    // Store shallow clone with cloned actors array so frame stays immutable for playback
    this.frames.push({
      ...snapshot,
      player: { ...snapshot.player },
      actors: snapshot.actors.map((a) => ({ ...a })),
      ghost: snapshot.ghost ? { ...snapshot.ghost } : null,
      race: { ...snapshot.race },
      police: { ...snapshot.police },
      getaway: { ...snapshot.getaway },
      targetPos: snapshot.targetPos ? { ...snapshot.targetPos } : null,
    });
    if (this.frames.length > this.maxFrames) {
      this.frames.shift();
    }
  }

  getFrames(): readonly WorldFrameSnapshot[] {
    return this.frames;
  }

  getFrame(index: number): WorldFrameSnapshot | null {
    if (this.frames.length === 0) return null;
    const clamped = Math.max(0, Math.min(this.frames.length - 1, Math.floor(index)));
    return this.frames[clamped];
  }

  clear(): void {
    this.frames = [];
  }

  get length(): number {
    return this.frames.length;
  }
}

export class GhostRecorder {
  private currentLapFrames: GhostFrame[] = [];
  private bestLapFrames: GhostFrame[] = [];

  recordFrame(frame: GhostFrame): void {
    // Downsample slightly (every ~50ms) to keep memory compact while interpolating smoothly
    const last = this.currentLapFrames[this.currentLapFrames.length - 1];
    if (!last || frame.timeMs - last.timeMs >= 45) {
      this.currentLapFrames.push(frame);
    }
  }

  completeLap(isBestLap: boolean): void {
    if (isBestLap && this.currentLapFrames.length >= 2) {
      this.bestLapFrames = this.currentLapFrames;
    }
    this.currentLapFrames = [];
  }

  resetCurrentLap(): void {
    this.currentLapFrames = [];
  }

  clearAll(): void {
    this.currentLapFrames = [];
    this.bestLapFrames = [];
  }

  hasGhost(): boolean {
    return this.bestLapFrames.length > 1;
  }

  sample(lapTimeMs: number): GhostFrame | null {
    if (this.bestLapFrames.length < 2) return null;
    const frames = this.bestLapFrames;
    if (lapTimeMs <= frames[0].timeMs) return frames[0];
    if (lapTimeMs >= frames[frames.length - 1].timeMs) {
      return frames[frames.length - 1];
    }

    let lo = 0;
    let hi = frames.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (frames[mid].timeMs <= lapTimeMs) lo = mid;
      else hi = mid;
    }

    const a = frames[lo];
    const b = frames[hi];
    const span = Math.max(1, b.timeMs - a.timeMs);
    const t = (lapTimeMs - a.timeMs) / span;

    let yawDiff = b.yaw - a.yaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;

    return {
      timeMs: lapTimeMs,
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      z: a.z + (b.z - a.z) * t,
      yaw: a.yaw + yawDiff * t,
      bodyPitch: a.bodyPitch + (b.bodyPitch - a.bodyPitch) * t,
      bodyRoll: a.bodyRoll + (b.bodyRoll - a.bodyRoll) * t,
      steerAngle: a.steerAngle + (b.steerAngle - a.steerAngle) * t,
      wheelSpin: a.wheelSpin + (b.wheelSpin - a.wheelSpin) * t,
      vehicleKind: a.vehicleKind,
    };
  }
}
