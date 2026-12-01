import { CEIL_Y, GROUND_Y, type PlayMode } from '../config/constants';
import type { JumpOrb, Obstacle } from './LevelGenerator';

export interface PlayerPhysicsState {
  x: number;
  y: number;
  w: number;
  h: number;
  vy: number;
  mode: PlayMode;
  gravityDir: 1 | -1; // 1 = normal down, -1 = inverted up
  onGround: boolean;
  jumpsLeft: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  mini: boolean;
  rotation: number;
  scaleX: number;
  scaleY: number;
  hasShield: boolean;
  extraShields: number;
  invulnTimer: number;
  alive: boolean;
  spiderFlashTimer: number;
  spiderFromY: number;
  spiderToY: number;
  trail: Array<{ x: number; y: number }>;
  waveTrail: Array<{ x: number; y: number }>;
}

export interface PhysicsCallbacks {
  onJump?: (isDouble: boolean) => void;
  onFlip?: () => void;
  onSpiderTeleport?: (fromY: number, toY: number) => void;
  onOrb?: () => void;
  onLand?: () => void;
}

export function createPlayerState(x = 220, mode: PlayMode = 'cube'): PlayerPhysicsState {
  return {
    x,
    y: mode === 'inverted' ? CEIL_Y : GROUND_Y - 46,
    w: 50,
    h: 46,
    vy: 0,
    mode,
    gravityDir: mode === 'inverted' ? -1 : 1,
    onGround: true,
    jumpsLeft: 2,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    mini: false,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    hasShield: false,
    extraShields: 0,
    invulnTimer: 0,
    alive: true,
    spiderFlashTimer: 0,
    spiderFromY: 0,
    spiderToY: 0,
    trail: [],
    waveTrail: [],
  };
}

export class PhysicsController {
  private static readonly GRAVITY = 2350;
  private static readonly JUMP_VEL = 770;
  private static readonly DOUBLE_JUMP_VEL = 700;
  private static readonly COYOTE_MAX = 0.095;
  private static readonly BUFFER_MAX = 0.11;

  public static applyMode(p: PlayerPhysicsState, mode: PlayMode): void {
    p.mode = mode;
    if (mode === 'inverted') {
      p.gravityDir = -1;
    } else if (mode === 'cube' || mode === 'rocket' || mode === 'wave') {
      p.gravityDir = 1;
    }
    p.rotation = 0;
    p.scaleX = 1.24;
    p.scaleY = 0.78;
  }

  public static setMini(p: PlayerPhysicsState, mini: boolean): void {
    if (p.mini === mini) return;
    const oldBottom = p.y + p.h;
    p.mini = mini;
    p.w = mini ? 34 : 50;
    p.h = mini ? 32 : 46;
    if (p.gravityDir === 1) {
      p.y = Math.min(GROUND_Y - p.h, oldBottom - p.h);
    }
    p.scaleX = 1.25;
    p.scaleY = 0.78;
  }

  public static step(
    p: PlayerPhysicsState,
    dt: number,
    held: boolean,
    justPressed: boolean,
    obstacles: Obstacle[],
    orbs: JumpOrb[],
    speedPx: number,
    jetpackActive: boolean,
    cb: PhysicsCallbacks,
  ): void {
    if (!p.alive) return;

    // Smooth squash & stretch spring recovery
    p.scaleX += (1 - p.scaleX) * Math.min(1, dt * 14);
    p.scaleY += (1 - p.scaleY) * Math.min(1, dt * 14);
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.spiderFlashTimer > 0) p.spiderFlashTimer = Math.max(0, p.spiderFlashTimer - dt);

    // Coyote & Jump Buffer timers
    if (p.onGround) {
      p.coyoteTimer = PhysicsController.COYOTE_MAX;
      p.jumpsLeft = jetpackActive ? 4 : 2;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }

    if (justPressed) {
      p.jumpBufferTimer = PhysicsController.BUFFER_MAX;
    } else {
      p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    }

