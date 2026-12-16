import type { VehicleInput } from '../sim/types.ts';

export interface ControlCallbacks {
  onReset: () => void;
  onCyclePaint: () => void;
  onToggleMute: () => void;
  onRotateCamera: (steps: number) => void;
  onZoomCamera: (delta: number) => void;
  onToggleHelp: () => void;
  isHelpOpen: () => boolean;
}

export class Controls {
  private readonly keys = new Set<string>();
  private touchSteer = 0;
  private touchThrottle = 0;
  private touchHandbrake = false;

  constructor(
    private readonly callbacks: ControlCallbacks,
    private readonly wheelTarget: HTMLElement,
  ) {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    this.wheelTarget.addEventListener('wheel', this.handleWheel, { passive: false });
  }

  setTouchState(steer: number, throttle: number, handbrake: boolean): void {
    this.touchSteer = steer;
    this.touchThrottle = throttle;
    this.touchHandbrake = handbrake;
  }

  private handleBlur = (): void => {
    this.keys.clear();
  };

  private handleWheel = (e: WheelEvent): void => {
    if (this.callbacks.isHelpOpen()) return;
    e.preventDefault();
    const delta = Math.sign(e.deltaY) * 0.08;
    this.callbacks.onZoomCamera(delta);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    const active = document.activeElement;
    const isInteractiveFocus =
      active instanceof HTMLButtonElement ||
      active instanceof HTMLInputElement ||
      active instanceof HTMLTextAreaElement ||
      active instanceof HTMLSelectElement;

    if (this.callbacks.isHelpOpen()) {
      if (e.code === 'KeyH' || e.key === '?') {
        e.preventDefault();
        this.callbacks.onToggleHelp();
      }
      return;
    }

    if (
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      (e.code === 'Space' && !isInteractiveFocus)
    ) {
      e.preventDefault();
    }

    if (!e.repeat) {
      if (e.code === 'KeyR') this.callbacks.onReset();
      else if (e.code === 'KeyC') this.callbacks.onCyclePaint();
      else if (e.code === 'KeyM') this.callbacks.onToggleMute();
      else if (e.code === 'KeyQ') this.callbacks.onRotateCamera(-1);
      else if (e.code === 'KeyE') this.callbacks.onRotateCamera(1);
      else if (e.code === 'Equal' || e.code === 'NumpadAdd')
        this.callbacks.onZoomCamera(-0.1);
      else if (e.code === 'Minus' || e.code === 'NumpadSubtract')
        this.callbacks.onZoomCamera(0.1);
      else if (e.code === 'KeyH' || e.key === '?')
        this.callbacks.onToggleHelp();
    }

    this.keys.add(e.code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  sample(): VehicleInput {
    if (this.callbacks.isHelpOpen()) {
      return {
        steer: 0,
        throttle: 0,
        handbrake: false,
        touchActive: false,
        touchX: 0,
        touchZ: 0,
      };
    }

    let steer = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steer -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steer += 1;

    let throttle = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) throttle += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) throttle -= 1;

    let handbrake = this.keys.has('Space');

    if (this.touchSteer !== 0) steer = this.touchSteer;
    if (this.touchThrottle !== 0) throttle = this.touchThrottle;
    if (this.touchHandbrake) handbrake = true;

    // Gamepad support (left stick + triggers + A/B handbrake)
    if (typeof navigator !== 'undefined' && navigator.getGamepads) {
      const pads = navigator.getGamepads();
      const pad = pads?.[0];
      if (pad) {
        const ax = pad.axes[0] ?? 0;
        if (Math.abs(ax) > 0.14 && steer === 0) {
          steer = Math.max(-1, Math.min(1, ax));
        }
        const rt = pad.buttons[7]?.value ?? 0;
        const lt = pad.buttons[6]?.value ?? 0;
        if ((rt > 0.08 || lt > 0.08) && throttle === 0) {
          throttle = rt - lt;
        }
        if (pad.buttons[0]?.pressed || pad.buttons[1]?.pressed) {
          handbrake = true;
        }
      }
    }

    return {
      steer,
      throttle,
      handbrake,
      touchActive: false,
      touchX: 0,
      touchZ: 0,
    };
  }

  dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.wheelTarget.removeEventListener('wheel', this.handleWheel);
  }
}
