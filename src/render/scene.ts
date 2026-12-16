import * as THREE from 'three';
import type { CityMapData, PaintScheme, VehicleSnapshot } from '../sim/types.ts';
import { CityCamera } from './camera.ts';
import { buildCityScene } from './cityBuilder.ts';
import { DriftMarks } from './driftMarks.ts';
import { PAINT_SCHEMES } from './palette.ts';
import { SmokeParticles } from './particles.ts';
import { createSeeThroughUniforms, type SeeThroughUniforms } from './seeThrough.ts';
import { VehicleVisual } from './vehicleVisual.ts';

const _playerPos = new THREE.Vector3();
const _playerVel = new THREE.Vector3();

export class GameScene {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly cityCamera: CityCamera;
  readonly vehicleVisual: VehicleVisual;
  readonly driftMarks: DriftMarks;
  readonly smoke: SmokeParticles;

  private readonly sunLight: THREE.DirectionalLight;
  private readonly seeThroughUniforms: SeeThroughUniforms;

  constructor(container: HTMLElement, map: CityMapData) {
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#b6cae0');
    this.scene.fog = new THREE.Fog('#b6cae0', 48, 120);

    this.cityCamera = new CityCamera(width / height);
    this.seeThroughUniforms = createSeeThroughUniforms();

    // Daylight sun & soft hemisphere fill
    this.sunLight = new THREE.DirectionalLight('#fff8eb', 3.0);
    this.sunLight.position.set(22, 34, -14);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 95;
    const shadowSpan = 34;
    this.sunLight.shadow.camera.left = -shadowSpan;
    this.sunLight.shadow.camera.right = shadowSpan;
    this.sunLight.shadow.camera.top = shadowSpan;
    this.sunLight.shadow.camera.bottom = -shadowSpan;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const hemi = new THREE.HemisphereLight('#d6e6f7', '#6c7c58', 1.8);
    this.scene.add(hemi);

    const cityGroup = buildCityScene(map, this.seeThroughUniforms);
    this.scene.add(cityGroup);

    this.vehicleVisual = new VehicleVisual();
    this.vehicleVisual.applyPaintScheme(PAINT_SCHEMES[0]);
    this.scene.add(this.vehicleVisual.root);

    this.driftMarks = new DriftMarks(this.scene);
    this.smoke = new SmokeParticles(this.scene);

    _playerPos.set(map.spawn.x, map.spawn.y, map.spawn.z);
    this.cityCamera.resetTracking(_playerPos);
  }

  resize(width: number, height: number): void {
    const w = Math.max(width, 1);
    const h = Math.max(height, 1);
    this.renderer.setSize(w, h);
    this.cityCamera.resize(w, h);
  }

  setPaintScheme(scheme: PaintScheme): void {
    this.vehicleVisual.applyPaintScheme(scheme);
  }

  onReset(snapshot: VehicleSnapshot): void {
    this.driftMarks.resetBreak();
    _playerPos.set(snapshot.x, snapshot.y, snapshot.z);
    this.cityCamera.resetTracking(_playerPos);
  }

  render(dt: number, snapshot: VehicleSnapshot): void {
    this.vehicleVisual.update(snapshot);

    _playerPos.set(snapshot.x, snapshot.y + 0.6, snapshot.z);
    _playerVel.set(snapshot.vx, 0, snapshot.vz);

    this.cityCamera.update(dt, _playerPos, _playerVel);

    // Keep shadow frustum tight around player vehicle
    this.sunLight.position.set(snapshot.x + 22, 34, snapshot.z - 14);
    this.sunLight.target.position.set(snapshot.x, 0, snapshot.z);
    this.sunLight.target.updateMatrixWorld();

    // Update see-through dither uniforms so occluding blocks fade cleanly
    this.seeThroughUniforms.uPlayerPos.value.copy(_playerPos);
    this.seeThroughUniforms.uCameraPos.value.copy(this.cityCamera.camera.position);

    this.driftMarks.update(
      this.vehicleVisual.wheelBL,
      this.vehicleVisual.wheelBR,
      snapshot.y,
      snapshot.driftIntensity,
      snapshot.linearSpeed,
    );

    this.smoke.update(
      dt,
      this.vehicleVisual.wheelBL,
      this.vehicleVisual.wheelBR,
      snapshot.driftIntensity,
      snapshot.worldSpeed,
    );

    this.renderer.render(this.scene, this.cityCamera.camera);
  }

  dispose(): void {
    this.renderer.dispose();
  }
}
