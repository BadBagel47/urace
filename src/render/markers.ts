import * as THREE from 'three';
import type { WorldFrameSnapshot } from '../sim/types.ts';

export class WorldMarkers {
  private readonly checkpointGroup = new THREE.Group();
  private readonly checkpointMat: THREE.MeshStandardMaterial;

  private readonly getawayRing: THREE.Mesh;
  private readonly getawayMat: THREE.MeshBasicMaterial;

  private readonly arrowGroup = new THREE.Group();
  private readonly arrowMat: THREE.MeshBasicMaterial;
  private pulseClock = 0;

  constructor(scene: THREE.Scene) {
    this.checkpointMat = new THREE.MeshStandardMaterial({
      color: '#f7c438',
      emissive: '#f59e0b',
      emissiveIntensity: 1.6,
      transparent: true,
      opacity: 0.85,
      roughness: 0.3,
    });

    const pylonGeo = new THREE.CylinderGeometry(0.24, 0.28, 3.6, 10);
    const leftPylon = new THREE.Mesh(pylonGeo, this.checkpointMat);
    leftPylon.position.set(-4.3, 1.8, 0);
    const rightPylon = new THREE.Mesh(pylonGeo, this.checkpointMat);
    rightPylon.position.set(4.3, 1.8, 0);

    const archGeo = new THREE.BoxGeometry(9.0, 0.45, 0.45);
    const archBar = new THREE.Mesh(archGeo, this.checkpointMat);
    archBar.position.set(0, 3.6, 0);

    this.checkpointGroup.add(leftPylon, rightPylon, archBar);
    this.checkpointGroup.visible = false;
    scene.add(this.checkpointGroup);

    this.getawayMat = new THREE.MeshBasicMaterial({
      color: '#22c55e',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });
    const ringGeo = new THREE.RingGeometry(2.3, 3.2, 28);
    ringGeo.rotateX(-Math.PI / 2);
    this.getawayRing = new THREE.Mesh(ringGeo, this.getawayMat);
    this.getawayRing.position.y = 0.09;
    this.getawayRing.visible = false;
    scene.add(this.getawayRing);

    this.arrowMat = new THREE.MeshBasicMaterial({
      color: '#f7c438',
      transparent: true,
      opacity: 0.92,
    });
    const arrowGeo = new THREE.ConeGeometry(0.45, 1.15, 4);
    arrowGeo.rotateX(Math.PI / 2);
    const arrowMesh = new THREE.Mesh(arrowGeo, this.arrowMat);
    arrowMesh.position.set(0, 1.95, 2.55);
    this.arrowGroup.add(arrowMesh);
    this.arrowGroup.visible = false;
    scene.add(this.arrowGroup);
  }

  update(dt: number, world: WorldFrameSnapshot): void {
    this.pulseClock += dt;
    const target = world.targetPos;

    if (!target) {
      this.checkpointGroup.visible = false;
      this.getawayRing.visible = false;
      this.arrowGroup.visible = false;
      return;
    }

    if (target.kind === 'checkpoint') {
      const cp = world.checkpoints[world.race.nextCheckpoint];
      this.checkpointGroup.visible = true;
      this.checkpointGroup.position.set(target.x, 0, target.z);
      this.checkpointGroup.rotation.y = cp?.yaw ?? 0;
      this.getawayRing.visible = false;
      this.arrowMat.color.set('#f7c438');
    } else {
      this.checkpointGroup.visible = false;
      this.getawayRing.visible = true;
      this.getawayRing.position.set(target.x, 0.09, target.z);
      const scale = 0.94 + Math.sin(this.pulseClock * 4.2) * 0.08;
      this.getawayRing.scale.setScalar(scale);

      const col = target.kind === 'pickup' ? '#22c55e' : '#f59e0b';
      this.getawayMat.color.set(col);
      this.arrowMat.color.set(col);
    }

    // Point floating directional chevron from player toward objective
    const dx = target.x - world.player.x;
    const dz = target.z - world.player.z;
    const dist = Math.hypot(dx, dz);
    this.arrowGroup.visible = dist > 7.0;
    if (this.arrowGroup.visible) {
      this.arrowGroup.position.set(world.player.x, world.player.y, world.player.z);
      this.arrowGroup.rotation.y = Math.atan2(dx, dz);
    }
  }
}
