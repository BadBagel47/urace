import type { PaintScheme, VehicleSnapshot } from '../sim/types.ts';
import type { Controls } from '../game/controls.ts';

export interface HudCallbacks {
  onReset: () => void;
  onCyclePaint: () => void;
  onToggleMute: () => void;
}

export class Hud {
  private readonly speedValueEl: HTMLElement;
  private readonly driftFillEl: HTMLElement;
  private readonly paintLabelEl: HTMLElement;
  private readonly paintSwatchEl: HTMLElement;
  private readonly soundBtn: HTMLButtonElement;
  private readonly soundLabelEl: HTMLElement;
  private readonly dialogEl: HTMLDialogElement;

  private activeSteer = 0;
  private activeThrottle = 0;
  private activeHandbrake = false;

  constructor(
    container: HTMLElement,
    districtName: string,
    initialPaint: PaintScheme,
    callbacks: HudCallbacks,
    private readonly controls: Controls,
  ) {
    container.innerHTML = `
      <header class="hud-top">
        <div class="brand-card">
          <h1 class="brand-title">URACE</h1>
          <span class="brand-district">${districtName}</span>
        </div>
        <nav class="hud-actions" aria-label="Game controls">
          <button type="button" data-action="paint" aria-label="Change car paint">
            <span class="paint-swatch" data-paint-swatch></span>
            <span>Paint</span>
          </button>
          <button type="button" data-action="reset" aria-label="Reset car to start">
            <svg class="icon-inline" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
              <path d="M3 3v5h5" />
            </svg>
            <span class="btn-text-optional">Reset</span>
          </button>
          <button type="button" data-action="sound" aria-pressed="false" aria-label="Toggle sound">
            <svg class="icon-inline" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
              <path d="M15.5 8.5a5 5 0 0 1 0 7" />
              <path d="M18.5 5.5a9 9 0 0 1 0 13" />
            </svg>
            <span class="btn-text-optional" data-sound-label>Sound</span>
          </button>
          <button type="button" data-action="help" aria-label="Show keyboard and gamepad controls">
            <svg class="icon-inline" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M9.5 9.5a2.5 2.5 0 0 1 5 .5c0 1.8-2.5 2-2.5 3.5" />
              <circle cx="12" cy="17" r="0.6" fill="currentColor" />
            </svg>
            <span class="btn-text-optional">Controls</span>
          </button>
        </nav>
      </header>

      <div class="hud-bottom">
        <div class="touch-controls" aria-label="Touch driving controls">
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
          <div class="paint-label" data-paint-label>${initialPaint.name}</div>
        </aside>
      </div>

      <dialog class="controls-dialog" aria-labelledby="controls-heading">
        <div class="dialog-head">
          <h2 id="controls-heading">Controls</h2>
          <button type="button" data-action="close-help" aria-label="Close controls dialog">Close</button>
        </div>
        <table class="controls-table">
          <caption class="visually-hidden">Keyboard and camera controls</caption>
          <tbody>
            <tr><th scope="row">W / S or Up / Down</th><td>Throttle &amp; reverse</td></tr>
            <tr><th scope="row">A / D or Left / Right</th><td>Steer</td></tr>
            <tr><th scope="row">Space</th><td>Handbrake powerslide</td></tr>
            <tr><th scope="row">Q / E</th><td>Rotate camera 90°</td></tr>
            <tr><th scope="row">Scroll or + / -</th><td>Zoom camera</td></tr>
            <tr><th scope="row">C</th><td>Cycle car paint</td></tr>
            <tr><th scope="row">R</th><td>Reset to start</td></tr>
            <tr><th scope="row">M</th><td>Mute or unmute sound</td></tr>
          </tbody>
        </table>
      </dialog>
    `;

    this.speedValueEl = container.querySelector('[data-speed]') as HTMLElement;
    this.driftFillEl = container.querySelector('[data-drift-fill]') as HTMLElement;
    this.paintLabelEl = container.querySelector('[data-paint-label]') as HTMLElement;
    this.paintSwatchEl = container.querySelector('[data-paint-swatch]') as HTMLElement;
    this.soundBtn = container.querySelector('[data-action="sound"]') as HTMLButtonElement;
    this.soundLabelEl = container.querySelector('[data-sound-label]') as HTMLElement;
    this.dialogEl = container.querySelector('.controls-dialog') as HTMLDialogElement;

    this.setPaint(initialPaint);

    container.querySelector('[data-action="paint"]')?.addEventListener('click', () => {
      callbacks.onCyclePaint();
    });
    container.querySelector('[data-action="reset"]')?.addEventListener('click', () => {
      callbacks.onReset();
    });
    this.soundBtn.addEventListener('click', () => {
      callbacks.onToggleMute();
    });
    container.querySelector('[data-action="help"]')?.addEventListener('click', () => {
      this.toggleHelp();
    });
    container
      .querySelector('[data-action="close-help"]')
      ?.addEventListener('click', () => {
        this.dialogEl.close();
      });

    // Backdrop click closes dialog cleanly
    this.dialogEl.addEventListener('click', (e) => {
      if (e.target === this.dialogEl) {
        this.dialogEl.close();
      }
    });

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
        if (active.delete(e.pointerId)) {
          recompute();
        }
      };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
    }
  }

  isHelpOpen(): boolean {
    return this.dialogEl.open;
  }

  toggleHelp(): void {
    if (this.dialogEl.open) {
      this.dialogEl.close();
    } else {
      this.dialogEl.showModal();
    }
  }

  setPaint(scheme: PaintScheme): void {
    this.paintSwatchEl.style.backgroundColor = scheme.primary;
    this.paintLabelEl.textContent = scheme.name;
  }

  setMuted(muted: boolean): void {
    this.soundBtn.setAttribute('aria-pressed', muted ? 'true' : 'false');
    this.soundLabelEl.textContent = muted ? 'Muted' : 'Sound';
  }

  update(snapshot: VehicleSnapshot): void {
    this.speedValueEl.textContent = `${snapshot.displayKmh}`;
    const driftNorm = Math.max(0, Math.min(1, (snapshot.driftIntensity - 0.3) / 1.8));
    this.driftFillEl.style.transform = `scaleX(${driftNorm.toFixed(3)})`;
  }
}
