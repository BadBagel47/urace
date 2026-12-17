import * as THREE from 'three';
import type { PaintScheme, VehicleKind } from '../sim/types.ts';
import {
  createContactShadowTexture,
  PAINT_SCHEME_BY_ID,
  PAINT_SCHEMES,
} from './palette.ts';

export interface VehicleVisualOptions {
  kind?: VehicleKind;
  paintId?: string;
  police?: boolean;
  ghost?: boolean;
}

export interface VehiclePose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  steerAngle: number;
  bodyPitch: number;
  bodyRoll: number;
  wheelSpin: number;
  braking?: boolean;
  sirenOn?: boolean;
}

export class VehicleVisual {
  readonly root = new THREE.Group();
  readonly bodyGroup = new THREE.Group();
  readonly wheelFL = new THREE.Group();
  readonly wheelFR = new THREE.Group();
  readonly wheelBL = new THREE.Group();
  readonly wheelBR = new THREE.Group();

  private vehicleKind: VehicleKind;
  private readonly isPolice: boolean;
  private readonly isGhost: boolean;

  private readonly primaryMat: THREE.MeshStandardMaterial;
  private readonly secondaryMat: THREE.MeshStandardMaterial;
  private readonly bumperMat: THREE.MeshStandardMaterial;
  private readonly rimMat: THREE.MeshStandardMaterial;
  private readonly tireMat: THREE.MeshStandardMaterial;
  private readonly glassMat: THREE.MeshStandardMaterial;
  private readonly plateMat: THREE.MeshStandardMaterial;
  private readonly headlightMat: THREE.MeshStandardMaterial;
  private readonly taillightMat: THREE.MeshStandardMaterial;
  private sirenRedMat: THREE.MeshStandardMaterial | null = null;
  private sirenBlueMat: THREE.MeshStandardMaterial | null = null;

  private readonly headlightCones = new THREE.Group();
  private readonly wheelMeshes: THREE.Mesh[] = [];
  private readonly shadowPlane: THREE.Mesh;
  private reducedMotion = false;
  private sirenClock = 0;

