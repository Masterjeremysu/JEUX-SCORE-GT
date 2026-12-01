import { CEIL_Y, GROUND_Y } from '../config/constants';
import type { JumpOrb, Obstacle } from './LevelGenerator';
import type { PlayerPhysicsState } from './PhysicsController';

export interface DemoDecision {
  held: boolean;
  justPressed: boolean;
}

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
    const lookAhead = Math.max(150, speedPx * 0.34);
    let wantHold = false;
    let wantPress = false;

    if (p.mode === 'rocket' || p.mode === 'wave') {
      // Aim for corridor center
      let targetY = (CEIL_Y + GROUND_Y) * 0.5;
      let nearestX = Infinity;
      for (const o of obstacles) {
        if (o.destroyed || o.kind !== 'block') continue;
        if (o.x + o.w > p.x && o.x < p.x + lookAhead * 1.4 && o.x < nearestX) {
          nearestX = o.x;
        }
      }
      if (nearestX < Infinity) {
        let topLimit = CEIL_Y;
        let botLimit = GROUND_Y;
        for (const o of obstacles) {
          if (o.destroyed || o.kind !== 'block') continue;
          if (Math.abs(o.x - nearestX) < 30) {
            if (o.y <= CEIL_Y + 5) topLimit = Math.max(topLimit, o.y + o.h);
            else botLimit = Math.min(botLimit, o.y);
          }
        }
        targetY = (topLimit + botLimit) * 0.5;
      }
      const cy = p.y + p.h * 0.5;
      wantHold = cy > targetY + (p.mode === 'wave' ? 6 : 10);
    } else if (p.mode === 'ball' || p.mode === 'spider') {
      if (this.cooldown <= 0 && p.onGround) {
        for (const o of obstacles) {
          if (o.destroyed) continue;
          const dist = o.x - (p.x + p.w);
          if (dist > 15 && dist < lookAhead * 0.85) {
            const dangerOnFloor = p.gravityDir === 1 && o.y + o.h >= GROUND_Y - 60;
            const dangerOnCeil = p.gravityDir === -1 && o.y <= CEIL_Y + 60;
            if (dangerOnFloor || dangerOnCeil) {
              wantPress = true;
              this.cooldown = 0.28;
              break;
            }
          }
        }
      }
    } else {
      // Cube & Inverted
      const pcx = p.x + p.w * 0.5;
      const pcy = p.y + p.h * 0.5;
      for (const orb of orbs) {
        if (!orb.used && Math.hypot(pcx - orb.x, pcy - orb.y) < orb.r + 22) {
          wantPress = true;
          break;
        }
      }
      if (!wantPress && this.cooldown <= 0) {
        for (const o of obstacles) {
          if (o.destroyed) continue;
          const dist = o.x - (p.x + p.w);
          if (dist > 10 && dist < lookAhead * 0.72) {
            const samePlane =
              p.gravityDir === 1
                ? o.y + o.h > p.y + 8 && o.y < p.y + p.h + 12
                : o.y < p.y + p.h - 8 && o.y + o.h > p.y - 12;
            if (samePlane) {
              wantPress = true;
              wantHold = true;
              this.cooldown = 0.22;
              break;
            }
          }
        }
      }
    }

    const justPressed = wantPress || (wantHold && !this.lastHeld);
    this.lastHeld = wantHold;
    return { held: wantHold, justPressed };
  }
}
