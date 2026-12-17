export class GameAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineOscA: OscillatorNode | null = null;
  private engineOscB: OscillatorNode | null = null;
  private skidGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private unlocked = false;
  private lastImpactAt = 0;

  unlock = (): void => {
    if (this.unlocked || typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.35;
      master.connect(ctx.destination);
      this.masterGain = master;

      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 340;
      engineFilter.Q.value = 2.4;

      const engineGain = ctx.createGain();
      engineGain.gain.value = 0.06;

      const oscA = ctx.createOscillator();
      oscA.type = 'sawtooth';
      oscA.frequency.value = 68;

      const oscB = ctx.createOscillator();
      oscB.type = 'triangle';
      oscB.frequency.value = 102;

      oscA.connect(engineFilter);
      oscB.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(master);

      oscA.start();
      oscB.start();

      this.engineOscA = oscA;
      this.engineOscB = oscB;
      this.engineFilter = engineFilter;
      this.engineGain = engineGain;

      const len = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = noiseBuf;

      const skidSrc = ctx.createBufferSource();
      skidSrc.buffer = noiseBuf;
      skidSrc.loop = true;

      const skidFilter = ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 1350;
      skidFilter.Q.value = 3.8;

      const skidGain = ctx.createGain();
      skidGain.gain.value = 0;

      skidSrc.connect(skidFilter);
      skidFilter.connect(skidGain);
      skidGain.connect(master);
      skidSrc.start();
      this.skidGain = skidGain;

      // Subtle two-tone distant police siren
      const sirenOsc = ctx.createOscillator();
      sirenOsc.type = 'triangle';
      sirenOsc.frequency.value = 640;
      const sirenGain = ctx.createGain();
      sirenGain.gain.value = 0;
      sirenOsc.connect(sirenGain);
      sirenGain.connect(master);
      sirenOsc.start();
      this.sirenOsc = sirenOsc;
      this.sirenGain = sirenGain;

      this.unlocked = true;
    } catch {
      // AudioContext unavailable
    }
  };

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : 0.35,
        this.ctx.currentTime,
        0.04,
      );
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  update(
    speedNorm: number,
    throttle: number,
    driftIntensity: number,
    impactSpeed: number,
    sirenActive = false,
  ): void {
    if (!this.ctx || !this.unlocked) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    const clampedSpeed = Math.max(0, Math.min(1.2, Math.abs(speedNorm)));

    if (this.engineOscA && this.engineOscB && this.engineFilter && this.engineGain) {
      const baseFreq = 58 + clampedSpeed * 128 + (throttle > 0.1 ? 14 : 0);
      this.engineOscA.frequency.setTargetAtTime(baseFreq, now, 0.05);
      this.engineOscB.frequency.setTargetAtTime(baseFreq * 1.505, now, 0.05);
      this.engineFilter.frequency.setTargetAtTime(
        300 + clampedSpeed * 1150 + (throttle > 0.1 ? 260 : 0),
        now,
        0.06,
      );
      this.engineGain.gain.setTargetAtTime(
        0.07 + clampedSpeed * 0.11 + (throttle > 0.1 ? 0.04 : 0),
        now,
        0.05,
      );
    }

    if (this.skidGain) {
      const skidLevel =
        driftIntensity > 0.65 && clampedSpeed > 0.15
          ? Math.min(0.18, (driftIntensity - 0.65) * 0.11)
          : 0;
      this.skidGain.gain.setTargetAtTime(skidLevel, now, 0.04);
    }

    if (this.sirenOsc && this.sirenGain) {
      if (sirenActive && !this.muted) {
        const hi = Math.floor(now * 2.4) % 2 === 0;
        this.sirenOsc.frequency.setTargetAtTime(hi ? 780 : 590, now, 0.06);
        this.sirenGain.gain.setTargetAtTime(0.032, now, 0.08);
      } else {
        this.sirenGain.gain.setTargetAtTime(0, now, 0.08);
      }
    }

    if (impactSpeed > 2.2 && now - this.lastImpactAt > 0.18 && !this.muted) {
      this.lastImpactAt = now;
      this.playImpact(Math.min(1, impactSpeed / 16));
    }
  }

  private playImpact(strength: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;

    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);

    const oscGain = this.ctx.createGain();
    oscGain.gain.setValueAtTime(0.32 * strength, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc.connect(oscGain);
    oscGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.24 * strength, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    src.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.13);
  }
}
