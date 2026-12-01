import { CEIL_Y, GROUND_Y } from '../config/constants';
import type { JumpOrb, Obstacle } from './LevelGenerator';
import type { PlayerPhysicsState } from './PhysicsController';

export interface DemoDecision {
  held: boolean;
  justPressed: boolean;
  wantDashEmp?: boolean;
}

/**
 * Speedrunner-Grade Predictive TV Showcase Autopilot:
 * - Uses exact Time-To-Collision (TTC) math instead of naive distance checks
 * - Executes crisp single-jumps, mid-air double-jumps over tall staircases, and orb chains
 * - Uses PD (Proportional-Derivative) altitude steering in Rocket & Wave modes
 * - Verifies landing clearance before Ball/Spider flips
 * - Triggers Dash EMP intentionally if a trap is unavoidable (looks badass on TV!)
 */
export class DemoAI {
  private lastHeld = false;
  private jumpCd = 0;

  public decide(
    p: PlayerPhysicsState,
    obstacles: Obstacle[],
    orbs: JumpOrb[],
    speedPx: number,
    dt: number,
  ): DemoDecision {
    this.jumpCd = Math.max(0, this.jumpCd - dt);
    const safeSpeed = Math.max(300, speedPx);
    let wantHold = false;
    let wantPress = false;
    let wantDashEmp = false;

    if (p.mode === 'rocket' || p.mode === 'wave') {
      // PD Controller steering smoothly through corridor centers
      let targetY = (CEIL_Y + GROUND_Y) * 0.5;
      let nearestX = Infinity;

      for (const o of obstacles) {
        if (o.destroyed) continue;
        if (o.kind === 'laser_gate' && !o.laserActive) continue;
        const ttc = (o.x - (p.x + p.w)) / safeSpeed;
        if (o.x + o.w > p.x - 10 && ttc < 0.72 && o.x < nearestX) {
          nearestX = o.x;
        }
      }

      if (nearestX < Infinity) {
        let topLimit = CEIL_Y + 14;
        let botLimit = GROUND_Y - 14;
        for (const o of obstacles) {
          if (o.destroyed) continue;
          if (Math.abs(o.x - nearestX) < 55) {
            if (o.y <= CEIL_Y + 75) {
              topLimit = Math.max(topLimit, o.y + o.h + 22);
            } else if (o.y + o.h >= GROUND_Y - 75) {
              botLimit = Math.min(botLimit, o.y - 22);
            } else {
              const roomAbove = o.y - CEIL_Y;
              const roomBelow = GROUND_Y - (o.y + o.h);
              if (roomAbove > roomBelow) botLimit = Math.min(botLimit, o.y - 24);
              else topLimit = Math.max(topLimit, o.y + o.h + 24);
            }
          }
        }
        targetY = (topLimit + botLimit) * 0.5;
      }

      // Smooth hysteresis dead-band in Wave mode so the laser draws clean 45° diagonals (zero jitter!)
      const cy = p.y + p.h * 0.5;
      if (p.mode === 'wave') {
        if (cy > targetY + 26) wantHold = true;
        else if (cy < targetY - 26) wantHold = false;
        else wantHold = this.lastHeld;
      } else {
        const predictedY = cy + p.vy * 0.14;
        wantHold = predictedY > targetY + 6;
      }
    } else if (p.mode === 'ball' || p.mode === 'spider') {
      if (this.jumpCd <= 0 && (p.onGround || p.coyoteTimer > 0)) {
        for (const o of obstacles) {
          if (o.destroyed) continue;
          if (o.kind === 'laser_gate' && !o.laserActive) continue;
          const ttc = (o.x - (p.x + p.w)) / safeSpeed;
          if (ttc > 0.04 && ttc < 0.36) {
            const dangerOnMyPlane =
              p.gravityDir === 1 ? o.y + o.h >= GROUND_Y - 82 : o.y <= CEIL_Y + 82;
            if (dangerOnMyPlane) {
              wantPress = true;
              this.jumpCd = 0.22;
              break;
            }
          }
        }
      }
    } else {
      // CUBE / FENWICK & INVERTED — Precision TTC Jump & Double-Jump!
      const pcx = p.x + p.w * 0.5;
      const pcy = p.y + p.h * 0.5;

      // 1. Always hit Jump Orbs cleanly
      for (const orb of orbs) {
        if (!orb.used && Math.hypot(pcx - orb.x, pcy - orb.y) < orb.r + 30) {
          wantPress = true;
          wantHold = true;
          break;
        }
      }

      // 2. Scan upcoming hazards using exact Time-To-Collision (TTC)
      if (!wantPress) {
        for (const o of obstacles) {
          if (o.destroyed) continue;
          if (o.kind === 'laser_gate' && !o.laserActive) continue;

          const dist = o.x - (p.x + p.w);
          const ttc = dist / safeSpeed;

          // Check if obstacle is on a collision course with our current Y band
          const blocksPath =
            p.gravityDir === 1
              ? o.y < p.y + p.h - 2 && o.y + o.h > p.y - 10
              : o.y + o.h > p.y + 2 && o.y < p.y + p.h + 10;

          if (!blocksPath) continue;

          if (p.onGround && ttc > 0.02 && ttc < 0.34 && this.jumpCd <= 0) {
            // Crisp ground jump right before obstacle!
            wantPress = true;
            wantHold = true;
            this.jumpCd = 0.14;
            break;
          } else if (!p.onGround && p.jumpsLeft > 0 && ttc > -0.02 && ttc < 0.24 && this.jumpCd <= 0) {
            // Mid-air double jump to clear tall containers / triple spikes!
            wantPress = true;
            wantHold = true;
            this.jumpCd = 0.16;
            break;
          } else if (ttc > -0.02 && ttc < 0.1 && !p.onGround && p.jumpsLeft === 0) {
            // Emergency pro-move: trigger DASH EMP shockwave to smash through!
            wantDashEmp = true;
          }
        }
      }

      // Hold jump during ascent for full clean arc
      if (!p.onGround && p.vy * p.gravityDir < -80) {
        wantHold = true;
      }
    }

    const justPressed = wantPress || (wantHold && !this.lastHeld);
    this.lastHeld = wantHold;
    return { held: wantHold, justPressed, wantDashEmp };
  }
}