  constructor(options: VehicleVisualOptions = {}) {
    this.vehicleKind = options.kind ?? 'coupe';
    this.isPolice = Boolean(options.police);
    this.isGhost = Boolean(options.ghost);

    if (typeof window !== 'undefined' && 'matchMedia' in window) {
      this.reducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches;
    }

    const ghostOpts = this.isGhost
      ? {
          color: '#7ef3ff',
          transparent: true,
          opacity: 0.38,
          depthWrite: false,
          roughness: 0.3,
          metalness: 0.1,
        }
      : null;

    this.primaryMat = new THREE.MeshStandardMaterial(
      ghostOpts ?? {
        color: this.isPolice ? '#181c24' : PAINT_SCHEMES[0].primary,
        roughness: 0.3,
        metalness: 0.25,
      },
    );
    this.secondaryMat = new THREE.MeshStandardMaterial(
      ghostOpts ?? {
        color: this.isPolice ? '#f5f6f8' : PAINT_SCHEMES[0].secondary,
        roughness: 0.35,
        metalness: 0.15,
      },
    );
    this.bumperMat = new THREE.MeshStandardMaterial(
      ghostOpts ?? {
        color: PAINT_SCHEMES[0].bumpers,
        roughness: 0.72,
        metalness: 0.15,
      },
    );
    this.rimMat = new THREE.MeshStandardMaterial(
      ghostOpts ?? {
        color: PAINT_SCHEMES[0].rims,
        roughness: 0.28,
        metalness: 0.75,
      },
    );
    this.tireMat = new THREE.MeshStandardMaterial(
      ghostOpts ?? {
        color: '#17191f',
        roughness: 0.88,
        metalness: 0.05,
      },
    );
    this.glassMat = new THREE.MeshStandardMaterial(
      ghostOpts ?? {
        color: '#1d2b3a',
        roughness: 0.12,
        metalness: 0.75,
      },
    );
    this.plateMat = new THREE.MeshStandardMaterial(
      ghostOpts ?? {
        color: '#f7f7f5',
        roughness: 0.45,
        metalness: 0.05,
      },
    );
    this.headlightMat = new THREE.MeshStandardMaterial(
      ghostOpts ?? {
        color: '#fff6d6',
        emissive: '#ffe9a8',
        emissiveIntensity: 1.4,
        roughness: 0.2,
      },
    );
    this.taillightMat = new THREE.MeshStandardMaterial(
      ghostOpts ?? {
        color: '#ff2b2b',
        emissive: '#d61818',
        emissiveIntensity: 0.9,
        roughness: 0.25,
      },
    );

    this.shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 4.4),
      new THREE.MeshBasicMaterial({
        map: createContactShadowTexture(),
        transparent: true,
        depthWrite: false,
      }),
    );
    this.shadowPlane.rotation.x = -Math.PI / 2;
    this.shadowPlane.position.y = 0.03;
    this.shadowPlane.visible = !this.isGhost;
    this.root.add(this.shadowPlane);

    this.bodyGroup.rotation.order = 'YXZ';
    this.root.add(this.bodyGroup);
    this.root.add(this.wheelFL, this.wheelFR, this.wheelBL, this.wheelBR);

    this.buildHeadlightCones();
    this.root.add(this.headlightCones);

    this.rebuildGeometry();
    if (options.paintId) {
      const scheme = PAINT_SCHEME_BY_ID.get(options.paintId);
      if (scheme) this.applyPaintScheme(scheme);
    }
  }

  private buildHeadlightCones(): void {
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#ffeeb8',
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beamGeo = new THREE.ConeGeometry(2.6, 9.5, 14, 1, true);
    beamGeo.rotateX(-Math.PI / 2);

    const makeBeam = (x: number, z: number) => {
      const m = new THREE.Mesh(beamGeo, beamMat);
      m.position.set(x, 0.34, z + 4.75);
      m.scale.set(1, 0.28, 1);
      return m;
    };

    this.headlightCones.add(makeBeam(-0.55, 1.75), makeBeam(0.55, 1.75));
    this.headlightCones.visible = false;
  }

  setNightMode(isNight: boolean): void {
    this.headlightCones.visible = isNight && !this.isGhost;
    if (!this.isGhost) {
      this.headlightMat.emissiveIntensity = isNight ? 3.2 : 1.4;
    }
  }

  setVehicleKind(kind: VehicleKind): void {
    if (this.vehicleKind === kind) return;
    this.vehicleKind = kind;
    this.rebuildGeometry();
  }

  private clearGroup(group: THREE.Group): void {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
      }
    }
  }

  private addPart(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.x = rx;
    mesh.castShadow = !this.isGhost;
    mesh.receiveShadow = !this.isGhost;
    this.bodyGroup.add(mesh);
    return mesh;
  }

  private addWheelMesh(
    group: THREE.Group,
    x: number,
    y: number,
    z: number,
    radius: number,
    width: number,
  ): void {
    group.position.set(x, y, z);
    group.rotation.set(0, 0, 0);

    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, width, 16),
      this.tireMat,
    );
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = !this.isGhost;
    group.add(tire);

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width + 0.02, 10),
      this.rimMat,
    );
    rim.rotation.z = Math.PI / 2;
    group.add(rim);

    this.wheelMeshes.push(tire, rim);
  }

  private rebuildGeometry(): void {
    this.clearGroup(this.bodyGroup);
    this.clearGroup(this.wheelFL);
    this.clearGroup(this.wheelFR);
    this.clearGroup(this.wheelBL);
    this.clearGroup(this.wheelBR);
    this.wheelMeshes.length = 0;
    this.sirenRedMat = null;
    this.sirenBlueMat = null;

    if (this.vehicleKind === 'bike') {
      this.shadowPlane.scale.set(0.55, 0.72, 1);
      this.bodyGroup.position.y = 0.28;

      // Narrow motorcycle frame, tank, saddle & rider silhouette
      this.addPart(new THREE.BoxGeometry(0.32, 0.28, 1.35), this.bumperMat, 0, 0.16, 0);
      this.addPart(new THREE.BoxGeometry(0.42, 0.24, 0.68), this.primaryMat, 0, 0.42, 0.24);
      this.addPart(new THREE.BoxGeometry(0.34, 0.14, 0.62), this.bumperMat, 0, 0.36, -0.35);
      // Fork & handlebar
      this.addPart(new THREE.BoxGeometry(0.16, 0.56, 0.16), this.rimMat, 0, 0.46, 0.62, -0.32);
      this.addPart(new THREE.BoxGeometry(0.76, 0.08, 0.08), this.bumperMat, 0, 0.68, 0.52);
      // Rider torso & helmet
      this.addPart(new THREE.BoxGeometry(0.42, 0.54, 0.36), this.secondaryMat, 0, 0.66, -0.1, 0.26);
      this.addPart(new THREE.BoxGeometry(0.3, 0.3, 0.32), this.primaryMat, 0, 1.04, 0.04);
      // Headlight & taillight
      this.addPart(new THREE.BoxGeometry(0.22, 0.16, 0.1), this.headlightMat, 0, 0.52, 0.72);
      this.addPart(new THREE.BoxGeometry(0.2, 0.1, 0.08), this.taillightMat, 0, 0.42, -0.74);

      this.wheelFR.visible = false;
      this.wheelBR.visible = false;
      this.wheelFL.visible = true;
      this.wheelBL.visible = true;
      this.addWheelMesh(this.wheelFL, 0, 0.34, 0.72, 0.34, 0.18);
      this.addWheelMesh(this.wheelBL, 0, 0.34, -0.68, 0.34, 0.2);
      this.headlightCones.position.set(0, 0.05, -0.9);
      return;
    }

    this.wheelFL.visible = true;
    this.wheelFR.visible = true;
    this.wheelBL.visible = true;
    this.wheelBR.visible = true;
    this.shadowPlane.scale.set(1, 1, 1);
    this.bodyGroup.position.y = 0.34;
    this.headlightCones.position.set(0, 0, 0);

    if (this.vehicleKind === 'van') {
      // Tall Harbor Delivery Van
      this.addPart(new THREE.BoxGeometry(1.9, 0.22, 3.85), this.bumperMat, 0, 0.02, 0);
      this.addPart(new THREE.BoxGeometry(1.98, 0.66, 3.78), this.primaryMat, 0, 0.42, 0);
      this.addPart(new THREE.BoxGeometry(1.94, 0.84, 2.55), this.primaryMat, 0, 1.12, -0.58);
      this.addPart(new THREE.BoxGeometry(2.02, 0.18, 2.45), this.secondaryMat, 0, 0.56, -0.58);
      this.addPart(new THREE.BoxGeometry(1.72, 0.56, 1.05), this.glassMat, 0, 1.0, 1.12, -0.2);
      this.addPart(new THREE.BoxGeometry(1.88, 0.08, 1.0), this.primaryMat, 0, 1.32, 0.96);
      this.addPart(new THREE.BoxGeometry(0.48, 0.14, 0.04), this.plateMat, 0, 0.22, 1.94);
      this.addPart(new THREE.BoxGeometry(0.48, 0.14, 0.04), this.plateMat, 0, 0.28, -1.94);
      this.addPart(new THREE.BoxGeometry(0.34, 0.16, 0.08), this.headlightMat, -0.66, 0.42, 1.9);
      this.addPart(new THREE.BoxGeometry(0.34, 0.16, 0.08), this.headlightMat, 0.66, 0.42, 1.9);
      this.addPart(new THREE.BoxGeometry(0.36, 0.22, 0.08), this.taillightMat, -0.7, 0.48, -1.9);
      this.addPart(new THREE.BoxGeometry(0.36, 0.22, 0.08), this.taillightMat, 0.7, 0.48, -1.9);

      this.addWheelMesh(this.wheelFL, -0.96, 0.38, 1.18, 0.38, 0.28);
      this.addWheelMesh(this.wheelFR, 0.96, 0.38, 1.18, 0.38, 0.28);
      this.addWheelMesh(this.wheelBL, -0.96, 0.38, -1.16, 0.38, 0.3);
      this.addWheelMesh(this.wheelBR, 0.96, 0.38, -1.16, 0.38, 0.3);
      return;
    }

    if (this.vehicleKind === 'wagon') {
      // Boxy 245 Nordic Estate
      this.addPart(new THREE.BoxGeometry(1.78, 0.22, 3.72), this.bumperMat, 0, 0.02, 0);
      this.addPart(new THREE.BoxGeometry(1.88, 0.48, 3.66), this.primaryMat, 0, 0.3, 0);
      this.addPart(new THREE.BoxGeometry(1.58, 0.48, 2.25), this.glassMat, 0, 0.76, -0.45);
      this.addPart(new THREE.BoxGeometry(1.54, 0.1, 2.15), this.primaryMat, 0, 1.02, -0.48);
      // Roof rack rails
      this.addPart(new THREE.BoxGeometry(0.08, 0.08, 1.75), this.bumperMat, -0.52, 1.1, -0.5);
      this.addPart(new THREE.BoxGeometry(0.08, 0.08, 1.75), this.bumperMat, 0.52, 1.1, -0.5);
      this.addPart(new THREE.BoxGeometry(1.12, 0.04, 0.08), this.secondaryMat, 0, 1.12, -0.1);
      this.addPart(new THREE.BoxGeometry(1.12, 0.04, 0.08), this.secondaryMat, 0, 1.12, -0.9);
      this.addPart(new THREE.BoxGeometry(1.9, 0.14, 0.22), this.bumperMat, 0, 0.12, 1.88);
      this.addPart(new THREE.BoxGeometry(1.9, 0.14, 0.22), this.bumperMat, 0, 0.12, -1.88);
      this.addPart(new THREE.BoxGeometry(0.48, 0.14, 0.04), this.plateMat, 0, 0.24, 1.9);
      this.addPart(new THREE.BoxGeometry(0.48, 0.14, 0.04), this.plateMat, 0, 0.28, -1.9);
      this.addPart(new THREE.BoxGeometry(0.32, 0.16, 0.08), this.headlightMat, -0.62, 0.36, 1.84);
      this.addPart(new THREE.BoxGeometry(0.32, 0.16, 0.08), this.headlightMat, 0.62, 0.36, 1.84);
      this.addPart(new THREE.BoxGeometry(0.36, 0.18, 0.08), this.taillightMat, -0.62, 0.4, -1.84);
      this.addPart(new THREE.BoxGeometry(0.36, 0.18, 0.08), this.taillightMat, 0.62, 0.4, -1.84);

      this.addWheelMesh(this.wheelFL, -0.92, 0.36, 1.12, 0.36, 0.28);
      this.addWheelMesh(this.wheelFR, 0.92, 0.36, 1.12, 0.36, 0.28);
      this.addWheelMesh(this.wheelBL, -0.92, 0.36, -1.1, 0.36, 0.28);
      this.addWheelMesh(this.wheelBR, 0.92, 0.36, -1.1, 0.36, 0.28);
      return;
    }

    // Default: Apex Coupe (or Police Interceptor)
    this.addPart(new THREE.BoxGeometry(1.76, 0.22, 3.65), this.bumperMat, 0, 0.02, 0);
    this.addPart(new THREE.BoxGeometry(1.88, 0.48, 3.55), this.primaryMat, 0, 0.3, 0);
    this.addPart(new THREE.BoxGeometry(1.98, 0.28, 0.88), this.primaryMat, 0, 0.24, 1.05);
    this.addPart(new THREE.BoxGeometry(1.98, 0.28, 0.92), this.primaryMat, 0, 0.24, -1.05);

    if (this.isPolice) {
      // Police white doors + roof + red/blue lightbar
      this.addPart(new THREE.BoxGeometry(1.92, 0.44, 1.38), this.secondaryMat, 0, 0.31, -0.05);
      this.addPart(new THREE.BoxGeometry(1.46, 0.44, 1.72), this.glassMat, 0, 0.74, -0.18);
      this.addPart(new THREE.BoxGeometry(1.38, 0.09, 1.36), this.secondaryMat, 0, 0.96, -0.2);

      this.sirenRedMat = new THREE.MeshStandardMaterial({
        color: '#ff2b2b',
        emissive: '#ff1f1f',
        emissiveIntensity: 0.6,
        roughness: 0.2,
      });
      this.sirenBlueMat = new THREE.MeshStandardMaterial({
        color: '#2b7bff',
        emissive: '#1e6bff',
        emissiveIntensity: 0.6,
        roughness: 0.2,
      });
      this.addPart(new THREE.BoxGeometry(0.48, 0.14, 0.24), this.sirenRedMat, -0.28, 1.08, -0.15);
      this.addPart(new THREE.BoxGeometry(0.48, 0.14, 0.24), this.sirenBlueMat, 0.28, 1.08, -0.15);
      this.addPart(new THREE.BoxGeometry(0.18, 0.14, 0.24), this.secondaryMat, 0, 1.08, -0.15);
    } else {
      this.addPart(new THREE.BoxGeometry(0.46, 0.04, 1.5), this.secondaryMat, 0, 0.56, 0.95);
      this.addPart(new THREE.BoxGeometry(0.46, 0.04, 1.32), this.secondaryMat, 0, 0.99, -0.18);
      this.addPart(new THREE.BoxGeometry(0.54, 0.1, 0.5), this.bumperMat, 0, 0.58, 0.86);
      this.addPart(new THREE.BoxGeometry(1.46, 0.44, 1.72), this.glassMat, 0, 0.74, -0.18);
      this.addPart(new THREE.BoxGeometry(1.38, 0.09, 1.36), this.primaryMat, 0, 0.96, -0.2);

      this.addPart(new THREE.BoxGeometry(0.08, 0.24, 0.14), this.bumperMat, -0.58, 0.65, -1.56);
      this.addPart(new THREE.BoxGeometry(0.08, 0.24, 0.14), this.bumperMat, 0.58, 0.65, -1.56);
      this.addPart(new THREE.BoxGeometry(1.86, 0.06, 0.34), this.secondaryMat, 0, 0.79, -1.62, -0.1);
    }

    this.addPart(new THREE.BoxGeometry(1.9, 0.12, 0.22), this.bumperMat, 0, 0.08, 1.82);
    this.addPart(new THREE.BoxGeometry(1.9, 0.16, 0.22), this.bumperMat, 0, 0.1, -1.82);
    this.addPart(new THREE.BoxGeometry(0.48, 0.14, 0.04), this.plateMat, 0, 0.22, 1.84);
    this.addPart(new THREE.BoxGeometry(0.48, 0.14, 0.04), this.plateMat, 0, 0.26, -1.85);
    this.addPart(new THREE.BoxGeometry(0.34, 0.14, 0.08), this.headlightMat, -0.62, 0.36, 1.78);
    this.addPart(new THREE.BoxGeometry(0.34, 0.14, 0.08), this.headlightMat, 0.62, 0.36, 1.78);
    this.addPart(new THREE.BoxGeometry(0.4, 0.14, 0.08), this.taillightMat, -0.6, 0.39, -1.78);
    this.addPart(new THREE.BoxGeometry(0.4, 0.14, 0.08), this.taillightMat, 0.6, 0.39, -1.78);

    this.addWheelMesh(this.wheelFL, -0.92, 0.36, 1.08, 0.36, 0.28);
    this.addWheelMesh(this.wheelFR, 0.92, 0.36, 1.08, 0.36, 0.28);
    this.addWheelMesh(this.wheelBL, -0.94, 0.36, -1.06, 0.36, 0.28);
    this.addWheelMesh(this.wheelBR, 0.94, 0.36, -1.06, 0.36, 0.28);
  }

  applyPaintScheme(scheme: PaintScheme): void {
    if (this.isGhost || this.isPolice) return;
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

  update(pose: VehiclePose, dt = 0.016): void {
    this.root.position.set(pose.x, pose.y, pose.z);
    this.root.rotation.y = pose.yaw;

    this.bodyGroup.rotation.x = pose.bodyPitch;
    this.bodyGroup.rotation.z = pose.bodyRoll;

    this.wheelFL.rotation.y = pose.steerAngle;
    this.wheelFR.rotation.y = pose.steerAngle;

    for (const mesh of this.wheelMeshes) {
      mesh.rotation.x = pose.wheelSpin;
    }

    if (!this.isGhost) {
      this.taillightMat.emissiveIntensity = pose.braking ? 3.2 : 0.9;
    }

    if (this.isPolice && this.sirenRedMat && this.sirenBlueMat) {
      if (pose.sirenOn) {
        if (this.reducedMotion) {
          this.sirenRedMat.emissiveIntensity = 2.8;
          this.sirenBlueMat.emissiveIntensity = 2.8;
        } else {
          // ~1.8 Hz alternating flash (safely below WCAG 3 flashes/sec threshold)
          this.sirenClock += dt;
          const phase = Math.floor(this.sirenClock * 3.6) % 2;
          this.sirenRedMat.emissiveIntensity = phase === 0 ? 4.0 : 0.4;
          this.sirenBlueMat.emissiveIntensity = phase === 1 ? 4.0 : 0.4;
        }
      } else {
        this.sirenRedMat.emissiveIntensity = 0.35;
        this.sirenBlueMat.emissiveIntensity = 0.35;
      }
    }
  }
}
