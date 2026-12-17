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
  vehicleBody: RigidBody;
  readonly objectLayerMoving: number;
  readonly objectLayerStatic: number;
  private groundBody: RigidBody;
  private readonly actorBodies = new Map<string, RigidBody>();
  private lastImpactSpeed = 0;
  private readonly contactListener: Listener;

  constructor(map: CityMapData, playerRadius = 0.95, playerMass = 1000) {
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

    const groundHalf = Math.max(map.width, map.depth) * map.cellSize * 0.65;
    this.groundBody = rigidBody.create(this.world, {
      shape: box.create({ halfExtents: [groundHalf, 0.25, groundHalf] }),
      motionType: MotionType.STATIC,
      objectLayer: this.objectLayerStatic,
      position: [0, -0.25, 0],
      friction: 5.0,
      restitution: 0.0,
    });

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

    this.vehicleBody = this.createDynamicSphere(
      map.spawn.x,
      playerRadius,
      map.spawn.z,
      playerRadius,
      playerMass,
    );

    this.contactListener = {
      onContactAdded: (bodyA, bodyB, manifold) => {
        if (bodyA !== this.vehicleBody && bodyB !== this.vehicleBody) return;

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

  private createDynamicSphere(
    x: number,
    y: number,
    z: number,
    radius: number,
    mass: number,
  ): RigidBody {
    return rigidBody.create(this.world, {
      shape: sphere.create({ radius }),
      motionType: MotionType.DYNAMIC,
      objectLayer: this.objectLayerMoving,
      position: [x, y, z],
      mass,
      friction: 5.0,
      restitution: 0.12,
      linearDamping: 0.12,
      angularDamping: 3.8,
      gravityFactor: 1.5,
      motionQuality: MotionQuality.LINEAR_CAST,
      allowSleeping: false,
    });
  }

  replacePlayerBody(
    x: number,
    y: number,
    z: number,
    radius: number,
    mass: number,
  ): void {
    rigidBody.remove(this.world, this.vehicleBody);
    this.vehicleBody = this.createDynamicSphere(x, y, z, radius, mass);
    this.lastImpactSpeed = 0;
  }

  setGroundFriction(friction: number): void {
    this.groundBody.friction = friction;
  }

  createActorBody(
    id: string,
    x: number,
    y: number,
    z: number,
    radius: number,
    mass: number,
  ): RigidBody {
    const existing = this.actorBodies.get(id);
    if (existing) {
      rigidBody.remove(this.world, existing);
    }
    const body = this.createDynamicSphere(x, y, z, radius, mass);
    this.actorBodies.set(id, body);
    return body;
  }

  removeActorBody(id: string): void {
    const body = this.actorBodies.get(id);
    if (body) {
      rigidBody.remove(this.world, body);
      this.actorBodies.delete(id);
    }
  }

  clearActorBodies(): void {
    for (const body of this.actorBodies.values()) {
      rigidBody.remove(this.world, body);
    }
    this.actorBodies.clear();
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

  setBodyDriveImpulse(
    body: RigidBody,
    rightX: number,
    rightZ: number,
    drive: number,
  ): void {
    const ang = body.motionProperties.angularVelocity;
    rigidBody.setAngularVelocity(this.world, body, [
      ang[0] + rightX * drive,
      ang[1],
      ang[2] + rightZ * drive,
    ]);
  }

  setDriveAngularImpulse(rightX: number, rightZ: number, drive: number): void {
    this.setBodyDriveImpulse(this.vehicleBody, rightX, rightZ, drive);
  }

  resetBody(body: RigidBody, x: number, y: number, z: number): void {
    rigidBody.setPosition(this.world, body, [x, y, z], true);
    rigidBody.setLinearVelocity(this.world, body, [0, 0, 0]);
    rigidBody.setAngularVelocity(this.world, body, [0, 0, 0]);
  }

  resetVehicle(x: number, y: number, z: number): void {
    this.resetBody(this.vehicleBody, x, y, z);
    this.lastImpactSpeed = 0;
  }

  getPosition(): readonly [number, number, number] {
    return this.vehicleBody.position;
  }

  getLinearVelocity(): readonly [number, number, number] {
    return this.vehicleBody.motionProperties.linearVelocity;
  }
}
