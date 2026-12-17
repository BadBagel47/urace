import type {
  GameMode,
  SeasonPreset,
  VehicleInput,
  VehicleKind,
  WorldFrameSnapshot,
} from './types.ts';

export interface PlayerJoinMsg {
  type: 'join';
  playerId: string;
  name: string;
  vehicleKind: VehicleKind;
  paintId: string;
}

export interface PlayerInputMsg {
  type: 'input';
  playerId: string;
  seq: number;
  input: VehicleInput;
}

export interface CompactNetVehicle {
  id: string;
  vehicleKind: VehicleKind;
  paintId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  steerAngle: number;
  bodyRoll: number;
  drift: number;
}

export interface HostSnapshotMsg {
  type: 'snapshot';
  tick: number;
  timeMs: number;
  mode: GameMode;
  season: SeasonPreset;
  vehicles: CompactNetVehicle[];
}

export type NetRoomMessage = PlayerJoinMsg | PlayerInputMsg | HostSnapshotMsg;

export interface RoomTransport {
  readonly connected: boolean;
  sendInput(msg: PlayerInputMsg): void;
  onSnapshot(handler: (msg: HostSnapshotMsg) => void): () => void;
  close(): void;
}

export function encodeHostSnapshot(world: WorldFrameSnapshot): HostSnapshotMsg {
  const vehicles: CompactNetVehicle[] = [
    {
      id: 'local',
      vehicleKind: world.vehicleKind,
      paintId: world.paintId,
      x: Math.round(world.player.x * 100) / 100,
      y: Math.round(world.player.y * 100) / 100,
      z: Math.round(world.player.z * 100) / 100,
      yaw: Math.round(world.player.yaw * 1000) / 1000,
      speed: Math.round(world.player.worldSpeed * 100) / 100,
      steerAngle: Math.round(world.player.steerAngle * 1000) / 1000,
      bodyRoll: Math.round(world.player.bodyRoll * 1000) / 1000,
      drift: Math.round(world.player.driftIntensity * 100) / 100,
    },
    ...world.actors.map((a) => ({
      id: a.id,
      vehicleKind: a.vehicleKind,
      paintId: a.paintId,
      x: Math.round(a.x * 100) / 100,
      y: Math.round(a.y * 100) / 100,
      z: Math.round(a.z * 100) / 100,
      yaw: Math.round(a.yaw * 1000) / 1000,
      speed: Math.round(Math.hypot(a.vx, a.vz) * 100) / 100,
      steerAngle: Math.round(a.steerAngle * 1000) / 1000,
      bodyRoll: Math.round(a.bodyRoll * 1000) / 1000,
      drift: Math.round(a.driftIntensity * 100) / 100,
    })),
  ];

  return {
    type: 'snapshot',
    tick: world.tick,
    timeMs: Math.round(world.timeMs),
    mode: world.mode,
    season: world.season,
    vehicles,
  };
}

export function decodeHostSnapshot(raw: unknown): HostSnapshotMsg | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.type !== 'snapshot' || !Array.isArray(obj.vehicles)) return null;
  const tick = Number(obj.tick);
  const timeMs = Number(obj.timeMs);
  if (!Number.isFinite(tick) || !Number.isFinite(timeMs)) return null;

  return {
    type: 'snapshot',
    tick,
    timeMs,
    mode: (obj.mode as GameMode) ?? 'free',
    season: (obj.season as SeasonPreset) ?? 'summer',
    vehicles: obj.vehicles as CompactNetVehicle[],
  };
}

export class LocalLoopbackTransport implements RoomTransport {
  readonly connected = true;
  private listeners = new Set<(msg: HostSnapshotMsg) => void>();

  sendInput(_msg: PlayerInputMsg): void {
    // Local simulation reads inputs directly each 60 Hz tick.
  }

  emitSnapshot(world: WorldFrameSnapshot): void {
    const encoded = encodeHostSnapshot(world);
    for (const listener of this.listeners) {
      listener(encoded);
    }
  }

  onSnapshot(handler: (msg: HostSnapshotMsg) => void): () => void {
    this.listeners.add(handler);
    return () => {
      this.listeners.delete(handler);
    };
  }

  close(): void {
    this.listeners.clear();
  }
}
