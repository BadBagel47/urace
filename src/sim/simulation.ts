import {
  createChassisState,
  findNearestNodeKey,
  stepChassisControl,
  toActorSnapshot,
  updateAiProgressAndTarget,
  updateChassisKinematics,
  type AiActorRuntime,
  type ChassisState,
} from './ai.ts';
import {
  extractAiCircuitPath,
  extractCircuitCheckpoints,
  extractSpeedTraps,
  generateRoadGraph,
} from './cityMap.ts';
import { CityPhysicsWorld } from './physics.ts';
import { GhostRecorder, ReplayBuffer } from './replay.ts';
import type {
  ActorSnapshot,
  CityMapData,
  GameMode,
  GetawayState,
  PoliceState,
  RaceCheckpoint,
  RaceState,
  RoadNode,
  SeasonPreset,
  SpeedTrapZone,
  VehicleInput,
  VehicleKind,
  VehicleSnapshot,
  WorldFrameSnapshot,
  WorldTarget,
} from './types.ts';
import { VEHICLE_SPECS } from './vehicles.ts';

export const FIXED_DT = 1 / 60;

const SEASON_TRACTION: Record<SeasonPreset, number> = {
  summer: 1.0,
  night: 0.98,
  autumn: 0.88,
  winter: 0.72,
};

const SEASON_FRICTION: Record<SeasonPreset, number> = {
  summer: 5.0,
  night: 4.8,
  autumn: 4.1,
  winter: 2.6,
};

const TOTAL_RACE_LAPS = 3;

export class GameSimulation {
  map: CityMapData;
  private physics: CityPhysicsWorld;
  private playerChassis: ChassisState;

  private mode: GameMode = 'free';
  private season: SeasonPreset = 'summer';
  private vehicleKind: VehicleKind = 'coupe';
  private paintId = 'crimson';
  private trafficEnabled = true;
  private policeEnabled = true;

  private tick = 0;
  private timeMs = 0;
  private impactSpeed = 0;

  private circuitPath: Array<{ x: number; z: number; yaw: number; gx: number; gz: number }> = [];
  private checkpoints: RaceCheckpoint[] = [];
  private speedTraps: SpeedTrapZone[] = [];
  private roadNodeList: RoadNode[] = [];
  private roadNodes = new Map<string, RoadNode>();

  private actors: AiActorRuntime[] = [];
  private actorSnapshots: ActorSnapshot[] = [];

  private race: RaceState;
  private police: PoliceState;
  private getaway: GetawayState;

  private readonly replayBuffer = new ReplayBuffer(1800);
  private readonly ghostRecorder = new GhostRecorder();
  private lastWantedTriggerAtMs = -10000;

  constructor(map: CityMapData) {
    this.map = map;
    const spec = VEHICLE_SPECS[this.vehicleKind];
    this.physics = new CityPhysicsWorld(map, spec.sphereRadius, spec.mass);
    this.playerChassis = createChassisState(map.spawn.yaw);

    this.race = this.createInitialRaceState();
    this.police = this.createInitialPoliceState();
    this.getaway = this.createInitialGetawayState();

    this.rebuildMapMetadata();
    this.spawnActorsForMode();
  }

  private createInitialRaceState(): RaceState {
    return {
      phase: 'idle',
      countdownSec: 0,
      lap: 1,
      totalLaps: TOTAL_RACE_LAPS,
      nextCheckpoint: 0,
      lapTimeMs: 0,
      totalTimeMs: 0,
      bestLapMs: null,
      position: 1,
      totalRacers: 1,
      hasGhost: false,
    };
  }

  private createInitialPoliceState(): PoliceState {
    return {
      enabled: this.policeEnabled,
      wantedLevel: 0,
      bustProgress: 0,
      escapeProgress: 0,
      busted: false,
      speedTrapFlashSec: 0,
    };
  }

  private createInitialGetawayState(): GetawayState {
    return {
      phase: 'idle',
      pickupX: 0,
      pickupZ: 0,
      safehouseX: 0,
      safehouseZ: 0,
      cash: 0,
      jobsCompleted: 0,
      statusText: '',
    };
  }

