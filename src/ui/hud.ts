import type { Controls } from '../game/controls.ts';
import type { CameraMode } from '../render/camera.ts';
import { PAINT_SCHEME_BY_ID, PAINT_SCHEMES } from '../render/palette.ts';
import type {
  GameMode,
  PaintScheme,
  SeasonPreset,
  VehicleKind,
  WorldFrameSnapshot,
} from '../sim/types.ts';
import { VEHICLE_ORDER, VEHICLE_SPECS } from '../sim/vehicles.ts';

export interface HudCallbacks {
  onReset: () => void;
  onSelectMode: (mode: GameMode) => void;
  onSelectVehicle: (kind: VehicleKind) => void;
  onSelectPaint: (paintId: string) => void;
  onSelectSeason: (season: SeasonPreset) => void;
  onToggleTraffic: () => void;
  onTogglePolice: () => void;
  onToggleMute: () => void;
  onOpenEditor: () => void;
  onEnterReplay: () => void;
  onExitReplay: () => void;
  onReplayTogglePlay: () => void;
  onReplayScrub: (frameIndex: number) => void;
  onReplayCycleSpeed: () => void;
  onReplayCycleCamera: () => void;
}

const MODE_LABELS: Record<GameMode, string> = {
  free: 'Free Drive',
  race: 'Circuit Race',
  getaway: 'Getaway',
};

const SEASON_LABELS: Record<SeasonPreset, string> = {
  summer: 'Summer',
  autumn: 'Autumn',
  winter: 'Winter',
  night: 'Night',
};

const CAMERA_LABELS: Record<CameraMode, string> = {
  broadcast: 'Broadcast',
  iso: 'Isometric',
  chase: 'Chase',
};

function formatTimeMs(ms: number): string {
  const safe = Math.max(0, ms);
  const totalTenths = Math.floor(safe / 100);
  const tenths = totalTenths % 10;
  const totalSec = Math.floor(totalTenths / 10);
  const sec = totalSec % 60;
  const min = Math.floor(totalSec / 60);
  return `${min}:${String(sec).padStart(2, '0')}.${tenths}`;
}

export class Hud {
  readonly garageDialog: HTMLDialogElement;

  private readonly modeBadgeEl: HTMLElement;
  private readonly statusLineEl: HTMLElement;
  private readonly wantedPillEl: HTMLElement;
  private readonly speedValueEl: HTMLElement;
  private readonly driftFillEl: HTMLElement;
  private readonly vehicleLabelEl: HTMLElement;
  private readonly chaseMeterWrap: HTMLElement;
  private readonly chaseMeterLabel: HTMLElement;
  private readonly chaseMeterFill: HTMLElement;
  private readonly soundBtn: HTMLButtonElement;
  private readonly soundLabelEl: HTMLElement;

  private readonly centerBannerEl: HTMLElement;
  private readonly outcomeCardEl: HTMLElement;
  private readonly outcomeTitleEl: HTMLElement;
  private readonly outcomeBodyEl: HTMLElement;
  private readonly outcomeReplayBtn: HTMLButtonElement;

  private readonly replayBarEl: HTMLElement;
  private readonly replaySliderEl: HTMLInputElement;
  private readonly replayPlayBtn: HTMLButtonElement;
  private readonly replaySpeedBtn: HTMLButtonElement;
  private readonly replayCamBtn: HTMLButtonElement;
  private readonly touchControlsEl: HTMLElement;

  private activeSteer = 0;
  private activeThrottle = 0;
  private activeHandbrake = false;

