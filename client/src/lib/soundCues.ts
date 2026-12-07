/**
 * Lightweight Web Audio API synthesized sound cues for WalkieTalkie.
 * Requires zero external audio assets and cleans up oscillator nodes automatically.
 */
class RadioSoundCues {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    durationSec: number,
    startOffsetSec = 0,
    gainPeak = 0.06,
    type: OscillatorType = 'sine',
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + startOffsetSec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  /** Warm ascending two-tone chime when a participant joins */
  playJoin(): void {
    this.playTone(587.33, 0.11, 0, 0.05, 'sine'); // D5
    this.playTone(880, 0.16, 0.08, 0.055, 'sine'); // A5
  }

  /** Soft descending two-tone chime when a participant leaves */
  playLeave(): void {
    this.playTone(659.25, 0.1, 0, 0.045, 'sine'); // E5
    this.playTone(440, 0.16, 0.075, 0.045, 'sine'); // A4
  }

  /** Crisp walkie-talkie squelch / chirp on PTT key-down */
  playPttOn(): void {
    this.playTone(1046.5, 0.045, 0, 0.055, 'triangle'); // C6
    this.playTone(1318.5, 0.055, 0.038, 0.05, 'triangle'); // E6
  }

  /** Subtle double-blip roger beep on PTT release */
  playPttOff(): void {
    this.playTone(880, 0.045, 0, 0.045, 'triangle'); // A5
    this.playTone(659.25, 0.06, 0.04, 0.04, 'triangle'); // E5
  }
}

export const soundCues = new RadioSoundCues();
