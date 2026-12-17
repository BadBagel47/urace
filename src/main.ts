import './style.css';
import { GameAudio } from './game/audio.ts';
import { Controls } from './game/controls.ts';
import type { CameraMode } from './render/camera.ts';
import { PAINT_SCHEMES } from './render/palette.ts';
import { GameScene } from './render/scene.ts';
import { extractSpeedTraps, HARBOR_GRID_MAP } from './sim/cityMap.ts';
import { FIXED_DT, GameSimulation } from './sim/simulation.ts';
import type {
  CityMapData,
  SeasonPreset,
  WorldFrameSnapshot,
} from './sim/types.ts';
import { CityEditorModal } from './ui/editor.ts';
import { Hud } from './ui/hud.ts';

const viewportEl = document.getElementById('viewport');
const hudEl = document.getElementById('hud');

if (!viewportEl || !hudEl) {
  throw new Error('Missing #viewport or #hud container');
}

const sim = new GameSimulation(HARBOR_GRID_MAP);
const gameScene = new GameScene(
  viewportEl,
  HARBOR_GRID_MAP,
  extractSpeedTraps(HARBOR_GRID_MAP),
);
const audio = new GameAudio();

const SEASON_ORDER: SeasonPreset[] = ['summer', 'autumn', 'winter', 'night'];
const REPLAY_SPEEDS = [0.25, 0.5, 1, 2];
const REPLAY_CAMERAS: CameraMode[] = ['broadcast', 'iso', 'chase'];

let paintIndex = 0;

// Replay Director state
let replayActive = false;
let replayFrames: readonly WorldFrameSnapshot[] = [];
let replayCursor = 0;
let replayPlaying = true;
let replaySpeedIdx = 2; // 1x
let replayCameraIdx = 0; // Broadcast

let hud!: Hud;
let editorModal!: CityEditorModal;

function enterReplay(): void {
  const frames = sim.getReplayFrames();
  if (frames.length === 0) return;
  replayFrames = frames;
  replayActive = true;
  replayPlaying = true;
  replayCursor = 0;
  replaySpeedIdx = 2;
  replayCameraIdx = 0;
  if (hud.isGarageOpen()) hud.garageDialog.close();
  if (editorModal.dialog.open) editorModal.dialog.close();
  syncReplayUi();
}

function exitReplay(): void {
  if (!replayActive) return;
  replayActive = false;
  syncReplayUi();
  const live = sim.getWorldSnapshot();
  gameScene.setSeason(live.season);
  gameScene.onReset(live);
}

function syncReplayUi(): void {
  hud.setReplayBarState(
    replayActive,
    Math.floor(replayCursor),
    replayFrames.length,
    replayPlaying,
    REPLAY_SPEEDS[replaySpeedIdx],
    REPLAY_CAMERAS[replayCameraIdx],
  );
}

const controls = new Controls(
  {
    onReset: () => {
      if (replayActive) exitReplay();
      const world = sim.reset();
      gameScene.onReset(world);
      hud.syncGarageSelection(world);
    },
    onCyclePaint: () => {
      paintIndex = (paintIndex + 1) % PAINT_SCHEMES.length;
      const scheme = PAINT_SCHEMES[paintIndex];
      sim.setPaintId(scheme.id);
      gameScene.setPaintScheme(scheme);
      hud.syncGarageSelection(sim.getWorldSnapshot());
    },
    onToggleMute: () => {
      audio.unlock();
      const next = !audio.isMuted();
      audio.setMuted(next);
      hud.setMuted(next);
    },
    onRotateCamera: (steps) => {
      gameScene.cityCamera.rotateStep(steps);
    },
    onZoomCamera: (delta) => {
      gameScene.cityCamera.adjustZoom(delta);
    },
    onSelectVehicle: (kind) => {
      sim.setVehicleKind(kind);
      hud.syncGarageSelection(sim.getWorldSnapshot());
    },
    onCycleSeason: () => {
      const idx = SEASON_ORDER.indexOf(sim.getSeason());
      const next = SEASON_ORDER[(idx + 1) % SEASON_ORDER.length];
      sim.setSeason(next);
      gameScene.setSeason(next);
      hud.syncGarageSelection(sim.getWorldSnapshot());
    },
    onToggleReplay: () => {
      if (replayActive) exitReplay();
      else enterReplay();
    },
    onToggleGarage: () => {
      if (replayActive) exitReplay();
      hud.syncGarageSelection(sim.getWorldSnapshot());
      hud.toggleGarage();
    },
    isModalOrReplayActive: () =>
      replayActive || hud.isGarageOpen() || editorModal.dialog.open,
  },
  viewportEl,
);

const appEl = viewportEl.parentElement ?? document.body;

