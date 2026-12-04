import { useCallback, useEffect, useState } from 'react';

export type AmbientSoundscape = 'off' | 'fireplace' | 'rain' | 'wind';

export interface AmbientSoundscapeOption {
  id: AmbientSoundscape;
  label: string;
  shortLabel: string;
}

export const AMBIENT_SOUNDSCAPES: readonly AmbientSoundscapeOption[] = [
  { id: 'off', label: 'Sound Off', shortLabel: 'Off' },
  { id: 'fireplace', label: 'Cozy Fireplace', shortLabel: 'Hearth' },
  { id: 'rain', label: 'Gentle Rain', shortLabel: 'Rain' },
  { id: 'wind', label: 'Winter Wind', shortLabel: 'Wind' },
] as const;

const STORAGE_KEY = 'hearth_hue_ambient_v1';
const SYNC_EVENT = 'hearth-hue-ambient-change';

interface PersistedAmbientState {
  preferredMode: AmbientSoundscape;
  volume: number;
}

function loadPersistedState(): PersistedAmbientState {
  if (typeof window === 'undefined') {
    return { preferredMode: 'off', volume: 0.45 };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { preferredMode: 'off', volume: 0.45 };
    const parsed = JSON.parse(raw) as Partial<PersistedAmbientState>;
    const validModes: AmbientSoundscape[] = ['off', 'fireplace', 'rain', 'wind'];
    const preferredMode = validModes.includes(parsed.preferredMode as AmbientSoundscape)
      ? (parsed.preferredMode as AmbientSoundscape)
      : 'off';
    const volume =
      typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
        ? Math.max(0.05, Math.min(1, parsed.volume))
        : 0.45;
    return { preferredMode, volume };
  } catch {
    return { preferredMode: 'off', volume: 0.45 };
  }
}

