import { CityPhysicsWorld } from './physics.ts';
import type { CityMapData, VehicleInput, VehicleSnapshot } from './types.ts';

export const FIXED_DT = 1 / 60;

const MAX_DRIVE_SPEED = 1.65;
const REVERSE_FACTOR = 0.45;
const LINEAR_DAMP = 0.14;
const DRIVE_TORQUE = 64;
const STEER_RATE = 4.2;
const HANDBRAKE_STEER_BOOST = 1.38;
const HANDBRAKE_SPEED_DAMP = 0.65;
const SPHERE_RADIUS = 0.95;
const DISPLAY_KMH_SCALE = 7.2;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function lerpAngle(a: number, b: number, t: number): number {
  return a + normalizeAngle(b - a) * clamp(t, 0, 1);
}

export class GameSimulation {
  readonly map: CityMapData;
  private readonly physics: CityPhysicsWorld;

  private yaw: number;
  private linearSpeed = 0;
  private angularSpeed = 0;
  private acceleration = 0;
  private steerAngle = 0;
  private bodyPitch = 0;
  private bodyRoll = 0;
  private wheelSpin = 0;
  private driftIntensity = 0;
  private braking = false;
  private handbrake = false;
  private impactSpeed = 0;

  constructor(map: CityMapData) {
    this.map = map;
    this.physics = new CityPhysicsWorld(map);
    this.yaw = map.spawn.yaw;
  }

  reset(): VehicleSnapshot {
    this.physics.resetVehicle(this.map.spawn.x, this.map.spawn.y, this.map.spawn.z);
    this.yaw = this.map.spawn.yaw;
    this.linearSpeed = 0;
    this.angularSpeed = 0;
    this.acceleration = 0;
    this.steerAngle = 0;
    this.bodyPitch = 0;
    this.bodyRoll = 0;
    this.wheelSpin = 0;
    this.driftIntensity = 0;
    this.braking = false;
    this.handbrake = false;
    this.impactSpeed = 0;
    return this.getSnapshot();
  }