hud = new Hud(
  hudEl,
  sim.getWorldSnapshot(),
  {
    onReset: () => {
      if (replayActive) exitReplay();
      const world = sim.reset();
      gameScene.onReset(world);
      hud.syncGarageSelection(world);
    },
    onSelectMode: (mode) => {
      if (replayActive) exitReplay();
      const world = sim.setMode(mode);
      gameScene.onReset(world);
      hud.syncGarageSelection(world);
    },
    onSelectVehicle: (kind) => {
      sim.setVehicleKind(kind);
      hud.syncGarageSelection(sim.getWorldSnapshot());
    },
    onSelectPaint: (paintId) => {
      const idx = PAINT_SCHEMES.findIndex((p) => p.id === paintId);
      if (idx >= 0) paintIndex = idx;
      sim.setPaintId(paintId);
      gameScene.setPaintScheme(PAINT_SCHEMES[paintIndex]);
      hud.syncGarageSelection(sim.getWorldSnapshot());
    },
    onSelectSeason: (season) => {
      sim.setSeason(season);
      gameScene.setSeason(season);
      hud.syncGarageSelection(sim.getWorldSnapshot());
    },
    onToggleTraffic: () => {
      const cur = sim.getWorldSnapshot().trafficEnabled;
      sim.setTrafficEnabled(!cur);
      hud.syncGarageSelection(sim.getWorldSnapshot());
    },
    onTogglePolice: () => {
      const cur = sim.getWorldSnapshot().policeEnabled;
      sim.setPoliceEnabled(!cur);
      hud.syncGarageSelection(sim.getWorldSnapshot());
    },
    onToggleMute: () => {
      audio.unlock();
      const next = !audio.isMuted();
      audio.setMuted(next);
      hud.setMuted(next);
    },
    onOpenEditor: () => {
      if (replayActive) exitReplay();
      if (hud.isGarageOpen()) hud.garageDialog.close();
      editorModal.open(sim.map);
    },
    onEnterReplay: () => {
      enterReplay();
    },
    onExitReplay: () => {
      exitReplay();
    },
    onReplayTogglePlay: () => {
      replayPlaying = !replayPlaying;
      syncReplayUi();
    },
    onReplayScrub: (frameIdx) => {
      replayPlaying = false;
      replayCursor = Math.max(0, Math.min(replayFrames.length - 1, frameIdx));
      syncReplayUi();
    },
    onReplayCycleSpeed: () => {
      replaySpeedIdx = (replaySpeedIdx + 1) % REPLAY_SPEEDS.length;
      syncReplayUi();
    },
    onReplayCycleCamera: () => {
      replayCameraIdx = (replayCameraIdx + 1) % REPLAY_CAMERAS.length;
      syncReplayUi();
    },
  },
  controls,
);

editorModal = new CityEditorModal(
  appEl,
  HARBOR_GRID_MAP,
  (customMap: CityMapData) => {
    if (replayActive) exitReplay();
    const world = sim.loadMap(customMap);
    gameScene.loadMap(customMap, extractSpeedTraps(customMap));
    gameScene.onReset(world);
    hud.syncGarageSelection(world);
  },
);

window.addEventListener('pointerdown', audio.unlock, { once: true });
window.addEventListener('keydown', audio.unlock, { once: true });

window.addEventListener('resize', () => {
  gameScene.resize(viewportEl.clientWidth, viewportEl.clientHeight);
});

let lastTime = performance.now();
let accumulator = 0;

function frame(now: number): void {
  const frameDt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  if (replayActive && replayFrames.length > 0) {
    if (replayPlaying) {
      replayCursor += frameDt * 60 * REPLAY_SPEEDS[replaySpeedIdx];
      if (replayCursor >= replayFrames.length) {
        replayCursor = 0;
      }
      syncReplayUi();
    }

    const replayFrame =
      replayFrames[Math.min(replayFrames.length - 1, Math.floor(replayCursor))];
    gameScene.render(
      frameDt,
      replayFrame,
      REPLAY_CAMERAS[replayCameraIdx],
      replayPlaying,
    );
    hud.update(replayFrame, sim.map.name, true);
    audio.update(0, 0, 0, 0, false);
  } else {
    const input = controls.sample();
    accumulator += frameDt;

    let maxImpact = 0;
    while (accumulator >= FIXED_DT) {
      const pSnap = sim.step(input, FIXED_DT);
      if (pSnap.impactSpeed > maxImpact) {
        maxImpact = pSnap.impactSpeed;
      }
      accumulator -= FIXED_DT;
    }

    const world = sim.getWorldSnapshot();
    gameScene.render(frameDt, world, 'iso', true);
    hud.update(world, sim.map.name, false);
    audio.update(
      world.player.linearSpeed / 1.7,
      input.throttle,
      world.player.driftIntensity,
      maxImpact,
      world.police.wantedLevel > 0,
    );
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