function savePersistedState(state: PersistedAmbientState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

/**
 * Zero-asset procedural Web Audio API engine for cozy studio soundscapes.
 * - Uses 1 shared pink/brown noise buffer (zero external MP3/OGG downloads).
 * - Smooth gain ramping prevents clicks/pops on toggle or iPad sleep.
 * - Auto-pauses when the browser tab is hidden and resumes when visible.
 */
class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private pinkBuffer: AudioBuffer | null = null;
  private activeNodes: AudioNode[] = [];
  private crackleTimer: number | null = null;
  private visibilityBound = false;

  private mode: AmbientSoundscape = 'off';
  private volume = 0.45;
  private pausedByVisibility = false;

  constructor() {
    const saved = loadPersistedState();
    this.volume = saved.volume;
    // Never auto-play without a user gesture; start silent until user activates
    this.mode = 'off';
  }

  public getState(): { mode: AmbientSoundscape; volume: number; isPlaying: boolean } {
    return {
      mode: this.mode,
      volume: this.volume,
      isPlaying: this.mode !== 'off' && !this.pausedByVisibility,
    };
  }

  private emitSync(): void {
    if (typeof window === 'undefined') return;
    try {
      window.dispatchEvent(new CustomEvent(SYNC_EVENT, { detail: this.getState() }));
    } catch {
      // Ignore
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
      this.pinkBuffer = this.createPinkNoiseBuffer(this.ctx, 3);
      this.bindVisibilityHandler();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createPinkNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
        b6 = white * 0.115926;
      }
    }
    return buffer;
  }

  private bindVisibilityHandler(): void {
    if (this.visibilityBound || typeof document === 'undefined') return;
    this.visibilityBound = true;

    document.addEventListener('visibilitychange', () => {
      if (!this.ctx || !this.masterGain) return;
      if (document.hidden) {
        if (this.mode !== 'off') {
          this.pausedByVisibility = true;
          this.clearCrackleTimer();
          const now = this.ctx.currentTime;
          this.masterGain.gain.cancelScheduledValues(now);
          this.masterGain.gain.setTargetAtTime(0.0001, now, 0.08);
          void this.ctx.suspend().catch(() => {});
          this.emitSync();
        }
      } else if (this.pausedByVisibility && this.mode !== 'off') {
        this.pausedByVisibility = false;
        void this.ctx.resume().catch(() => {});
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(this.volume, now, 0.25);
        if (this.mode === 'fireplace') {
          this.scheduleFireplaceCrackle();
        }
        this.emitSync();
      }
    });
  }

  private clearCrackleTimer(): void {
    if (this.crackleTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.crackleTimer);
      this.crackleTimer = null;
    }
  }

  private teardownGraph(): void {
    this.clearCrackleTimer();
    for (const node of this.activeNodes) {
      try {
        if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
          (node as AudioScheduledSourceNode).stop();
        }
      } catch {
        // Already stopped
      }
      try {
        node.disconnect();
      } catch {
        // Already disconnected
      }
    }
    this.activeNodes = [];
  }

  private buildFireplaceGraph(ctx: AudioContext, dest: AudioNode): void {
    if (!this.pinkBuffer) return;

    // 1. Warm hearth low-frequency rumble
    const rumbleSrc = ctx.createBufferSource();
    rumbleSrc.buffer = this.pinkBuffer;
    rumbleSrc.loop = true;

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(165, ctx.currentTime);
    lowpass.Q.setValueAtTime(0.9, ctx.currentTime);

    const rumbleGain = ctx.createGain();
    rumbleGain.gain.setValueAtTime(0.85, ctx.currentTime);

    // Subtle organic flame flicker LFO
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.32, ctx.currentTime);
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.setValueAtTime(0.18, ctx.currentTime);
    lfo.connect(lfoDepth);
    lfoDepth.connect(rumbleGain.gain);

    rumbleSrc.connect(lowpass);
    lowpass.connect(rumbleGain);
    rumbleGain.connect(dest);

    rumbleSrc.start();
    lfo.start();
    this.activeNodes.push(rumbleSrc, lowpass, rumbleGain, lfo, lfoDepth);

    // 2. Gentle warm mid-air hiss
    const hissSrc = ctx.createBufferSource();
    hissSrc.buffer = this.pinkBuffer;
    hissSrc.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.setValueAtTime(620, ctx.currentTime);
    band.Q.setValueAtTime(0.8, ctx.currentTime);
    const hissGain = ctx.createGain();
    hissGain.gain.setValueAtTime(0.16, ctx.currentTime);

    hissSrc.connect(band);
    band.connect(hissGain);
    hissGain.connect(dest);
    hissSrc.start(0, 0.7);
    this.activeNodes.push(hissSrc, band, hissGain);

    // 3. Organic ember pops & soft wood crackles
    this.scheduleFireplaceCrackle();
  }

  private scheduleFireplaceCrackle(): void {
    this.clearCrackleTimer();
    if (typeof window === 'undefined' || this.mode !== 'fireplace' || this.pausedByVisibility) {
      return;
    }

    const delayMs = 170 + Math.random() * 820;
    this.crackleTimer = window.setTimeout(() => {
      if (this.mode !== 'fireplace' || this.pausedByVisibility || !this.ctx || !this.masterGain || !this.pinkBuffer) {
        return;
      }

      const ctx = this.ctx;
      const now = ctx.currentTime;
      const burstSrc = ctx.createBufferSource();
      burstSrc.buffer = this.pinkBuffer;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1400 + Math.random() * 2400, now);
      bp.Q.setValueAtTime(2.4 + Math.random() * 2.5, now);

      const env = ctx.createGain();
      const peak = 0.22 + Math.random() * 0.42;
      const dur = 0.014 + Math.random() * 0.022;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(peak, now + 0.002);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      burstSrc.connect(bp);
      bp.connect(env);
      env.connect(this.masterGain);

      const offset = Math.random() * Math.max(0.1, this.pinkBuffer.duration - 0.1);
      burstSrc.start(now, offset, dur + 0.01);
      burstSrc.onended = () => {
        try {
          burstSrc.disconnect();
          bp.disconnect();
          env.disconnect();
        } catch {
          // Ignore
        }
      };

      this.scheduleFireplaceCrackle();
    }, delayMs);
  }

  private buildRainGraph(ctx: AudioContext, dest: AudioNode): void {
    if (!this.pinkBuffer) return;

    // Soft steady rain sheet
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = this.pinkBuffer;
    rainSrc.loop = true;

    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.setValueAtTime(1150, ctx.currentTime);
    rainFilter.Q.setValueAtTime(0.55, ctx.currentTime);

    const rainGain = ctx.createGain();
    rainGain.gain.setValueAtTime(0.55, ctx.currentTime);

    // Warm roof-patter undertone
    const roofSrc = ctx.createBufferSource();
    roofSrc.buffer = this.pinkBuffer;
    roofSrc.loop = true;

    const roofFilter = ctx.createBiquadFilter();
    roofFilter.type = 'lowpass';
    roofFilter.frequency.setValueAtTime(360, ctx.currentTime);

    const roofGain = ctx.createGain();
    roofGain.gain.setValueAtTime(0.45, ctx.currentTime);

    // Slow gentle rainfall swell
    const swellLfo = ctx.createOscillator();
    swellLfo.type = 'sine';
    swellLfo.frequency.setValueAtTime(0.09, ctx.currentTime);
    const swellDepth = ctx.createGain();
    swellDepth.gain.setValueAtTime(0.09, ctx.currentTime);
    swellLfo.connect(swellDepth);
    swellDepth.connect(rainGain.gain);

    rainSrc.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(dest);

    roofSrc.connect(roofFilter);
    roofFilter.connect(roofGain);
    roofGain.connect(dest);

    rainSrc.start();
    roofSrc.start(0, 1.1);
    swellLfo.start();
    this.activeNodes.push(
      rainSrc,
      rainFilter,
      rainGain,
      roofSrc,
      roofFilter,
      roofGain,
      swellLfo,
      swellDepth
    );
  }

  private buildWindGraph(ctx: AudioContext, dest: AudioNode): void {
    if (!this.pinkBuffer) return;

    const windSrc = ctx.createBufferSource();
    windSrc.buffer = this.pinkBuffer;
    windSrc.loop = true;

    const resonant = ctx.createBiquadFilter();
    resonant.type = 'bandpass';
    resonant.frequency.setValueAtTime(440, ctx.currentTime);
    resonant.Q.setValueAtTime(3.1, ctx.currentTime);

    // Slow winter gust sweep across pines
    const freqLfo = ctx.createOscillator();
    freqLfo.type = 'sine';
    freqLfo.frequency.setValueAtTime(0.11, ctx.currentTime);
    const freqDepth = ctx.createGain();
    freqDepth.gain.setValueAtTime(185, ctx.currentTime);
    freqLfo.connect(freqDepth);
    freqDepth.connect(resonant.frequency);

    const windGain = ctx.createGain();
    windGain.gain.setValueAtTime(0.75, ctx.currentTime);

    const ampLfo = ctx.createOscillator();
    ampLfo.type = 'sine';
    ampLfo.frequency.setValueAtTime(0.075, ctx.currentTime);
    const ampDepth = ctx.createGain();
    ampDepth.gain.setValueAtTime(0.24, ctx.currentTime);
    ampLfo.connect(ampDepth);
    ampDepth.connect(windGain.gain);

    windSrc.connect(resonant);
    resonant.connect(windGain);
    windGain.connect(dest);

    windSrc.start();
    freqLfo.start();
    ampLfo.start();
    this.activeNodes.push(
      windSrc,
      resonant,
      freqLfo,
      freqDepth,
      windGain,
      ampLfo,
      ampDepth
    );
  }

  public setMode(nextMode: AmbientSoundscape): void {
    if (this.mode === nextMode && !this.pausedByVisibility) return;
    this.mode = nextMode;
    this.pausedByVisibility = false;
    savePersistedState({ preferredMode: nextMode, volume: this.volume });

    if (nextMode === 'off') {
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.0001, now, 0.08);
      }
      this.teardownGraph();
      this.emitSync();
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) {
      this.emitSync();
      return;
    }

    this.teardownGraph();
    if (nextMode === 'fireplace') {
      this.buildFireplaceGraph(ctx, this.masterGain);
    } else if (nextMode === 'rain') {
      this.buildRainGraph(ctx, this.masterGain);
    } else if (nextMode === 'wind') {
      this.buildWindGraph(ctx, this.masterGain);
    }

    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(this.volume, now, 0.22);
    this.emitSync();
  }

  public cycleMode(): AmbientSoundscape {
    const order: AmbientSoundscape[] = ['off', 'fireplace', 'rain', 'wind'];
    const next = order[(order.indexOf(this.mode) + 1) % order.length];
    this.setMode(next);
    return next;
  }

  public setVolume(nextVolume: number): void {
    this.volume = Math.max(0.05, Math.min(1, nextVolume));
    savePersistedState({ preferredMode: this.mode, volume: this.volume });
    if (this.ctx && this.masterGain && this.mode !== 'off' && !this.pausedByVisibility) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.volume, now, 0.08);
    }
    this.emitSync();
  }

  public stop(): void {
    this.setMode('off');
  }
}

