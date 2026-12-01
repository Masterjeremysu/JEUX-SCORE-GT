import type { BiomeId } from '../config/levels';
import { profileService } from '../services/profileService';

interface BiomeTrack {
  bpm: number;
  wave: OscillatorType;
  bass: number[];
  lead: number[];
}

const BIOME_TRACKS: Record<BiomeId, BiomeTrack> = {
  warehouse: { bpm: 132, wave: 'sawtooth', bass: [110, 110, 130.8, 146.8], lead: [440, 523.2, 587.3, 659.2, 587.3, 523.2, 440, 392] },
  transport: { bpm: 140, wave: 'square', bass: [123.5, 123.5, 146.8, 164.8], lead: [493.9, 587.3, 659.2, 740, 659.2, 587.3, 493.9, 440] },
  cea_wafer: { bpm: 138, wave: 'triangle', bass: [130.8, 164.8, 146.8, 196], lead: [523.2, 659.2, 784, 987.8, 784, 659.2, 587.3, 523.2] },
  defense: { bpm: 144, wave: 'sawtooth', bass: [98, 98, 116.5, 130.8], lead: [392, 466.2, 523.2, 587.3, 523.2, 466.2, 392, 349.2] },
  aero: { bpm: 146, wave: 'sawtooth', bass: [138.6, 138.6, 164.8, 185], lead: [554.4, 659.2, 740, 880, 740, 659.2, 554.4, 493.9] },
  space: { bpm: 128, wave: 'sine', bass: [92.5, 110, 123.5, 138.6], lead: [370, 440, 554.4, 659.2, 740, 659.2, 554.4, 440] },
  night_indus: { bpm: 142, wave: 'square', bass: [110, 130.8, 98, 146.8], lead: [440, 523.2, 659.2, 587.3, 523.2, 440, 392, 329.6] },
  follow_gt: { bpm: 140, wave: 'triangle', bass: [130.8, 130.8, 174.6, 196], lead: [523.2, 659.2, 784, 880, 784, 698.5, 659.2, 587.3] },
  geometry: { bpm: 152, wave: 'sawtooth', bass: [146.8, 146.8, 174.6, 220], lead: [587.3, 698.5, 880, 1046.5, 880, 784, 698.5, 587.3] },
  prestige: { bpm: 150, wave: 'sawtooth', bass: [130.8, 164.8, 196, 220], lead: [523.2, 659.2, 784, 1046.5, 987.8, 880, 784, 659.2] },
};

class SoundFXEngine {
  private ctx: AudioContext | null = null;
  private musicTimer: number | null = null;
  private step = 0;
  private currentBiome: BiomeId = 'warehouse';
  private feverMode = false;
  private bossMode = false;
  private lastBeatTimeMs = 0;

  /** Returns 0..1 sharp rhythmic pulse synced to the WebAudio kick beat for 3D Bloom & neon rails! */
  public getBeatPulse(): number {
    if (this.musicTimer === null) return 0;
    const elapsed = performance.now() - this.lastBeatTimeMs;
    if (elapsed < 0 || elapsed > 260) return 0;
    const t = 1 - elapsed / 260;
    return t * t;
  }

