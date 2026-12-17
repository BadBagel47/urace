export type CellType =
  | 'road-straight'
  | 'road-corner'
  | 'road-t'
  | 'road-cross'
  | 'road-finish'
  | 'building'
  | 'park'
  | 'water'
  | 'plaza';

export type CellOrientation = 0 | 90 | 180 | 270;

export interface CityCell {
  gx: number;
  gz: number;
  type: CellType;
  orientation: CellOrientation;
  stories?: number;
  paletteIndex?: number;
  rooftopVariant?: number;
  kerb?: boolean;
}

export interface ColliderBox {
  id: string;
  cx: number;
  cy: number;
  cz: number;
  hx: number;
  hy: number;
  hz: number;
}

export interface RoadNode {
  gx: number;
  gz: number;
  x: number;
  z: number;
  neighbors: Array<{ gx: number; gz: number }>;
}

export interface CityMapData {
  id: string;
  name: string;
  width: number;
  depth: number;
  cellSize: number;
  spawn: {
    x: number;
    y: number;
    z: number;
    yaw: number;
  };
  cells: CityCell[];
}

export type PaintFinish = 'gloss' | 'satin' | 'matte';

export interface PaintScheme {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  bumpers: string;
  rims: string;
  finish: PaintFinish;
}

export type GameMode = 'free' | 'race' | 'getaway';

export type SeasonPreset = 'summer' | 'autumn' | 'winter' | 'night';

export type VehicleKind = 'coupe' | 'wagon' | 'van' | 'bike';

export interface VehicleSpec {
  kind: VehicleKind;
  name: string;
  maxDriveSpeed: number;
  accelRate: number;
  steerRate: number;
  handbrakeBoost: number;
  driftScale: number;
  rollScale: number;
  leanInward: boolean;
  sphereRadius: number;
  mass: number;
  driveTorque: number;
  displayKmhScale: number;
}

export interface VehicleInput {
  steer: number;
  throttle: number;
  handbrake: boolean;
  touchActive: boolean;
  touchX: number;
  touchZ: number;
}

export interface VehicleSnapshot {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  linearSpeed: number;
  worldSpeed: number;
  displayKmh: number;
  steerAngle: number;
  bodyPitch: number;
  bodyRoll: number;
  wheelSpin: number;
  driftIntensity: number;
  braking: boolean;
  handbrake: boolean;
  impactSpeed: number;
}

export type ActorKind = 'racer' | 'traffic' | 'police';

export interface ActorSnapshot {
  id: string;
  kind: ActorKind;
  vehicleKind: VehicleKind;
  paintId: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  steerAngle: number;
  bodyPitch: number;
  bodyRoll: number;
  wheelSpin: number;
  driftIntensity: number;
  braking: boolean;
  sirenOn: boolean;
}

export interface RaceCheckpoint {
  index: number;
  x: number;
  z: number;
  radius: number;
  yaw: number;
}

export interface SpeedTrapZone {
  id: string;
  x: number;
  z: number;
  radius: number;
  limitKmh: number;
  yaw: number;
}

export interface RaceState {
  phase: 'idle' | 'countdown' | 'racing' | 'finished';
  countdownSec: number;
  lap: number;
  totalLaps: number;
  nextCheckpoint: number;
  lapTimeMs: number;
  totalTimeMs: number;
  bestLapMs: number | null;
  position: number;
  totalRacers: number;
  hasGhost: boolean;
}

export interface PoliceState {
  enabled: boolean;
  wantedLevel: 0 | 1 | 2;
  bustProgress: number;
  escapeProgress: number;
  busted: boolean;
  speedTrapFlashSec: number;
}

export interface GetawayState {
  phase: 'idle' | 'pickup' | 'deliver' | 'busted';
  pickupX: number;
  pickupZ: number;
  safehouseX: number;
  safehouseZ: number;
  cash: number;
  jobsCompleted: number;
  statusText: string;
}

export interface GhostFrame {
  timeMs: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  bodyPitch: number;
  bodyRoll: number;
  steerAngle: number;
  wheelSpin: number;
  vehicleKind: VehicleKind;
}

export interface WorldTarget {
  x: number;
  z: number;
  kind: 'checkpoint' | 'pickup' | 'safehouse';
}

export interface WorldFrameSnapshot {
  tick: number;
  timeMs: number;
  mode: GameMode;
  season: SeasonPreset;
  vehicleKind: VehicleKind;
  paintId: string;
  trafficEnabled: boolean;
  policeEnabled: boolean;
  player: VehicleSnapshot;
  actors: ActorSnapshot[];
  ghost: GhostFrame | null;
  race: RaceState;
  police: PoliceState;
  getaway: GetawayState;
  checkpoints: RaceCheckpoint[];
  speedTraps: SpeedTrapZone[];
  targetPos: WorldTarget | null;
}
