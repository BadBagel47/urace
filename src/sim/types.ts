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
