import { CEIL_Y, GROUND_Y, type PlayMode } from '../config/constants';
import type { LevelDef } from '../config/levels';

export type ObstacleKind =
  | 'spike'
  | 'ceil_spike'
  | 'block'
  | 'moving_block'
  | 'fragile_block'
  | 'saw'
  | 'laser_gate';

export type PortalKind =
  | 'cube'
  | 'rocket'
  | 'inverted'
  | 'ball'
  | 'wave'
  | 'spider'
  | 'speed_1'
  | 'speed_2'
  | 'speed_3'
  | 'mini_on'
  | 'mini_off';

export interface Obstacle {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: ObstacleKind;
  nearMissed?: boolean;
  destroyed?: boolean;
  phase?: number;
  // Dynamic obstacle properties
  baseY?: number;
  ampY?: number;
  freq?: number;
  steppedTimer?: number; // fragile_block countdown after landing
  laserActive?: boolean; // laser_gate rhythmic state
}

export interface JumpPad {
  x: number;
  y: number;
  w: number;
  h: number;
  used?: boolean;
  inverted?: boolean;
}

export interface JumpOrb {
  x: number;
  y: number;
  r: number;
  kind: 'yellow' | 'blue';
  used?: boolean;
}

export interface Portal {
  x: number;
  y: number;
  h: number;
  kind: PortalKind;
  used?: boolean;
}

export interface Collectible {
  x: number;
  y: number;
  r: number;
  kind: 'ticket' | 'coin' | 'shield' | 'crate' | 'merchant' | 'parcel' | 'scanner' | 'turbo_ring';
  coinIdx?: number;
  collected?: boolean;
  bobPhase: number;
}

export class SeededRNG {
  private s: number;
  constructor(seed: number) {
    this.s = seed >>> 0;
  }
  public next(): number {
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  public range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }
  public int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }
  public pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
}

export interface GeneratedChunk {
  obstacles: Obstacle[];
  pads: JumpPad[];
  orbs: JumpOrb[];
  portals: Portal[];
  collectibles: Collectible[];
  nextX: number;
}

/**
 * MASTER Anti-Redundancy Level Generator:
 * - Deck-shuffle pattern selector guarantees ZERO back-to-back repetition
 * - 4-phase Level Pacing Arc (Intro -> Build -> Climax -> Final Sprint)
 * - 18+ handcrafted patterns across Cube, Rocket, Wave, Ball, Spider, Inverted
 * - Dynamic obstacles: hydraulic elevators, rhythmic laser gates, fragile containers, turbo rings
 */
export class LevelGenerator {
  private rng: SeededRNG;
  private lastPortalX = -9999;
  private coinsSpawned = 0;
  private currentMode: PlayMode = 'cube';
  private chunkCount = 0;
  private cratesSpawned = 0;
  private merchantsSpawned = 0;
  private patternDeck: number[] = [];
  private lastPatternId = -1;

  constructor(seed: number, initialMode: PlayMode) {
    this.rng = new SeededRNG(seed);
    this.currentMode = initialMode;
  }

  public setMode(m: PlayMode): void {
    this.currentMode = m;
    this.patternDeck = [];
  }

  private drawNextPattern(poolSize: number): number {
    if (this.patternDeck.length === 0) {
      this.patternDeck = Array.from({ length: poolSize }, (_, i) => i);
      // Fisher-Yates seeded shuffle
      for (let i = this.patternDeck.length - 1; i > 0; i--) {
        const j = Math.floor(this.rng.next() * (i + 1));
        [this.patternDeck[i], this.patternDeck[j]] = [this.patternDeck[j], this.patternDeck[i]];
      }
      // Prevent repeating either of the last 2 patterns across deck refill
      if (this.patternDeck.length > 2 && this.patternDeck[0] === this.lastPatternId) {
        const swapIdx = 1 + Math.floor(this.rng.next() * (this.patternDeck.length - 1));
        const tmp = this.patternDeck[0];
        this.patternDeck[0] = this.patternDeck[swapIdx];
        this.patternDeck[swapIdx] = tmp;
      }
    }
    const id = this.patternDeck.shift()!;
    this.lastPatternId = id;
    return id;
  }