  private rebuildMapMetadata(): void {
    this.circuitPath = extractAiCircuitPath(this.map);
    this.checkpoints = extractCircuitCheckpoints(this.map);
    this.speedTraps = extractSpeedTraps(this.map);
    this.roadNodeList = generateRoadGraph(this.map);
    this.roadNodes = new Map(
      this.roadNodeList.map((n) => [`${n.gx},${n.gz}`, n]),
    );
  }

  loadMap(map: CityMapData): WorldFrameSnapshot {
    this.map = map;
    const spec = VEHICLE_SPECS[this.vehicleKind];
    this.physics = new CityPhysicsWorld(map, spec.sphereRadius, spec.mass);
    this.physics.setGroundFriction(SEASON_FRICTION[this.season]);
    this.playerChassis = createChassisState(map.spawn.yaw);
    this.ghostRecorder.clearAll();
    this.replayBuffer.clear();
    this.rebuildMapMetadata();
    return this.reset();
  }

  setVehicleKind(kind: VehicleKind): void {
    if (this.vehicleKind === kind) return;
    this.vehicleKind = kind;
    const spec = VEHICLE_SPECS[kind];
    const pos = this.physics.getPosition();
    this.physics.replacePlayerBody(
      pos[0],
      spec.sphereRadius,
      pos[2],
      spec.sphereRadius,
      spec.mass,
    );
  }

  setPaintId(paintId: string): void {
    this.paintId = paintId;
  }

  setSeason(season: SeasonPreset): void {
    this.season = season;
    this.physics.setGroundFriction(SEASON_FRICTION[season]);
  }

  setTrafficEnabled(enabled: boolean): void {
    this.trafficEnabled = enabled;
    if (this.mode !== 'race') {
      this.spawnActorsForMode();
    }
  }

  setPoliceEnabled(enabled: boolean): void {
    this.policeEnabled = enabled;
    this.police.enabled = enabled;
    if (!enabled && this.mode !== 'getaway') {
      this.police.wantedLevel = 0;
      this.police.bustProgress = 0;
      this.police.escapeProgress = 0;
      this.police.busted = false;
    }
    if (this.mode !== 'race') {
      this.spawnActorsForMode();
    }
  }

  setMode(mode: GameMode): WorldFrameSnapshot {
    this.mode = mode;
    this.replayBuffer.clear();
    this.ghostRecorder.resetCurrentLap();
    return this.reset();
  }

  getMode(): GameMode {
    return this.mode;
  }

  getSeason(): SeasonPreset {
    return this.season;
  }

  getVehicleKind(): VehicleKind {
    return this.vehicleKind;
  }

  getReplayFrames(): readonly WorldFrameSnapshot[] {
    return this.replayBuffer.getFrames();
  }

  reset(): WorldFrameSnapshot {
    const spec = VEHICLE_SPECS[this.vehicleKind];
    this.physics.resetVehicle(
      this.map.spawn.x,
      spec.sphereRadius,
      this.map.spawn.z,
    );
    this.playerChassis = createChassisState(this.map.spawn.yaw);
    this.impactSpeed = 0;
    this.ghostRecorder.resetCurrentLap();

    this.police = {
      enabled: this.mode === 'getaway' ? true : this.policeEnabled,
      wantedLevel: 0,
      bustProgress: 0,
      escapeProgress: 0,
      busted: false,
      speedTrapFlashSec: 0,
    };

    if (this.mode === 'race') {
      this.race = {
        phase: 'countdown',
        countdownSec: 3.0,
        lap: 1,
        totalLaps: TOTAL_RACE_LAPS,
        nextCheckpoint: 0,
        lapTimeMs: 0,
        totalTimeMs: 0,
        bestLapMs: this.race.bestLapMs,
        position: 1,
        totalRacers: 4,
        hasGhost: this.ghostRecorder.hasGhost(),
      };
      this.getaway = this.createInitialGetawayState();
    } else if (this.mode === 'getaway') {
      this.race = this.createInitialRaceState();
      this.setupNextGetawayJob(this.getaway.cash, this.getaway.jobsCompleted);
    } else {
      this.race = this.createInitialRaceState();
      this.getaway = this.createInitialGetawayState();
    }

    this.spawnActorsForMode();
    return this.getWorldSnapshot();
  }

