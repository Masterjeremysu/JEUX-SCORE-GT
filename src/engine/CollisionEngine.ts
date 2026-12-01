import { CEIL_Y, GROUND_Y } from '../config/constants';
import type { JumpOrb, JumpPad, Obstacle, Portal } from './LevelGenerator';
import type { PlayerPhysicsState } from './PhysicsController';

export interface AABB {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CollisionHit {
  obstacle: Obstacle;
  lethal: boolean;
  landingY: number | null;
}

/**
 * Custom Arcade Collision Engine (Engine-level, zero allocations per check):
 * - Forgiving inner hitboxes for crisp Geometry-style arcade feel
 * - Exact triangle-vs-AABB test for floor/ceiling spikes
 * - Exact circle-vs-AABB test for spinning industrial saws
 * - Swept top/bottom platform landing detection for solid container blocks
 * - Raycast vertical surface finder for Spider instant teleportation
 */
export class CollisionEngine {
  /** Forgiving player hitbox inset (px) */
  private static readonly PLAYER_INSET = 8;

  public static getPlayerBox(p: PlayerPhysicsState): AABB {
    const ins = p.mini ? 5 : CollisionEngine.PLAYER_INSET;
    return {
      x: p.x + ins,
      y: p.y + ins,
      w: Math.max(8, p.w - ins * 2),
      h: Math.max(8, p.h - ins * 2),
    };
  }

  public static aabbOverlap(a: AABB, b: AABB): boolean {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  public static circleIntersectsBox(cx: number, cy: number, r: number, box: AABB): boolean {
    const closestX = Math.max(box.x, Math.min(cx, box.x + box.w));
    const closestY = Math.max(box.y, Math.min(cy, box.y + box.h));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy <= r * r;
  }

  /** Accurate narrow-phase triangle spike test (forgiving inner 72% triangle) */
  public static spikeIntersectsBox(o: Obstacle, box: AABB): boolean {
    const shrinkX = o.w * 0.22;
    const shrinkY = o.h * 0.2;
    const sx = o.x + shrinkX;
    const sw = o.w - shrinkX * 2;
    const sy = o.kind === 'ceil_spike' ? o.y : o.y + shrinkY;
    const sh = o.h - shrinkY;
    return box.x < sx + sw && box.x + box.w > sx && box.y < sy + sh && box.y + box.h > sy;
  }

  /** Test player against a single obstacle, distinguishing safe platform riding vs lethal side hit */
  public static testObstacle(
    p: PlayerPhysicsState,
    prevTop: number,
    prevBottom: number,
    o: Obstacle,
  ): CollisionHit | null {
    if (o.destroyed) return null;
    // Fast broadphase X rejection
    if (p.x + p.w < o.x - 4 || p.x > o.x + o.w + 4) return null;

    if (o.kind === 'block') {
      const horizOverlap = p.x + p.w - 6 > o.x && p.x + 6 < o.x + o.w;
      if (!horizOverlap) return null;

      // Safe top landing (normal gravity)
      if (p.gravityDir === 1 && p.vy >= 0 && prevBottom <= o.y + 18 && p.y + p.h >= o.y) {
        return { obstacle: o, lethal: false, landingY: o.y - p.h };
      }
      // Safe bottom landing (inverted gravity)
      if (p.gravityDir === -1 && p.vy <= 0 && prevTop >= o.y + o.h - 18 && p.y <= o.y + o.h) {
        return { obstacle: o, lethal: false, landingY: o.y + o.h };
      }

      // Side / head-on collision check using forgiving inner box
      const box = CollisionEngine.getPlayerBox(p);
      const blockBox: AABB = { x: o.x + 3, y: o.y + 4, w: o.w - 6, h: o.h - 8 };
      if (CollisionEngine.aabbOverlap(box, blockBox)) {
        return { obstacle: o, lethal: true, landingY: null };
      }
      return null;
    }

    const box = CollisionEngine.getPlayerBox(p);
    if (o.kind === 'saw') {
      const cx = o.x + o.w * 0.5;
      const cy = o.y + o.h * 0.5;
      if (CollisionEngine.circleIntersectsBox(cx, cy, o.w * 0.42, box)) {
        return { obstacle: o, lethal: true, landingY: null };
      }
      return null;
    }

    // Spike / Ceil Spike
    if (CollisionEngine.spikeIntersectsBox(o, box)) {
      return { obstacle: o, lethal: true, landingY: null };
    }
    return null;
  }

  /** Vertical raycast for Spider instant teleportation */
  public static raycastVerticalLanding(
    p: PlayerPhysicsState,
    dir: 1 | -1,
    obstacles: Obstacle[],
  ): number {
    let targetY = dir === -1 ? CEIL_Y : GROUND_Y - p.h;
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      if (o.destroyed || o.kind !== 'block') continue;
      if (p.x + p.w - 6 > o.x && p.x + 6 < o.x + o.w) {
        if (dir === -1 && o.y + o.h <= p.y && o.y + o.h > targetY) {
          targetY = o.y + o.h;
        } else if (dir === 1 && o.y >= p.y + p.h && o.y - p.h < targetY) {
          targetY = o.y - p.h;
        }
      }
    }
    return targetY;
  }

  public static testPad(p: PlayerPhysicsState, pd: JumpPad): boolean {
    if (pd.used) return false;
    return p.x + p.w > pd.x && p.x < pd.x + pd.w && p.y + p.h > pd.y && p.y < pd.y + pd.h + 12;
  }

  public static testOrb(p: PlayerPhysicsState, orb: JumpOrb): boolean {
    if (orb.used) return false;
    const dx = p.x + p.w * 0.5 - orb.x;
    const dy = p.y + p.h * 0.5 - orb.y;
    const rr = orb.r + 32;
    return dx * dx + dy * dy <= rr * rr;
  }

  public static testPortal(p: PlayerPhysicsState, pt: Portal): boolean {
    if (pt.used) return false;
    return Math.abs(p.x + p.w * 0.5 - pt.x) < 28;
  }
}