  constructor(
    container: HTMLElement,
    initialWorld: WorldFrameSnapshot,
    private readonly callbacks: HudCallbacks,
    private readonly controls: Controls,
  ) {
    container.innerHTML = `
      <header class="hud-top">
        <div class="brand-card">
          <div class="brand-head-row">
            <h1 class="brand-title">URACE</h1>
            <span class="mode-badge" data-mode-badge>Free Drive</span>
            <span class="wanted-pill" data-wanted-pill hidden>WANTED</span>
          </div>
          <div class="status-line" data-status-line>${initialWorld.race.totalLaps ? '' : ''}Harbor District</div>
        </div>

        <nav class="hud-actions" aria-label="Game menu">
          <button type="button" data-action="garage" aria-label="Open garage and settings">
            <svg class="icon-inline" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M5 17H3v-5l2-5h14l2 5v5h-2" />
              <circle cx="7.5" cy="17" r="2.5" />
              <circle cx="16.5" cy="17" r="2.5" />
            </svg>
            <span class="btn-label-desktop">Garage</span>
          </button>
          <button type="button" data-action="editor" aria-label="Open city editor">
            <svg class="icon-inline" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="3" y="3" width="7" height="7" />
              <rect x="14" y="3" width="7" height="7" />
              <rect x="3" y="14" width="7" height="7" />
              <rect x="14" y="14" width="7" height="7" />
            </svg>
            <span class="btn-label-desktop">Editor</span>
          </button>
          <button type="button" data-action="replay" aria-label="Watch instant replay">
            <svg class="icon-inline" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polygon points="6 4 20 12 6 20 6 4" />
            </svg>
            <span class="btn-label-desktop">Replay</span>
          </button>
          <button type="button" data-action="reset" aria-label="Reset vehicle to start">
            <svg class="icon-inline" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
              <path d="M3 3v5h5" />
            </svg>
            <span class="btn-label-desktop">Reset</span>
          </button>
          <button type="button" data-action="sound" aria-pressed="false" aria-label="Toggle sound">
            <svg class="icon-inline" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
              <path d="M15.5 8.5a5 5 0 0 1 0 7" />
            </svg>
            <span class="btn-label-desktop" data-sound-label>Sound</span>
          </button>
        </nav>
      </header>

      <div class="hud-center">
        <div class="center-banner" data-center-banner aria-live="polite" hidden></div>
        <section class="outcome-card" data-outcome-card aria-live="polite" hidden>
          <h2 class="outcome-title" data-outcome-title>Race Complete</h2>
          <p class="outcome-body" data-outcome-body></p>
          <div class="outcome-actions">
            <button type="button" class="btn-primary" data-outcome-again>Play Again</button>
            <button type="button" data-outcome-replay>Watch Replay</button>
          </div>
        </section>
      </div>

      <section class="replay-bar" data-replay-bar aria-label="Replay director controls" hidden>
        <div class="replay-row">
          <button type="button" data-replay-play aria-label="Play or pause replay">Pause</button>
          <label for="replay-scrubber" class="visually-hidden">Replay timeline</label>
          <input id="replay-scrubber" class="replay-slider" type="range" min="0" max="100" step="1" value="0" />
        </div>
        <div class="replay-row replay-meta">
          <button type="button" data-replay-speed aria-label="Cycle playback speed">1x</button>
          <button type="button" data-replay-cam aria-label="Switch replay camera angle">Broadcast</button>
          <button type="button" class="btn-primary" data-replay-exit>Exit Replay</button>
        </div>
      </section>

      <div class="hud-bottom">
        <div class="touch-controls" data-touch-controls aria-label="Touch driving controls">
          <div class="touch-group">
            <button type="button" class="touch-btn" data-touch="left" aria-label="Steer left">
              <svg class="icon-inline" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M15 18l-6-6 6-6" />
              </svg>
            </button>
            <button type="button" class="touch-btn" data-touch="right" aria-label="Steer right">
              <svg class="icon-inline" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M9 18l6-6-6-6" />
              </svg>
            </button>
          </div>
          <div class="touch-group">
            <button type="button" class="touch-btn" data-touch="brake" aria-label="Brake or reverse">Brake</button>
            <button type="button" class="touch-btn" data-touch="drift" aria-label="Handbrake drift">Drift</button>
            <button type="button" class="touch-btn touch-gas" data-touch="gas" aria-label="Accelerate">Gas</button>
          </div>
        </div>

        <aside class="telemetry-card" aria-label="Vehicle telemetry">
          <div class="speed-row">
            <span class="speed-value" data-speed>0</span>
            <span class="speed-unit">km/h</span>
          </div>
          <div class="drift-track" aria-hidden="true">
            <div class="drift-fill" data-drift-fill></div>
          </div>
          <div class="paint-label" data-vehicle-label>Apex Coupe · Crimson</div>
          <div class="chase-meter" data-chase-meter hidden>
            <span class="chase-label" data-chase-label>Escaping</span>
            <div class="drift-track" aria-hidden="true">
              <div class="chase-fill" data-chase-fill></div>
            </div>
          </div>
        </aside>
      </div>

      <dialog class="modal-dialog garage-dialog" closedby="any" aria-labelledby="garage-heading">
        <div class="dialog-head">
          <h1 id="garage-heading">Garage &amp; Mode</h1>
          <button type="button" data-garage-close aria-label="Close garage">Close</button>
        </div>

        <div class="garage-section">
          <h2 class="section-label">Game Mode</h2>
          <div class="option-grid" data-mode-grid></div>
        </div>

        <div class="garage-section">
          <h2 class="section-label">Vehicle</h2>
          <div class="option-grid" data-vehicle-grid></div>
        </div>

        <div class="garage-section">
          <h2 class="section-label">Paint</h2>
          <div class="paint-grid" data-paint-grid></div>
        </div>

        <div class="garage-section">
          <h2 class="section-label">Season &amp; Time</h2>
          <div class="option-grid" data-season-grid></div>
        </div>

        <div class="garage-section">
          <h2 class="section-label">City Traffic &amp; Police</h2>
          <div class="option-grid">
            <button type="button" data-toggle-traffic aria-pressed="true">Ambient Traffic</button>
            <button type="button" data-toggle-police aria-pressed="true">Police Speed Traps</button>
          </div>
        </div>

        <details class="garage-shortcuts">
          <summary>Keyboard &amp; Gamepad Controls</summary>
          <table class="controls-table">
            <caption class="visually-hidden">Keyboard and camera controls</caption>
            <tbody>
              <tr><th scope="row">W A S D / Arrows</th><td>Drive &amp; steer</td></tr>
              <tr><th scope="row">Space</th><td>Handbrake powerslide</td></tr>
              <tr><th scope="row">1 – 4</th><td>Switch vehicle</td></tr>
              <tr><th scope="row">T / C</th><td>Cycle season / paint</td></tr>
              <tr><th scope="row">Q / E / Scroll</th><td>Rotate &amp; zoom camera</td></tr>
              <tr><th scope="row">V / G / R / M</th><td>Replay / Garage / Reset / Mute</td></tr>
            </tbody>
          </table>
        </details>
      </dialog>
    `;

    this.modeBadgeEl = container.querySelector('[data-mode-badge]') as HTMLElement;
    this.statusLineEl = container.querySelector('[data-status-line]') as HTMLElement;
    this.wantedPillEl = container.querySelector('[data-wanted-pill]') as HTMLElement;
    this.speedValueEl = container.querySelector('[data-speed]') as HTMLElement;
    this.driftFillEl = container.querySelector('[data-drift-fill]') as HTMLElement;
    this.vehicleLabelEl = container.querySelector('[data-vehicle-label]') as HTMLElement;
    this.chaseMeterWrap = container.querySelector('[data-chase-meter]') as HTMLElement;
    this.chaseMeterLabel = container.querySelector('[data-chase-label]') as HTMLElement;
    this.chaseMeterFill = container.querySelector('[data-chase-fill]') as HTMLElement;
    this.soundBtn = container.querySelector('[data-action="sound"]') as HTMLButtonElement;
    this.soundLabelEl = container.querySelector('[data-sound-label]') as HTMLElement;

    this.centerBannerEl = container.querySelector('[data-center-banner]') as HTMLElement;
    this.outcomeCardEl = container.querySelector('[data-outcome-card]') as HTMLElement;
    this.outcomeTitleEl = container.querySelector('[data-outcome-title]') as HTMLElement;
    this.outcomeBodyEl = container.querySelector('[data-outcome-body]') as HTMLElement;
    this.outcomeReplayBtn = container.querySelector('[data-outcome-replay]') as HTMLButtonElement;

    this.replayBarEl = container.querySelector('[data-replay-bar]') as HTMLElement;
    this.replaySliderEl = container.querySelector('#replay-scrubber') as HTMLInputElement;
    this.replayPlayBtn = container.querySelector('[data-replay-play]') as HTMLButtonElement;
    this.replaySpeedBtn = container.querySelector('[data-replay-speed]') as HTMLButtonElement;
    this.replayCamBtn = container.querySelector('[data-replay-cam]') as HTMLButtonElement;
    this.touchControlsEl = container.querySelector('[data-touch-controls]') as HTMLElement;

    this.garageDialog = container.querySelector('.garage-dialog') as HTMLDialogElement;

    this.populateGarageButtons();
    this.wireEvents(container);
    this.syncGarageSelection(initialWorld);
  }

