import type { BiomeId, BossId } from '../config/levels';
import { profileService } from '../services/profileService';

export type TrackId =
  | 'menu_chill'
  | 'warehouse'
  | 'transport'
  | 'cea_wafer'
  | 'defense'
  | 'aero'
  | 'space'
  | 'night_indus'
  | 'follow_gt'
  | 'geometry'
  | 'prestige'
  | 'boss_oht'
  | 'boss_drone'
  | 'boss_titan';

export interface SoundtrackDef {
  id: TrackId;
  title: string;
  genre: string;
  bpm: number;
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  filterHz: number;
  bass: number[]; // 8-step or 4-step bass notes (Hz)
  lead: number[]; // 16-step melodic arpeggio (Hz, 0 = rest)
  chords: number[][]; // 4-bar synth pad chords (Hz)
  drumPattern: string; // 16-step pattern: K=kick, S=snare, H=hihat, B=kick+hat
}

export const SOUNDTRACK_LIBRARY: Record<TrackId, SoundtrackDef> = {
  menu_chill: {
    id: 'menu_chill',
    title: 'GT 25 Showroom Lounge',
    genre: 'Chill Synthwave',
    bpm: 108,
    leadWave: 'triangle',
    bassWave: 'sine',
    filterHz: 1100,
    bass: [110, 110, 87.3, 98],
    lead: [440, 0, 523.2, 659.2, 0, 587.3, 523.2, 0, 392, 0, 440, 523.2, 0, 659.2, 587.3, 440],
    chords: [
      [220, 261.6, 329.6],
      [174.6, 220, 261.6],
      [196, 246.9, 293.7],
      [220, 261.6, 329.6],
    ],
    drumPattern: 'K..H.H..S..H.H..',
  },
  warehouse: {
    id: 'warehouse',
    title: 'Bassens Groove',
    genre: 'Electro-Funk',
    bpm: 132,
    leadWave: 'sawtooth',
    bassWave: 'triangle',
    filterHz: 1850,
    bass: [110, 110, 130.8, 146.8, 110, 110, 164.8, 146.8],
    lead: [440, 523.2, 587.3, 659.2, 587.3, 523.2, 440, 392, 440, 659.2, 784, 659.2, 587.3, 523.2, 440, 0],
    chords: [
      [220, 261.6, 329.6],
      [261.6, 329.6, 392],
      [293.7, 349.2, 440],
      [246.9, 293.7, 392],
    ],
    drumPattern: 'K.H.S.H.K.HKS.H.',
  },
  transport: {
    id: 'transport',
    title: 'TGV Sunset Drive',
    genre: 'Outrun Synthwave',
    bpm: 140,
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
    filterHz: 2100,
    bass: [123.5, 123.5, 146.8, 164.8, 98, 98, 110, 123.5],
    lead: [493.9, 587.3, 659.2, 740, 659.2, 587.3, 493.9, 440, 493.9, 740, 880, 740, 659.2, 587.3, 493.9, 587.3],
    chords: [
      [246.9, 293.7, 370],
      [196, 246.9, 293.7],
      [220, 277.2, 329.6],
      [246.9, 293.7, 370],
    ],
    drumPattern: 'K.HHS.HHK.HHS.HH',
  },
  cea_wafer: {
    id: 'cea_wafer',
    title: 'ISO-4 Photolitho',
    genre: 'Cleanroom IDM',
    bpm: 136,
    leadWave: 'triangle',
    bassWave: 'sine',
    filterHz: 2400,
    bass: [130.8, 164.8, 146.8, 196, 130.8, 174.6, 146.8, 164.8],
    lead: [523.2, 659.2, 784, 987.8, 784, 659.2, 587.3, 523.2, 659.2, 784, 1046.5, 987.8, 784, 659.2, 523.2, 0],
    chords: [
      [261.6, 329.6, 392],
      [293.7, 349.2, 440],
      [220, 261.6, 329.6],
      [196, 246.9, 293.7],
    ],
    drumPattern: 'K.H.S.H.KHK.S.HH',
  },
  defense: {
    id: 'defense',
    title: 'Rafale Tactical Ops',
    genre: 'Industrial Action',
    bpm: 144,
    leadWave: 'sawtooth',
    bassWave: 'square',
    filterHz: 1650,
    bass: [98, 98, 116.5, 130.8, 98, 98, 146.8, 130.8],
    lead: [392, 466.2, 523.2, 587.3, 523.2, 466.2, 392, 349.2, 392, 587.3, 698.5, 587.3, 523.2, 466.2, 392, 466.2],
    chords: [
      [196, 233.1, 293.7],
      [233.1, 293.7, 349.2],
      [261.6, 311.1, 392],
      [196, 233.1, 293.7],
    ],
    drumPattern: 'KKH.S.HHK.HKS.HS',
  },
  aero: {
    id: 'aero',
    title: 'A350 Skyward',
    genre: 'Uplifting Trance',
    bpm: 146,
    leadWave: 'sawtooth',
    bassWave: 'triangle',
    filterHz: 2600,
    bass: [138.6, 138.6, 164.8, 185, 110, 110, 123.5, 138.6],
    lead: [554.4, 659.2, 740, 880, 740, 659.2, 554.4, 493.9, 554.4, 880, 1108.7, 880, 740, 659.2, 554.4, 659.2],
    chords: [
      [277.2, 329.6, 415.3],
      [220, 277.2, 329.6],
      [246.9, 311.1, 370],
      [277.2, 329.6, 415.3],
    ],
    drumPattern: 'K.HHS.HHK.HHS.HH',
  },
  space: {
    id: 'space',
    title: 'ISS Zero-G Orbit',
    genre: 'Cosmic Space-Synth',
    bpm: 124,
    leadWave: 'sine',
    bassWave: 'triangle',
    filterHz: 1500,
    bass: [92.5, 110, 123.5, 138.6, 92.5, 110, 146.8, 138.6],
    lead: [370, 0, 440, 554.4, 659.2, 0, 740, 659.2, 554.4, 0, 440, 554.4, 659.2, 740, 880, 0],
    chords: [
      [185, 220, 277.2],
      [220, 277.2, 329.6],
      [246.9, 293.7, 370],
      [185, 220, 277.2],
    ],
    drumPattern: 'K..H.H..S..H.HK.',
  },
  night_indus: {
    id: 'night_indus',
    title: 'Midnight Port',
    genre: 'Dark Cyber-Electro',
    bpm: 142,
    leadWave: 'square',
    bassWave: 'sawtooth',
    filterHz: 1750,
    bass: [110, 130.8, 98, 146.8, 110, 130.8, 164.8, 146.8],
    lead: [440, 523.2, 659.2, 587.3, 523.2, 440, 392, 329.6, 440, 587.3, 659.2, 784, 659.2, 587.3, 523.2, 440],
    chords: [
      [220, 261.6, 329.6],
      [196, 246.9, 293.7],
      [174.6, 220, 261.6],
      [164.8, 196, 246.9],
    ],
    drumPattern: 'K.H.S.H.KKH.S.HH',
  },
  follow_gt: {
    id: 'follow_gt',
    title: 'Follow GT • Data Pulse',
    genre: 'Tech-House Clean',
    bpm: 138,
    leadWave: 'triangle',
    bassWave: 'sine',
    filterHz: 2250,
    bass: [130.8, 130.8, 174.6, 196, 130.8, 130.8, 220, 196],
    lead: [523.2, 659.2, 784, 880, 784, 698.5, 659.2, 587.3, 523.2, 784, 1046.5, 880, 784, 698.5, 659.2, 0],
    chords: [
      [261.6, 329.6, 392],
      [174.6, 220, 261.6],
      [196, 246.9, 293.7],
      [261.6, 329.6, 392],
    ],
    drumPattern: 'K.H.S.H.K.HHS.H.',
  },
  geometry: {
    id: 'geometry',
    title: 'Neon Hypergrid',
    genre: 'Hyper Synthwave',
    bpm: 154,
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
    filterHz: 2800,
    bass: [146.8, 146.8, 174.6, 220, 130.8, 130.8, 164.8, 196],
    lead: [587.3, 698.5, 880, 1046.5, 880, 784, 698.5, 587.3, 698.5, 880, 1174.7, 1046.5, 880, 784, 698.5, 587.3],
    chords: [
      [293.7, 349.2, 440],
      [220, 261.6, 329.6],
      [261.6, 329.6, 392],
      [293.7, 349.2, 440],
    ],
    drumPattern: 'KHHHS.HHKHHHS.HS',
  },
  prestige: {
    id: 'prestige',
    title: 'Le Graal 25 Ans Anthem',
    genre: 'Festival Euphoric',
    bpm: 150,
    leadWave: 'sawtooth',
    bassWave: 'triangle',
    filterHz: 3000,
    bass: [130.8, 164.8, 196, 220, 174.6, 196, 220, 261.6],
    lead: [523.2, 659.2, 784, 1046.5, 987.8, 880, 784, 659.2, 784, 880, 1046.5, 1318.5, 1174.7, 1046.5, 880, 784],
    chords: [
      [261.6, 329.6, 392],
      [196, 246.9, 293.7],
      [220, 261.6, 329.6],
      [174.6, 220, 261.6],
    ],
    drumPattern: 'K.HHS.HHK.HKS.HS',
  },
  boss_oht: {
    id: 'boss_oht',
    title: 'BOSS • OHT Override',
    genre: 'Cyber Boss Metal',
    bpm: 156,
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
    filterHz: 2400,
    bass: [82.4, 82.4, 98, 87.3, 82.4, 82.4, 110, 98],
    lead: [329.6, 392, 440, 493.9, 440, 392, 349.2, 329.6, 329.6, 493.9, 587.3, 523.2, 493.9, 440, 392, 349.2],
    chords: [
      [164.8, 196, 246.9],
      [174.6, 220, 261.6],
      [196, 246.9, 293.7],
      [164.8, 196, 246.9],
    ],
    drumPattern: 'KKHSS.HHKKHSS.HS',
  },
  boss_drone: {
    id: 'boss_drone',
    title: 'BOSS • Drone Swarm',
    genre: 'D&B Boss Chase',
    bpm: 164,
    leadWave: 'square',
    bassWave: 'sawtooth',
    filterHz: 2600,
    bass: [92.5, 92.5, 110, 103.8, 92.5, 92.5, 123.5, 110],
    lead: [370, 440, 493.9, 554.4, 493.9, 440, 415.3, 370, 554.4, 659.2, 740, 659.2, 554.4, 493.9, 440, 370],
    chords: [
      [185, 220, 277.2],
      [207.7, 246.9, 311.1],
      [220, 261.6, 329.6],
      [185, 220, 277.2],
    ],
    drumPattern: 'K.H.S.KHK.H.S.SS',
  },
  boss_titan: {
    id: 'boss_titan',
    title: 'BOSS • Titan GT-25 Finale',
    genre: 'Epic Final Boss',
    bpm: 168,
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
    filterHz: 3100,
    bass: [73.4, 73.4, 87.3, 98, 73.4, 82.4, 98, 110],
    lead: [587.3, 698.5, 880, 1174.7, 1046.5, 880, 784, 698.5, 587.3, 880, 1174.7, 1396.9, 1174.7, 1046.5, 880, 698.5],
    chords: [
      [146.8, 174.6, 220],
      [174.6, 220, 261.6],
      [196, 233.1, 293.7],
      [146.8, 174.6, 220],
    ],
    drumPattern: 'KKH.S.KKKHH.S.SS',
  },
};

