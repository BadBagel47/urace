import * as THREE from 'three';

interface SmokePuff {
  active: boolean;
  age: number;
  life: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  baseScale: number;
}

const MAX_PUFFS = 110;
const _wheelPos = new THREE.Vector3();
const _dummy = new THREE.Object3D();

export class SmokeParticles {
  private readonly mesh: THREE.InstancedMesh;
  private readonly puffs: SmokePuff[] = [];
  private cursor = 0;
  private emitAcc = 0;
  private reducedMotion = false;

  constructor(scene: THREE.Scene) {
    const geo = new THREE.IcosahedronGeometry(0.45, 1);
    const mat = new THREE.MeshStandardMaterial({
      color: '#e8ecf0',
      roughness: 0.95,
      metalness: 0.0,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });

    this.mesh = new THREE.InstancedMesh(geo, mat, MAX_PUFFS);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);

    for (let i = 0; i < MAX_PUFFS; i++) {
      this.puffs.push({
        active: false,
        age: 0,
        life: 0.7,
        x: 0,
        y: -10,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        baseScale: 0.6,
      });
    }

    if (typeof window !== 'undefined' && 'matchMedia' in window) {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.reducedMotion = mq.matches;
      mq.addEventListener('change', (ev) => {
        this.reducedMotion = ev.matches;
      });
    }
  }

  private spawn(x: number, y: number, z: number, intensity: number): void {
    const puff = this.puffs[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_PUFFS;

    puff.active = true;
    puff.age = 0;
    puff.life = 0.55 + Math.random() * 0.35;
    puff.x = x + (Math.random() - 0.5) * 0.25;
    puff.y = y + 0.14;
    puff.z = z + (Math.random() - 0.5) * 0.25;
    puff.vx = (Math.random() - 0.5) * 1.4;
    puff.vy = 1.0 + Math.random() * 0.9;
    puff.vz = (Math.random() - 0.5) * 1.4;
    puff.baseScale = THREE.MathUtils.clamp(0.45 + intensity * 0.35, 0.45, 1.3);
  }

  update(
    dt: number,
    wheelBL: THREE.Object3D,
    wheelBR: THREE.Object3D,
    driftIntensity: number,
    worldSpeed: number,
  ): void {
    const emitRate = this.reducedMotion ? 8 : 34;
    if (driftIntensity > 0.55 && worldSpeed > 2.5) {
      this.emitAcc += dt * emitRate;
      while (this.emitAcc >= 1) {
        this.emitAcc -= 1;
        wheelBL.getWorldPosition(_wheelPos);
        this.spawn(_wheelPos.x, _wheelPos.y, _wheelPos.z, driftIntensity);
        wheelBR.getWorldPosition(_wheelPos);
        this.spawn(_wheelPos.x, _wheelPos.y, _wheelPos.z, driftIntensity);
      }
    } else {
      this.emitAcc = 0;
    }

    let activeCount = 0;
    for (let i = 0; i < MAX_PUFFS; i++) {
      const p = this.puffs[i];
      if (!p.active) continue;

      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        continue;
      }

      const t = p.age / p.life;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vx *= 1 - 2.0 * dt;
      p.vz *= 1 - 2.0 * dt;

      const scale = p.baseScale * (0.65 + t * 1.5) * (1 - Math.pow(t, 3));
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(t * 2.1, t * 1.4, 0);
      _dummy.scale.setScalar(Math.max(0.01, scale));
      _dummy.updateMatrix();
      this.mesh.setMatrixAt(activeCount++, _dummy.matrix);
    }

    this.mesh.count = activeCount;
    if (activeCount > 0) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