  private populateGarageButtons(): void {
    const modeGrid = this.garageDialog.querySelector('[data-mode-grid]') as HTMLElement;
    for (const mode of ['free', 'race', 'getaway'] as GameMode[]) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.modeVal = mode;
      btn.textContent = MODE_LABELS[mode];
      btn.addEventListener('click', () => {
        this.callbacks.onSelectMode(mode);
        this.garageDialog.close();
      });
      modeGrid.appendChild(btn);
    }

    const vehicleGrid = this.garageDialog.querySelector('[data-vehicle-grid]') as HTMLElement;
    for (const kind of VEHICLE_ORDER) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.vehicleVal = kind;
      btn.textContent = VEHICLE_SPECS[kind].name;
      btn.addEventListener('click', () => {
        this.callbacks.onSelectVehicle(kind);
      });
      vehicleGrid.appendChild(btn);
    }

    const paintGrid = this.garageDialog.querySelector('[data-paint-grid]') as HTMLElement;
    for (const scheme of PAINT_SCHEMES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'paint-chip-btn';
      btn.dataset.paintVal = scheme.id;

      const swatch = document.createElement('span');
      swatch.className = 'paint-swatch';
      swatch.style.backgroundColor = scheme.primary;

      const text = document.createElement('span');
      text.textContent = scheme.name;

      btn.append(swatch, text);
      btn.addEventListener('click', () => {
        this.callbacks.onSelectPaint(scheme.id);
      });
      paintGrid.appendChild(btn);
    }

    const seasonGrid = this.garageDialog.querySelector('[data-season-grid]') as HTMLElement;
    for (const season of ['summer', 'autumn', 'winter', 'night'] as SeasonPreset[]) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.seasonVal = season;
      btn.textContent = SEASON_LABELS[season];
      btn.addEventListener('click', () => {
        this.callbacks.onSelectSeason(season);
      });
      seasonGrid.appendChild(btn);
    }
  }

  private wireEvents(container: HTMLElement): void {
    container.querySelector('[data-action="garage"]')?.addEventListener('click', () => {
      this.toggleGarage();
    });
    container.querySelector('[data-action="editor"]')?.addEventListener('click', () => {
      this.callbacks.onOpenEditor();
    });
    container.querySelector('[data-action="replay"]')?.addEventListener('click', () => {
      this.callbacks.onEnterReplay();
    });
    container.querySelector('[data-action="reset"]')?.addEventListener('click', () => {
      this.callbacks.onReset();
    });
    this.soundBtn.addEventListener('click', () => {
      this.callbacks.onToggleMute();
    });

    this.garageDialog.querySelector('[data-garage-close]')?.addEventListener('click', () => {
      this.garageDialog.close();
    });
    this.garageDialog.querySelector('[data-toggle-traffic]')?.addEventListener('click', () => {
      this.callbacks.onToggleTraffic();
    });
    this.garageDialog.querySelector('[data-toggle-police]')?.addEventListener('click', () => {
      this.callbacks.onTogglePolice();
    });

    container.querySelector('[data-outcome-again]')?.addEventListener('click', () => {
      this.callbacks.onReset();
    });
    this.outcomeReplayBtn.addEventListener('click', () => {
      this.callbacks.onEnterReplay();
    });

    this.replayPlayBtn.addEventListener('click', () => {
      this.callbacks.onReplayTogglePlay();
    });
    this.replaySpeedBtn.addEventListener('click', () => {
      this.callbacks.onReplayCycleSpeed();
    });
    this.replayCamBtn.addEventListener('click', () => {
      this.callbacks.onReplayCycleCamera();
    });
    container.querySelector('[data-replay-exit]')?.addEventListener('click', () => {
      this.callbacks.onExitReplay();
    });

    const syncSliderVars = () => {
      this.replaySliderEl.style.setProperty('--attr-min', this.replaySliderEl.min || '0');
      this.replaySliderEl.style.setProperty('--attr-max', this.replaySliderEl.max || '100');
      this.replaySliderEl.style.setProperty('--control-value', this.replaySliderEl.value);
    };
    this.replaySliderEl.addEventListener('input', () => {
      syncSliderVars();
      this.callbacks.onReplayScrub(Number(this.replaySliderEl.value));
    });

    // Fallback light dismiss on Garage dialog
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      this.garageDialog.addEventListener('pointerdown', (e) => {
        const r = this.garageDialog.getBoundingClientRect();
        pressedOutside =
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom;
      });
      this.garageDialog.addEventListener('pointerup', (e) => {
        const r = this.garageDialog.getBoundingClientRect();
        const outside =
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom;
        if (pressedOutside && outside) this.garageDialog.close();
      });
    }

    this.bindTouchButtons(container);
  }

  private bindTouchButtons(container: HTMLElement): void {
    const active = new Map<number, string>();

    const recompute = () => {
      const held = new Set(active.values());
      this.activeSteer = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
      this.activeThrottle = (held.has('gas') ? 1 : 0) - (held.has('brake') ? 1 : 0);
      this.activeHandbrake = held.has('drift');
      this.controls.setTouchState(
        this.activeSteer,
        this.activeThrottle,
        this.activeHandbrake,
      );

      for (const el of container.querySelectorAll<HTMLButtonElement>('[data-touch]')) {
        const key = el.dataset.touch ?? '';
        el.classList.toggle('is-down', held.has(key));
      }
    };

    for (const btn of container.querySelectorAll<HTMLButtonElement>('[data-touch]')) {
      const action = btn.dataset.touch ?? '';
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        btn.setPointerCapture(e.pointerId);
        active.set(e.pointerId, action);
        recompute();
      });
      const release = (e: PointerEvent) => {
        if (active.delete(e.pointerId)) recompute();
      };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
    }
  }

  isGarageOpen(): boolean {
    return this.garageDialog.open;
  }

  toggleGarage(): void {
    if (this.garageDialog.open) {
      this.garageDialog.close();
    } else {
      this.garageDialog.showModal();
    }
  }

  setMuted(muted: boolean): void {
    this.soundBtn.setAttribute('aria-pressed', muted ? 'true' : 'false');
    this.soundLabelEl.textContent = muted ? 'Muted' : 'Sound';
  }

  syncGarageSelection(world: WorldFrameSnapshot): void {
    for (const btn of this.garageDialog.querySelectorAll<HTMLButtonElement>('[data-mode-val]')) {
      btn.setAttribute('aria-pressed', btn.dataset.modeVal === world.mode ? 'true' : 'false');
    }
    for (const btn of this.garageDialog.querySelectorAll<HTMLButtonElement>('[data-vehicle-val]')) {
      btn.setAttribute(
        'aria-pressed',
        btn.dataset.vehicleVal === world.vehicleKind ? 'true' : 'false',
      );
    }
    for (const btn of this.garageDialog.querySelectorAll<HTMLButtonElement>('[data-paint-val]')) {
      btn.setAttribute(
        'aria-pressed',
        btn.dataset.paintVal === world.paintId ? 'true' : 'false',
      );
    }
    for (const btn of this.garageDialog.querySelectorAll<HTMLButtonElement>('[data-season-val]')) {
      btn.setAttribute(
        'aria-pressed',
        btn.dataset.seasonVal === world.season ? 'true' : 'false',
      );
    }

    const trafficBtn = this.garageDialog.querySelector<HTMLButtonElement>('[data-toggle-traffic]');
    trafficBtn?.setAttribute('aria-pressed', world.trafficEnabled ? 'true' : 'false');

    const policeBtn = this.garageDialog.querySelector<HTMLButtonElement>('[data-toggle-police]');
    policeBtn?.setAttribute('aria-pressed', world.policeEnabled ? 'true' : 'false');
  }

  setReplayBarState(
    active: boolean,
    frameIndex: number,
    totalFrames: number,
    playing: boolean,
    speed: number,
    cameraMode: CameraMode,
  ): void {
    this.replayBarEl.hidden = !active;
    this.touchControlsEl.classList.toggle('is-replay-hidden', active);

    if (!active) return;

    const maxIdx = Math.max(0, totalFrames - 1);
    this.replaySliderEl.max = String(maxIdx);
    this.replaySliderEl.value = String(Math.min(maxIdx, Math.max(0, frameIndex)));
    this.replaySliderEl.style.setProperty('--attr-min', '0');
    this.replaySliderEl.style.setProperty('--attr-max', String(maxIdx));
    this.replaySliderEl.style.setProperty('--control-value', this.replaySliderEl.value);
    this.replaySliderEl.setAttribute(
      'aria-valuetext',
      `${(frameIndex / 60).toFixed(1)} seconds`,
    );

    this.replayPlayBtn.textContent = playing ? 'Pause' : 'Play';
    this.replaySpeedBtn.textContent = `${speed}x`;
    this.replayCamBtn.textContent = CAMERA_LABELS[cameraMode];
  }

  update(world: WorldFrameSnapshot, districtName: string, replayActive: boolean): void {
    this.modeBadgeEl.textContent = replayActive
      ? 'Replay'
      : MODE_LABELS[world.mode];

    this.wantedPillEl.hidden = world.police.wantedLevel === 0;
    if (world.police.wantedLevel > 0) {
      this.wantedPillEl.textContent =
        world.police.wantedLevel > 1 ? 'HEAT 2' : 'WANTED';
    }

    if (world.mode === 'race') {
      const best =
        world.race.bestLapMs !== null
          ? ` · Best\u00A0${formatTimeMs(world.race.bestLapMs)}`
          : '';
      this.statusLineEl.textContent = `Lap\u00A0${world.race.lap}/${world.race.totalLaps} · Pos\u00A0${world.race.position}/${world.race.totalRacers} · ${formatTimeMs(world.race.lapTimeMs)}${best}`;
    } else if (world.mode === 'getaway') {
      const cashFmt = `$${world.getaway.cash.toLocaleString('en-US')}`;
      this.statusLineEl.textContent = `${cashFmt} · ${world.getaway.statusText}`;
    } else {
      this.statusLineEl.textContent = `${districtName} · ${SEASON_LABELS[world.season]}`;
    }

    this.speedValueEl.textContent = `${world.player.displayKmh}`;
    const driftNorm = Math.max(
      0,
      Math.min(1, (world.player.driftIntensity - 0.3) / 1.8),
    );
    this.driftFillEl.style.transform = `scaleX(${driftNorm.toFixed(3)})`;

    const vehicleName = VEHICLE_SPECS[world.vehicleKind].name;
    const paint: PaintScheme | undefined = PAINT_SCHEME_BY_ID.get(world.paintId);
    this.vehicleLabelEl.textContent = paint
      ? `${vehicleName} · ${paint.name}`
      : vehicleName;

    if (world.police.wantedLevel > 0 && !world.police.busted) {
      this.chaseMeterWrap.hidden = false;
      if (world.police.bustProgress > 0.05) {
        this.chaseMeterLabel.textContent = 'Getting Busted';
        this.chaseMeterFill.style.transform = `scaleX(${world.police.bustProgress.toFixed(3)})`;
        this.chaseMeterFill.dataset.state = 'danger';
      } else {
        this.chaseMeterLabel.textContent =
          world.police.escapeProgress > 0.05 ? 'Escaping' : 'Police Pursuit';
        this.chaseMeterFill.style.transform = `scaleX(${Math.max(0.08, world.police.escapeProgress).toFixed(3)})`;
        this.chaseMeterFill.dataset.state = 'escape';
      }
    } else {
      this.chaseMeterWrap.hidden = true;
    }

    // Center non-blocking banners
    if (!replayActive && world.mode === 'race' && world.race.phase === 'countdown') {
      const countNum = Math.ceil(world.race.countdownSec);
      this.centerBannerEl.hidden = false;
      this.centerBannerEl.textContent = countNum > 0 ? String(countNum) : 'GO!';
    } else if (!replayActive && world.police.speedTrapFlashSec > 0) {
      this.centerBannerEl.hidden = false;
      this.centerBannerEl.textContent = 'SPEED TRAP!';
    } else {
      this.centerBannerEl.hidden = true;
    }

    // Outcome overlay card
    if (!replayActive && world.mode === 'race' && world.race.phase === 'finished') {
      this.outcomeCardEl.hidden = false;
      this.outcomeTitleEl.textContent = `Finished P${world.race.position}`;
      const bestTxt =
        world.race.bestLapMs !== null
          ? `Best lap: ${formatTimeMs(world.race.bestLapMs)}`
          : '';
      this.outcomeBodyEl.textContent = `Total time: ${formatTimeMs(world.race.totalTimeMs)}${bestTxt ? ` · ${bestTxt}` : ''}`;
      this.outcomeReplayBtn.hidden = false;
    } else if (!replayActive && world.police.busted) {
      this.outcomeCardEl.hidden = false;
      this.outcomeTitleEl.textContent = 'Busted!';
      this.outcomeBodyEl.textContent =
        world.mode === 'getaway'
          ? `Police impounded the getaway car. Jobs completed: ${world.getaway.jobsCompleted}.`
          : 'Police boxed you in after the chase.';
      this.outcomeReplayBtn.hidden = false;
    } else {
      this.outcomeCardEl.hidden = true;
    }
  }
}
