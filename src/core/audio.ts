import { AUDIO_KEY } from '@/config/game';

export type SfxKind =
  | 'jump'
  | 'airJump'
  | 'dash'
  | 'land'
  | 'coin'
  | 'prism'
  | 'heart'
  | 'stomp'
  | 'hurt'
  | 'spring'
  | 'checkpoint'
  | 'switch'
  | 'crumble'
  | 'bossHit'
  | 'levelComplete'
  | 'uiMove'
  | 'uiSelect';

export type MusicMood = 'bright' | 'mystery' | 'driving';

interface AudioPrefs {
  muted: boolean;
  sfxVolume: number;
  musicVolume: number;
}

const DEFAULT_PREFS: AudioPrefs = {
  muted: false,
  sfxVolume: 0.7,
  musicVolume: 0.32,
};

function loadPrefs(): AudioPrefs {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_PREFS };
    const raw = localStorage.getItem(AUDIO_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<AudioPrefs>;
    return {
      muted: Boolean(parsed.muted),
      sfxVolume:
        typeof parsed.sfxVolume === 'number' ? Math.max(0, Math.min(1, parsed.sfxVolume)) : 0.7,
      musicVolume:
        typeof parsed.musicVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.musicVolume))
          : 0.32,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

function savePrefs(prefs: AudioPrefs): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(AUDIO_KEY, JSON.stringify(prefs));
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * Procedural Web Audio synthesizer for Decodify.
 *
 * Zero external audio assets required — works completely offline, never throws
 * in headless/Node environments, unlocks cleanly on first user gesture, and
 * provides separate Music & SFX gain buses + persisted mute toggle.
 */
class ProceduralAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private prefs: AudioPrefs = loadPrefs();
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private stepIndex = 0;
  private currentMood: MusicMood = 'bright';
  private musicPlaying = false;

  get muted(): boolean {
    return this.prefs.muted;
  }

  get sfxVolume(): number {
    return this.prefs.sfxVolume;
  }

  get musicVolume(): number {
    return this.prefs.musicVolume;
  }

  unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
  }

  toggleMute(): boolean {
    this.prefs.muted = !this.prefs.muted;
    savePrefs(this.prefs);
    this.syncGains();
    return this.prefs.muted;
  }

  setSfxVolume(vol: number): void {
    this.prefs.sfxVolume = Math.max(0, Math.min(1, vol));
    savePrefs(this.prefs);
    this.syncGains();
  }

  setMusicVolume(vol: number): void {
    this.prefs.musicVolume = Math.max(0, Math.min(1, vol));
    savePrefs(this.prefs);
    this.syncGains();
  }

  startMusic(mood: MusicMood = 'bright'): void {
    this.currentMood = mood;
    if (this.musicPlaying) return;
    this.musicPlaying = true;
    this.stepIndex = 0;
    if (typeof setInterval === 'undefined') return;
    this.musicTimer = setInterval(() => this.tickMusic(), 185);
  }

  setMusicMood(mood: MusicMood): void {
    this.currentMood = mood;
  }

  stopMusic(): void {
    this.musicPlaying = false;
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  play(kind: SfxKind, pitchFactor = 1): void {
    if (this.prefs.muted || this.prefs.sfxVolume <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || ctx.state === 'suspended') return;

    const now = ctx.currentTime;
    switch (kind) {
      case 'jump':
        this.tone(ctx, this.sfxGain, 'square', 240 * pitchFactor, 520 * pitchFactor, now, 0.11, 0.16);
        break;
      case 'airJump':
        this.tone(ctx, this.sfxGain, 'triangle', 360 * pitchFactor, 760 * pitchFactor, now, 0.13, 0.2);
        break;
      case 'dash':
        this.noiseBurst(ctx, this.sfxGain, now, 0.12, 0.18, 900);
        this.tone(ctx, this.sfxGain, 'sawtooth', 420, 180, now, 0.11, 0.12);
        break;
      case 'land':
        this.tone(ctx, this.sfxGain, 'sine', 130, 65, now, 0.06, 0.12);
        break;
      case 'coin': {
        const p = Math.min(1.5, Math.max(0.9, pitchFactor));
        this.tone(ctx, this.sfxGain, 'square', 880 * p, 880 * p, now, 0.055, 0.12);
        this.tone(ctx, this.sfxGain, 'square', 1318 * p, 1318 * p, now + 0.05, 0.11, 0.13);
        break;
      }
      case 'prism':
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
          this.tone(ctx, this.sfxGain!, 'triangle', freq, freq * 1.02, now + i * 0.045, 0.16, 0.16);
        });
        break;
      case 'heart':
        this.tone(ctx, this.sfxGain, 'sine', 440, 660, now, 0.1, 0.18);
        this.tone(ctx, this.sfxGain, 'sine', 660, 880, now + 0.08, 0.16, 0.18);
        break;
      case 'stomp':
        this.tone(ctx, this.sfxGain, 'sawtooth', 260, 75, now, 0.12, 0.22);
        this.tone(ctx, this.sfxGain, 'square', 460, 640, now + 0.04, 0.08, 0.12);
        break;
      case 'hurt':
        this.tone(ctx, this.sfxGain, 'sawtooth', 220, 85, now, 0.22, 0.24);
        this.noiseBurst(ctx, this.sfxGain, now, 0.14, 0.16, 500);
        break;
      case 'spring':
        this.tone(ctx, this.sfxGain, 'triangle', 220, 860, now, 0.22, 0.2);
        break;
      case 'checkpoint':
        [440, 554.37, 659.25, 880].forEach((freq, i) => {
          this.tone(ctx, this.sfxGain!, 'sine', freq, freq, now + i * 0.05, 0.18, 0.16);
        });
        break;
      case 'switch':
        this.tone(ctx, this.sfxGain, 'square', 330, 660, now, 0.08, 0.15);
        break;
      case 'crumble':
        this.noiseBurst(ctx, this.sfxGain, now, 0.14, 0.14, 380);
        break;
      case 'bossHit':
        this.tone(ctx, this.sfxGain, 'sawtooth', 160, 55, now, 0.24, 0.26);
        this.tone(ctx, this.sfxGain, 'square', 520, 260, now, 0.16, 0.16);
        break;
      case 'levelComplete':
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
          this.tone(ctx, this.sfxGain!, 'square', freq, freq, now + i * 0.08, 0.22, 0.15);
        });
        break;
      case 'uiMove':
        this.tone(ctx, this.sfxGain, 'triangle', 480, 520, now, 0.04, 0.08);
        break;
      case 'uiSelect':
        this.tone(ctx, this.sfxGain, 'triangle', 580, 820, now, 0.08, 0.12);
        break;
    }
  }

  private tickMusic(): void {
    if (this.prefs.muted || this.prefs.musicVolume <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const step = this.stepIndex % 16;
    this.stepIndex += 1;

    const patterns: Record<MusicMood, { bass: number[]; lead: number[] }> = {
      bright: {
        bass: [130.81, 0, 130.81, 0, 164.81, 0, 196.0, 0, 174.61, 0, 174.61, 0, 196.0, 0, 146.83, 0],
        lead: [523.25, 659.25, 783.99, 659.25, 523.25, 0, 587.33, 659.25, 698.46, 659.25, 587.33, 523.25, 587.33, 0, 493.88, 0],
      },
      mystery: {
        bass: [110.0, 0, 110.0, 0, 130.81, 0, 146.83, 0, 98.0, 0, 98.0, 0, 123.47, 0, 110.0, 0],
        lead: [440.0, 0, 523.25, 493.88, 440.0, 0, 392.0, 0, 349.23, 0, 392.0, 440.0, 493.88, 0, 329.63, 0],
      },
      driving: {
        bass: [110.0, 110.0, 220.0, 110.0, 130.81, 130.81, 261.63, 130.81, 146.83, 146.83, 293.66, 146.83, 164.81, 164.81, 196.0, 164.81],
        lead: [440.0, 523.25, 659.25, 523.25, 587.33, 659.25, 783.99, 659.25, 698.46, 783.99, 880.0, 783.99, 659.25, 587.33, 523.25, 493.88],
      },
    };

    const pat = patterns[this.currentMood];
    const bassFreq = pat.bass[step];
    const leadFreq = pat.lead[step];

    if (bassFreq > 0) {
      this.tone(ctx, this.musicGain, 'triangle', bassFreq, bassFreq * 0.99, now, 0.16, 0.22);
    }
    if (leadFreq > 0) {
      this.tone(ctx, this.musicGain, 'sine', leadFreq, leadFreq, now, 0.12, 0.11);
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    try {
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      const sfx = ctx.createGain();
      const music = ctx.createGain();
      sfx.connect(master);
      music.connect(master);
      master.connect(ctx.destination);

      this.ctx = ctx;
      this.masterGain = master;
      this.sfxGain = sfx;
      this.musicGain = music;
      this.syncGains();
      return ctx;
    } catch {
      return null;
    }
  }

  private syncGains(): void {
    if (!this.masterGain || !this.sfxGain || !this.musicGain) return;
    this.masterGain.gain.value = this.prefs.muted ? 0 : 1;
    this.sfxGain.gain.value = this.prefs.sfxVolume * this.prefs.sfxVolume;
    this.musicGain.gain.value = this.prefs.musicVolume * this.prefs.musicVolume;
  }

  private tone(
    ctx: AudioContext,
    dest: AudioNode,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    startTime: number,
    duration: number,
    peakGain: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, startFreq), startTime);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }
    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private noiseBurst(
    ctx: AudioContext,
    dest: AudioNode,
    startTime: number,
    duration: number,
    peakGain: number,
    filterHz: number,
  ): void {
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterHz, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peakGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    source.start(startTime);
  }
}

export const audio = new ProceduralAudio();