    // Check Mid-Air Orbs first
    if (justPressed || p.jumpBufferTimer > 0) {
      const pcx = p.x + p.w * 0.5;
      const pcy = p.y + p.h * 0.5;
      for (const orb of orbs) {
        if (orb.used) continue;
        const dx = pcx - orb.x;
        const dy = pcy - orb.y;
        const rr = orb.r + 30;
        if (dx * dx + dy * dy <= rr * rr) {
          orb.used = true;
          p.jumpBufferTimer = 0;
          if (orb.kind === 'blue') {
            p.gravityDir = p.gravityDir === 1 ? -1 : 1;
            p.vy = -p.gravityDir * 420;
          } else {
            p.vy = -p.gravityDir * PhysicsController.JUMP_VEL * 1.04;
          }
          p.onGround = false;
          p.scaleX = 0.78;
          p.scaleY = 1.28;
          cb.onOrb?.();
          break;
        }
      }
    }

    const wasOnGround = p.onGround;
    const prevY = p.y;
    const prevBottom = p.y + p.h;
    const prevTop = p.y;

    // Mode-specific physics
    if (p.mode === 'rocket') {
      const accel = held ? -1680 : 1480;
      p.vy = Math.max(-520, Math.min(520, p.vy + accel * dt));
      p.y += p.vy * dt;
      p.rotation = Math.max(-0.42, Math.min(0.42, p.vy / 900));
      p.onGround = false;
    } else if (p.mode === 'wave') {
      const waveSpeed = Math.max(360, speedPx * 0.78);
      p.vy = held ? -waveSpeed : waveSpeed;
      p.y += p.vy * dt;
      p.rotation = held ? -0.68 : 0.68;
      p.onGround = false;
      p.waveTrail.push({ x: p.x + p.w * 0.5, y: p.y + p.h * 0.5 });
      if (p.waveTrail.length > 44) p.waveTrail.shift();
    } else if (p.mode === 'ball') {
      // Flip-Gravity Ball + Air Brake when holding in mid-air
      if (p.jumpBufferTimer > 0 && (p.onGround || p.coyoteTimer > 0)) {
        p.gravityDir = p.gravityDir === 1 ? -1 : 1;
        p.vy = p.gravityDir * 240;
        p.onGround = false;
        p.coyoteTimer = 0;
        p.jumpBufferTimer = 0;
        p.scaleX = 1.3;
        p.scaleY = 0.72;
        cb.onFlip?.();
      }
      const airBrake = !p.onGround && held ? 0.62 : 1.0;
      p.vy += PhysicsController.GRAVITY * 0.92 * p.gravityDir * airBrake * dt;
      p.vy = Math.max(-920, Math.min(920, p.vy));
      p.y += p.vy * dt;
      p.rotation += p.gravityDir * dt * 11;
    } else if (p.mode === 'spider') {
      // Instant vertical teleport to ceiling / floor / platform!
      if (p.jumpBufferTimer > 0 && (p.onGround || p.coyoteTimer > 0)) {
        const fromY = p.y + p.h * 0.5;
        p.gravityDir = p.gravityDir === 1 ? -1 : 1;
        let targetY = p.gravityDir === -1 ? CEIL_Y : GROUND_Y - p.h;

        // Snap to any block directly above/below
        for (const o of obstacles) {
          if (o.destroyed || o.kind !== 'block') continue;
          if (p.x + p.w - 6 > o.x && p.x + 6 < o.x + o.w) {
            if (p.gravityDir === -1 && o.y + o.h <= p.y && o.y + o.h > targetY) {
              targetY = o.y + o.h;
            } else if (p.gravityDir === 1 && o.y >= p.y + p.h && o.y - p.h < targetY) {
              targetY = o.y - p.h;
            }
          }
        }

        p.y = targetY;
        p.vy = 0;
        p.onGround = true;
        p.coyoteTimer = 0;
        p.jumpBufferTimer = 0;
        p.spiderFromY = fromY;
        p.spiderToY = p.y + p.h * 0.5;
        p.spiderFlashTimer = 0.22;
        p.scaleX = 1.42;
        p.scaleY = 0.62;
        cb.onSpiderTeleport?.(fromY, p.spiderToY);
      } else {
        p.vy += PhysicsController.GRAVITY * p.gravityDir * dt;
        p.vy = Math.max(-980, Math.min(980, p.vy));
        p.y += p.vy * dt;
      }
      p.rotation = 0;
    } else {
      // CUBE / FENWICK & INVERTED modes
      const gDir = p.mode === 'inverted' ? -1 : p.gravityDir;
      p.gravityDir = gDir;

      if (p.jumpBufferTimer > 0) {
        if (p.onGround || p.coyoteTimer > 0) {
          p.vy = -gDir * PhysicsController.JUMP_VEL;
          p.onGround = false;
          p.coyoteTimer = 0;
          p.jumpBufferTimer = 0;
          p.jumpsLeft = Math.max(0, p.jumpsLeft - 1);
          p.scaleX = 0.78;
          p.scaleY = 1.28;
          cb.onJump?.(false);
        } else if (p.jumpsLeft > 0) {
          p.vy = -gDir * PhysicsController.DOUBLE_JUMP_VEL;
          p.jumpsLeft--;
          p.jumpBufferTimer = 0;
          p.scaleX = 0.8;
          p.scaleY = 1.24;
          cb.onJump?.(true);
        }
      }

      p.vy += PhysicsController.GRAVITY * gDir * dt;
      p.vy = Math.max(-1050, Math.min(1050, p.vy));
      p.y += p.vy * dt;

      if (!p.onGround) {
        p.rotation += gDir * dt * 6.4;
      } else {
        // Snap smoothly back to upright
        p.rotation *= Math.max(0, 1 - dt * 18);
      }
    }

