import * as THREE from 'three';
import type {
  CityMapData,
  PaintScheme,
  SeasonPreset,
  SpeedTrapZone,
  WorldFrameSnapshot,
} from '../sim/types.ts';
import { CityCamera, type CameraMode } from './camera.ts';
import { buildCityScene, type BuiltCity } from './cityBuilder.ts';
import { DriftMarks } from './driftMarks.ts';
import { WorldMarkers } from './markers.ts';
import { PAINT_SCHEME_BY_ID, PAINT_SCHEMES, SEASON_THEMES } from './palette.ts';
import { SmokeParticles } from './particles.ts';
import { createSeeThroughUniforms, type SeeThroughUniforms } from './seeThrough.ts';
import { VehicleVisual } from './vehicleVisual.ts';
import { WeatherSystem } from './weather.ts';

const _playerPos = new THREE.Vector3();
const _playerVel = new THREE.Vector3();

export class GameScene {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly cityCamera: CityCamera;
  readonly vehicleVisual: VehicleVisual;
  readonly driftMarks: DriftMarks;
  readonly smoke: SmokeParticles;
  readonly markers: WorldMarkers;
  readonly weather: WeatherSystem;

  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly nightPlayerLight: THREE.PointLight;
  private readonly seeThroughUniforms: SeeThroughUniforms;

  private currentMap: CityMapData;
  private currentSeason: SeasonPreset = 'summer';
  private currentSpeedTraps: SpeedTrapZone[];
  private builtCity: BuiltCity;

  private readonly actorVisuals = new Map<string, VehicleVisual>();
  private readonly ghostVisual: VehicleVisual;

  constructor(
    container: HTMLElement,
    map: CityMapData,
    speedTraps: SpeedTrapZone[],
  ) {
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
    const theme = SEASON_THEMES[this.currentSeason];
    this.scene.background = new THREE.Color(theme.skyColor);
    this.scene.fog = new THREE.Fog(theme.fogColor, theme.fogNear, theme.fogFar);

    this.cityCamera = new CityCamera(width / height);
    this.seeThroughUniforms = createSeeThroughUniforms();

    this.sunLight = new THREE.DirectionalLight(theme.sunColor, theme.sunIntensity);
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

    this.hemiLight = new THREE.HemisphereLight(
      theme.hemiSky,
      theme.hemiGround,
      theme.hemiIntensity,
    );
    this.scene.add(this.hemiLight);

    this.nightPlayerLight = new THREE.PointLight('#ffe2a8', 0, 26, 1.5);
    this.scene.add(this.nightPlayerLight);

    this.currentMap = map;
    this.currentSpeedTraps = speedTraps;
    this.builtCity = buildCityScene(
      map,
      this.seeThroughUniforms,
      this.currentSeason,
      this.currentSpeedTraps,
    );
    this.scene.add(this.builtCity.group);

    this.vehicleVisual = new VehicleVisual({ kind: 'coupe' });
    this.vehicleVisual.applyPaintScheme(PAINT_SCHEMES[0]);
    this.scene.add(this.vehicleVisual.root);

    this.ghostVisual = new VehicleVisual({ kind: 'coupe', ghost: true });
    this.ghostVisual.root.visible = false;
    this.scene.add(this.ghostVisual.root);

    this.driftMarks = new DriftMarks(this.scene);
    this.smoke = new SmokeParticles(this.scene);
    this.markers = new WorldMarkers(this.scene);
    this.weather = new WeatherSystem(this.scene);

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

  setSeason(season: SeasonPreset): void {
    if (this.currentSeason === season) return;
    this.currentSeason = season;
    const theme = SEASON_THEMES[season];
    const isNight = season === 'night';

    (this.scene.background as THREE.Color).set(theme.skyColor);
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.set(theme.fogColor);
      this.scene.fog.near = theme.fogNear;
      this.scene.fog.far = theme.fogFar;
    }

    this.sunLight.color.set(theme.sunColor);
    this.sunLight.intensity = theme.sunIntensity;
    this.hemiLight.color.set(theme.hemiSky);
    this.hemiLight.groundColor.set(theme.hemiGround);
    this.hemiLight.intensity = theme.hemiIntensity;
    this.nightPlayerLight.intensity = isNight ? 18 : 0;

    this.vehicleVisual.setNightMode(isNight);
    for (const v of this.actorVisuals.values()) {
      v.setNightMode(isNight);
    }

    this.weather.setSeason(season);
    this.rebuildCityMesh();
  }

