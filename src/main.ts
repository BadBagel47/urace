import './style.css';
import { GameAudio } from './game/audio.ts';
import { Controls } from './game/controls.ts';
import { PAINT_SCHEMES } from './render/palette.ts';
import { GameScene } from './render/scene.ts';
import { HARBOR_GRID_MAP } from './sim/cityMap.ts';
import { FIXED_DT, GameSimulation } from './sim/simulation.ts';
import { Hud } from './ui/hud.ts';

const viewportEl = document.getElementById('viewport');
const hudEl = document.getElementById('hud');

if (!viewportEl || !hudEl) {
  throw new Error('Missing #viewport or #hud container');
}

const sim = new GameSimulation(HARBOR_GRID_MAP);
const gameScene = new GameScene(viewportEl, HARBOR_GRID_MAP);
const audio = new GameAudio();

let paintIndex = 0;

let hud!: Hud;
const controls = new Controls(
  {
    onReset: () => {
      const snap = sim.reset();
      gameScene.onReset(snap);
    },
    onCyclePaint: () => {
      paintIndex = (paintIndex + 1) % PAINT_SCHEMES.length;
      const scheme = PAINT_SCHEMES[paintIndex];
      gameScene.setPaintScheme(scheme);
      hud.setPaint(scheme);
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
    onToggleHelp: () => {
      hud.toggleHelp();
    },
    isHelpOpen: () => hud.isHelpOpen(),
  },
  viewportEl,
);

hud = new Hud(
  hudEl,
  HARBOR_GRID_MAP.name,
  PAINT_SCHEMES[paintIndex],
  {
    onReset: () => {
      const snap = sim.reset();
      gameScene.onReset(snap);
    },
    onCyclePaint: () => {
      paintIndex = (paintIndex + 1) % PAINT_SCHEMES.length;
      const scheme = PAINT_SCHEMES[paintIndex];
      gameScene.setPaintScheme(scheme);
      hud.setPaint(scheme);
    },
    onToggleMute: () => {
      audio.unlock();
      const next = !audio.isMuted();
      audio.setMuted(next);
      hud.setMuted(next);
    },
  },
  controls,
);

// Unlock Web Audio on first user interaction
window.addEventListener('pointerdown', audio.unlock, { once: true });
window.addEventListener('keydown', audio.unlock, { once: true });

const handleResize = () => {
  gameScene.resize(viewportEl.clientWidth, viewportEl.clientHeight);
};
window.addEventListener('resize', handleResize);

let lastTime = performance.now();
let accumulator = 0;
let snapshot = sim.getSnapshot();

function frame(now: number): void {
  const frameDt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  const input = controls.sample();
  accumulator += frameDt;

  let maxImpact = 0;
  while (accumulator >= FIXED_DT) {
    snapshot = sim.step(input, FIXED_DT);
    if (snapshot.impactSpeed > maxImpact) {
      maxImpact = snapshot.impactSpeed;
    }
    accumulator -= FIXED_DT;
  }

  gameScene.render(frameDt, snapshot);
  hud.update(snapshot);
  audio.update(
    snapshot.linearSpeed / 1.65,
    input.throttle,
    snapshot.driftIntensity,
    maxImpact,
  );

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
