import type { VehicleInput, VehicleKind } from '../sim/types.ts';
import { VEHICLE_ORDER } from '../sim/vehicles.ts';

export interface ControlCallbacks {
  onReset: () => void;
  onCyclePaint: () => void;
  onToggleMute: () => void;
  onRotateCamera: (steps: number) => void;
  onZoomCamera: (delta: number) => void;
  onSelectVehicle: (kind: VehicleKind) => void;
  onCycleSeason: () => void;
  onToggleReplay: () => void;
  onToggleGarage: () => void;
  isModalOrReplayActive: () => boolean;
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
    if (this.callbacks.isModalOrReplayActive()) return;
    e.preventDefault();
    const delta = Math.sign(e.deltaY) * 0.08;
    this.callbacks.onZoomCamera(delta);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    const active = document.activeElement;
    const isTextEntry =
      active instanceof HTMLInputElement ||
      active instanceof HTMLTextAreaElement ||
      active instanceof HTMLSelectElement;
    const isButtonFocus = active instanceof HTMLButtonElement;

    if (isTextEntry) return;

    if (this.callbacks.isModalOrReplayActive()) {
      if (!e.repeat && e.code === 'KeyV') {
        e.preventDefault();
        this.callbacks.onToggleReplay();
      }
      return;
    }

    if (
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      (e.code === 'Space' && !isButtonFocus)
    ) {
      e.preventDefault();
    }

    if (!e.repeat) {
      if (e.code === 'KeyR') this.callbacks.onReset();
      else if (e.code === 'KeyC') this.callbacks.onCyclePaint();
      else if (e.code === 'KeyM') this.callbacks.onToggleMute();
      else if (e.code === 'KeyQ') this.callbacks.onRotateCamera(-1);
      else if (e.code === 'KeyE') this.callbacks.onRotateCamera(1);
      else if (e.code === 'KeyT') this.callbacks.onCycleSeason();
      else if (e.code === 'KeyV') this.callbacks.onToggleReplay();
      else if (e.code === 'KeyG' || e.code === 'KeyH' || e.key === '?')
        this.callbacks.onToggleGarage();
      else if (e.code === 'Digit1')
        this.callbacks.onSelectVehicle(VEHICLE_ORDER[0]);
      else if (e.code === 'Digit2')
        this.callbacks.onSelectVehicle(VEHICLE_ORDER[1]);
      else if (e.code === 'Digit3')
        this.callbacks.onSelectVehicle(VEHICLE_ORDER[2]);
      else if (e.code === 'Digit4')
        this.callbacks.onSelectVehicle(VEHICLE_ORDER[3]);
      else if (e.code === 'Equal' || e.code === 'NumpadAdd')
        this.callbacks.onZoomCamera(-0.1);
      else if (e.code === 'Minus' || e.code === 'NumpadSubtract')
        this.callbacks.onZoomCamera(0.1);
    }

    this.keys.add(e.code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  sample(): VehicleInput {
    if (this.callbacks.isModalOrReplayActive()) {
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