export const SOUNDTRACK_LIST: SoundtrackDef[] = Object.values(SOUNDTRACK_LIBRARY);

class SoundFXEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private musicTimer: number | null = null;
  private step = 0;
  private currentTrackId: TrackId = 'warehouse';
  private forcedTrackId: TrackId | 'auto' = 'auto';
  private feverMode = false;
  private bossMode = false;
  private lastBeatTimeMs = 0;

  public getBeatPulse(): number {
    if (this.musicTimer === null) return 0;
    const elapsed = performance.now() - this.lastBeatTimeMs;
    if (elapsed < 0 || elapsed > 260) return 0;
    const t = 1 - elapsed / 260;
    return t * t;
  }

  public getCurrentTrack(): SoundtrackDef {
    const id = this.forcedTrackId === 'auto' ? this.currentTrackId : this.forcedTrackId;
    return SOUNDTRACK_LIBRARY[id] || SOUNDTRACK_LIBRARY.warehouse;
  }

  public getForcedTrack(): TrackId | 'auto' {
    return this.forcedTrackId;
  }

  public setForcedTrack(id: TrackId | 'auto'): void {
    this.forcedTrackId = id;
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
    if (!this.noiseBuffer && this.ctx) {
      const len = Math.floor(this.ctx.sampleRate * 0.25);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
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

  private tone(freq: number, endFreq: number, dur: number, type: OscillatorType = 'sine', vol = 0.14, delay = 0): void {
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

  private playNoiseDrum(ctx: AudioContext, now: number, isSnare: boolean, mGain: number): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = isSnare ? 'bandpass' : 'highpass';
    filter.frequency.setValueAtTime(isSnare ? 1900 : 7500, now);

    const gain = ctx.createGain();
    const dur = isSnare ? 0.13 : 0.045;
    gain.gain.setValueAtTime((isSnare ? 0.07 : 0.028) * mGain, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.01);
  }

  public startMusic(biome: BiomeId | 'menu_chill', bossId?: BossId | boolean): void {
    if (bossId === 'oht_arm') this.currentTrackId = 'boss_oht';
    else if (bossId === 'mega_drone') this.currentTrackId = 'boss_drone';
    else if (bossId === 'erp_bug') this.currentTrackId = 'boss_drone';
    else if (bossId === 'titan_25') this.currentTrackId = 'boss_titan';
    else if (bossId === 'fouettard') this.currentTrackId = 'boss_titan';
    else if (bossId === true) this.currentTrackId = 'boss_oht';
    else this.currentTrackId = biome === 'christmas' ? 'prestige' : biome;

    this.bossMode = Boolean(bossId);
    this.stopMusic();
    this.step = 0;

    const tick = () => {
      const mGain = this.getMusicGain();
      const ctx = this.ensureContext();
      const track = this.getCurrentTrack();
      const speedMul = this.feverMode ? 1.1 : 1.0;
      const stepDur = 60 / (track.bpm * speedMul) / 4; // 16th-note resolution!

      if (ctx && mGain > 0.01) {
        const now = ctx.currentTime;
        const s16 = this.step % 16;

        // 1. Warm Filtered Synth Pad Chord on bar start (every 8 steps)
        if (this.step % 8 === 0) {
          const chord = track.chords[Math.floor(this.step / 8) % track.chords.length];
          const padFilter = ctx.createBiquadFilter();
          padFilter.type = 'lowpass';
          padFilter.frequency.setValueAtTime(this.feverMode ? track.filterHz * 1.35 : track.filterHz * 0.65, now);
          const padGain = ctx.createGain();
          padGain.gain.setValueAtTime(0.0001, now);
          padGain.gain.linearRampToValueAtTime(0.018 * mGain, now + 0.08);
          padGain.gain.exponentialRampToValueAtTime(0.0001, now + stepDur * 7.8);
          padFilter.connect(padGain);
          padGain.connect(ctx.destination);

          for (const freq of chord) {
            const o = ctx.createOscillator();
            o.type = 'sawtooth';
            o.frequency.setValueAtTime(freq, now);
            o.connect(padFilter);
            o.start(now);
            o.stop(now + stepDur * 8);
          }
        }

        // 2. Punchy Synthwave Sub-Bass on every 8th-note
        if (this.step % 2 === 0) {
          const bassFreq = track.bass[Math.floor(this.step / 2) % track.bass.length];
          const bOsc = ctx.createOscillator();
          const bFilter = ctx.createBiquadFilter();
          bFilter.type = 'lowpass';
          bFilter.frequency.setValueAtTime(520, now);
          const bGain = ctx.createGain();
          bOsc.type = track.bassWave;
          bOsc.frequency.setValueAtTime(bassFreq, now);
          bGain.gain.setValueAtTime(0.055 * mGain, now);
          bGain.gain.exponentialRampToValueAtTime(0.0001, now + stepDur * 1.85);
          bOsc.connect(bFilter);
          bFilter.connect(bGain);
          bGain.connect(ctx.destination);
          bOsc.start(now);
          bOsc.stop(now + stepDur * 1.9);
        }

        // 3. Melodic Arpeggio Lead with dynamic filter
        const leadFreq = track.lead[s16];
        if (leadFreq > 0) {
          const lOsc = ctx.createOscillator();
          const lFilter = ctx.createBiquadFilter();
          lFilter.type = 'lowpass';
          lFilter.frequency.setValueAtTime(this.feverMode ? track.filterHz * 1.5 : track.filterHz, now);
          const lGain = ctx.createGain();
          lOsc.type = track.leadWave;
          lOsc.frequency.setValueAtTime(leadFreq * (this.feverMode ? 1.25 : 1), now);
          lGain.gain.setValueAtTime(0.026 * mGain, now);
          lGain.gain.exponentialRampToValueAtTime(0.0001, now + stepDur * 0.9);
          lOsc.connect(lFilter);
          lFilter.connect(lGain);
          lGain.connect(ctx.destination);
          lOsc.start(now);
          lOsc.stop(now + stepDur * 0.95);
        }

        // 4. 16-Step Drum Machine (Kick, Snare, Hi-Hat)
        const dChar = track.drumPattern[s16] || '.';
        if (dChar === 'K') {
          this.lastBeatTimeMs = performance.now();
          const kOsc = ctx.createOscillator();
          const kGain = ctx.createGain();
          kOsc.type = 'sine';
          kOsc.frequency.setValueAtTime(145, now);
          kOsc.frequency.exponentialRampToValueAtTime(40, now + 0.1);
          kGain.gain.setValueAtTime(0.085 * mGain, now);
          kGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
          kOsc.connect(kGain);
          kGain.connect(ctx.destination);
          kOsc.start(now);
          kOsc.stop(now + 0.12);
        } else if (dChar === 'S') {
          this.playNoiseDrum(ctx, now, true, mGain);
        } else if (dChar === 'H') {
          this.playNoiseDrum(ctx, now, false, mGain);
        }

        this.step++;
      }

      const ms = Math.round(stepDur * 1000);
      this.musicTimer = window.setTimeout(tick, Math.max(70, ms));
    };

    tick();
  }

  public setFever(active: boolean): void {
    this.feverMode = active;
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public playClick(): void { this.tone(680, 920, 0.06, 'triangle', 0.1); }
  public playJump(isDouble = false): void {
    if (isDouble) this.tone(420, 860, 0.12, 'triangle', 0.14);
    else this.tone(260, 560, 0.11, 'square', 0.11);
  }
  public playFlip(): void { this.tone(320, 740, 0.1, 'sawtooth', 0.11); }
  public playSpiderTeleport(): void {
    this.tone(980, 220, 0.09, 'sawtooth', 0.16);
    this.tone(440, 1320, 0.08, 'square', 0.12, 0.02);
  }
  public playScannerBeep(): void {
    this.tone(2400, 2400, 0.055, 'sine', 0.13);
    this.tone(2850, 2850, 0.065, 'sine', 0.13, 0.07);
  }
  public playOrb(): void { this.tone(520, 1180, 0.14, 'sine', 0.16); }
  public playPad(): void { this.tone(280, 960, 0.18, 'triangle', 0.16); }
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
  public playNearMiss(): void { this.tone(760, 1140, 0.08, 'sine', 0.1); }
  public playFever(): void {
    [523.2, 659.2, 784, 1046.5].forEach((n, i) => this.tone(n, n * 1.06, 0.15, 'sawtooth', 0.14, i * 0.055));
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
    [392, 493.9, 587.3, 784, 987.8, 1174.7].forEach((n, i) => this.tone(n, n * 1.04, 0.2, 'sawtooth', 0.16, i * 0.07));
  }
  public playLevelClear(): void {
    [523.2, 659.2, 784, 1046.5].forEach((n, i) => this.tone(n, n, 0.18, 'triangle', 0.16, i * 0.08));
  }
  public playBadge(): void {
    this.tone(659.2, 659.2, 0.09, 'triangle', 0.14);
    this.tone(880, 880, 0.1, 'triangle', 0.15, 0.08);
    this.tone(1318.5, 1318.5, 0.2, 'sine', 0.16, 0.16);
  }
  public playNewRecord(): void {
    [523.2, 659.2, 784, 1046.5, 1318.5].forEach((n, i) => this.tone(n, n, 0.16, 'triangle', 0.16, i * 0.07));
  }
}

export const sfx = new SoundFXEngine();