let singletonEngine: AmbientAudioEngine | null = null;

function getAmbientEngine(): AmbientAudioEngine {
  if (!singletonEngine) {
    singletonEngine = new AmbientAudioEngine();
  }
  return singletonEngine;
}

export interface UseAmbientAudioResult {
  mode: AmbientSoundscape;
  volume: number;
  isPlaying: boolean;
  setMode: (mode: AmbientSoundscape) => void;
  cycleMode: () => AmbientSoundscape;
  setVolume: (volume: number) => void;
  stop: () => void;
}

/**
 * React hook for controlling the cozy procedural studio soundscape.
 * Safe across multiple views; automatically pauses when the browser tab is hidden.
 */
export function useAmbientAudio(): UseAmbientAudioResult {
  const [state, setState] = useState(() => getAmbientEngine().getState());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onSync = () => setState(getAmbientEngine().getState());
    window.addEventListener(SYNC_EVENT, onSync);
    return () => window.removeEventListener(SYNC_EVENT, onSync);
  }, []);

  const setMode = useCallback((mode: AmbientSoundscape) => {
    getAmbientEngine().setMode(mode);
  }, []);

  const cycleMode = useCallback(() => {
    return getAmbientEngine().cycleMode();
  }, []);

  const setVolume = useCallback((volume: number) => {
    getAmbientEngine().setVolume(volume);
  }, []);

  const stop = useCallback(() => {
    getAmbientEngine().stop();
  }, []);

  return {
    mode: state.mode,
    volume: state.volume,
    isPlaying: state.isPlaying,
    setMode,
    cycleMode,
    setVolume,
    stop,
  };
}
