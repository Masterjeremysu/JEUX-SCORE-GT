import { CEIL_Y, GROUND_Y, type PlayMode } from '../config/constants';
import { CollisionEngine } from './CollisionEngine';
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
  scaleVelX: number;
  scaleVelY: number;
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
  onLethalObstacle?: (obstacle: Obstacle) => void;
}

export function createPlayerState(x = 220, mode: PlayMode = 'cube'): PlayerPhysicsState {
  return {
    x,
    y: mode === 'inverted' ? CEIL_Y : GROUND_Y - 52,
    w: 58,
    h: 52,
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
    scaleVelX: 0,
    scaleVelY: 0,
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

/**
 * Custom 120Hz Fixed-Timestep Physics Engine:
 * - Deterministic integration regardless of display refresh rate (60Hz / 120Hz / 144Hz)
 * - Spring-damped squash & stretch animation solver
 * - Integrated with CollisionEngine for swept platform landing & Spider raycast teleports
 */
export class PhysicsController {
  private static readonly FIXED_DT = 1 / 120;
  private static readonly GRAVITY = 2280;
  private static readonly JUMP_VEL = 765;
  private static readonly DOUBLE_JUMP_VEL = 695;
  private static readonly COYOTE_MAX = 0.125;
  private static readonly BUFFER_MAX = 0.135;

  public static applyMode(p: PlayerPhysicsState, mode: PlayMode): void {
    p.mode = mode;
    p.waveTrail.length = 0;
    if (mode === 'inverted') {
      p.gravityDir = -1;
    } else if (mode === 'cube' || mode === 'rocket' || mode === 'wave') {
      p.gravityDir = 1;
    }
    p.rotation = 0;
    p.scaleX = 1.28;
    p.scaleY = 0.74;
  }

  public static setMini(p: PlayerPhysicsState, mini: boolean): void {
    if (p.mini === mini) return;
    const oldBottom = p.y + p.h;
    p.mini = mini;
    p.w = mini ? 38 : 58;
    p.h = mini ? 34 : 52;
    if (p.gravityDir === 1) {
      p.y = Math.min(GROUND_Y - p.h, oldBottom - p.h);
    }
    p.scaleX = 1.28;
    p.scaleY = 0.76;
  }

  public static step(
    p: PlayerPhysicsState,
    frameDt: number,
    held: boolean,
    justPressed: boolean,
    obstacles: Obstacle[],
    orbs: JumpOrb[],
    speedPx: number,
    jetpackActive: boolean,
    cb: PhysicsCallbacks,
    gravityScale = 1.0,
  ): void {
    if (!p.alive) return;

    // Sub-step into fixed 120Hz ticks for rock-solid collisions & zero tunneling
    let remaining = Math.min(0.05, frameDt);
    let pressedLatch = justPressed;

    while (remaining > 0.0001 && p.alive) {
      const dt = Math.min(PhysicsController.FIXED_DT, remaining);
      remaining -= dt;
      PhysicsController.stepSubTick(p, dt, held, pressedLatch, obstacles, orbs, speedPx, jetpackActive, cb, gravityScale);
      pressedLatch = false;
    }

    // Update motion trails once per render frame
    const dx = speedPx * frameDt;
    for (let i = 0; i < p.waveTrail.length; i++) p.waveTrail[i].x -= dx;
    while (p.waveTrail.length > 0 && p.waveTrail[0].x < -40) p.waveTrail.shift();
    if (p.mode === 'wave') {
      p.waveTrail.push({ x: p.x + p.w * 0.5, y: p.y + p.h * 0.5 });
      if (p.waveTrail.length > 52) p.waveTrail.shift();
    }

    p.trail.push({ x: p.x + p.w * 0.5, y: p.y + p.h * 0.5 });
    for (let i = 0; i < p.trail.length - 1; i++) p.trail[i].x -= dx;
    if (p.trail.length > 16) p.trail.shift();
  }

  private static stepSubTick(
    p: PlayerPhysicsState,
    dt: number,
    held: boolean,
    justPressed: boolean,
    obstacles: Obstacle[],
    orbs: JumpOrb[],
    speedPx: number,
    jetpackActive: boolean,
    cb: PhysicsCallbacks,
    gravityScale = 1.0,
  ): void {
    // Spring-damped squash & stretch solver (juicy elastic feel!)
    const stiffness = 240;
    const damping = 18;
    p.scaleVelX += ((1 - p.scaleX) * stiffness - p.scaleVelX * damping) * dt;
    p.scaleVelY += ((1 - p.scaleY) * stiffness - p.scaleVelY * damping) * dt;
    p.scaleX += p.scaleVelX * dt;
    p.scaleY += p.scaleVelY * dt;

    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.spiderFlashTimer > 0) p.spiderFlashTimer = Math.max(0, p.spiderFlashTimer - dt);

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

    // Mid-air Jump Orbs
    if (justPressed || p.jumpBufferTimer > 0) {
      for (const orb of orbs) {
        if (CollisionEngine.testOrb(p, orb)) {
          orb.used = true;
          p.jumpBufferTimer = 0;
          if (orb.kind === 'blue') {
            p.gravityDir = p.gravityDir === 1 ? -1 : 1;
            p.vy = -p.gravityDir * 440;
          } else {
            p.vy = -p.gravityDir * PhysicsController.JUMP_VEL * 1.05;
          }
          p.onGround = false;
          p.scaleX = 0.74;
          p.scaleY = 1.32;
          cb.onOrb?.();
          break;
        }
      }
    }

    const wasOnGround = p.onGround;
    const prevTop = p.y;
    const prevBottom = p.y + p.h;

    if (p.mode === 'rocket') {
      // Aerodynamic vertical damping so Rocket feels surgical, not slippery!
      const accel = held ? -1520 : 1280;
      const reversing = (held && p.vy > 0) || (!held && p.vy < 0);
      if (reversing) p.vy *= Math.max(0, 1 - dt * 5.2);
      p.vy = Math.max(-430, Math.min(430, p.vy + accel * dt));
      p.y += p.vy * dt;
      p.rotation = Math.max(-0.36, Math.min(0.36, p.vy / 820));
      p.onGround = false;
    } else if (p.mode === 'wave') {
      // Smooth controlled 45° laser dart (never twitchy at high speeds)
      const waveSpeed = Math.min(410, Math.max(290, speedPx * 0.62));
      p.vy = held ? -waveSpeed : waveSpeed;
      p.y += p.vy * dt;
      const atBound = p.y <= CEIL_Y + 2 || p.y + p.h >= GROUND_Y - 2;
      p.rotation = atBound ? 0 : held ? -0.58 : 0.58;
      p.onGround = false;
    } else if (p.mode === 'ball') {
      if (p.jumpBufferTimer > 0 && (p.onGround || p.coyoteTimer > 0)) {
        p.gravityDir = p.gravityDir === 1 ? -1 : 1;
        p.vy = p.gravityDir * 290;
        p.onGround = false;
        p.coyoteTimer = 0;
        p.jumpBufferTimer = 0;
        p.scaleX = 1.3;
        p.scaleY = 0.72;
        cb.onFlip?.();
      }
      const airBrake = !p.onGround && held ? 0.55 : 1.0;
      p.vy += PhysicsController.GRAVITY * 0.9 * p.gravityDir * airBrake * dt;
      p.vy = Math.max(-880, Math.min(880, p.vy));
      p.y += p.vy * dt;
      p.rotation += p.gravityDir * dt * 11;
    } else if (p.mode === 'spider') {
      // Anti-double-tap guard (0.12s via spiderFlashTimer) + instant raycast teleport
      if (p.jumpBufferTimer > 0 && p.spiderFlashTimer <= 0.1 && (p.onGround || p.coyoteTimer > 0)) {
        const fromY = p.y + p.h * 0.5;
        p.gravityDir = p.gravityDir === 1 ? -1 : 1;
        p.y = CollisionEngine.raycastVerticalLanding(p, p.gravityDir, obstacles);
        p.vy = 0;
        p.onGround = true;
        p.coyoteTimer = 0;
        p.jumpBufferTimer = 0;
        p.spiderFromY = fromY;
        p.spiderToY = p.y + p.h * 0.5;
        p.spiderFlashTimer = 0.24;
        p.scaleX = 1.4;
        p.scaleY = 0.62;
        cb.onSpiderTeleport?.(fromY, p.spiderToY);
      } else {
        p.vy += PhysicsController.GRAVITY * p.gravityDir * dt;
        p.vy = Math.max(-940, Math.min(940, p.vy));
        p.y += p.vy * dt;
      }
      p.rotation = 0;
    } else {
      const gDir = p.mode === 'inverted' ? -1 : p.gravityDir;
      p.gravityDir = gDir;

      if (p.jumpBufferTimer > 0) {
        if (p.onGround || p.coyoteTimer > 0) {
          p.vy = -gDir * PhysicsController.JUMP_VEL;
          p.onGround = false;
          p.coyoteTimer = 0;
          p.jumpBufferTimer = 0;
          p.jumpsLeft = Math.max(0, p.jumpsLeft - 1);
          p.scaleX = 0.76;
          p.scaleY = 1.3;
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

      // Variable jump height: releasing jump early trims upward momentum for surgical micro-hops!
      const rising = p.vy * gDir < -180;
      const gravMul = (rising && !held ? 1.55 : 1.0) * gravityScale;

      p.vy += PhysicsController.GRAVITY * gDir * gravMul * dt;
      p.vy = Math.max(-1020, Math.min(1020, p.vy));
      p.y += p.vy * dt;

      if (!p.onGround) {
        // Realistic 3D forklift wheelie pitch (nose lifts on ascent, dips gently on landing — no goofy 360° flip!)
        const targetPitch = Math.max(-0.24, Math.min(0.18, (p.vy * gDir) / 2400));
        p.rotation += (targetPitch - p.rotation) * Math.min(1, dt * 14);
      } else {
        p.rotation *= Math.max(0, 1 - dt * 22);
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

    // Swept Collision Resolution via CollisionEngine
    for (let i = 0; i < obstacles.length; i++) {
      const hit = CollisionEngine.testObstacle(p, prevTop, prevBottom, obstacles[i]);
      if (!hit) continue;
      if (!hit.lethal && hit.landingY !== null) {
        p.y = hit.landingY;
        p.vy = 0;
        p.onGround = true;
      } else if (hit.lethal) {
        cb.onLethalObstacle?.(hit.obstacle);
        if (!p.alive) return;
      }
    }

    if (p.onGround && !wasOnGround && Math.abs(p.y - prevTop) > 0.5) {
      p.scaleX = 1.28;
      p.scaleY = 0.74;
      cb.onLand?.();
    }
  }
}