  step(input: VehicleInput, dt: number = FIXED_DT): VehicleSnapshot {
    const safeDt = Math.max(0, Math.min(dt, 0.05));
    let steerInput = clamp(input.steer, -1, 1);
    const throttleInput = clamp(input.throttle, -1, 1);
    this.handbrake = input.handbrake;

    if (
      input.touchActive &&
      (Math.abs(input.touchX) > 0.05 || Math.abs(input.touchZ) > 0.05)
    ) {
      // Touch virtual joystick defines desired world-space travel direction
      const targetAngle = Math.atan2(input.touchX, input.touchZ);
      this.yaw = lerpAngle(this.yaw, targetAngle, 1 - Math.exp(-3.4 * safeDt));

      const fwdX = Math.sin(this.yaw);
      const fwdZ = Math.cos(this.yaw);
      const cross = fwdX * input.touchZ - fwdZ * input.touchX;
      steerInput = clamp(-cross * 2, -1, 1);

      const speedCap = this.handbrake ? MAX_DRIVE_SPEED * 0.78 : MAX_DRIVE_SPEED;
      this.linearSpeed = lerp(this.linearSpeed, speedCap, safeDt * 1.8);
      this.braking = false;
    } else {
      let direction = Math.sign(this.linearSpeed);
      if (direction === 0) {
        direction =
          Math.abs(throttleInput) > 0.1 ? Math.sign(throttleInput) : 1;
      }

      const steeringGrip = clamp(Math.abs(this.linearSpeed), 0.25, 1.0);
      const hbBoost = this.handbrake ? HANDBRAKE_STEER_BOOST : 1.0;
      const targetAngular = -steerInput * steeringGrip * STEER_RATE * hbBoost * direction;

      const angularResponse = this.handbrake ? 7.5 : 4.5;
      this.angularSpeed = lerp(
        this.angularSpeed,
        targetAngular,
        safeDt * angularResponse,
      );
      this.yaw = normalizeAngle(this.yaw + this.angularSpeed * safeDt);

      if (throttleInput < -0.05 && this.linearSpeed > 0.05) {
        this.linearSpeed = lerp(this.linearSpeed, 0, safeDt * 7.5);
        this.braking = true;
      } else if (throttleInput < -0.05) {
        this.linearSpeed = lerp(
          this.linearSpeed,
          throttleInput * MAX_DRIVE_SPEED * REVERSE_FACTOR,
          safeDt * 2.4,
        );
        this.braking = true;
      } else if (throttleInput > 0.05) {
        const cap = this.handbrake
          ? MAX_DRIVE_SPEED * 0.8
          : throttleInput * MAX_DRIVE_SPEED;
        const accelRate = this.handbrake ? 1.1 : 1.7;
        this.linearSpeed = lerp(this.linearSpeed, cap, safeDt * accelRate);
        this.braking = false;
      } else {
        this.braking = this.handbrake && Math.abs(this.linearSpeed) > 0.2;
      }
    }

    if (this.handbrake) {
      this.linearSpeed *= Math.max(0, 1 - HANDBRAKE_SPEED_DAMP * safeDt);
    }
    this.linearSpeed *= Math.max(0, 1 - LINEAR_DAMP * safeDt);

    // Local right vector in XZ plane for +Z forward at yaw = 0
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    this.physics.setDriveAngularImpulse(
      rightX,
      rightZ,
      this.linearSpeed * DRIVE_TORQUE * safeDt,
    );
    this.physics.step(safeDt);

    this.impactSpeed = this.physics.consumeImpactSpeed();

    const pos = this.physics.getPosition();
    if (pos[1] < -10) {
      return this.reset();
    }

    const vel = this.physics.getLinearVelocity();
    const worldSpeed = Math.hypot(vel[0], vel[2]);

    this.acceleration = lerp(
      this.acceleration,
      this.linearSpeed + 0.25 * this.linearSpeed * Math.abs(this.linearSpeed),
      safeDt * 1.4,
    );

    // Decoupled visual chassis suspension pitch/roll & front wheel angle
    const targetPitch = clamp(-(this.linearSpeed - this.acceleration) / 5.5, -0.14, 0.14);
    const targetRoll = clamp(-(steerInput / 4.2) * this.linearSpeed, -0.22, 0.22);
    this.bodyPitch = lerpAngle(this.bodyPitch, targetPitch, safeDt * 10);
    this.bodyRoll = lerpAngle(this.bodyRoll, targetRoll, safeDt * 6);

    const targetSteerAngle = -steerInput / 1.5;
    this.steerAngle = lerpAngle(this.steerAngle, targetSteerAngle, safeDt * 10);
    this.wheelSpin += this.acceleration * safeDt * 16;

    // Combine velocity-vs-heading slip angle with body roll & handbrake for skid/smoke intensity
    const fwdX = Math.sin(this.yaw);
    const fwdZ = Math.cos(this.yaw);
    let lateralSlip = 0;
    if (worldSpeed > 2.5) {
      const sideSpeed = Math.abs(vel[0] * rightX + vel[2] * rightZ);
      lateralSlip = (sideSpeed / worldSpeed) * 2.2;
    }

    const accelDrift = Math.abs(this.linearSpeed - this.acceleration);
    const rollDrift = Math.abs(this.bodyRoll) * 2.1;
    const hbBonus = this.handbrake && worldSpeed > 3.0 ? 0.65 : 0;
    // Scale slightly when sliding sideways while pointing forward
    const forwardAlignment =
      worldSpeed > 1 ? Math.abs(vel[0] * fwdX + vel[2] * fwdZ) / worldSpeed : 1;
    const sidewaysFactor = (1 - forwardAlignment) * 1.8;

    this.driftIntensity =
      accelDrift + rollDrift + lateralSlip + hbBonus + sidewaysFactor;

    return this.getSnapshot();
  }

  getSnapshot(): VehicleSnapshot {
    const pos = this.physics.getPosition();
    const vel = this.physics.getLinearVelocity();
    const worldSpeed = Math.hypot(vel[0], vel[2]);

    return {
      x: pos[0],
      y: pos[1] - SPHERE_RADIUS,
      z: pos[2],
      vx: vel[0],
      vy: vel[1],
      vz: vel[2],
      yaw: this.yaw,
      linearSpeed: this.linearSpeed,
      worldSpeed,
      displayKmh: Math.round(worldSpeed * DISPLAY_KMH_SCALE),
      steerAngle: this.steerAngle,
      bodyPitch: this.bodyPitch,
      bodyRoll: this.bodyRoll,
      wheelSpin: this.wheelSpin,
      driftIntensity: this.driftIntensity,
      braking: this.braking,
      handbrake: this.handbrake,
      impactSpeed: this.impactSpeed,
    };
  }
}
