import { CEIL_Y, GROUND_Y } from '../config/constants';
import type { JumpOrb, Obstacle } from './LevelGenerator';
import type { PlayerPhysicsState } from './PhysicsController';

export interface DemoDecision {
  held: boolean;
  justPressed: boolean;
}

/**
 * Smart Predictive TV Showcase Autopilot:
 * - Reads upcoming spikes, saws, laser gates, blocks, moving platforms, and jump orbs
 * - Uses variable jump + double-jump to clear tall container staircases & triple spikes
 * - Smoothly threads Rocket & Wave through tunnel centers
 * - Anticipates Floor/Ceiling flips for Ball & Spider
 */
export class DemoAI {
  private lastHeld = false;
  private cooldown = 0;

  public decide(
    p: PlayerPhysicsState,
    obstacles: Obstacle[],
    orbs: JumpOrb[],
    speedPx: number,
    dt: number,
  ): DemoDecision {
    this.cooldown = Math.max(0, this.cooldown - dt);
    const lookAhead = Math.max(185, speedPx * 0.38);
    let wantHold = false;
    let wantPress = false;

    if (p.mode === 'rocket' || p.mode === 'wave') {
      let targetY = (CEIL_Y + GROUND_Y) * 0.5;
      let nearestX = Infinity;

      for (const o of obstacles) {
        if (o.destroyed) continue;
        if (o.kind === 'laser_gate' && !o.laserActive) continue;
        if (o.x + o.w > p.x && o.x < p.x + lookAhead * 1.6 && o.x < nearestX) {
          nearestX = o.x;
        }
      }

      if (nearestX < Infinity) {
        let topLimit = CEIL_Y + 12;
        let botLimit = GROUND_Y - 12;
        for (const o of obstacles) {
          if (o.destroyed) continue;
          if (Math.abs(o.x - nearestX) < 48) {
            if (o.y <= CEIL_Y + 60) {
              topLimit = Math.max(topLimit, o.y + o.h + 18);
            } else if (o.y + o.h >= GROUND_Y - 60) {
              botLimit = Math.min(botLimit, o.y - 18);
            } else {
              // Mid-air saw/laser: steer above or below whichever has more room
              const roomAbove = o.y - CEIL_Y;
              const roomBelow = GROUND_Y - (o.y + o.h);
              if (roomAbove > roomBelow) botLimit = Math.min(botLimit, o.y - 22);
              else topLimit = Math.max(topLimit, o.y + o.h + 22);
            }
          }
        }
        targetY = (topLimit + botLimit) * 0.5;
      }

      const cy = p.y + p.h * 0.5;
      wantHold = cy > targetY + (p.mode === 'wave' ? 4 : 8);
    } else if (p.mode === 'ball' || p.mode === 'spider') {
      if (this.cooldown <= 0 && (p.onGround || p.coyoteTimer > 0)) {
        for (const o of obstacles) {
          if (o.destroyed) continue;
          if (o.kind === 'laser_gate' && !o.laserActive) continue;
          const dist = o.x - (p.x + p.w);
          if (dist > 10 && dist < lookAhead * 0.9) {
            const onMyPlane =
              p.gravityDir === 1 ? o.y + o.h >= GROUND_Y - 75 : o.y <= CEIL_Y + 75;
            if (onMyPlane) {
              wantPress = true;
              this.cooldown = 0.24;
              break;
            }
          }
        }
      }
    } else {
      // CUBE / FENWICK & INVERTED
      const pcx = p.x + p.w * 0.5;
      const pcy = p.y + p.h * 0.5;

      // 1. Hit nearby Jump Orbs in mid-air
      for (const orb of orbs) {
        if (!orb.used && Math.hypot(pcx - orb.x, pcy - orb.y) < orb.r + 28) {
          wantPress = true;
          wantHold = true;
          break;
        }
      }

      // 2. Scan upcoming hazards on our vertical band (supports double-jump over tall blocks!)
      if (!wantPress && this.cooldown <= 0) {
        for (const o of obstacles) {
          if (o.destroyed) continue;
          if (o.kind === 'laser_gate' && !o.laserActive) continue;
          const dist = o.x - (p.x + p.w);
          if (dist > -6 && dist < lookAhead * 0.78) {
            const verticalOverlap = o.y < p.y + p.h - 4 && o.y + o.h > p.y + 4;
            if (verticalOverlap) {
              wantPress = true;
              wantHold = true;
              this.cooldown = p.onGround ? 0.16 : 0.22;
              break;
            }
          }
        }
      }

      // Keep holding jump while rising to achieve full arc over wide gaps/stairs
      if (!p.onGround && p.vy * p.gravityDir < -120) {
        wantHold = true;
      }
    }

    const justPressed = wantPress || (wantHold && !this.lastHeld);
    this.lastHeld = wantHold;
    return { held: wantHold, justPressed };
  }
}
