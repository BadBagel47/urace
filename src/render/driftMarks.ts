import * as THREE from 'three';

const MAX_SEGMENTS = 1800;
const VERTS_PER_SEGMENT = 6;
const FLOATS_PER_SEGMENT = VERTS_PER_SEGMENT * 3;
const COLOR_FLOATS_PER_SEGMENT = VERTS_PER_SEGMENT * 4;

const STRIP_HALF_WIDTH = 0.13;
const Y_OFFSET = 0.045;
const MIN_SEGMENT_LEN = 0.04;
const INTENSITY_MIN = 0.55;
const INTENSITY_MAX = 2.2;
const INV_RANGE = 1 / (INTENSITY_MAX - INTENSITY_MIN);

const _wheelPos = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _side = new THREE.Vector3();
const _pL = new THREE.Vector3();
const _pR = new THREE.Vector3();
const _cL = new THREE.Vector3();
const _cR = new THREE.Vector3();

class DriftTrail {
  private readonly positions = new Float32Array(MAX_SEGMENTS * FLOATS_PER_SEGMENT);
  private readonly colors = new Float32Array(MAX_SEGMENTS * COLOR_FLOATS_PER_SEGMENT);
  private readonly geometry = new THREE.BufferGeometry();
  private segmentIndex = 0;
  private drawCount = 0;
  private readonly prev = new THREE.Vector3();
  active = false;

  constructor(scene: THREE.Scene, material: THREE.Material) {
    for (let i = 0; i < MAX_SEGMENTS * VERTS_PER_SEGMENT; i++) {
      const o = i * 4;
      this.colors[o] = 1;
      this.colors[o + 1] = 1;
      this.colors[o + 2] = 1;
      this.colors[o + 3] = 0;
    }

    const posAttr = new THREE.BufferAttribute(this.positions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', posAttr);

    const colAttr = new THREE.BufferAttribute(this.colors, 4);
    colAttr.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('color', colAttr);

    this.geometry.setDrawRange(0, 0);

    const mesh = new THREE.Mesh(this.geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = -1;
    scene.add(mesh);
  }

  track(
    wheel: THREE.Object3D,
    groundY: number,
    intensity: number,
    emit: boolean,
  ): void {
    wheel.getWorldPosition(_wheelPos);
    _wheelPos.y = groundY;

    if (emit && this.active) {
      const alpha = THREE.MathUtils.clamp(
        (intensity - INTENSITY_MIN) * INV_RANGE,
        0,
        1,
      );
      this.writeSegment(this.prev, _wheelPos, alpha);
    }

    this.prev.copy(_wheelPos);
    this.active = emit;
  }

  clear(): void {
    this.segmentIndex = 0;
    this.drawCount = 0;
    this.active = false;
    this.geometry.setDrawRange(0, 0);
  }

  private writeSegment(prev: THREE.Vector3, curr: THREE.Vector3, alpha: number): void {
    _dir.subVectors(curr, prev);
    _dir.y = 0;
    const len = _dir.length();
    if (len < MIN_SEGMENT_LEN) return;
    _dir.divideScalar(len);

    _side.set(_dir.z, 0, -_dir.x).multiplyScalar(STRIP_HALF_WIDTH);

    _pL.copy(prev).add(_side);
    _pR.copy(prev).sub(_side);
    _cL.copy(curr).add(_side);
    _cR.copy(curr).sub(_side);

    const p = this.positions;
    const off = this.segmentIndex * FLOATS_PER_SEGMENT;

    p[off + 0] = _pL.x; p[off + 1] = _pL.y; p[off + 2] = _pL.z;
    p[off + 3] = _pR.x; p[off + 4] = _pR.y; p[off + 5] = _pR.z;
    p[off + 6] = _cL.x; p[off + 7] = _cL.y; p[off + 8] = _cL.z;
    p[off + 9] = _pR.x; p[off + 10] = _pR.y; p[off + 11] = _pR.z;
    p[off + 12] = _cR.x; p[off + 13] = _cR.y; p[off + 14] = _cR.z;
    p[off + 15] = _cL.x; p[off + 16] = _cL.y; p[off + 17] = _cL.z;

    const c = this.colors;
    const colOff = this.segmentIndex * COLOR_FLOATS_PER_SEGMENT;
    for (let i = 0; i < VERTS_PER_SEGMENT; i++) {
      c[colOff + i * 4 + 3] = alpha;
    }

    const posAttr = this.geometry.attributes.position as THREE.BufferAttribute;
    posAttr.addUpdateRange(off, FLOATS_PER_SEGMENT);
    posAttr.needsUpdate = true;

    const colAttr = this.geometry.attributes.color as THREE.BufferAttribute;
    colAttr.addUpdateRange(colOff, COLOR_FLOATS_PER_SEGMENT);
    colAttr.needsUpdate = true;

    this.segmentIndex = (this.segmentIndex + 1) % MAX_SEGMENTS;
    if (this.drawCount < MAX_SEGMENTS * VERTS_PER_SEGMENT) {
      this.drawCount += VERTS_PER_SEGMENT;
      this.geometry.setDrawRange(0, this.drawCount);
    }
  }
}

export class DriftMarks {
  private readonly trails: [DriftTrail, DriftTrail];

  constructor(scene: THREE.Scene) {
    const material = new THREE.MeshBasicMaterial({
      color: 0x0d0f12,
      transparent: true,
      opacity: 0.62,
      vertexColors: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });

    this.trails = [
      new DriftTrail(scene, material),
      new DriftTrail(scene, material),
    ];
  }

  update(
    wheelBL: THREE.Object3D,
    wheelBR: THREE.Object3D,
    groundY: number,
    driftIntensity: number,
    linearSpeed: number,
  ): void {
    const emit =
      driftIntensity > INTENSITY_MIN && Math.abs(linearSpeed) > 0.18;
    if (!emit && !this.trails[0].active && !this.trails[1].active) return;

    const y = groundY + Y_OFFSET;
    this.trails[0].track(wheelBL, y, driftIntensity, emit);
    this.trails[1].track(wheelBR, y, driftIntensity, emit);
  }

  resetBreak(): void {
    this.trails[0].active = false;
    this.trails[1].active = false;
  }
}