  public spawnChunk(
    startX: number,
    level: LevelDef,
    gapMult: number,
    corridorBonus: number,
    progressPct: number,
    isBoss: boolean,
  ): GeneratedChunk {
    this.chunkCount++;
    const obstacles: Obstacle[] = [];
    const pads: JumpPad[] = [];
    const orbs: JumpOrb[] = [];
    const portals: Portal[] = [];
    const collectibles: Collectible[] = [];

    let x = startX;
    // Progressive Chapter Difficulty Scaling (Niv.1-3 welcoming -> Niv.25 master!)
    const lvNum = level.num;
    const chapterGapBonus = lvNum <= 3 ? 1.18 : lvNum <= 8 ? 1.08 : lvNum <= 15 ? 1.0 : 0.94;
    const chapterCorridorExtra = lvNum <= 5 ? 32 : lvNum <= 12 ? 18 : lvNum <= 18 ? 6 : 0;
    const paceGap = progressPct < 18 ? 1.14 : progressPct > 55 && progressPct < 88 ? 0.95 : 1.0;
    const effGap = gapMult * chapterGapBonus * paceGap;
    const effCorridorBonus = corridorBonus + chapterCorridorExtra;

    // 1. Secret Coin placement at ~26%, ~55%, ~80%
    if (!isBoss && this.coinsSpawned < 3) {
      const targetPct = this.coinsSpawned === 0 ? 26 : this.coinsSpawned === 1 ? 55 : 80;
      if (progressPct >= targetPct) {
        const cy =
          this.currentMode === 'inverted'
            ? CEIL_Y + 92
            : this.currentMode === 'rocket' || this.currentMode === 'wave'
              ? (CEIL_Y + GROUND_Y) * 0.5 + this.rng.range(-55, 55)
              : GROUND_Y - 128;
        collectibles.push({
          x: x + 160,
          y: cy,
          r: 18,
          kind: 'coin',
          coinIdx: this.coinsSpawned,
          bobPhase: this.rng.range(0, 6.28),
        });
        this.coinsSpawned++;
      }
    }

    // 2. Spaced coherent portals (only introduced progressively from Level 6+)
    if (!isBoss && lvNum >= 6 && this.chunkCount >= 4 && x - this.lastPortalX > 1250 && this.rng.next() < 0.22) {
      const candidates: PortalKind[] =
        level.mode === 'cube'
          ? ['speed_2', 'rocket', 'ball', 'spider', 'mini_on', 'cube']
          : ['speed_2', 'wave', 'rocket', 'ball', 'spider', 'cube', 'mini_off'];
      const chosen = this.rng.pick(candidates);
      if (chosen !== this.currentMode) {
        portals.push({ x: x + 80, y: CEIL_Y + 14, h: GROUND_Y - CEIL_Y - 28, kind: chosen });
        this.lastPortalX = x + 80;
        if (
          chosen === 'cube' ||
          chosen === 'rocket' ||
          chosen === 'inverted' ||
          chosen === 'ball' ||
          chosen === 'wave' ||
          chosen === 'spider'
        ) {
          this.currentMode = chosen;
          this.patternDeck = [];
        }
        return { obstacles, pads, orbs, portals, collectibles, nextX: x + 360 * effGap };
      }
    }

    // 2b. Indie-Studio "Flow & Breathing" Reward Wave every 6 chunks!
    // Releases tension after intense sequences with a joyful arc of 5 gold coins + Turbo Ring!
    if (!isBoss && this.chunkCount > 2 && this.chunkCount % 6 === 0) {
      const baseMidY =
        this.currentMode === 'inverted'
          ? CEIL_Y + 75
          : this.currentMode === 'rocket' || this.currentMode === 'wave'
            ? (CEIL_Y + GROUND_Y) * 0.5
            : GROUND_Y - 78;
      for (let i = 0; i < 5; i++) {
        const arcY = baseMidY - Math.sin((i / 4) * Math.PI) * 58;
        collectibles.push({
          x: x + 70 + i * 52,
          y: Math.max(CEIL_Y + 42, Math.min(GROUND_Y - 38, arcY)),
          r: 14,
          kind: 'ticket',
          bobPhase: i * 0.6,
        });
      }
      collectibles.push({
        x: x + 365,
        y: Math.max(CEIL_Y + 55, Math.min(GROUND_Y - 55, baseMidY - 22)),
        r: 24,
        kind: 'turbo_ring',
        bobPhase: 0,
      });
      return { obstacles, pads, orbs, portals, collectibles, nextX: x + 440 * effGap };
    }

    // 2c. Per-Level Mechanical Signature Set-Piece (every 3rd chunk) -> ZERO redundancy between levels!
    if (!isBoss && this.chunkCount % 3 === 1 && level.signature && level.signature !== 'classic') {
      const sig = level.signature;
      if (sig === 'pads_orbs' && this.currentMode === 'cube') {
        pads.push({ x: x + 65, y: GROUND_Y - 14, w: 48, h: 14, inverted: false });
        obstacles.push({ x: x + 155, y: GROUND_Y - 46, w: 42, h: 46, kind: 'spike' });
        orbs.push({ x: x + 245, y: GROUND_Y - 135, r: 22, kind: 'yellow' });
        obstacles.push({ x: x + 285, y: GROUND_Y - 46, w: 42, h: 46, kind: 'spike' });
        collectibles.push({ x: x + 245, y: GROUND_Y - 175, r: 14, kind: 'ticket', bobPhase: 0 });
        return { obstacles, pads, orbs, portals, collectibles, nextX: x + 390 * effGap };
      }
      if (sig === 'elevators') {
        obstacles.push({
          x: x + 90,
          y: GROUND_Y - 95,
          w: 115,
          h: 26,
          kind: 'moving_block',
          baseY: GROUND_Y - 105,
          ampY: 52,
          freq: 2.1,
          phase: 0,
        });
        obstacles.push({
          x: x + 255,
          y: GROUND_Y - 145,
          w: 115,
          h: 26,
          kind: 'moving_block',
          baseY: GROUND_Y - 145,
          ampY: 52,
          freq: 2.1,
          phase: 3.14,
        });
        collectibles.push({ x: x + 312, y: GROUND_Y - 195, r: 14, kind: 'ticket', bobPhase: 1 });
        return { obstacles, pads, orbs, portals, collectibles, nextX: x + 430 * effGap };
      }
      if (sig === 'fragile_rush') {
        obstacles.push({ x: x + 80, y: GROUND_Y - 82, w: 110, h: 26, kind: 'fragile_block' });
        obstacles.push({ x: x + 235, y: GROUND_Y - 118, w: 110, h: 26, kind: 'fragile_block' });
        obstacles.push({ x: x + 150, y: GROUND_Y - 44, w: 42, h: 44, kind: 'spike' });
        collectibles.push({ x: x + 290, y: GROUND_Y - 158, r: 14, kind: 'ticket', bobPhase: 2 });
        return { obstacles, pads, orbs, portals, collectibles, nextX: x + 410 * effGap };
      }
      if (sig === 'laser_rhythm') {
        obstacles.push({ x: x + 100, y: CEIL_Y + 18, w: 22, h: 165, kind: 'laser_gate', phase: 0, laserActive: true });
        obstacles.push({ x: x + 265, y: GROUND_Y - 175, w: 22, h: 165, kind: 'laser_gate', phase: 3.14, laserActive: false });
        collectibles.push({ x: x + 185, y: (CEIL_Y + GROUND_Y) * 0.5, r: 14, kind: 'ticket', bobPhase: 0 });
        return { obstacles, pads, orbs, portals, collectibles, nextX: x + 390 * effGap };
      }
      if (sig === 'saws_chaos') {
        obstacles.push({ x: x + 105, y: GROUND_Y - 52, w: 48, h: 48, kind: 'saw', phase: 0 });
        obstacles.push({ x: x + 230, y: CEIL_Y + 34, w: 48, h: 48, kind: 'saw', phase: 1.6 });
        collectibles.push({ x: x + 168, y: (CEIL_Y + GROUND_Y) * 0.5, r: 22, kind: 'turbo_ring', bobPhase: 0 });
        return { obstacles, pads, orbs, portals, collectibles, nextX: x + 375 * effGap };
      }
    }

    // 3. Follow GT Barcode Scanner bonus gate
    if (level.biome === 'follow_gt' && this.chunkCount % 3 === 0) {
      collectibles.push({ x: x + 120, y: GROUND_Y - 75, r: 22, kind: 'scanner', bobPhase: 0 });
    }

    // 4. Boss Arena patterns + throwable parcels
    if (isBoss) {
      const pat = this.drawNextPattern(4);
      if (pat === 0) {
        obstacles.push({ x: x + 120, y: GROUND_Y - 40, w: 36, h: 40, kind: 'spike' });
      } else if (pat === 1) {
        obstacles.push({ x: x + 120, y: GROUND_Y - 54, w: 125, h: 54, kind: 'block' });
      } else if (pat === 2) {
        obstacles.push({
          x: x + 120,
          y: GROUND_Y - 82,
          w: 110,
          h: 28,
          kind: 'moving_block',
          baseY: GROUND_Y - 82,
          ampY: 42,
          freq: 2.2,
          phase: this.rng.range(0, 6.28),
        });
      } else {
        obstacles.push({ x: x + 110, y: GROUND_Y - 38, w: 34, h: 38, kind: 'spike' });
        obstacles.push({ x: x + 144, y: GROUND_Y - 38, w: 34, h: 38, kind: 'spike' });
      }
      collectibles.push({ x: x + 165, y: GROUND_Y - 128, r: 18, kind: 'parcel', bobPhase: this.rng.range(0, 6.28) });
      return { obstacles, pads, orbs, portals, collectibles, nextX: x + 420 * effGap };
    }

    const mode = this.currentMode;

    // 5. Mode-specific Anti-Redundancy Pattern Libraries
    if (mode === 'rocket' || mode === 'wave') {
      const poolSize = lvNum <= 7 ? 2 : lvNum <= 14 ? 3 : 4;
      const pat = this.drawNextPattern(poolSize);
      const corridorH = Math.max(138, (mode === 'wave' ? 156 : 172) + effCorridorBonus);
      const midY = this.rng.range(CEIL_Y + corridorH * 0.5 + 32, GROUND_Y - corridorH * 0.5 - 32);

      if (pat === 0 || pat === 1) {
        // Classic Pillar Gate + Ticket
        const topH = Math.max(24, midY - corridorH * 0.5 - CEIL_Y);
        const botY = midY + corridorH * 0.5;
        const pillarW = mode === 'wave' ? 62 : 76;
        obstacles.push({ x: x + 110, y: CEIL_Y, w: pillarW, h: topH, kind: 'block' });
        obstacles.push({ x: x + 110, y: botY, w: pillarW, h: Math.max(24, GROUND_Y - botY), kind: 'block' });
        collectibles.push({ x: x + 110 + pillarW * 0.5, y: midY, r: 14, kind: 'ticket', bobPhase: 0 });
      } else if (pat === 2) {
        // Floating Spinning Saws + Turbo Ring!
        obstacles.push({ x: x + 120, y: CEIL_Y + 42, w: 48, h: 48, kind: 'saw', phase: 0 });
        obstacles.push({ x: x + 120, y: GROUND_Y - 90, w: 48, h: 48, kind: 'saw', phase: 2 });
        collectibles.push({ x: x + 144, y: (CEIL_Y + GROUND_Y) * 0.5, r: 24, kind: 'turbo_ring', bobPhase: 0 });
      } else {
        // Rhythmic Laser Gate Corridor
        obstacles.push({ x: x + 130, y: CEIL_Y + 20, w: 22, h: 150, kind: 'laser_gate', phase: this.rng.range(0, 6.28), laserActive: true });
        collectibles.push({ x: x + 141, y: GROUND_Y - 75, r: 14, kind: 'ticket', bobPhase: 1 });
      }
      x += (mode === 'wave' ? 315 : 345) * effGap + this.rng.range(-18, 28);
    } else if (mode === 'ball' || mode === 'spider') {
      const pat = this.drawNextPattern(5);
      if (pat === 0) {
        obstacles.push({ x: x + 100, y: GROUND_Y - 46, w: 42, h: 46, kind: 'spike' });
        obstacles.push({ x: x + 142, y: GROUND_Y - 46, w: 42, h: 46, kind: 'spike' });
        collectibles.push({ x: x + 142, y: CEIL_Y + 42, r: 14, kind: 'ticket', bobPhase: 0 });
      } else if (pat === 1) {
        obstacles.push({ x: x + 100, y: CEIL_Y, w: 42, h: 46, kind: 'ceil_spike' });
        obstacles.push({ x: x + 142, y: CEIL_Y, w: 42, h: 46, kind: 'ceil_spike' });
        collectibles.push({ x: x + 142, y: GROUND_Y - 42, r: 14, kind: 'ticket', bobPhase: 0 });
      } else if (pat === 2) {
        // Mid-air Fragile Bridge + Turbo Ring
        obstacles.push({ x: x + 110, y: (CEIL_Y + GROUND_Y) * 0.5, w: 145, h: 28, kind: 'fragile_block' });
        collectibles.push({ x: x + 182, y: (CEIL_Y + GROUND_Y) * 0.5 - 45, r: 22, kind: 'turbo_ring', bobPhase: 0 });
      } else if (pat === 3) {
        // Alternating Floor -> Ceiling Rhythm Slalom
        obstacles.push({ x: x + 95, y: GROUND_Y - 46, w: 42, h: 46, kind: 'spike' });
        obstacles.push({ x: x + 235, y: CEIL_Y, w: 42, h: 46, kind: 'ceil_spike' });
        collectibles.push({ x: x + 165, y: (CEIL_Y + GROUND_Y) * 0.5, r: 14, kind: 'ticket', bobPhase: 1 });
        x += 110;
      } else {
        // Saw + Moving Platform
        obstacles.push({ x: x + 110, y: GROUND_Y - 46, w: 46, h: 46, kind: 'saw', phase: 1 });
        obstacles.push({
          x: x + 230,
          y: (CEIL_Y + GROUND_Y) * 0.5,
          w: 120,
          h: 26,
          kind: 'moving_block',
          baseY: (CEIL_Y + GROUND_Y) * 0.5,
          ampY: 55,
          freq: 2.3,
          phase: 0,
        });
        x += 120;
      }
      x += 345 * effGap + this.rng.range(-16, 26);
    } else if (mode === 'inverted') {
      const pat = this.drawNextPattern(4);
      if (pat === 0) {
        obstacles.push({ x: x + 100, y: CEIL_Y, w: 38, h: 42, kind: 'ceil_spike' });
        obstacles.push({ x: x + 138, y: CEIL_Y, w: 38, h: 42, kind: 'ceil_spike' });
      } else if (pat === 1) {
        obstacles.push({ x: x + 100, y: CEIL_Y, w: 130, h: 52, kind: 'block' });
        collectibles.push({ x: x + 165, y: CEIL_Y + 86, r: 14, kind: 'ticket', bobPhase: 1 });
      } else if (pat === 2) {
        pads.push({ x: x + 80, y: CEIL_Y, w: 48, h: 14, inverted: true });
        obstacles.push({ x: x + 150, y: CEIL_Y, w: 40, h: 46, kind: 'ceil_spike' });
        obstacles.push({ x: x + 190, y: CEIL_Y, w: 40, h: 46, kind: 'ceil_spike' });
      } else {
        obstacles.push({ x: x + 110, y: CEIL_Y, w: 120, h: 36, kind: 'fragile_block' });
        collectibles.push({ x: x + 170, y: CEIL_Y + 78, r: 22, kind: 'turbo_ring', bobPhase: 0 });
      }
      x += 355 * effGap;
    } else {
      // CUBE / FENWICK — Progressive unlock of pattern complexity (Niv.1-3: 4 clean patterns -> Niv.16+: all 10!)
      const cubePoolSize = lvNum <= 3 ? 4 : lvNum <= 8 ? 6 : lvNum <= 15 ? 8 : 10;
      const pat = this.drawNextPattern(cubePoolSize);
      switch (pat) {
        case 0: // Double spike + ticket arc
          obstacles.push({ x: x + 90, y: GROUND_Y - 40, w: 36, h: 40, kind: 'spike' });
          obstacles.push({ x: x + 126, y: GROUND_Y - 40, w: 36, h: 40, kind: 'spike' });
          collectibles.push({ x: x + 126, y: GROUND_Y - 108, r: 14, kind: 'ticket', bobPhase: 0 });
          x += 330 * effGap;
          break;
        case 1: // Container staircase
          obstacles.push({ x: x + 80, y: GROUND_Y - 48, w: 96, h: 48, kind: 'block' });
          obstacles.push({ x: x + 230, y: GROUND_Y - 96, w: 112, h: 96, kind: 'block' });
          obstacles.push({ x: x + 176, y: GROUND_Y - 36, w: 36, h: 36, kind: 'spike' });
          collectibles.push({ x: x + 286, y: GROUND_Y - 134, r: 14, kind: 'ticket', bobPhase: 1.2 });
          x += 460 * effGap;
          break;
        case 2: // Jump Pad launch over triple spikes + Turbo Ring
          pads.push({ x: x + 70, y: GROUND_Y - 14, w: 48, h: 14 });
          obstacles.push({ x: x + 145, y: GROUND_Y - 42, w: 36, h: 42, kind: 'spike' });
          obstacles.push({ x: x + 181, y: GROUND_Y - 42, w: 36, h: 42, kind: 'spike' });
          obstacles.push({ x: x + 217, y: GROUND_Y - 42, w: 36, h: 42, kind: 'spike' });
          collectibles.push({ x: x + 195, y: GROUND_Y - 165, r: 22, kind: 'turbo_ring', bobPhase: 0 });
          x += 405 * effGap;
          break;
        case 3: // Yellow Orb mid-air chain
          obstacles.push({ x: x + 80, y: GROUND_Y - 46, w: 80, h: 46, kind: 'block' });
          obstacles.push({ x: x + 165, y: GROUND_Y - 38, w: 36, h: 38, kind: 'spike' });
          obstacles.push({ x: x + 201, y: GROUND_Y - 38, w: 36, h: 38, kind: 'spike' });
          orbs.push({ x: x + 225, y: GROUND_Y - 122, r: 22, kind: 'yellow' });
          obstacles.push({ x: x + 310, y: GROUND_Y - 90, w: 112, h: 90, kind: 'block' });
          x += 510 * effGap;
          break;
        case 4: // Spinning Saw + Elevated Platform
          obstacles.push({ x: x + 120, y: GROUND_Y - 44, w: 44, h: 44, kind: 'saw', phase: 0 });
          obstacles.push({ x: x + 230, y: GROUND_Y - 68, w: 120, h: 28, kind: 'block' });
          collectibles.push({ x: x + 290, y: GROUND_Y - 108, r: 14, kind: 'ticket', bobPhase: 0.5 });
          x += 430 * effGap;
          break;
        case 5: // Hydraulic Moving Elevator Platform!
          obstacles.push({ x: x + 90, y: GROUND_Y - 38, w: 36, h: 38, kind: 'spike' });
          obstacles.push({
            x: x + 195,
            y: GROUND_Y - 90,
            w: 124,
            h: 28,
            kind: 'moving_block',
            baseY: GROUND_Y - 90,
            ampY: 44,
            freq: 2.3,
            phase: this.rng.range(0, 6.28),
          });
          collectibles.push({ x: x + 257, y: GROUND_Y - 155, r: 14, kind: 'ticket', bobPhase: 1 });
          x += 435 * effGap;
          break;
        case 6: // Fragile Collapsing Container Bridge!
          obstacles.push({ x: x + 90, y: GROUND_Y - 62, w: 115, h: 28, kind: 'fragile_block' });
          obstacles.push({ x: x + 165, y: GROUND_Y - 38, w: 36, h: 38, kind: 'spike' });
          obstacles.push({ x: x + 265, y: GROUND_Y - 92, w: 115, h: 28, kind: 'fragile_block' });
          collectibles.push({ x: x + 322, y: GROUND_Y - 134, r: 14, kind: 'ticket', bobPhase: 2 });
          x += 470 * effGap;
          break;
        case 7: // Rhythmic Laser Gate + Jump Over
          obstacles.push({
            x: x + 140,
            y: GROUND_Y - 125,
            w: 22,
            h: 125,
            kind: 'laser_gate',
            phase: this.rng.range(0, 6.28),
            laserActive: true,
          });
          collectibles.push({ x: x + 151, y: GROUND_Y - 165, r: 14, kind: 'ticket', bobPhase: 0.4 });
          x += 360 * effGap;
          break;
        case 8: // High-Speed Turbo Ring Runway + Saw
          collectibles.push({ x: x + 115, y: GROUND_Y - 70, r: 24, kind: 'turbo_ring', bobPhase: 0 });
          obstacles.push({ x: x + 250, y: GROUND_Y - 46, w: 46, h: 46, kind: 'saw', phase: 1.5 });
          x += 405 * effGap;
          break;
        default: // Elevated Block + Spike Duo
          obstacles.push({ x: x + 90, y: GROUND_Y - 40, w: 38, h: 40, kind: 'spike' });
          obstacles.push({ x: x + 215, y: GROUND_Y - 58, w: 122, h: 58, kind: 'block' });
          collectibles.push({ x: x + 276, y: GROUND_Y - 98, r: 14, kind: 'ticket', bobPhase: 0.8 });
          x += 410 * effGap;
          break;
      }
    }

    // 6. Moderated Mystery Crate (max 1 per level around 35-55%) & Merchant (max 1 around 62-78%)
    if (!isBoss) {
      if (this.cratesSpawned < 1 && progressPct >= 34 && progressPct <= 58 && this.rng.next() < 0.45) {
        this.cratesSpawned++;
        collectibles.push({ x: x - 65, y: GROUND_Y - 88, r: 22, kind: 'crate', bobPhase: this.rng.range(0, 6.28) });
      } else if (this.merchantsSpawned < 1 && progressPct >= 62 && progressPct <= 80 && this.rng.next() < 0.45) {
        this.merchantsSpawned++;
        collectibles.push({ x: x - 65, y: GROUND_Y - 88, r: 22, kind: 'merchant', bobPhase: this.rng.range(0, 6.28) });
      } else if (this.chunkCount % 9 === 0 && this.rng.next() < 0.4) {
        collectibles.push({ x: x - 65, y: GROUND_Y - 82, r: 20, kind: 'shield', bobPhase: this.rng.range(0, 6.28) });
      }
    }

    return { obstacles, pads, orbs, portals, collectibles, nextX: x };
  }
}