  private ensureContext(): AudioContext | null {
    if (!profileService.getSettings().soundOn) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  private getSfxGain(): number {
    const s = profileService.getSettings();
    if (!s.soundOn) return 0;
    return Math.max(0, Math.min(1, s.sfxVol / 100));
  }

  private getMusicGain(): number {
    const s = profileService.getSettings();
    if (!s.soundOn) return 0;
    return Math.max(0, Math.min(1, s.musicVol / 100));
  }

  private tone(
    freq: number,
    endFreq: number,
    dur: number,
    type: OscillatorType = 'sine',
    vol = 0.14,
    delay = 0,
  ): void {
    const gScale = this.getSfxGain();
    if (gScale <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freq), now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol * gScale, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public startMusic(biome: BiomeId, isBoss = false): void {
    this.currentBiome = biome;
    this.bossMode = isBoss;
    this.stopMusic();
    this.step = 0;

    const tick = () => {
      const mGain = this.getMusicGain();
      const ctx = this.ensureContext();
      if (ctx && mGain > 0.01) {
        const track = BIOME_TRACKS[this.currentBiome] || BIOME_TRACKS.warehouse;
        const speedMul = this.feverMode ? 1.12 : this.bossMode ? 1.08 : 1.0;
        const stepDur = (60 / (track.bpm * speedMul)) / 2;
        const now = ctx.currentTime;

        // Bass pulse
        const bassFreq = track.bass[this.step % track.bass.length] * (this.bossMode ? 0.85 : 1);
        const bOsc = ctx.createOscillator();
        const bGain = ctx.createGain();
        bOsc.type = 'triangle';
        bOsc.frequency.setValueAtTime(bassFreq, now);
        bGain.gain.setValueAtTime(0.055 * mGain, now);
        bGain.gain.exponentialRampToValueAtTime(0.0001, now + stepDur * 0.9);
        bOsc.connect(bGain);
        bGain.connect(ctx.destination);
        bOsc.start(now);
        bOsc.stop(now + stepDur);

        // Synth arpeggio lead
        if (this.step % 2 === 0 || this.feverMode) {
          const leadFreq = track.lead[this.step % track.lead.length] * (this.feverMode ? 1.25 : 1);
          const lOsc = ctx.createOscillator();
          const lGain = ctx.createGain();
          lOsc.type = track.wave;
          lOsc.frequency.setValueAtTime(leadFreq, now);
          lGain.gain.setValueAtTime(0.028 * mGain, now);
          lGain.gain.exponentialRampToValueAtTime(0.0001, now + stepDur * 0.75);
          lOsc.connect(lGain);
          lGain.connect(ctx.destination);
          lOsc.start(now);
          lOsc.stop(now + stepDur * 0.8);
        }

        // Kick on even beats (also drives 3D visual beat pulse!)
        if (this.step % 4 === 0) {
          this.lastBeatTimeMs = performance.now();
          const kOsc = ctx.createOscillator();
          const kGain = ctx.createGain();
          kOsc.type = 'sine';
          kOsc.frequency.setValueAtTime(140, now);
          kOsc.frequency.exponentialRampToValueAtTime(42, now + 0.09);
          kGain.gain.setValueAtTime(0.07 * mGain, now);
          kGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
          kOsc.connect(kGain);
          kGain.connect(ctx.destination);
          kOsc.start(now);
          kOsc.stop(now + 0.11);
        }

        this.step++;
      }
      const track = BIOME_TRACKS[this.currentBiome] || BIOME_TRACKS.warehouse;
      const ms = Math.round(((60 / (track.bpm * (this.feverMode ? 1.12 : 1))) / 2) * 1000);
      this.musicTimer = window.setTimeout(tick, Math.max(95, ms));
    };

    tick();
  }

  public setFever(active: boolean): void {
    this.feverMode = active;
  }

  public setBiome(biome: BiomeId, isBoss = false): void {
    this.currentBiome = biome;
    this.bossMode = isBoss;
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public playClick(): void {
    this.tone(680, 920, 0.06, 'triangle', 0.1);
  }

  public playJump(isDouble = false): void {
    if (isDouble) {
      this.tone(420, 860, 0.12, 'triangle', 0.14);
    } else {
      this.tone(260, 560, 0.11, 'square', 0.11);
    }
  }

  public playFlip(): void {
    this.tone(320, 740, 0.1, 'sawtooth', 0.11);
  }

  public playSpiderTeleport(): void {
    this.tone(980, 220, 0.09, 'sawtooth', 0.16);
    this.tone(440, 1320, 0.08, 'square', 0.12, 0.02);
  }

  public playScannerBeep(): void {
    // Signature Follow GT barcode scanner double-beep (2400Hz)
    this.tone(2400, 2400, 0.055, 'sine', 0.13);
    this.tone(2850, 2850, 0.065, 'sine', 0.13, 0.07);
  }

  public playOrb(): void {
    this.tone(520, 1180, 0.14, 'sine', 0.16);
  }

  public playPad(): void {
    this.tone(280, 960, 0.18, 'triangle', 0.16);
  }

  public playPortal(): void {
    this.tone(360, 1080, 0.18, 'sawtooth', 0.13);
    this.tone(540, 1440, 0.16, 'sine', 0.11, 0.05);
  }

  public playTicket(): void {
    this.tone(880, 1320, 0.09, 'sine', 0.13);
    this.tone(1320, 1760, 0.1, 'triangle', 0.11, 0.05);
  }

  public playSecretCoin(): void {
    this.tone(660, 880, 0.08, 'triangle', 0.16);
    this.tone(880, 1320, 0.1, 'triangle', 0.16, 0.07);
    this.tone(1320, 1760, 0.16, 'sine', 0.18, 0.14);
  }

  public playNearMiss(): void {
    this.tone(760, 1140, 0.08, 'sine', 0.1);
  }

  public playFever(): void {
    const notes = [523.2, 659.2, 784, 1046.5];
    notes.forEach((n, i) => this.tone(n, n * 1.06, 0.15, 'sawtooth', 0.14, i * 0.055));
  }

  public playShieldBreak(): void {
    this.tone(620, 160, 0.22, 'sawtooth', 0.18);
    this.tone(420, 90, 0.18, 'square', 0.14, 0.04);
  }

  public playCrash(): void {
    this.tone(180, 48, 0.28, 'sawtooth', 0.22);
    this.tone(110, 35, 0.32, 'square', 0.18, 0.03);
  }

  public playBossHit(): void {
    this.tone(240, 620, 0.11, 'square', 0.16);
    this.tone(520, 140, 0.14, 'sawtooth', 0.16, 0.04);
  }

  public playBossDefeat(): void {
    const notes = [392, 493.9, 587.3, 784, 987.8, 1174.7];
    notes.forEach((n, i) => this.tone(n, n * 1.04, 0.2, 'sawtooth', 0.16, i * 0.07));
  }

  public playLevelClear(): void {
    const notes = [523.2, 659.2, 784, 1046.5];
    notes.forEach((n, i) => this.tone(n, n, 0.18, 'triangle', 0.16, i * 0.08));
  }

  public playBadge(): void {
    this.tone(659.2, 659.2, 0.09, 'triangle', 0.14);
    this.tone(880, 880, 0.1, 'triangle', 0.15, 0.08);
    this.tone(1318.5, 1318.5, 0.2, 'sine', 0.16, 0.16);
  }

  public playNewRecord(): void {
    const notes = [523.2, 659.2, 784, 1046.5, 1318.5];
    notes.forEach((n, i) => this.tone(n, n, 0.16, 'triangle', 0.16, i * 0.07));
  }
}

export const sfx = new SoundFXEngine();
