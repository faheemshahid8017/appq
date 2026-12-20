/**
 * Procedural Web Audio API synthesizer + guarded Haptics helper.
 * Zero external audio files; lazy AudioContext created on first user gesture.
 * Max 8 simultaneous voices with master gain & compressor.
 */

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private muted = false;
  private volume = 0.75;
  private activeVoices = 0;
  private maxVoices = 8;

  private ensureContext(): AudioContext | null {
    if (this.muted || this.volume <= 0) return null;
    if (typeof document !== 'undefined' && document.hidden) return null;
    if (typeof window === 'undefined') return null;

    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    try {
      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -16;
        this.compressor.ratio.value = 6;
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.volume;
        this.masterGain.connect(this.compressor);
        this.compressor.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  unlock(): void {
    this.ensureContext();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      try {
        this.masterGain.gain.setValueAtTime(muted ? 0 : this.volume, this.ctx.currentTime);
      } catch {
        // ignore
      }
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setVolume(vol0to100: number): void {
    this.volume = Math.max(0, Math.min(1, vol0to100 / 100));
    if (this.masterGain && this.ctx && !this.muted) {
      try {
        this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
      } catch {
        // ignore
      }
    }
  }

  suspendIfHidden(): void {
    if (this.ctx && this.ctx.state === 'running') {
      try {
        this.ctx.suspend().catch(() => {});
      } catch {
        // ignore
      }
    }
  }

  isAvailable(): boolean {
    if (typeof window === 'undefined') return false;
    return !!(window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
  }

  getActiveVoices(): number {
    return this.activeVoices;
  }

  private playTone(
    freq: number,
    endFreq: number,
    durationSec: number,
    type: OscillatorType,
    offsetSec = 0,
    gainPeak = 0.25
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    if (this.activeVoices >= this.maxVoices) return;

    try {
      const start = ctx.currentTime + offsetSec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + durationSec);
      }
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(gainPeak, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

      osc.connect(gain);
      gain.connect(this.masterGain);

      this.activeVoices++;
      osc.onended = () => {
        this.activeVoices = Math.max(0, this.activeVoices - 1);
        osc.disconnect();
        gain.disconnect();
      };
      osc.start(start);
      osc.stop(start + durationSec + 0.01);
    } catch {
      // fail silently
    }
  }

  playMove(): void {
    // Cheerful soft wooden pop
    this.playTone(392.0, 523.25, 0.085, 'sine', 0, 0.24);
    this.playTone(587.33, 659.25, 0.055, 'triangle', 0.02, 0.12);
  }

  playCapture(hops = 1): void {
    // Bouncy xylophone jump hops!
    const count = Math.min(6, Math.max(1, hops));
    const notes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    for (let i = 0; i < count; i++) {
      const freq = notes[i % notes.length];
      const off = i * 0.13;
      this.playTone(freq * 0.85, freq * 1.15, 0.09, 'sine', off, 0.22);
      this.playTone(freq, freq, 0.11, 'triangle', off + 0.025, 0.16);
    }
  }

  playKing(): void {
    // Sparkly happy crown chime
    this.playTone(523.25, 523.25, 0.12, 'triangle', 0, 0.22);
    this.playTone(659.25, 659.25, 0.12, 'triangle', 0.09, 0.22);
    this.playTone(783.99, 783.99, 0.14, 'triangle', 0.18, 0.22);
    this.playTone(1046.5, 1174.66, 0.26, 'sine', 0.27, 0.26);
  }

  playWin(): void {
    // Sunny celebration fanfare
    const melody = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    melody.forEach((n, idx) => {
      this.playTone(n, n, idx === melody.length - 1 ? 0.36 : 0.14, 'triangle', idx * 0.1, 0.24);
    });
  }

  playLose(): void {
    // Gentle encouraging chime
    this.playTone(440.0, 392.0, 0.2, 'sine', 0, 0.18);
    this.playTone(392.0, 329.63, 0.28, 'sine', 0.18, 0.18);
  }

  playDraw(): void {
    this.playTone(440.0, 440.0, 0.18, 'sine', 0, 0.18);
    this.playTone(523.25, 523.25, 0.22, 'sine', 0.14, 0.18);
  }

  playError(): void {
    // Soft friendly boop instead of harsh buzz
    this.playTone(260, 210, 0.09, 'sine', 0, 0.16);
  }

  playLowTimeTick(): void {
    this.playTone(784, 880, 0.045, 'sine', 0, 0.1);
  }

  playTest(): void {
    this.playMove();
    this.playTone(659.25, 783.99, 0.1, 'triangle', 0.16, 0.18);
  }
}

export const soundEngine = new SoundEngine();

export function triggerHaptic(pattern: 'move' | 'capture' | 'king' | 'error', disabled = false): void {
  if (disabled) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    if (pattern === 'move') navigator.vibrate(10);
    else if (pattern === 'capture') navigator.vibrate(20);
    else if (pattern === 'king') navigator.vibrate([30, 60, 30]);
    else if (pattern === 'error') navigator.vibrate(40);
  } catch {
    // ignore
  }
}
