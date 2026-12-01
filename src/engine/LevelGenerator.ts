import { CEIL_Y, GROUND_Y, type PlayMode } from '../config/constants';
import type { LevelDef } from '../config/levels';

export type ObstacleKind = 'spike' | 'ceil_spike' | 'block' | 'saw' | 'laser_gate';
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
  kind: 'ticket' | 'coin' | 'shield' | 'crate' | 'merchant' | 'parcel' | 'scanner';
  coinIdx?: number; // 0, 1, 2
  collected?: boolean;
  bobPhase: number;
}

/** Deterministic PRNG (Mulberry32) */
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

export class LevelGenerator {
  private rng: SeededRNG;
  private lastPortalX = -9999;
  private coinsSpawned = 0;
  private currentMode: PlayMode = 'cube';
  private chunkCount = 0;

  constructor(seed: number, initialMode: PlayMode) {
    this.rng = new SeededRNG(seed);
    this.currentMode = initialMode;
  }

  public setMode(m: PlayMode): void {
    this.currentMode = m;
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

    // 1. Secret Coin placement at ~28%, ~56%, ~82% (3 per level = 75 total)
    if (!isBoss && this.coinsSpawned < 3) {
      const targetPct = this.coinsSpawned === 0 ? 26 : this.coinsSpawned === 1 ? 55 : 80;
      if (progressPct >= targetPct) {
        const cy =
          this.currentMode === 'inverted'
            ? CEIL_Y + 92
            : this.currentMode === 'rocket' || this.currentMode === 'wave'
              ? (CEIL_Y + GROUND_Y) * 0.5 + this.rng.range(-55, 55)
              : GROUND_Y - 125;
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

    // 2. Coherent spaced portals (minimum 1100px spacing, never during boss)
    if (!isBoss && this.chunkCount >= 3 && x - this.lastPortalX > 1150 && this.rng.next() < 0.24) {
      const candidates: PortalKind[] =
        level.mode === 'cube'
          ? ['speed_2', 'rocket', 'ball', 'spider', 'mini_on', 'cube']
          : ['speed_2', 'wave', 'rocket', 'ball', 'spider', 'cube', 'mini_off'];
      const chosen = this.rng.pick(candidates);
      if (chosen !== this.currentMode) {
        portals.push({
          x: x + 80,
          y: CEIL_Y + 14,
          h: GROUND_Y - CEIL_Y - 28,
          kind: chosen,
        });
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
        }
        // Safe breathing room after portal
        return { obstacles, pads, orbs, portals, collectibles, nextX: x + 360 * gapMult };
      }
    }

    // 3. Follow GT Barcode Scanner bonus gate (in follow_gt biome!)
    if (level.biome === 'follow_gt' && this.chunkCount % 3 === 0) {
      collectibles.push({
        x: x + 120,
        y: GROUND_Y - 75,
        r: 22,
        kind: 'scanner',
        bobPhase: 0,
      });
    }

    // 4. Boss arena spawns gentler floor patterns + throwable parcels
    if (isBoss) {
      const pattern = this.rng.int(0, 2);
      if (pattern === 0) {
        obstacles.push({ x: x + 120, y: GROUND_Y - 40, w: 36, h: 40, kind: 'spike' });
      } else if (pattern === 1) {
        obstacles.push({ x: x + 120, y: GROUND_Y - 52, w: 120, h: 52, kind: 'block' });
      } else {
        obstacles.push({ x: x + 110, y: GROUND_Y - 38, w: 34, h: 38, kind: 'spike' });
        obstacles.push({ x: x + 144, y: GROUND_Y - 38, w: 34, h: 38, kind: 'spike' });
      }
      // Spawn golden parcel to launch at boss!
      collectibles.push({
        x: x + 165,
        y: GROUND_Y - 125,
        r: 18,
        kind: 'parcel',
        bobPhase: this.rng.range(0, 6.28),
      });
      return { obstacles, pads, orbs, portals, collectibles, nextX: x + 420 * gapMult };
    }

    // 5. Mode-specific handcrafted Geometry-style patterns (anti-overlap guaranteed)
    const mode = this.currentMode;

    if (mode === 'rocket' || mode === 'wave') {
      const corridorH = Math.max(128, (mode === 'wave' ? 148 : 162) + corridorBonus);
      const midY = this.rng.range(CEIL_Y + corridorH * 0.5 + 32, GROUND_Y - corridorH * 0.5 - 32);
      const topH = Math.max(24, midY - corridorH * 0.5 - CEIL_Y);
      const botY = midY + corridorH * 0.5;
      const botH = Math.max(24, GROUND_Y - botY);
      const pillarW = mode === 'wave' ? 62 : 76;

      obstacles.push({ x: x + 110, y: CEIL_Y, w: pillarW, h: topH, kind: 'block' });
      obstacles.push({ x: x + 110, y: botY, w: pillarW, h: botH, kind: 'block' });

      // Ticket right in the sweet spot of the tunnel
      collectibles.push({
        x: x + 110 + pillarW * 0.5,
        y: midY,
        r: 14,
        kind: 'ticket',
        bobPhase: this.rng.range(0, 6.28),
      });
      x += (mode === 'wave' ? 310 : 340) * gapMult;
    } else if (mode === 'ball' || mode === 'spider') {
      const onFloor = this.rng.next() < 0.5;
      if (onFloor) {
        obstacles.push({ x: x + 100, y: GROUND_Y - 46, w: 42, h: 46, kind: 'spike' });
        obstacles.push({ x: x + 142, y: GROUND_Y - 46, w: 42, h: 46, kind: 'spike' });
        collectibles.push({ x: x + 142, y: CEIL_Y + 42, r: 14, kind: 'ticket', bobPhase: 0 });
      } else {
        obstacles.push({ x: x + 100, y: CEIL_Y, w: 42, h: 46, kind: 'ceil_spike' });
        obstacles.push({ x: x + 142, y: CEIL_Y, w: 42, h: 46, kind: 'ceil_spike' });
        collectibles.push({ x: x + 142, y: GROUND_Y - 42, r: 14, kind: 'ticket', bobPhase: 0 });
      }
      // Mid-air platform for Spider teleports
      if (mode === 'spider' && this.rng.next() < 0.45) {
        obstacles.push({ x: x + 280, y: (CEIL_Y + GROUND_Y) * 0.5, w: 140, h: 28, kind: 'block' });
        x += 170;
      }
      x += 340 * gapMult;
    } else if (mode === 'inverted') {
      const p = this.rng.int(0, 2);
      if (p === 0) {
        obstacles.push({ x: x + 100, y: CEIL_Y, w: 38, h: 42, kind: 'ceil_spike' });
        obstacles.push({ x: x + 138, y: CEIL_Y, w: 38, h: 42, kind: 'ceil_spike' });
      } else if (p === 1) {
        obstacles.push({ x: x + 100, y: CEIL_Y, w: 130, h: 52, kind: 'block' });
        collectibles.push({ x: x + 165, y: CEIL_Y + 86, r: 14, kind: 'ticket', bobPhase: 1 });
      } else {
        pads.push({ x: x + 80, y: CEIL_Y, w: 48, h: 14, inverted: true });
        obstacles.push({ x: x + 150, y: CEIL_Y, w: 40, h: 46, kind: 'ceil_spike' });
        obstacles.push({ x: x + 190, y: CEIL_Y, w: 40, h: 46, kind: 'ceil_spike' });
      }
      x += 350 * gapMult;
    } else {
      // CUBE / FENWICK mode — rich variety of Geometry-style platforms, stairs, orbs, pads, saws
      const pat = this.rng.int(0, 5);
      if (pat === 0) {
        // Double spike + ticket arc
        obstacles.push({ x: x + 90, y: GROUND_Y - 40, w: 36, h: 40, kind: 'spike' });
        obstacles.push({ x: x + 126, y: GROUND_Y - 40, w: 36, h: 40, kind: 'spike' });
        collectibles.push({ x: x + 126, y: GROUND_Y - 108, r: 14, kind: 'ticket', bobPhase: 0 });
        x += 330 * gapMult;
      } else if (pat === 1) {
        // Container staircase
        obstacles.push({ x: x + 80, y: GROUND_Y - 48, w: 96, h: 48, kind: 'block' });
        obstacles.push({ x: x + 230, y: GROUND_Y - 96, w: 108, h: 96, kind: 'block' });
        obstacles.push({ x: x + 176, y: GROUND_Y - 36, w: 36, h: 36, kind: 'spike' });
        collectibles.push({ x: x + 284, y: GROUND_Y - 134, r: 14, kind: 'ticket', bobPhase: 1.2 });
        x += 460 * gapMult;
      } else if (pat === 2) {
        // Jump Pad launch over triple spikes
        pads.push({ x: x + 70, y: GROUND_Y - 14, w: 48, h: 14 });
        obstacles.push({ x: x + 145, y: GROUND_Y - 42, w: 36, h: 42, kind: 'spike' });
        obstacles.push({ x: x + 181, y: GROUND_Y - 42, w: 36, h: 42, kind: 'spike' });
        obstacles.push({ x: x + 217, y: GROUND_Y - 42, w: 36, h: 42, kind: 'spike' });
        collectibles.push({ x: x + 195, y: GROUND_Y - 160, r: 14, kind: 'ticket', bobPhase: 2.1 });
        x += 400 * gapMult;
      } else if (pat === 3) {
        // Yellow Orb mid-air chain
        obstacles.push({ x: x + 80, y: GROUND_Y - 46, w: 80, h: 46, kind: 'block' });
        obstacles.push({ x: x + 165, y: GROUND_Y - 38, w: 36, h: 38, kind: 'spike' });
        obstacles.push({ x: x + 201, y: GROUND_Y - 38, w: 36, h: 38, kind: 'spike' });
        orbs.push({ x: x + 225, y: GROUND_Y - 120, r: 22, kind: 'yellow' });
        obstacles.push({ x: x + 310, y: GROUND_Y - 90, w: 110, h: 90, kind: 'block' });
        x += 510 * gapMult;
      } else if (pat === 4) {
        // Spinning industrial saw + high platform
        obstacles.push({ x: x + 120, y: GROUND_Y - 44, w: 44, h: 44, kind: 'saw', phase: this.rng.range(0, 6.28) });
        obstacles.push({ x: x + 230, y: GROUND_Y - 64, w: 120, h: 28, kind: 'block' });
        collectibles.push({ x: x + 290, y: GROUND_Y - 102, r: 14, kind: 'ticket', bobPhase: 0.5 });
        x += 430 * gapMult;
      } else {
        // Single spike + elevated block + bonus
        obstacles.push({ x: x + 90, y: GROUND_Y - 40, w: 38, h: 40, kind: 'spike' });
        obstacles.push({ x: x + 220, y: GROUND_Y - 56, w: 120, h: 56, kind: 'block' });
        x += 410 * gapMult;
      }
    }

    // 6. Occasional Mystery Crate, Merchant Kiosk, or Shield pickup
    if (this.chunkCount % 6 === 0 && this.rng.next() < 0.65) {
      const roll = this.rng.next();
      const kind = roll < 0.45 ? 'crate' : roll < 0.78 ? 'merchant' : 'shield';
      collectibles.push({
        x: x - 65,
        y: GROUND_Y - 82,
        r: 20,
        kind,
        bobPhase: this.rng.range(0, 6.28),
      });
    }

    return { obstacles, pads, orbs, portals, collectibles, nextX: x };
  }
}
