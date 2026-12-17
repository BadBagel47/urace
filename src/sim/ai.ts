import type { RigidBody } from 'crashcat';
import type { CityPhysicsWorld } from './physics.ts';
import type {
  ActorKind,
  ActorSnapshot,
  RaceCheckpoint,
  RoadNode,
  VehicleInput,
  VehicleKind,
  VehicleSpec,
} from './types.ts';

export interface ChassisState {
  yaw: number;
  linearSpeed: number;
  angularSpeed: number;
  acceleration: number;
  steerAngle: number;
  bodyPitch: number;
  bodyRoll: number;
  wheelSpin: number;
  driftIntensity: number;
  braking: boolean;
  handbrake: boolean;
}

export function createChassisState(yaw: number): ChassisState {
  return {
    yaw,
    linearSpeed: 0,
    angularSpeed: 0,
    acceleration: 0,
    steerAngle: 0,
    bodyPitch: 0,
    bodyRoll: 0,
    wheelSpin: 0,
    driftIntensity: 0,
    braking: false,
    handbrake: false,
  };
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

export function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function lerpAngle(a: number, b: number, t: number): number {
  return a + normalizeAngle(b - a) * clamp(t, 0, 1);
}

const REVERSE_FACTOR = 0.45;
const BASE_LINEAR_DAMP = 0.14;
const HANDBRAKE_SPEED_DAMP = 0.65;

export function stepChassisControl(
  body: RigidBody,
  state: ChassisState,
  spec: VehicleSpec,
  input: VehicleInput,
  traction: number,
  physics: CityPhysicsWorld,
  dt: number,
): void {
  const safeDt = Math.max(0, Math.min(dt, 0.05));
  let steerInput = clamp(input.steer, -1, 1);
  const throttleInput = clamp(input.throttle, -1, 1);
  state.handbrake = input.handbrake;

  const gripScale = clamp(traction, 0.55, 1.0);

  if (
    input.touchActive &&
    (Math.abs(input.touchX) > 0.05 || Math.abs(input.touchZ) > 0.05)
  ) {
    const targetAngle = Math.atan2(input.touchX, input.touchZ);
    state.yaw = lerpAngle(
      state.yaw,
      targetAngle,
      1 - Math.exp(-3.4 * gripScale * safeDt),
    );
    const fwdX = Math.sin(state.yaw);
    const fwdZ = Math.cos(state.yaw);
    const cross = fwdX * input.touchZ - fwdZ * input.touchX;
    steerInput = clamp(-cross * 2, -1, 1);
    const speedCap = state.handbrake
      ? spec.maxDriveSpeed * 0.78
      : spec.maxDriveSpeed;
    state.linearSpeed = lerp(
      state.linearSpeed,
      speedCap,
      safeDt * spec.accelRate * gripScale,
    );
    state.braking = false;
  } else {
    let direction = Math.sign(state.linearSpeed);
    if (direction === 0) {
      direction =
        Math.abs(throttleInput) > 0.1 ? Math.sign(throttleInput) : 1;
    }

    const steeringGrip = clamp(Math.abs(state.linearSpeed), 0.25, 1.0);
    const hbBoost = state.handbrake ? spec.handbrakeBoost : 1.0;
    const targetAngular =
      -steerInput * steeringGrip * spec.steerRate * gripScale * hbBoost * direction;

    const angularResponse = (state.handbrake ? 7.5 : 4.5) * gripScale;
    state.angularSpeed = lerp(
      state.angularSpeed,
      targetAngular,
      safeDt * angularResponse,
    );
    state.yaw = normalizeAngle(state.yaw + state.angularSpeed * safeDt);

    if (throttleInput < -0.05 && state.linearSpeed > 0.05) {
      state.linearSpeed = lerp(state.linearSpeed, 0, safeDt * 7.5 * gripScale);
      state.braking = true;
    } else if (throttleInput < -0.05) {
      state.linearSpeed = lerp(
        state.linearSpeed,
        throttleInput * spec.maxDriveSpeed * REVERSE_FACTOR,
        safeDt * 2.4 * gripScale,
      );
      state.braking = true;
    } else if (throttleInput > 0.05) {
      const cap = state.handbrake
        ? spec.maxDriveSpeed * 0.8
        : throttleInput * spec.maxDriveSpeed;
      const accelRate = state.handbrake ? spec.accelRate * 0.65 : spec.accelRate;
      state.linearSpeed = lerp(
        state.linearSpeed,
        cap,
        safeDt * accelRate * gripScale,
      );
      state.braking = false;
    } else {
      state.braking = state.handbrake && Math.abs(state.linearSpeed) > 0.2;
    }
  }

  if (state.handbrake) {
    state.linearSpeed *= Math.max(0, 1 - HANDBRAKE_SPEED_DAMP * safeDt);
  }
  const damp = BASE_LINEAR_DAMP * (0.6 + 0.4 * gripScale);
  state.linearSpeed *= Math.max(0, 1 - damp * safeDt);

  const rightX = Math.cos(state.yaw);
  const rightZ = -Math.sin(state.yaw);

  physics.setBodyDriveImpulse(
    body,
    rightX,
    rightZ,
    state.linearSpeed * spec.driveTorque * safeDt,
  );
}

export function updateChassisKinematics(
  body: RigidBody,
  state: ChassisState,
  spec: VehicleSpec,
  steerInput: number,
  traction: number,
  dt: number,
): { worldSpeed: number } {
  const vel = body.motionProperties.linearVelocity;
  const worldSpeed = Math.hypot(vel[0], vel[2]);

  state.acceleration = lerp(
    state.acceleration,
    state.linearSpeed + 0.25 * state.linearSpeed * Math.abs(state.linearSpeed),
    dt * 1.4,
  );

  const targetPitch = clamp(
    -(state.linearSpeed - state.acceleration) / 5.5,
    -0.14,
    0.14,
  );
  const rawRoll = clamp(
    -(steerInput / 4.2) * state.linearSpeed * spec.rollScale,
    -0.38,
    0.38,
  );
  const targetRoll = spec.leanInward ? -rawRoll : rawRoll;

  state.bodyPitch = lerpAngle(state.bodyPitch, targetPitch, dt * 10);
  state.bodyRoll = lerpAngle(state.bodyRoll, targetRoll, dt * 7);

  const targetSteerAngle = -steerInput / 1.5;
  state.steerAngle = lerpAngle(state.steerAngle, targetSteerAngle, dt * 10);
  state.wheelSpin += state.acceleration * dt * 16;

  const rightX = Math.cos(state.yaw);
  const rightZ = -Math.sin(state.yaw);
  const fwdX = Math.sin(state.yaw);
  const fwdZ = Math.cos(state.yaw);

  let lateralSlip = 0;
  if (worldSpeed > 2.5) {
    const sideSpeed = Math.abs(vel[0] * rightX + vel[2] * rightZ);
    lateralSlip = (sideSpeed / worldSpeed) * 2.2;
  }

  const accelDrift = Math.abs(state.linearSpeed - state.acceleration);
  const rollDrift = Math.abs(state.bodyRoll) * (spec.leanInward ? 0.5 : 2.1);
  const hbBonus = state.handbrake && worldSpeed > 3.0 ? 0.65 : 0;
  const forwardAlignment =
    worldSpeed > 1 ? Math.abs(vel[0] * fwdX + vel[2] * fwdZ) / worldSpeed : 1;
  const sidewaysFactor = (1 - forwardAlignment) * 1.8;
  const iceBoost = traction < 0.85 ? 1.25 : 1.0;

  state.driftIntensity =
    (accelDrift + rollDrift + lateralSlip + hbBonus + sidewaysFactor) *
    spec.driftScale *
    iceBoost;

  return { worldSpeed };
}

export interface AiActorRuntime {
  id: string;
  kind: ActorKind;
  vehicleKind: VehicleKind;
  paintId: string;
  body: RigidBody;
  chassis: ChassisState;
  spec: VehicleSpec;
  laneOffset: number;
  speedCapFactor: number;
  pathIndex: number;
  lap: number;
  nextCheckpoint: number;
  nodeKey: string;
  prevNodeKey: string;
  stuckTimer: number;
  reverseTimer: number;
  sirenOn: boolean;
  lastSteer: number;
}

export function steerTowardPoint(
  bodyX: number,
  bodyZ: number,
  currentYaw: number,
  targetX: number,
  targetZ: number,
  maxSpeedFactor: number,
  reverseTimer: number,
): VehicleInput {
  if (reverseTimer > 0) {
    return {
      steer: 0.7,
      throttle: -0.75,
      handbrake: false,
      touchActive: false,
      touchX: 0,
      touchZ: 0,
    };
  }

  const dx = targetX - bodyX;
  const dz = targetZ - bodyZ;
  const desiredYaw = Math.atan2(dx, dz);
  const diff = normalizeAngle(desiredYaw - currentYaw);

  // Positive diff -> target is to the left (+yaw), negative steer turns left
  const steer = clamp(-diff * 1.75, -1, 1);
  const absDiff = Math.abs(diff);

  let throttle = maxSpeedFactor;
  let handbrake = false;
  if (absDiff > 0.85) {
    throttle = 0.45 * maxSpeedFactor;
    handbrake = true;
  } else if (absDiff > 0.42) {
    throttle = 0.72 * maxSpeedFactor;
  }

  return {
    steer,
    throttle,
    handbrake,
    touchActive: false,
    touchX: 0,
    touchZ: 0,
  };
}

export function updateAiProgressAndTarget(
  actor: AiActorRuntime,
  circuitPath: Array<{ x: number; z: number; yaw: number }>,
  checkpoints: RaceCheckpoint[],
  roadNodes: Map<string, RoadNode>,
  playerPos: { x: number; z: number },
  wantedLevel: 0 | 1 | 2,
  allPositions: Array<{ id: string; x: number; z: number }>,
  dt: number,
): VehicleInput {
  const pos = actor.body.position;
  const vel = actor.body.motionProperties.linearVelocity;
  const speed = Math.hypot(vel[0], vel[2]);

  if (actor.reverseTimer > 0) {
    actor.reverseTimer = Math.max(0, actor.reverseTimer - dt);
  } else if (speed < 0.9) {
    actor.stuckTimer += dt;
    if (actor.stuckTimer > 1.05) {
      actor.reverseTimer = 0.55;
      actor.stuckTimer = 0;
    }
  } else {
    actor.stuckTimer = Math.max(0, actor.stuckTimer - dt * 2);
  }

  if (actor.kind === 'racer' && circuitPath.length > 0) {
    const currWp = circuitPath[actor.pathIndex % circuitPath.length];
    if (Math.hypot(currWp.x - pos[0], currWp.z - pos[2]) < 6.8) {
      actor.pathIndex = (actor.pathIndex + 1) % circuitPath.length;
    }

    if (checkpoints.length > 0) {
      const cp = checkpoints[actor.nextCheckpoint % checkpoints.length];
      if (Math.hypot(cp.x - pos[0], cp.z - pos[2]) < cp.radius + 1.5) {
        actor.nextCheckpoint++;
        if (actor.nextCheckpoint >= checkpoints.length) {
          actor.nextCheckpoint = 0;
          actor.lap++;
        }
      }
    }

    const lookahead = circuitPath[(actor.pathIndex + 1) % circuitPath.length];
    const rightX = Math.cos(lookahead.yaw);
    const rightZ = -Math.sin(lookahead.yaw);
    const tx = lookahead.x + rightX * actor.laneOffset;
    const tz = lookahead.z + rightZ * actor.laneOffset;

    return steerTowardPoint(
      pos[0],
      pos[2],
      actor.chassis.yaw,
      tx,
      tz,
      actor.speedCapFactor,
      actor.reverseTimer,
    );
  }

  // Traffic or Police using road graph
  const currentNode = roadNodes.get(actor.nodeKey);
  if (actor.kind === 'police') {
    actor.sirenOn = wantedLevel > 0;
  }

  if (actor.kind === 'police' && wantedLevel > 0) {
    const distToPlayer = Math.hypot(playerPos.x - pos[0], playerPos.z - pos[2]);
    if (distToPlayer < 17) {
      return steerTowardPoint(
        pos[0],
        pos[2],
        actor.chassis.yaw,
        playerPos.x,
        playerPos.z,
        1.04,
        actor.reverseTimer,
      );
    }

    // BFS shortest path on road graph toward player's nearest road node
    const startKey = findNearestNodeKey(roadNodes, pos[0], pos[2]);
    const goalKey = findNearestNodeKey(roadNodes, playerPos.x, playerPos.z);
    const nextStepKey = bfsNextNode(roadNodes, startKey, goalKey);
    const targetNode = roadNodes.get(nextStepKey) ?? currentNode;
    if (targetNode) {
      actor.nodeKey = nextStepKey;
      return steerTowardPoint(
        pos[0],
        pos[2],
        actor.chassis.yaw,
        targetNode.x,
        targetNode.z,
        1.02,
        actor.reverseTimer,
      );
    }
  }

  // Patrol / calm traffic along RoadNode neighbors
  let target = currentNode;
  if (
    target &&
    Math.hypot(target.x - pos[0], target.z - pos[2]) < 5.2 &&
    target.neighbors.length > 0
  ) {
    const candidates = target.neighbors.filter(
      (n) => `${n.gx},${n.gz}` !== actor.prevNodeKey,
    );
    const pool = candidates.length > 0 ? candidates : target.neighbors;
    const pickedIdx =
      Math.abs(
        actor.id.charCodeAt(actor.id.length - 1) +
          target.gx * 7 +
          target.gz * 13,
      ) % pool.length;
    const nextCoord = pool[pickedIdx];
    actor.prevNodeKey = actor.nodeKey;
    actor.nodeKey = `${nextCoord.gx},${nextCoord.gz}`;
    target = roadNodes.get(actor.nodeKey);
  }

  const tx = target ? target.x : pos[0] + Math.sin(actor.chassis.yaw) * 8;
  const tz = target ? target.z : pos[2] + Math.cos(actor.chassis.yaw) * 8;

  // Traffic slows down for vehicles directly ahead
  let throttleScale = actor.speedCapFactor;
  const fwdX = Math.sin(actor.chassis.yaw);
  const fwdZ = Math.cos(actor.chassis.yaw);
  for (const other of allPositions) {
    if (other.id === actor.id) continue;
    const ox = other.x - pos[0];
    const oz = other.z - pos[2];
    const dist = Math.hypot(ox, oz);
    if (dist > 0.1 && dist < 7.5) {
      const ahead = (ox * fwdX + oz * fwdZ) / dist;
      if (ahead > 0.65) {
        throttleScale = 0;
        break;
      }
    }
  }

  return steerTowardPoint(
    pos[0],
    pos[2],
    actor.chassis.yaw,
    tx,
    tz,
    throttleScale,
    actor.reverseTimer,
  );
}

export function findNearestNodeKey(
  nodes: Map<string, RoadNode>,
  x: number,
  z: number,
): string {
  let bestKey = '';
  let bestDist = Infinity;
  for (const [key, node] of nodes) {
    const d = Math.hypot(node.x - x, node.z - z);
    if (d < bestDist) {
      bestDist = d;
      bestKey = key;
    }
  }
  return bestKey;
}

function bfsNextNode(
  nodes: Map<string, RoadNode>,
  startKey: string,
  goalKey: string,
): string {
  if (!startKey || !goalKey || startKey === goalKey) return goalKey || startKey;
  const visited = new Set<string>([startKey]);
  const parent = new Map<string, string>();
  const queue: string[] = [startKey];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (curr === goalKey) break;
    const node = nodes.get(curr);
    if (!node) continue;
    for (const n of node.neighbors) {
      const nKey = `${n.gx},${n.gz}`;
      if (!visited.has(nKey) && nodes.has(nKey)) {
        visited.add(nKey);
        parent.set(nKey, curr);
        queue.push(nKey);
      }
    }
  }

  if (!parent.has(goalKey)) return startKey;
  let step = goalKey;
  while (parent.get(step) && parent.get(step) !== startKey) {
    step = parent.get(step)!;
  }
  return step;
}

export function toActorSnapshot(
  actor: AiActorRuntime,
  worldSpeed: number,
): ActorSnapshot {
  const pos = actor.body.position;
  const vel = actor.body.motionProperties.linearVelocity;
  void worldSpeed;
  return {
    id: actor.id,
    kind: actor.kind,
    vehicleKind: actor.vehicleKind,
    paintId: actor.paintId,
    x: pos[0],
    y: pos[1] - actor.spec.sphereRadius,
    z: pos[2],
    vx: vel[0],
    vy: vel[1],
    vz: vel[2],
    yaw: actor.chassis.yaw,
    steerAngle: actor.chassis.steerAngle,
    bodyPitch: actor.chassis.bodyPitch,
    bodyRoll: actor.chassis.bodyRoll,
    wheelSpin: actor.chassis.wheelSpin,
    driftIntensity: actor.chassis.driftIntensity,
    braking: actor.chassis.braking,
    sirenOn: actor.sirenOn,
  };
}