  private setupNextGetawayJob(cash: number, jobsCompleted: number): void {
    const nodes = this.roadNodeList;
    if (nodes.length < 2) {
      this.getaway = {
        phase: 'pickup',
        pickupX: this.map.spawn.x + 15,
        pickupZ: this.map.spawn.z,
        safehouseX: this.map.spawn.x - 15,
        safehouseZ: this.map.spawn.z,
        cash,
        jobsCompleted,
        statusText: 'Pick up crew',
      };
      return;
    }

    // Choose pickup far from player, then safehouse far from pickup
    let pickup = nodes[0];
    let bestPickupScore = -1;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const dist = Math.hypot(n.x - this.map.spawn.x, n.z - this.map.spawn.z);
      const offsetBias = ((i + jobsCompleted * 5) % nodes.length) * 0.6;
      if (dist + offsetBias > bestPickupScore && dist > 22) {
        bestPickupScore = dist + offsetBias;
        pickup = n;
      }
    }

    let safehouse = nodes[nodes.length - 1];
    let bestSafeDist = -1;
    for (const n of nodes) {
      const dist = Math.hypot(n.x - pickup.x, n.z - pickup.z);
      if (dist > bestSafeDist) {
        bestSafeDist = dist;
        safehouse = n;
      }
    }

    this.getaway = {
      phase: 'pickup',
      pickupX: pickup.x,
      pickupZ: pickup.z,
      safehouseX: safehouse.x,
      safehouseZ: safehouse.z,
      cash,
      jobsCompleted,
      statusText: 'Pick up crew',
    };
  }

  private spawnActorsForMode(): void {
    this.physics.clearActorBodies();
    this.actors = [];

    if (this.mode === 'race') {
      const fwdX = Math.sin(this.map.spawn.yaw);
      const fwdZ = Math.cos(this.map.spawn.yaw);
      const rightX = Math.cos(this.map.spawn.yaw);
      const rightZ = -Math.sin(this.map.spawn.yaw);

      const rivalDefs: Array<{
        id: string;
        vehicleKind: VehicleKind;
        paintId: string;
        back: number;
        side: number;
        laneOffset: number;
        speedCap: number;
      }> = [
        {
          id: 'racer-1',
          vehicleKind: 'coupe',
          paintId: 'solar',
          back: 4.5,
          side: -2.0,
          laneOffset: -1.8,
          speedCap: 0.9,
        },
        {
          id: 'racer-2',
          vehicleKind: 'wagon',
          paintId: 'nordic-teal',
          back: 4.5,
          side: 2.0,
          laneOffset: 1.8,
          speedCap: 0.86,
        },
        {
          id: 'racer-3',
          vehicleKind: 'coupe',
          paintId: 'cobalt',
          back: 9.0,
          side: -1.6,
          laneOffset: 0.0,
          speedCap: 0.93,
        },
      ];

      for (const r of rivalDefs) {
        const sx = this.map.spawn.x - fwdX * r.back + rightX * r.side;
        const sz = this.map.spawn.z - fwdZ * r.back + rightZ * r.side;
        const spec = VEHICLE_SPECS[r.vehicleKind];
        const body = this.physics.createActorBody(
          r.id,
          sx,
          spec.sphereRadius,
          sz,
          spec.sphereRadius,
          spec.mass,
        );
        this.actors.push({
          id: r.id,
          kind: 'racer',
          vehicleKind: r.vehicleKind,
          paintId: r.paintId,
          body,
          chassis: createChassisState(this.map.spawn.yaw),
          spec,
          laneOffset: r.laneOffset,
          speedCapFactor: r.speedCap,
          pathIndex: 1,
          lap: 1,
          nextCheckpoint: 0,
          nodeKey: '',
          prevNodeKey: '',
          stuckTimer: 0,
          reverseTimer: 0,
          sirenOn: false,
          lastSteer: 0,
        });
      }
    } else {
      // Ambient traffic & police patrols placed on distant road nodes
      const distantNodes = this.roadNodeList.filter(
        (n) => Math.hypot(n.x - this.map.spawn.x, n.z - this.map.spawn.z) > 22,
      );
      const pool = distantNodes.length > 0 ? distantNodes : this.roadNodeList;

      if (this.trafficEnabled && pool.length > 0) {
        const trafficDefs: Array<{
          id: string;
          vehicleKind: VehicleKind;
          paintId: string;
          nodeIdx: number;
          speedCap: number;
        }> = [
          { id: 'traffic-1', vehicleKind: 'wagon', paintId: 'chalk', nodeIdx: 1, speedCap: 0.44 },
          { id: 'traffic-2', vehicleKind: 'van', paintId: 'solar', nodeIdx: 5, speedCap: 0.4 },
          { id: 'traffic-3', vehicleKind: 'coupe', paintId: 'nordic-teal', nodeIdx: 11, speedCap: 0.48 },
          { id: 'traffic-4', vehicleKind: 'bike', paintId: 'cobalt', nodeIdx: 17, speedCap: 0.52 },
        ];
        for (const t of trafficDefs) {
          const node = pool[t.nodeIdx % pool.length];
          const spec = VEHICLE_SPECS[t.vehicleKind];
          const body = this.physics.createActorBody(
            t.id,
            node.x,
            spec.sphereRadius,
            node.z,
            spec.sphereRadius,
            spec.mass,
          );
          const nKey = `${node.gx},${node.gz}`;
          const firstNeighbor = node.neighbors[0];
          const yaw = firstNeighbor
            ? Math.atan2(
                (firstNeighbor.gx - node.gx) * this.map.cellSize,
                (firstNeighbor.gz - node.gz) * this.map.cellSize,
              )
            : 0;
          this.actors.push({
            id: t.id,
            kind: 'traffic',
            vehicleKind: t.vehicleKind,
            paintId: t.paintId,
            body,
            chassis: createChassisState(yaw),
            spec,
            laneOffset: 0,
            speedCapFactor: t.speedCap,
            pathIndex: 0,
            lap: 1,
            nextCheckpoint: 0,
            nodeKey: nKey,
            prevNodeKey: '',
            stuckTimer: 0,
            reverseTimer: 0,
            sirenOn: false,
            lastSteer: 0,
          });
        }
      }

      if ((this.policeEnabled || this.mode === 'getaway') && pool.length > 0) {
        const policeNodes = [
          pool[Math.floor(pool.length * 0.35) % pool.length],
          pool[Math.floor(pool.length * 0.78) % pool.length],
        ];
        policeNodes.forEach((node, idx) => {
          const id = `police-${idx + 1}`;
          const spec = VEHICLE_SPECS.coupe;
          const body = this.physics.createActorBody(
            id,
            node.x,
            spec.sphereRadius,
            node.z,
            spec.sphereRadius,
            spec.mass * 1.15,
          );
          const nKey = `${node.gx},${node.gz}`;
          this.actors.push({
            id,
            kind: 'police',
            vehicleKind: 'coupe',
            paintId: 'police',
            body,
            chassis: createChassisState(0),
            spec,
            laneOffset: 0,
            speedCapFactor: 0.52,
            pathIndex: 0,
            lap: 1,
            nextCheckpoint: 0,
            nodeKey: nKey,
            prevNodeKey: '',
            stuckTimer: 0,
            reverseTimer: 0,
            sirenOn: false,
            lastSteer: 0,
          });
        });
      }
    }

    this.actorSnapshots = this.actors.map((a) => toActorSnapshot(a, 0));
  }

  step(input: VehicleInput, dt: number = FIXED_DT): VehicleSnapshot {
    const safeDt = Math.max(0, Math.min(dt, 0.05));
    const traction = SEASON_TRACTION[this.season];
    const playerSpec = VEHICLE_SPECS[this.vehicleKind];

    this.tick++;
    this.timeMs += safeDt * 1000;

    // Freeze driving controls during countdown or after bust
    const controlsLocked =
      (this.mode === 'race' && this.race.phase === 'countdown') ||
      this.police.busted;

    const effectivePlayerInput: VehicleInput = controlsLocked
      ? {
          steer: 0,
          throttle: 0,
          handbrake: true,
          touchActive: false,
          touchX: 0,
          touchZ: 0,
        }
      : input;

    stepChassisControl(
      this.physics.vehicleBody,
      this.playerChassis,
      playerSpec,
      effectivePlayerInput,
      traction,
      this.physics,
      safeDt,
    );

    const playerPosRaw = this.physics.getPosition();
    const playerPos = { x: playerPosRaw[0], z: playerPosRaw[2] };

    const allPositions: Array<{ id: string; x: number; z: number }> = [
      { id: 'player', x: playerPos.x, z: playerPos.z },
      ...this.actors.map((a) => ({
        id: a.id,
        x: a.body.position[0],
        z: a.body.position[2],
      })),
    ];

    const actorInputs = new Map<string, VehicleInput>();
    for (const actor of this.actors) {
      if (controlsLocked && actor.kind === 'racer') {
        const idle: VehicleInput = {
          steer: 0,
          throttle: 0,
          handbrake: true,
          touchActive: false,
          touchX: 0,
          touchZ: 0,
        };
        actorInputs.set(actor.id, idle);
        stepChassisControl(
          actor.body,
          actor.chassis,
          actor.spec,
          idle,
          traction,
          this.physics,
          safeDt,
        );
        continue;
      }

      const aiInput = updateAiProgressAndTarget(
        actor,
        this.circuitPath,
        this.checkpoints,
        this.roadNodes,
        playerPos,
        this.police.wantedLevel,
        allPositions,
        safeDt,
      );
      actor.lastSteer = aiInput.steer;
      actorInputs.set(actor.id, aiInput);
      stepChassisControl(
        actor.body,
        actor.chassis,
        actor.spec,
        aiInput,
        traction,
        this.physics,
        safeDt,
      );
    }

    this.physics.step(safeDt);
    this.impactSpeed = this.physics.consumeImpactSpeed();

    const postPos = this.physics.getPosition();
    if (postPos[1] < -10) {
      this.reset();
      return this.getSnapshot();
    }

    const playerSteerEff = controlsLocked
      ? 0
      : effectivePlayerInput.touchActive
        ? 0
        : effectivePlayerInput.steer;

    const { worldSpeed } = updateChassisKinematics(
      this.physics.vehicleBody,
      this.playerChassis,
      playerSpec,
      playerSteerEff,
      traction,
      safeDt,
    );

    this.actorSnapshots = this.actors.map((actor) => {
      if (actor.body.position[1] < -10) {
        const fallback = this.roadNodeList[0] ?? { x: this.map.spawn.x, z: this.map.spawn.z };
        this.physics.resetBody(
          actor.body,
          fallback.x,
          actor.spec.sphereRadius,
          fallback.z,
        );
      }
      const aiInput = actorInputs.get(actor.id);
      const res = updateChassisKinematics(
        actor.body,
        actor.chassis,
        actor.spec,
        aiInput?.steer ?? 0,
        traction,
        safeDt,
      );
      return toActorSnapshot(actor, res.worldSpeed);
    });

    this.updateRaceMode(safeDt);
    this.updatePoliceAndGetaway(safeDt, worldSpeed);

    const worldSnap = this.getWorldSnapshot();
    this.replayBuffer.push(worldSnap);

    return worldSnap.player;
  }

  private updateRaceMode(dt: number): void {
    if (this.mode !== 'race') return;

    if (this.race.phase === 'countdown') {
      this.race.countdownSec = Math.max(0, this.race.countdownSec - dt);
      if (this.race.countdownSec <= 0) {
        this.race.phase = 'racing';
      }
      return;
    }

    if (this.race.phase !== 'racing' || this.checkpoints.length === 0) return;

    this.race.lapTimeMs += dt * 1000;
    this.race.totalTimeMs += dt * 1000;

    const pos = this.physics.getPosition();
    this.ghostRecorder.recordFrame({
      timeMs: this.race.lapTimeMs,
      x: pos[0],
      y: pos[1] - VEHICLE_SPECS[this.vehicleKind].sphereRadius,
      z: pos[2],
      yaw: this.playerChassis.yaw,
      bodyPitch: this.playerChassis.bodyPitch,
      bodyRoll: this.playerChassis.bodyRoll,
      steerAngle: this.playerChassis.steerAngle,
      wheelSpin: this.playerChassis.wheelSpin,
      vehicleKind: this.vehicleKind,
    });

    const targetCp = this.checkpoints[this.race.nextCheckpoint];
    if (
      targetCp &&
      Math.hypot(targetCp.x - pos[0], targetCp.z - pos[2]) < targetCp.radius
    ) {
      this.race.nextCheckpoint++;
      if (this.race.nextCheckpoint >= this.checkpoints.length) {
        this.race.nextCheckpoint = 0;
        const completedLapTime = this.race.lapTimeMs;
        const isBest =
          this.race.bestLapMs === null || completedLapTime < this.race.bestLapMs;
        if (isBest) {
          this.race.bestLapMs = completedLapTime;
        }
        this.ghostRecorder.completeLap(isBest);
        this.race.hasGhost = this.ghostRecorder.hasGhost();
        this.race.lapTimeMs = 0;

        if (this.race.lap >= this.race.totalLaps) {
          this.race.phase = 'finished';
        } else {
          this.race.lap++;
        }
      }
    }

    // Live position rank across player + AI racers
    const playerScore = this.computeRaceProgressScore(
      this.race.phase === 'finished' ? this.race.totalLaps + 1 : this.race.lap,
      this.race.nextCheckpoint,
      pos[0],
      pos[2],
    );
    let aheadCount = 0;
    for (const actor of this.actors) {
      if (actor.kind !== 'racer') continue;
      const aPos = actor.body.position;
      const aScore = this.computeRaceProgressScore(
        actor.lap,
        actor.nextCheckpoint,
        aPos[0],
        aPos[2],
      );
      if (aScore > playerScore) aheadCount++;
    }
    this.race.position = 1 + aheadCount;
  }

  private computeRaceProgressScore(
    lap: number,
    nextCheckpoint: number,
    x: number,
    z: number,
  ): number {
    const cp = this.checkpoints[nextCheckpoint % Math.max(1, this.checkpoints.length)];
    const dist = cp ? Math.hypot(cp.x - x, cp.z - z) : 0;
    return lap * 10000 + nextCheckpoint * 250 - dist;
  }

  private updatePoliceAndGetaway(dt: number, worldSpeed: number): void {
    if (this.mode === 'race') return;

    const pos = this.physics.getPosition();
    if (this.police.speedTrapFlashSec > 0) {
      this.police.speedTrapFlashSec = Math.max(
        0,
        this.police.speedTrapFlashSec - dt,
      );
    }

    const displayKmh = Math.round(
      worldSpeed * VEHICLE_SPECS[this.vehicleKind].displayKmhScale,
    );

    if (this.police.enabled && !this.police.busted) {
      for (const trap of this.speedTraps) {
        if (
          Math.hypot(trap.x - pos[0], trap.z - pos[2]) < trap.radius &&
          displayKmh > trap.limitKmh &&
          this.timeMs - this.lastWantedTriggerAtMs > 2500
        ) {
          this.lastWantedTriggerAtMs = this.timeMs;
          this.police.wantedLevel = Math.max(1, this.police.wantedLevel) as 1 | 2;
          this.police.speedTrapFlashSec = 1.6;
        }
      }

      if (this.police.wantedLevel > 0) {
        let minPoliceDist = Infinity;
        for (const actor of this.actors) {
          if (actor.kind !== 'police') continue;
          const d = Math.hypot(
            actor.body.position[0] - pos[0],
            actor.body.position[2] - pos[2],
          );
          if (d < minPoliceDist) minPoliceDist = d;
        }

        if (minPoliceDist < 5.4 && worldSpeed < 3.6) {
          this.police.bustProgress = Math.min(
            1,
            this.police.bustProgress + dt / 2.5,
          );
          this.police.escapeProgress = 0;
          if (this.police.bustProgress >= 1) {
            this.police.busted = true;
            if (this.mode === 'getaway') {
              this.getaway.phase = 'busted';
              this.getaway.statusText = 'Busted!';
            }
          }
        } else {
          this.police.bustProgress = Math.max(
            0,
            this.police.bustProgress - dt * 0.65,
          );
          if (minPoliceDist > 24 && this.mode !== 'getaway') {
            this.police.escapeProgress = Math.min(
              1,
              this.police.escapeProgress + dt / 5.0,
            );
            if (this.police.escapeProgress >= 1) {
              this.police.wantedLevel = 0;
              this.police.escapeProgress = 0;
            }
          } else {
            this.police.escapeProgress = Math.max(
              0,
              this.police.escapeProgress - dt * 0.4,
            );
          }
        }
      }
    }

    if (this.mode === 'getaway' && !this.police.busted) {
      if (this.getaway.phase === 'pickup') {
        const dPickup = Math.hypot(
          this.getaway.pickupX - pos[0],
          this.getaway.pickupZ - pos[2],
        );
        if (dPickup < 5.6 && worldSpeed < 10.5) {
          this.getaway.phase = 'deliver';
          this.getaway.statusText = 'Get to safehouse';
          this.police.wantedLevel = 2;
          this.police.bustProgress = 0;
          this.police.escapeProgress = 0;
        }
      } else if (this.getaway.phase === 'deliver') {
        const dSafe = Math.hypot(
          this.getaway.safehouseX - pos[0],
          this.getaway.safehouseZ - pos[2],
        );
        if (dSafe < 6.0) {
          const nextCash = this.getaway.cash + 5000;
          const nextJobs = this.getaway.jobsCompleted + 1;
          this.police.wantedLevel = 0;
          this.police.bustProgress = 0;
          this.police.escapeProgress = 0;
          this.setupNextGetawayJob(nextCash, nextJobs);
        }
      }
    }

    // Reposition stuck/remote police slightly nearer road nodes if way too far during chase
    void findNearestNodeKey;
  }

  getSnapshot(): VehicleSnapshot {
    const pos = this.physics.getPosition();
    const vel = this.physics.getLinearVelocity();
    const worldSpeed = Math.hypot(vel[0], vel[2]);
    const spec = VEHICLE_SPECS[this.vehicleKind];

    return {
      x: pos[0],
      y: pos[1] - spec.sphereRadius,
      z: pos[2],
      vx: vel[0],
      vy: vel[1],
      vz: vel[2],
      yaw: this.playerChassis.yaw,
      linearSpeed: this.playerChassis.linearSpeed,
      worldSpeed,
      displayKmh: Math.round(worldSpeed * spec.displayKmhScale),
      steerAngle: this.playerChassis.steerAngle,
      bodyPitch: this.playerChassis.bodyPitch,
      bodyRoll: this.playerChassis.bodyRoll,
      wheelSpin: this.playerChassis.wheelSpin,
      driftIntensity: this.playerChassis.driftIntensity,
      braking: this.playerChassis.braking,
      handbrake: this.playerChassis.handbrake,
      impactSpeed: this.impactSpeed,
    };
  }

  getWorldSnapshot(): WorldFrameSnapshot {
    const player = this.getSnapshot();

    let targetPos: WorldTarget | null = null;
    if (this.mode === 'race' && this.race.phase !== 'finished') {
      const cp = this.checkpoints[this.race.nextCheckpoint];
      if (cp) {
        targetPos = { x: cp.x, z: cp.z, kind: 'checkpoint' };
      }
    } else if (this.mode === 'getaway') {
      if (this.getaway.phase === 'pickup') {
        targetPos = {
          x: this.getaway.pickupX,
          z: this.getaway.pickupZ,
          kind: 'pickup',
        };
      } else if (this.getaway.phase === 'deliver') {
        targetPos = {
          x: this.getaway.safehouseX,
          z: this.getaway.safehouseZ,
          kind: 'safehouse',
        };
      }
    }

    const ghost =
      this.mode === 'race' && this.race.phase === 'racing'
        ? this.ghostRecorder.sample(this.race.lapTimeMs)
        : null;

    return {
      tick: this.tick,
      timeMs: this.timeMs,
      mode: this.mode,
      season: this.season,
      vehicleKind: this.vehicleKind,
      paintId: this.paintId,
      trafficEnabled: this.trafficEnabled,
      policeEnabled: this.police.enabled,
      player,
      actors: this.actorSnapshots,
      ghost,
      race: { ...this.race },
      police: { ...this.police },
      getaway: { ...this.getaway },
      checkpoints: this.checkpoints,
      speedTraps: this.speedTraps,
      targetPos,
    };
  }
}
