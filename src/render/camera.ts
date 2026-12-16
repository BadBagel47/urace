import * as THREE from 'three';

const _desired = new THREE.Vector3();
const _delta = new THREE.Vector3();
const _lookPoint = new THREE.Vector3();
const _rotatedOffset = new THREE.Vector3();
const _yAxis = new THREE.Vector3(0, 1, 0);

export class CityCamera {
  readonly camera: THREE.PerspectiveCamera;

  private readonly baseOffset = new THREE.Vector3(16, 17, 16);
  private orbitYaw = 0;
  private targetOrbitYaw = 0;
  private zoom = 1.0;

  private readonly camRightXZ = new THREE.Vector3();
  private readonly camForwardXZ = new THREE.Vector3();
  private readonly smoothedDesired = new THREE.Vector3();
  private initialized = false;

  private readonly leadFactor = 0.48;
  private readonly cameraSmoothing = 2.6;
  private readonly deadzoneRadius = 6.5;
  private readonly screenShiftUp = 1.2;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(40, aspect, 0.2, 160);
    this.syncBasis();
    this.camera.position.copy(_rotatedOffset);
    this.camera.lookAt(0, 0, 0);
  }

  resize(width: number, height: number): void {
    this.camera.aspect = Math.max(width, 1) / Math.max(height, 1);
    this.camera.updateProjectionMatrix();
  }

  rotateStep(steps: number): void {
    this.targetOrbitYaw += steps * (Math.PI / 2);
  }

  adjustZoom(delta: number): void {
    this.zoom = THREE.MathUtils.clamp(this.zoom + delta, 0.65, 1.5);
  }

  resetTracking(targetPos: THREE.Vector3): void {
    this.smoothedDesired.copy(targetPos);
    this.initialized = true;
  }

  private syncBasis(): void {
    _rotatedOffset
      .copy(this.baseOffset)
      .multiplyScalar(this.zoom)
      .applyAxisAngle(_yAxis, this.orbitYaw);

    this.camRightXZ.set(_rotatedOffset.z, 0, -_rotatedOffset.x).normalize();
    this.camForwardXZ.set(-_rotatedOffset.x, 0, -_rotatedOffset.z).normalize();
  }

  update(dt: number, targetPos: THREE.Vector3, velocity: THREE.Vector3): void {
    const orbitAlpha = 1 - Math.exp(-dt * 8);
    this.orbitYaw += (this.targetOrbitYaw - this.orbitYaw) * orbitAlpha;
    this.syncBasis();

    const radius = this.deadzoneRadius;
    const radiusSq = radius * radius;

    let leadX = velocity.dot(this.camRightXZ) * this.leadFactor;
    let leadY = velocity.dot(this.camForwardXZ) * this.leadFactor;
    const leadLenSq = leadX * leadX + leadY * leadY;
    if (leadLenSq > radiusSq) {
      const k = radius / Math.sqrt(leadLenSq);
      leadX *= k;
      leadY *= k;
    }

    _desired
      .copy(targetPos)
      .addScaledVector(this.camRightXZ, leadX)
      .addScaledVector(this.camForwardXZ, leadY);

    const alpha = this.initialized
      ? 1 - Math.exp(-dt * this.cameraSmoothing)
      : 1;
    this.smoothedDesired.lerp(_desired, alpha);
    this.initialized = true;

    _delta.subVectors(targetPos, this.smoothedDesired);
    const offsetX = _delta.dot(this.camRightXZ);
    const offsetY = _delta.dot(this.camForwardXZ);
    const offsetLenSq = offsetX * offsetX + offsetY * offsetY;
    if (offsetLenSq > radiusSq) {
      const offsetLen = Math.sqrt(offsetLenSq);
      const k = (offsetLen - radius) / offsetLen;
      this.smoothedDesired
        .addScaledVector(this.camRightXZ, offsetX * k)
        .addScaledVector(this.camForwardXZ, offsetY * k);
    }

    _lookPoint
      .copy(this.smoothedDesired)
      .addScaledVector(this.camForwardXZ, -this.screenShiftUp);

    this.camera.position.copy(_lookPoint).add(_rotatedOffset);
    this.camera.lookAt(_lookPoint);
  }
}