    // Floor & Ceiling bounds
    p.onGround = false;
    if (p.y + p.h >= GROUND_Y) {
      p.y = GROUND_Y - p.h;
      if (p.gravityDir === 1 && p.vy >= 0) {
        p.vy = 0;
        p.onGround = true;
      } else if (p.mode === 'rocket' || p.mode === 'wave') {
        p.vy = 0;
      }
    }
    if (p.y <= CEIL_Y) {
      p.y = CEIL_Y;
      if (p.gravityDir === -1 && p.vy <= 0) {
        p.vy = 0;
        p.onGround = true;
      } else if (p.mode === 'rocket' || p.mode === 'wave') {
        p.vy = 0;
      }
    }

    // Rideable solid blocks (top or bottom landing)
    for (const o of obstacles) {
      if (o.destroyed || o.kind !== 'block') continue;
      if (p.x + p.w - 6 > o.x && p.x + 6 < o.x + o.w) {
        if (p.gravityDir === 1 && p.vy >= 0 && prevBottom <= o.y + 14 && p.y + p.h >= o.y) {
          p.y = o.y - p.h;
          p.vy = 0;
          p.onGround = true;
        } else if (p.gravityDir === -1 && p.vy <= 0 && prevTop >= o.y + o.h - 14 && p.y <= o.y + o.h) {
          p.y = o.y + o.h;
          p.vy = 0;
          p.onGround = true;
        }
      }
    }

    if (p.onGround && !wasOnGround && Math.abs(p.y - prevY) > 1) {
      p.scaleX = 1.24;
      p.scaleY = 0.78;
      cb.onLand?.();
    }

    // Shift wave trail horizontally with world speed
    const dx = speedPx * dt;
    for (let i = 0; i < p.waveTrail.length; i++) {
      p.waveTrail[i].x -= dx;
    }
    while (p.waveTrail.length > 0 && p.waveTrail[0].x < -40) {
      p.waveTrail.shift();
    }

    // Motion afterimage trail
    p.trail.push({ x: p.x + p.w * 0.5, y: p.y + p.h * 0.5 });
    for (let i = 0; i < p.trail.length - 1; i++) {
      p.trail[i].x -= dx;
    }
    if (p.trail.length > 14) p.trail.shift();
  }
}