  loadMap(map: CityMapData, speedTraps: SpeedTrapZone[]): void {
    this.currentMap = map;
    this.currentSpeedTraps = speedTraps;
    this.driftMarks.resetBreak();
    this.rebuildCityMesh();
  }

  private rebuildCityMesh(): void {
    this.scene.remove(this.builtCity.group);
    this.builtCity.dispose();
    this.builtCity = buildCityScene(
      this.currentMap,
      this.seeThroughUniforms,
      this.currentSeason,
      this.currentSpeedTraps,
    );
    this.scene.add(this.builtCity.group);
  }

  onReset(world: WorldFrameSnapshot): void {
    this.driftMarks.resetBreak();
    _playerPos.set(world.player.x, world.player.y, world.player.z);
    this.cityCamera.resetTracking(_playerPos);
  }

  render(
    dt: number,
    world: WorldFrameSnapshot,
    cameraMode: CameraMode = 'iso',
    emitEffects = true,
  ): void {
    if (world.season !== this.currentSeason) {
      this.setSeason(world.season);
    }

    this.vehicleVisual.setVehicleKind(world.vehicleKind);
    const scheme = PAINT_SCHEME_BY_ID.get(world.paintId);
    if (scheme) {
      this.vehicleVisual.applyPaintScheme(scheme);
    }
    this.vehicleVisual.update(world.player, dt);

    // Sync AI / Traffic / Police actor visuals
    const activeIds = new Set<string>();
    const isNight = this.currentSeason === 'night';
    for (const actor of world.actors) {
      activeIds.add(actor.id);
      let vis = this.actorVisuals.get(actor.id);
      if (!vis) {
        vis = new VehicleVisual({
          kind: actor.vehicleKind,
          paintId: actor.paintId,
          police: actor.kind === 'police',
        });
        vis.setNightMode(isNight);
        this.actorVisuals.set(actor.id, vis);
        this.scene.add(vis.root);
      } else {
        vis.setVehicleKind(actor.vehicleKind);
      }
      vis.update(actor, dt);
    }
    for (const [id, vis] of this.actorVisuals) {
      if (!activeIds.has(id)) {
        this.scene.remove(vis.root);
        this.actorVisuals.delete(id);
      }
    }

    // Sync Ghost car
    if (world.ghost) {
      this.ghostVisual.root.visible = true;
      this.ghostVisual.setVehicleKind(world.ghost.vehicleKind);
      this.ghostVisual.update(world.ghost, dt);
    } else {
      this.ghostVisual.root.visible = false;
    }

    _playerPos.set(world.player.x, world.player.y + 0.6, world.player.z);
    _playerVel.set(world.player.vx, 0, world.player.vz);

    this.cityCamera.update(
      dt,
      _playerPos,
      _playerVel,
      world.player.yaw,
      cameraMode,
    );

    this.sunLight.position.set(world.player.x + 22, 34, world.player.z - 14);
    this.sunLight.target.position.set(world.player.x, 0, world.player.z);
    this.sunLight.target.updateMatrixWorld();

    if (isNight) {
      const fwdX = Math.sin(world.player.yaw);
      const fwdZ = Math.cos(world.player.yaw);
      this.nightPlayerLight.position.set(
        world.player.x + fwdX * 4.5,
        2.2,
        world.player.z + fwdZ * 4.5,
      );
    }

    this.seeThroughUniforms.uPlayerPos.value.copy(_playerPos);
    this.seeThroughUniforms.uCameraPos.value.copy(this.cityCamera.camera.position);

    this.markers.update(dt, world);
    this.weather.update(dt, world.player.x, world.player.z);

    if (emitEffects) {
      this.driftMarks.update(
        this.vehicleVisual.wheelBL,
        this.vehicleVisual.wheelBR,
        world.player.y,
        world.player.driftIntensity,
        world.player.linearSpeed,
      );

      this.smoke.update(
        dt,
        this.vehicleVisual.wheelBL,
        this.vehicleVisual.wheelBR,
        world.player.driftIntensity,
        world.player.worldSpeed,
      );
    }

    this.renderer.render(this.scene, this.cityCamera.camera);
  }

  dispose(): void {
    this.builtCity.dispose();
    this.renderer.dispose();
  }
}
