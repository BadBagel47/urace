import * as THREE from 'three';
import type { SeasonPreset } from '../sim/types.ts';

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rot: number;
  spin: number;
  scale: number;
  color: THREE.Color;
}

const MAX_ITEMS = 160;
const _dummy = new THREE.Object3D();

export class WeatherSystem {
  private readonly mesh: THREE.InstancedMesh;
  private readonly particles: Particle[] = [];
  private season: SeasonPreset = 'summer';
  private reducedMotion = false;

  constructor(scene: THREE.Scene) {
    const geo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    const mat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.78,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX_ITEMS);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);

    if (typeof window !== 'undefined' && 'matchMedia' in window) {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.reducedMotion = mq.matches;
      mq.addEventListener('change', (ev) => {
        this.reducedMotion = ev.matches;
      });
    }

    for (let i = 0; i < MAX_ITEMS; i++) {
      this.particles.push({
        x: (Math.random() - 0.5) * 44,
        y: Math.random() * 20,
        z: (Math.random() - 0.5) * 44,
        vx: 0,
        vy: -4,
        vz: 0,
        rot: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 3,
        scale: 1,
        color: new THREE.Color('#ffffff'),
      });
    }
    this.setSeason('summer');
  }

  setSeason(season: SeasonPreset): void {
    this.season = season;
    const autumnPalette = ['#d97706', '#dc2626', '#f59e0b', '#93c5fd'];

    for (let i = 0; i < MAX_ITEMS; i++) {
      const p = this.particles[i];
      if (season === 'autumn') {
        const isRain = i % 3 !== 0;
        if (isRain) {
          p.color.set('#b8d4f0');
          p.vx = -2.2;
          p.vy = -19;
          p.vz = -1.2;
          p.scale = 1;
        } else {
          p.color.set(autumnPalette[i % autumnPalette.length]);
          p.vx = (Math.random() - 0.5) * 2.4;
          p.vy = -3.4 - Math.random() * 1.6;
          p.vz = (Math.random() - 0.5) * 2.4;
          p.scale = 1.4;
        }
      } else if (season === 'winter') {
        p.color.set('#f8fafc');
        p.vx = (Math.random() - 0.5) * 1.8;
        p.vy = -4.2 - Math.random() * 2.0;
        p.vz = (Math.random() - 0.5) * 1.8;
        p.scale = 0.85 + Math.random() * 0.5;
      }
      this.mesh.setColorAt(i, p.color);
    }
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }

  update(dt: number, centerX: number, centerZ: number): void {
    if (this.season !== 'autumn' && this.season !== 'winter') {
      this.mesh.count = 0;
      return;
    }

    const activeTotal = this.reducedMotion ? 36 : MAX_ITEMS;
    const speedScale = this.reducedMotion ? 0.3 : 1.0;

    for (let i = 0; i < activeTotal; i++) {
      const p = this.particles[i];
      p.x += p.vx * speedScale * dt;
      p.y += p.vy * speedScale * dt;
      p.z += p.vz * speedScale * dt;
      p.rot += p.spin * speedScale * dt;

      if (p.y < 0.2) {
        p.y = 18 + Math.random() * 4;
        p.x = centerX + (Math.random() - 0.5) * 44;
        p.z = centerZ + (Math.random() - 0.5) * 44;
      }
      // Re-center particle field if camera moves far away
      if (Math.abs(p.x - centerX) > 25) {
        p.x = centerX + (Math.random() - 0.5) * 44;
      }
      if (Math.abs(p.z - centerZ) > 25) {
        p.z = centerZ + (Math.random() - 0.5) * 44;
      }

      _dummy.position.set(p.x, p.y, p.z);
      if (this.season === 'autumn' && i % 3 !== 0) {
        // Vertical rain streaks
        _dummy.rotation.set(0.1, 0, -0.14);
        _dummy.scale.set(0.22, 4.2, 0.22);
      } else {
        _dummy.rotation.set(p.rot, p.rot * 0.7, 0);
        _dummy.scale.set(p.scale, 0.45 * p.scale, p.scale);
      }
      _dummy.updateMatrix();
      this.mesh.setMatrixAt(i, _dummy.matrix);
    }

    this.mesh.count = activeTotal;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
