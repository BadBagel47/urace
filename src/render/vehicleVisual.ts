import * as THREE from 'three';
import type { PaintScheme, VehicleSnapshot } from '../sim/types.ts';
import { createContactShadowTexture, PAINT_SCHEMES } from './palette.ts';

export class VehicleVisual {
  readonly root = new THREE.Group();
  readonly bodyGroup = new THREE.Group();
  readonly wheelFL: THREE.Group;
  readonly wheelFR: THREE.Group;
  readonly wheelBL: THREE.Group;
  readonly wheelBR: THREE.Group;

  private readonly primaryMat: THREE.MeshStandardMaterial;
  private readonly secondaryMat: THREE.MeshStandardMaterial;
  private readonly bumperMat: THREE.MeshStandardMaterial;
  private readonly rimMat: THREE.MeshStandardMaterial;
  private readonly taillightMat: THREE.MeshStandardMaterial;
  private readonly wheelMeshes: THREE.Mesh[] = [];

  constructor() {
    this.primaryMat = new THREE.MeshStandardMaterial({
      color: PAINT_SCHEMES[0].primary,
      roughness: 0.3,
      metalness: 0.25,
    });
    this.secondaryMat = new THREE.MeshStandardMaterial({
      color: PAINT_SCHEMES[0].secondary,
      roughness: 0.35,
      metalness: 0.15,
    });
    this.bumperMat = new THREE.MeshStandardMaterial({
      color: PAINT_SCHEMES[0].bumpers,
      roughness: 0.72,
      metalness: 0.15,
    });
    this.rimMat = new THREE.MeshStandardMaterial({
      color: PAINT_SCHEMES[0].rims,
      roughness: 0.28,
      metalness: 0.75,
    });
    const tireMat = new THREE.MeshStandardMaterial({
      color: '#17191f',
      roughness: 0.88,
      metalness: 0.05,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#1d2b3a',
      roughness: 0.12,
      metalness: 0.75,
    });
    const plateMat = new THREE.MeshStandardMaterial({
      color: '#f7f7f5',
      roughness: 0.45,
      metalness: 0.05,
    });
    const headlightMat = new THREE.MeshStandardMaterial({
      color: '#fff6d6',
      emissive: '#ffe9a8',
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    this.taillightMat = new THREE.MeshStandardMaterial({
      color: '#ff2b2b',
      emissive: '#d61818',
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });

    // Contact shadow plane on ground beneath chassis
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 4.4),
      new THREE.MeshBasicMaterial({
        map: createContactShadowTexture(),
        transparent: true,
        depthWrite: false,
      }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.03;
    this.root.add(shadowPlane);

    // Body container (suspended independently for pitch and roll)
    this.bodyGroup.rotation.order = 'YXZ';
    this.bodyGroup.position.y = 0.34;
    this.root.add(this.bodyGroup);

    const addPart = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      rx = 0,
    ) => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mesh.rotation.x = rx;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.bodyGroup.add(mesh);
      return mesh;
    };

    // Lower dark chassis skirt
    addPart(new THREE.BoxGeometry(1.76, 0.22, 3.65), this.bumperMat, 0, 0.02, 0);

    // Main sculpted lower body + flared arches
    addPart(new THREE.BoxGeometry(1.88, 0.48, 3.55), this.primaryMat, 0, 0.3, 0);
    addPart(new THREE.BoxGeometry(1.98, 0.28, 0.88), this.primaryMat, 0, 0.24, 1.05);
    addPart(new THREE.BoxGeometry(1.98, 0.28, 0.92), this.primaryMat, 0, 0.24, -1.05);

    // Racing stripe across hood & roof
    addPart(new THREE.BoxGeometry(0.46, 0.04, 1.5), this.secondaryMat, 0, 0.56, 0.95);
    addPart(new THREE.BoxGeometry(0.46, 0.04, 1.32), this.secondaryMat, 0, 0.99, -0.18);

    // Hood intake scoop
    addPart(new THREE.BoxGeometry(0.54, 0.1, 0.5), this.bumperMat, 0, 0.58, 0.86);

    // Sporty greenhouse cabin
    addPart(new THREE.BoxGeometry(1.46, 0.44, 1.72), glassMat, 0, 0.74, -0.18);
    addPart(new THREE.BoxGeometry(1.38, 0.09, 1.36), this.primaryMat, 0, 0.96, -0.2);

    // Front splitter & rear diffuser
    addPart(new THREE.BoxGeometry(1.9, 0.12, 0.22), this.bumperMat, 0, 0.08, 1.82);
    addPart(new THREE.BoxGeometry(1.9, 0.16, 0.22), this.bumperMat, 0, 0.1, -1.82);

    // Rear GT wing spoiler
    addPart(new THREE.BoxGeometry(0.08, 0.24, 0.14), this.bumperMat, -0.58, 0.65, -1.56);
    addPart(new THREE.BoxGeometry(0.08, 0.24, 0.14), this.bumperMat, 0.58, 0.65, -1.56);
    addPart(new THREE.BoxGeometry(1.86, 0.06, 0.34), this.secondaryMat, 0, 0.79, -1.62, -0.1);

    // Blank white plates front & rear (No Plates signature)
    addPart(new THREE.BoxGeometry(0.48, 0.14, 0.04), plateMat, 0, 0.22, 1.84);
    addPart(new THREE.BoxGeometry(0.48, 0.14, 0.04), plateMat, 0, 0.26, -1.85);

    // Headlights (+Z front)
    addPart(new THREE.BoxGeometry(0.34, 0.14, 0.08), headlightMat, -0.62, 0.36, 1.78);
    addPart(new THREE.BoxGeometry(0.34, 0.14, 0.08), headlightMat, 0.62, 0.36, 1.78);

    // Taillights (-Z rear)
    addPart(new THREE.BoxGeometry(0.4, 0.14, 0.08), this.taillightMat, -0.6, 0.39, -1.78);
    addPart(new THREE.BoxGeometry(0.4, 0.14, 0.08), this.taillightMat, 0.6, 0.39, -1.78);

    // Four wheels
    const makeWheel = (x: number, z: number) => {
      const group = new THREE.Group();
      group.position.set(x, 0.36, z);

      const tire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.36, 0.28, 16),
        tireMat,
      );
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      group.add(tire);

      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 0.3, 10),
        this.rimMat,
      );
      rim.rotation.z = Math.PI / 2;
      group.add(rim);

      this.wheelMeshes.push(tire, rim);
      this.root.add(group);
      return group;
    };

    this.wheelFL = makeWheel(-0.92, 1.08);
    this.wheelFR = makeWheel(0.92, 1.08);
    this.wheelBL = makeWheel(-0.94, -1.06);
    this.wheelBR = makeWheel(0.94, -1.06);

    this.applyPaintScheme(PAINT_SCHEMES[0]);
  }

  applyPaintScheme(scheme: PaintScheme): void {
    this.primaryMat.color.set(scheme.primary);
    this.secondaryMat.color.set(scheme.secondary);
    this.bumperMat.color.set(scheme.bumpers);
    this.rimMat.color.set(scheme.rims);

    if (scheme.finish === 'gloss') {
      this.primaryMat.roughness = 0.22;
      this.primaryMat.metalness = 0.35;
    } else if (scheme.finish === 'satin') {
      this.primaryMat.roughness = 0.45;
      this.primaryMat.metalness = 0.22;
    } else {
      this.primaryMat.roughness = 0.78;
      this.primaryMat.metalness = 0.1;
    }
  }

  update(snapshot: VehicleSnapshot): void {
    this.root.position.set(snapshot.x, snapshot.y, snapshot.z);
    this.root.rotation.y = snapshot.yaw;

    this.bodyGroup.rotation.x = snapshot.bodyPitch;
    this.bodyGroup.rotation.z = snapshot.bodyRoll;

    this.wheelFL.rotation.y = snapshot.steerAngle;
    this.wheelFR.rotation.y = snapshot.steerAngle;

    for (const mesh of this.wheelMeshes) {
      mesh.rotation.x = snapshot.wheelSpin;
    }

    this.taillightMat.emissiveIntensity = snapshot.braking ? 3.2 : 0.9;
  }
}
