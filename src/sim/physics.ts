import {
  addBroadphaseLayer,
  addObjectLayer,
  box,
  createWorld,
  createWorldSettings,
  enableCollision,
  MotionQuality,
  MotionType,
  registerAll,
  rigidBody,
  sphere,
  updateWorld,
  type Listener,
  type RigidBody,
  type World,
} from 'crashcat';
import { buildCityColliders } from './cityMap.ts';
import type { CityMapData } from './types.ts';

let registered = false;

function ensureCrashcatRegistered(): void {
  if (!registered) {
    registerAll();
    registered = true;
  }
}

export class CityPhysicsWorld {
  readonly world: World;
  readonly vehicleBody: RigidBody;
  readonly objectLayerMoving: number;
  readonly objectLayerStatic: number;
  private lastImpactSpeed = 0;
  private readonly contactListener: Listener;

  constructor(map: CityMapData) {
    ensureCrashcatRegistered();

    const settings = createWorldSettings();
    settings.gravity = [0, -9.81, 0];

    const bplMoving = addBroadphaseLayer(settings);
    const bplStatic = addBroadphaseLayer(settings);
    this.objectLayerMoving = addObjectLayer(settings, bplMoving);
    this.objectLayerStatic = addObjectLayer(settings, bplStatic);

    enableCollision(settings, this.objectLayerMoving, this.objectLayerStatic);
    enableCollision(settings, this.objectLayerMoving, this.objectLayerMoving);

    this.world = createWorld(settings);

    // Flat ground plane spanning the entire city plus outer margin
    const groundHalf = Math.max(map.width, map.depth) * map.cellSize * 0.65;
    rigidBody.create(this.world, {
      shape: box.create({ halfExtents: [groundHalf, 0.25, groundHalf] }),
      motionType: MotionType.STATIC,
      objectLayer: this.objectLayerStatic,
      position: [0, -0.25, 0],
      friction: 5.0,
      restitution: 0.0,
    });

    // Low-friction static wall colliders so cars slide cleanly off buildings
    for (const col of buildCityColliders(map)) {
      rigidBody.create(this.world, {
        shape: box.create({ halfExtents: [col.hx, col.hy, col.hz] }),
        motionType: MotionType.STATIC,
        objectLayer: this.objectLayerStatic,
        position: [col.cx, col.cy, col.cz],
        friction: 0.0,
        restitution: 0.12,
      });
    }

    this.vehicleBody = rigidBody.create(this.world, {
      shape: sphere.create({ radius: 0.95 }),
      motionType: MotionType.DYNAMIC,
      objectLayer: this.objectLayerMoving,
      position: [map.spawn.x, map.spawn.y, map.spawn.z],
      mass: 1000,
      friction: 5.0,
      restitution: 0.1,
      linearDamping: 0.12,
      angularDamping: 3.8,
      gravityFactor: 1.5,
      motionQuality: MotionQuality.LINEAR_CAST,
      allowSleeping: false,
    });

    this.contactListener = {
      onContactAdded: (bodyA, bodyB, manifold) => {
        if (bodyA !== this.vehicleBody && bodyB !== this.vehicleBody) return;

        // Ignore gentle ground floor normal contacts (normal ~ +/-Y)
        const ny = Math.abs(manifold.worldSpaceNormal[1]);
        if (ny > 0.75) return;

        const vel = this.vehicleBody.motionProperties.linearVelocity;
        const speed = Math.hypot(vel[0], vel[2]);
        if (speed > this.lastImpactSpeed) {
          this.lastImpactSpeed = speed;
        }
      },
    };
  }

  step(dt: number): void {
    this.lastImpactSpeed = 0;
    updateWorld(this.world, this.contactListener, dt);
  }

  consumeImpactSpeed(): number {
    const impact = this.lastImpactSpeed;
    this.lastImpactSpeed = 0;
    return impact;
  }

  setDriveAngularImpulse(rightX: number, rightZ: number, drive: number): void {
    const ang = this.vehicleBody.motionProperties.angularVelocity;
    rigidBody.setAngularVelocity(this.world, this.vehicleBody, [
      ang[0] + rightX * drive,
      ang[1],
      ang[2] + rightZ * drive,
    ]);
  }

  resetVehicle(x: number, y: number, z: number): void {
    rigidBody.setPosition(this.world, this.vehicleBody, [x, y, z], true);
    rigidBody.setLinearVelocity(this.world, this.vehicleBody, [0, 0, 0]);
    rigidBody.setAngularVelocity(this.world, this.vehicleBody, [0, 0, 0]);
    this.lastImpactSpeed = 0;
  }

  getPosition(): readonly [number, number, number] {
    return this.vehicleBody.position;
  }

  getLinearVelocity(): readonly [number, number, number] {
    return this.vehicleBody.motionProperties.linearVelocity;
  }
}
