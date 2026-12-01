import Phaser from 'phaser';
import { sfx } from '../audio/SoundFX';
import {
  CEIL_Y,
  DIFFICULTIES,
  GROUND_Y,
  LOGICAL_H,
  LOGICAL_W,
  MERCHANT_ITEMS,
  MYSTERY_CHOICES,
  type DifficultyId,
  type MerchantItem,
  type MysteryChoice,
  type PlayMode,
  type SkinId,
} from '../config/constants';
import { BIOME_META, BOSS_CONFIGS, LEVELS, type BiomeId, type BossId, type LevelDef } from '../config/levels';
import { CollisionEngine } from '../engine/CollisionEngine';
import { DemoAI } from '../engine/DemoAI';
import { InputManager } from '../engine/InputManager';
import {
  LevelGenerator,
  type Collectible,
  type JumpOrb,
  type JumpPad,
  type Obstacle,
  type Portal,
} from '../engine/LevelGenerator';
import { createPlayerState, PhysicsController, type PlayerPhysicsState } from '../engine/PhysicsController';
import { drawBiomeBackground } from '../rendering/biomes';
import {
  drawObstaclesAndProps,
  type ActiveBoss,
  type Particle,
  type Projectile,
} from '../rendering/BossRenderer';
import { exportCollectorRecordCard } from '../rendering/RecordCardGenerator';
import { drawChampionGhost, drawVehicle } from '../rendering/VehicleRenderer';
import { leaderboardService, type GhostSample } from '../services/leaderboardService';
import { profileService } from '../services/profileService';
import type { HudStateSnapshot } from './HudScene';

export interface GameLaunchConfig {
  levelIdx?: number;
  isEndless?: boolean;
  isPractice?: boolean;
  isBossRush?: boolean;
  isDemo?: boolean;
  isDuel?: boolean;
  duelWinsP1?: number;
  duelWinsP2?: number;
}

const MODE_LIST: PlayMode[] = ['cube', 'rocket', 'inverted', 'ball', 'wave', 'spider'];

const ILLUSTRATED_BIOMES: Partial<Record<BiomeId, string>> = {
  warehouse: 'bg_warehouse',
  transport: 'bg_transport',
  cea_wafer: 'bg_cea_wafer',
  defense: 'bg_defense',
  aero: 'bg_aero',
};

const BOSS_SPRITE_KEYS: Record<BossId, string> = {
  oht_arm: 'spr_boss_oht',
  mega_drone: 'spr_boss_drone',
  titan_25: 'spr_boss_titan',
};

const SKIN_TINTS: Record<SkinId, number> = {
  classic: 0xffffff,
  cyber: 0x67e8f9,
  gold: 0xfde047,
  tactical: 0xa3e635,
  chrome: 0xe2e8f0,
  diamond: 0xa5f3fc,
};

export class GameScene extends Phaser.Scene {
  // Native Phaser WebGL Layered Rendering
  private bgTileSprite!: Phaser.GameObjects.TileSprite;
  private fxCanvasTex!: Phaser.Textures.CanvasTexture;
  private ctx!: CanvasRenderingContext2D;
  private p1Sprite!: Phaser.GameObjects.Sprite;
  private p2Sprite!: Phaser.GameObjects.Sprite;
  private bossSprite!: Phaser.GameObjects.Sprite;
  private gpuParticles!: Phaser.GameObjects.Particles.ParticleEmitter;

  private inputMgr = new InputManager();
  private demoAI = new DemoAI();
  private generator!: LevelGenerator;

  private cfg: GameLaunchConfig = {};
  private levelIdx = 0;
  private level!: LevelDef;
  private diffId: DifficultyId = 'standard';

  private p1!: PlayerPhysicsState;
  private p2: PlayerPhysicsState | null = null;
  private duelWinsP1 = 0;
  private duelWinsP2 = 0;

  private obstacles: Obstacle[] = [];
  private pads: JumpPad[] = [];
  private orbs: JumpOrb[] = [];
  private portals: Portal[] = [];
  private collectibles: Collectible[] = [];
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];

  private boss: ActiveBoss | null = null;
  private bossRushStage = 0;
  private bossRushSec = 0;

  private scroll = 0;
  private timeSec = 0;
  private levelTime = 0;
  private nextSpawnX = 760;
  private score = 0;
  private ticketsRun = 0;
  private distanceM = 0;
  private lastEndurance500m = 0;

  private speedPortalMult = 1;
  private feverGauge = 0;
  private feverTimer = 0;
  private combo = 0;
  private styleScore = 0;
  private permScoreMult = 1;
  private bulldozerTimer = 0;
  private slowmoTimer = 0;
  private overdriveTimer = 0;
  private jetpackTimer = 0;
  private droneTimer = 0;
  private droneFireCd = 0;
  private magnetTimer = 0;
  private superParcels = 0;
  private hitstopTimer = 0;
  private tookHitThisLevel = false;
  private coinsCollectedRun: [boolean, boolean, boolean] = [false, false, false];

  private checkpoint: { y: number; mode: PlayMode; gravityDir: 1 | -1; levelTime: number } | null = null;
  private ghostSamples: GhostSample[] = [];
  private ghostRecordAcc = 0;

  private paused = false;
  private ended = false;
  private modalOpen = false;
  private autoRetryTimer = 0;

  constructor() {
    super({ key: 'GameScene' });
  }

  public init(data?: GameLaunchConfig): void {
    this.cfg = data || {};
    this.duelWinsP1 = data?.duelWinsP1 || 0;
    this.duelWinsP2 = data?.duelWinsP2 || 0;
  }

  public create(): void {
    // Layer 0: Native Phaser WebGL Seamless Parallax TileSprite for illustrated biomes
    this.bgTileSprite = this.add
      .tileSprite(LOGICAL_W * 0.5, (CEIL_Y + GROUND_Y) * 0.5, LOGICAL_W, GROUND_Y - CEIL_Y + 40, 'bg_warehouse')
      .setDepth(0)
      .setVisible(false);

    // Layer 1: High-speed Effects / Procedural Biome / Obstacles / Trails CanvasTexture
    const texKey = 'gt_game_fx_layer_v3';
    if (this.textures.exists(texKey)) {
      this.textures.remove(texKey);
    }
    this.fxCanvasTex = this.textures.createCanvas(texKey, LOGICAL_W, LOGICAL_H)!;
    this.ctx = this.fxCanvasTex.getContext();
    this.add.image(LOGICAL_W * 0.5, LOGICAL_H * 0.5, texKey).setDepth(1);

    // Layer 2: Native Phaser WebGL GPU Particle Emitter (additive glow!)
    this.gpuParticles = this.add
      .particles(0, 0, 'px_glow', {
        speed: { min: 90, max: 320 },
        scale: { start: 0.75, end: 0 },
        alpha: { start: 0.95, end: 0 },
        lifespan: { min: 260, max: 520 },
        blendMode: 'ADD',
        emitting: false,
      })
      .setDepth(4);

    // Layer 3: Native Phaser WebGL Hero Sprites (P1 & P2) with crisp RGBA art
    this.p1Sprite = this.add.sprite(220, GROUND_Y - 30, 'spr_fenwick').setDepth(5);
    this.p2Sprite = this.add.sprite(150, GROUND_Y - 30, 'spr_fenwick').setDepth(5).setVisible(false);

    // Layer 3: Native Phaser WebGL Boss Sprite
    this.bossSprite = this.add.sprite(LOGICAL_W + 200, 250, 'spr_boss_oht').setDepth(6).setVisible(false);

    this.inputMgr.attach(this.game.canvas);
    this.inputMgr.setDuelMode(Boolean(this.cfg.isDuel));

    this.scene.launch('HudScene');

    const profile = profileService.getProfile();
    this.diffId = profile.diffId || 'standard';
    this.score = 0;
    this.ticketsRun = 0;
    this.distanceM = 0;
    this.lastEndurance500m = 0;
    this.permScoreMult = 1;
    this.bossRushStage = 0;
    this.bossRushSec = 0;
    this.ghostSamples = [];
    this.ghostRecordAcc = 0;
    this.ended = false;
    this.paused = false;
    this.modalOpen = false;

    const startIdx = this.cfg.isBossRush
      ? 7
      : Math.max(0, Math.min(LEVELS.length - 1, this.cfg.levelIdx ?? profile.lastLevelIdx ?? 0));
    this.startLevel(startIdx, false);

    this.events.once('shutdown', () => {
      sfx.stopMusic();
      this.inputMgr.detach();
      this.hideDomOverlay();
      this.scene.stop('HudScene');
    });
  }

  private startLevel(idx: number, keepScore: boolean): void {
    this.levelIdx = Math.max(0, Math.min(LEVELS.length - 1, idx));
    this.level = LEVELS[this.levelIdx];
    this.levelTime = 0;
    this.nextSpawnX = 760;
    this.speedPortalMult = 1;
    this.tookHitThisLevel = false;
    this.coinsCollectedRun = [false, false, false];
    this.checkpoint = null;

    // Configure illustrated TileSprite if this biome has an HD art asset
    const bgKey = ILLUSTRATED_BIOMES[this.level.biome];
    if (bgKey && this.textures.exists(bgKey)) {
      this.bgTileSprite.setTexture(bgKey).setVisible(true);
    } else {
      this.bgTileSprite.setVisible(false);
    }

    if (!keepScore) {
      this.score = 0;
      this.ticketsRun = 0;
      this.feverGauge = 0;
      this.feverTimer = 0;
      this.combo = 0;
      this.styleScore = 0;
    }

    this.obstacles = [];
    this.pads = [];
    this.orbs = [];
    this.portals = [];
    this.collectibles = [];
    this.projectiles = [];
    this.particles = [];

    const seed = profileService.getSettings().deterministic
      ? (this.level.num * 2654435761) >>> 0
      : (Date.now() ^ (this.level.num * 9973)) >>> 0;
    this.generator = new LevelGenerator(seed, this.level.mode);

    this.p1 = createPlayerState(220, this.level.mode);
    const diff = DIFFICULTIES[this.diffId];
    if (diff.startShield || profileService.getUpgradeLevel('armor') >= 3) {
      this.p1.hasShield = true;
    }

    if (this.cfg.isDuel) {
      this.p2 = createPlayerState(150, this.level.mode);
      this.p2.hasShield = diff.startShield;
      this.p2Sprite.setVisible(true);
    } else {
      this.p2 = null;
      this.p2Sprite.setVisible(false);
    }

    // Boss Setup with Dramatic Phaser Entrance Tween!
    if (this.level.boss) {
      const bcfg = BOSS_CONFIGS[this.level.boss];
      const maxHp = Math.max(3, bcfg.baseHp + diff.bossHpBonus);
      this.boss = {
        cfg: bcfg,
        x: LOGICAL_W + 180,
        y: (CEIL_Y + GROUND_Y) * 0.5,
        hp: maxHp,
        maxHp,
        hitFlash: 0,
        fireTimer: 2.0,
        telegraphTimer: 0,
        shieldActive: bcfg.shield,
      };
      this.bossSprite
        .setTexture(BOSS_SPRITE_KEYS[this.level.boss])
        .setVisible(true)
        .setPosition(LOGICAL_W + 180, this.boss.y)
        .setScale(0.56);
      this.tweens.add({
        targets: this.boss,
        x: LOGICAL_W - 165,
        duration: 850,
        ease: 'Back.Out',
      });
      this.shakeCamera(0.008, 300);
    } else {
      this.boss = null;
      this.bossSprite.setVisible(false);
    }

    if (this.level.biome === 'cea_wafer' && !this.cfg.isDemo && !this.cfg.isPractice) {
      profileService.unlockTrophy('iso4');
    }

    if (!this.cfg.isDemo && !this.cfg.isPractice) {
      const pr = profileService.getLevelProgress(this.level.num);
      pr.attempts++;
      profileService.getProfile().pilotStats.attempts++;
      profileService.getProfile().lastLevelIdx = this.levelIdx;
      profileService.save();
    }

    sfx.startMusic(this.level.biome, Boolean(this.boss));
  }

  public update(_time: number, deltaMs: number): void {
    const dt = Math.min(0.05, deltaMs / 1000);
    const inp = this.inputMgr.poll();

    if (this.cfg.isDemo && (inp.p1.justPressed || inp.pauseJustPressed)) {
      this.scene.start('MenuScene');
      return;
    }

    if (inp.pauseJustPressed && !this.ended && !this.modalOpen) {
      this.paused = !this.paused;
      if (this.paused) this.showPauseOverlay();
      else this.hideDomOverlay();
    }

    if (inp.retryJustPressed && !this.modalOpen) {
      this.hideDomOverlay();
      this.ended = false;
      this.paused = false;
      this.startLevel(this.levelIdx, false);
      return;
    }

    if (this.ended) {
      if (this.autoRetryTimer > 0) {
        this.autoRetryTimer -= dt;
        if (this.autoRetryTimer <= 0) {
          this.hideDomOverlay();
          this.ended = false;
          this.startLevel(this.levelIdx, false);
        }
      }
      this.renderFrame();
      return;
    }

    if (this.paused || this.modalOpen) {
      this.renderFrame();
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.renderFrame();
      return;
    }

    if (this.cfg.isPractice && inp.checkpointJustPressed) {
      this.checkpoint = {
        y: this.p1.y,
        mode: this.p1.mode,
        gravityDir: this.p1.gravityDir,
        levelTime: this.levelTime,
      };
      this.emitGpuBurst(this.p1.x + 25, this.p1.y + 20, 16, 0x4ade80);
      sfx.playClick();
    }

    this.timeSec += dt;
    this.levelTime += dt;
    if (this.cfg.isBossRush) this.bossRushSec += dt;

    if (this.feverTimer > 0) {
      this.feverTimer = Math.max(0, this.feverTimer - dt);
      if (this.feverTimer === 0) sfx.setFever(false);
    }
    if (this.bulldozerTimer > 0) this.bulldozerTimer = Math.max(0, this.bulldozerTimer - dt);
    if (this.slowmoTimer > 0) this.slowmoTimer = Math.max(0, this.slowmoTimer - dt);
    if (this.overdriveTimer > 0) this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
    if (this.jetpackTimer > 0) this.jetpackTimer = Math.max(0, this.jetpackTimer - dt);
    if (this.droneTimer > 0) this.droneTimer = Math.max(0, this.droneTimer - dt);
    if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);

    const diff = DIFFICULTIES[this.diffId];
    const slowMul = this.slowmoTimer > 0 ? 0.75 : 1.0;
    const feverSpeedMul = this.feverTimer > 0 ? 1.08 : 1.0;
    const speedPx = this.level.speed * diff.speedMult * this.speedPortalMult * slowMul * feverSpeedMul;
    const dx = speedPx * dt;
    this.scroll += dx;

    // Seamless parallax scrolling on WebGL TileSprite
    if (this.bgTileSprite.visible) {
      this.bgTileSprite.tilePositionX += dx * 0.34;
    }

    // Distance & 500m Endurance Bonus
    const metersDelta = dx / 18;
    this.distanceM += metersDelta;
    if (!this.cfg.isDemo && !this.cfg.isPractice) {
      const milestone500 = Math.floor(this.distanceM / 500);
      if (milestone500 > this.lastEndurance500m) {
        this.lastEndurance500m = milestone500;
        this.score += 250;
        this.ticketsRun += 2;
        profileService.addTickets(2);
        sfx.playBadge();
        this.emitGpuBurst(this.p1.x + 25, this.p1.y, 26, 0xf5ca4c);
      }
    }

    const upgScoreMul = 1 + profileService.getUpgradeLevel('score') * 0.05;
    const feverMul = this.feverTimer > 0 ? 3 : 1;
    const overMul = this.overdriveTimer > 0 ? 2 : 1;
    this.score += dt * 42 * diff.scoreMult * upgScoreMul * this.permScoreMult * feverMul * overMul;

    const progressPct = this.boss
      ? ((this.boss.maxHp - this.boss.hp) / this.boss.maxHp) * 100
      : this.cfg.isEndless
        ? (this.levelTime * 4) % 100
        : Math.min(100, (this.levelTime / this.level.dur) * 100);

    // Spawn chunks ahead
    this.nextSpawnX -= dx;
    while (this.nextSpawnX < LOGICAL_W + 320) {
      const chunk = this.generator.spawnChunk(
        this.nextSpawnX,
        this.level,
        diff.gapMult,
        diff.corridorBonus,
        progressPct,
        Boolean(this.boss),
      );
      this.obstacles.push(...chunk.obstacles);
      this.pads.push(...chunk.pads);
      this.orbs.push(...chunk.orbs);
      this.portals.push(...chunk.portals);
      this.collectibles.push(...chunk.collectibles);
      this.nextSpawnX = chunk.nextX;
    }

    for (const o of this.obstacles) o.x -= dx;
    for (const pd of this.pads) pd.x -= dx;
    for (const orb of this.orbs) orb.x -= dx;
    for (const pt of this.portals) pt.x -= dx;
    for (const c of this.collectibles) c.x -= dx;

    this.obstacles = this.obstacles.filter((o) => o.x + o.w > -120 && !o.destroyed);
    this.pads = this.pads.filter((pd) => pd.x + pd.w > -80);
    this.orbs = this.orbs.filter((orb) => orb.x > -80);
    this.portals = this.portals.filter((pt) => pt.x > -80);
    this.collectibles = this.collectibles.filter((c) => c.x > -80 && !c.collected);

    // Step Custom 120Hz Physics + Collision Engine for P1
    const p1Ctrl = this.cfg.isDemo
      ? this.demoAI.decide(this.p1, this.obstacles, this.orbs, speedPx, dt)
      : inp.p1;

    PhysicsController.step(
      this.p1,
      dt,
      p1Ctrl.held,
      p1Ctrl.justPressed,
      this.obstacles,
      this.orbs,
      speedPx,
      this.jetpackTimer > 0,
      {
        onJump: (isDouble) => {
          sfx.playJump(isDouble);
          this.emitGpuBurst(this.p1.x + 14, this.p1.y + this.p1.h, 9, 0xf5ca4c);
        },
        onFlip: () => {
          sfx.playFlip();
          this.emitGpuBurst(this.p1.x + 28, this.p1.y + 26, 12, 0x22d3ee);
        },
        onSpiderTeleport: (fromY, toY) => {
          sfx.playSpiderTeleport();
          this.shakeCamera(0.005, 90);
          this.emitGpuBurst(this.p1.x + 28, fromY, 12, 0xe879f9);
          this.emitGpuBurst(this.p1.x + 28, toY, 16, 0x22d3ee);
        },
        onOrb: () => {
          sfx.playOrb();
          this.addFever(8);
          this.emitGpuBurst(this.p1.x + 28, this.p1.y + 26, 14, 0xfacc15);
        },
        onLand: () => {
          this.emitGpuBurst(this.p1.x + 20, this.p1.y + this.p1.h, 6, 0xe2e8f0);
        },
        onLethalObstacle: (o) => {
          if (this.bulldozerTimer > 0) {
            o.destroyed = true;
            this.score += 25;
            this.hitstopTimer = 0.03;
            this.shakeCamera(0.006, 90);
            sfx.playBossHit();
            this.emitGpuBurst(o.x + o.w * 0.5, o.y + o.h * 0.5, 18, 0xe879f9);
            return;
          }
          this.handlePlayerHit(this.p1, false);
        },
      },
    );

    if (this.p2 && this.p2.alive) {
      PhysicsController.step(
        this.p2,
        dt,
        inp.p2.held,
        inp.p2.justPressed,
        this.obstacles,
        this.orbs,
        speedPx,
        false,
        {
          onJump: (d) => sfx.playJump(d),
          onFlip: () => sfx.playFlip(),
          onSpiderTeleport: () => sfx.playSpiderTeleport(),
          onOrb: () => sfx.playOrb(),
          onLethalObstacle: () => this.handlePlayerHit(this.p2!, true),
        },
      );
    }

    // Record Ghost sample
    this.ghostRecordAcc += dt;
    if (this.ghostRecordAcc >= 0.05 && this.ghostSamples.length < 2400) {
      this.ghostRecordAcc = 0;
      this.ghostSamples.push({
        t: this.timeSec,
        y: this.p1.y + this.p1.h * 0.5,
        m: Math.max(0, MODE_LIST.indexOf(this.p1.mode)),
      });
    }

    // Magnet & Drone Escort
    const magnetRange =
      (this.magnetTimer > 0 ? 280 : 0) +
      (this.droneTimer > 0 ? 260 : 0) +
      profileService.getUpgradeLevel('magnet') * 80;
    if (magnetRange > 0) {
      const pcx = this.p1.x + this.p1.w * 0.5;
      const pcy = this.p1.y + this.p1.h * 0.5;
      for (const c of this.collectibles) {
        if (c.collected || c.kind !== 'ticket') continue;
        const ddx = pcx - c.x;
        const ddy = pcy - c.y;
        const dist = Math.hypot(ddx, ddy);
        if (dist < magnetRange && dist > 1) {
          c.x += (ddx / dist) * 540 * dt;
          c.y += (ddy / dist) * 540 * dt;
        }
      }
    }

    if (this.droneTimer > 0 && this.boss) {
      this.droneFireCd -= dt;
      if (this.droneFireCd <= 0) {
        this.droneFireCd = 0.85;
        this.projectiles.push({
          x: this.p1.x + 80,
          y: this.p1.y - 16,
          vx: 820,
          vy: (this.boss.y - (this.p1.y - 16)) * 1.4,
          r: 10,
          fromPlayer: true,
        });
      }
    }

    this.handleWorldTriggers(this.p1, false);
    if (this.p2 && this.p2.alive) {
      this.handleWorldTriggers(this.p2, true);
    }

    if (this.boss) {
      this.updateBoss(dt, diff.bossCadence);
    }

    // Update Projectiles
    for (const pr of this.projectiles) {
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (pr.fromPlayer && this.boss) {
        if (Math.hypot(pr.x - this.boss.x, pr.y - this.boss.y) < 74) {
          pr.x = 99999;
          this.damageBoss(pr.superParcel ? 2 : 1);
        }
      } else if (!pr.fromPlayer) {
        const pcx = this.p1.x + this.p1.w * 0.5;
        const pcy = this.p1.y + this.p1.h * 0.5;
        if (Math.hypot(pr.x - pcx, pr.y - pcy) < pr.r + 20) {
          pr.x = -999;
          this.handlePlayerHit(this.p1, false);
        }
      }
    }
    this.projectiles = this.projectiles.filter((pr) => pr.x > -60 && pr.x < LOGICAL_W + 60);

    for (const pt of this.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 420 * dt;
      pt.life -= dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);

    if (!this.boss && !this.cfg.isEndless && this.levelTime >= this.level.dur) {
      this.onLevelCleared();
    }

    // Emit HUD snapshot
    const hud = this.scene.get('HudScene');
    if (hud) {
      const styleRank =
        this.styleScore >= 95
          ? 'SS'
          : this.styleScore >= 65
            ? 'S'
            : this.styleScore >= 40
              ? 'A'
              : this.styleScore >= 18
                ? 'B'
                : 'C';
      if (styleRank === 'SS' && !this.cfg.isDemo && !this.cfg.isPractice) {
        profileService.unlockTrophy('styleSS');
      }
      const snap: HudStateSnapshot = {
        score: this.score,
        levelNum: this.level.num,
        levelName: this.level.name,
        mode: this.p1.mode,
        progressPct,
        ticketsRun: this.ticketsRun,
        feverPct: this.feverTimer > 0 ? (this.feverTimer / 8) * 100 : this.feverGauge,
        feverActive: this.feverTimer > 0,
        styleRank,
        combo: this.combo,
        isDuel: Boolean(this.cfg.isDuel),
        duelWinsP1: this.duelWinsP1,
        duelWinsP2: this.duelWinsP2,
        isBoss: Boolean(this.boss),
        bossName: this.boss?.cfg.name || '',
        isPractice: Boolean(this.cfg.isPractice),
        isDemo: Boolean(this.cfg.isDemo),
        isEndless: Boolean(this.cfg.isEndless),
        isBossRush: Boolean(this.cfg.isBossRush),
        bossRushSec: this.bossRushSec,
        distanceM: this.distanceM,
        fps: this.game.loop.actualFps,
      };
      hud.events.emit('hud:update', snap);
    }

    this.renderFrame();
  }

  private handleWorldTriggers(p: PlayerPhysicsState, isP2: boolean): void {
    // Jump Pads
    for (const pd of this.pads) {
      if (CollisionEngine.testPad(p, pd)) {
        pd.used = true;
        p.vy = pd.inverted ? 940 : -940;
        p.onGround = false;
        p.scaleX = 0.72;
        p.scaleY = 1.35;
        sfx.playPad();
        this.emitGpuBurst(pd.x + pd.w * 0.5, pd.y, 16, 0xfacc15);
      }
    }

    // Portals
    for (const pt of this.portals) {
      if (CollisionEngine.testPortal(p, pt)) {
        pt.used = true;
        sfx.playPortal();
        this.emitGpuBurst(pt.x, p.y + p.h * 0.5, 20, 0x22d3ee);
        if (pt.kind === 'speed_1') this.speedPortalMult = 1.0;
        else if (pt.kind === 'speed_2') this.speedPortalMult = 1.18;
        else if (pt.kind === 'speed_3') this.speedPortalMult = 1.32;
        else if (pt.kind === 'mini_on') PhysicsController.setMini(p, true);
        else if (pt.kind === 'mini_off') PhysicsController.setMini(p, false);
        else {
          PhysicsController.applyMode(p, pt.kind);
          if (!isP2) this.generator.setMode(pt.kind);
        }
      }
    }

    // Collectibles & Near-Miss (P1)
    if (!isP2) {
      const pcx = p.x + p.w * 0.5;
      const pcy = p.y + p.h * 0.5;
      for (const c of this.collectibles) {
        if (c.collected) continue;
        if (Math.hypot(pcx - c.x, pcy - c.y) < c.r + 26) {
          c.collected = true;
          if (c.kind === 'ticket') {
            const gain = this.overdriveTimer > 0 ? 2 : 1;
            this.ticketsRun += gain;
            this.score += 35 * gain;
            this.addFever(12);
            this.styleScore += 6;
            sfx.playTicket();
            if (!this.cfg.isDemo && !this.cfg.isPractice) {
              profileService.addTickets(gain);
              profileService.progressMission('tickets', gain);
            }
            this.emitGpuBurst(c.x, c.y, 12, 0xf5ca4c);
          } else if (c.kind === 'coin') {
            const idx = c.coinIdx ?? 0;
            this.coinsCollectedRun[idx] = true;
            this.score += 180;
            this.addFever(22);
            this.styleScore += 15;
            sfx.playSecretCoin();
            this.emitGpuBurst(c.x, c.y, 24, 0xfef08a);
          } else if (c.kind === 'shield') {
            p.hasShield = true;
            sfx.playOrb();
            this.emitGpuBurst(c.x, c.y, 16, 0x38bdf8);
          } else if (c.kind === 'scanner') {
            sfx.playScannerBeep();
            this.score += 120;
            this.addFever(15);
            this.styleScore += 10;
            this.emitGpuBurst(c.x, c.y, 18, 0xef4444);
          } else if (c.kind === 'parcel') {
            sfx.playJump(true);
            const isSuper = this.superParcels > 0;
            if (isSuper) this.superParcels--;
            this.projectiles.push({
              x: p.x + p.w,
              y: p.y + p.h * 0.5,
              vx: 780,
              vy: this.boss ? (this.boss.y - (p.y + p.h * 0.5)) * 1.15 : 0,
              r: 14,
              fromPlayer: true,
              superParcel: isSuper,
            });
          } else if (c.kind === 'crate' && !this.cfg.isDemo && !this.cfg.isDuel) {
            sfx.playBadge();
            this.openMysteryCrateModal();
          } else if (c.kind === 'merchant' && !this.cfg.isDemo && !this.cfg.isDuel) {
            sfx.playClick();
            this.openMerchantModal();
          }
        }
      }

      // Near-miss sensor
      for (const o of this.obstacles) {
        if (!o.destroyed && !o.nearMissed && o.x + o.w < p.x && Math.abs(o.y - p.y) < 95) {
          o.nearMissed = true;
          this.combo++;
          this.score += 25;
          this.styleScore += 8;
          this.addFever(9);
          sfx.playNearMiss();
          if (!this.cfg.isDemo && !this.cfg.isPractice) {
            profileService.progressMission('nearmiss', 1);
            const st = profileService.getProfile().pilotStats;
            st.nearMisses++;
            if (st.nearMisses >= 15) profileService.unlockTrophy('nearmiss');
          }
        }
      }
    }
  }

  private handlePlayerHit(p: PlayerPhysicsState, isP2: boolean): void {
    if (p.invulnTimer > 0) return;

    if (p.hasShield) {
      p.hasShield = false;
      if (p.extraShields > 0) {
        p.extraShields--;
        p.hasShield = true;
      }
      p.invulnTimer = 1.1 + profileService.getUpgradeLevel('armor') * 0.3;
      this.tookHitThisLevel = true;
      this.hitstopTimer = 0.045;
      this.shakeCamera(0.012, 160);
      sfx.playShieldBreak();
      this.inputMgr.rumble(isP2 ? 1 : 0, 140, 0.7, 0.4);
      this.emitGpuBurst(p.x + p.w * 0.5, p.y + p.h * 0.5, 26, 0x38bdf8);
      return;
    }

    if (this.cfg.isPractice && this.checkpoint && !isP2) {
      p.y = this.checkpoint.y;
      p.vy = 0;
      p.mode = this.checkpoint.mode;
      p.gravityDir = this.checkpoint.gravityDir;
      p.invulnTimer = 1.2;
      this.obstacles = this.obstacles.filter((o) => o.x > p.x + 280);
      sfx.playShieldBreak();
      this.emitGpuBurst(p.x + 25, p.y + 25, 20, 0x4ade80);
      return;
    }

    p.alive = false;
    this.hitstopTimer = 0.055;
    this.shakeCamera(0.018, 220);
    sfx.playCrash();
    this.inputMgr.rumble(isP2 ? 1 : 0, 220, 0.9, 0.6);
    this.emitGpuBurst(p.x + p.w * 0.5, p.y + p.h * 0.5, 40, 0xef4444);

    if (this.cfg.isDemo) {
      this.startLevel(this.levelIdx, false);
      return;
    }

    if (this.cfg.isDuel) {
      if (isP2) this.duelWinsP1++;
      else this.duelWinsP2++;
      this.ended = true;
      this.showDuelOverOverlay(isP2 ? 'J1' : 'J2');
      return;
    }

    this.onGameOver();
  }

  private updateBoss(dt: number, cadence: number): void {
    const b = this.boss!;
    b.y = (CEIL_Y + GROUND_Y) * 0.5 + Math.sin(this.timeSec * b.cfg.osc) * 112;
    if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);

    b.fireTimer -= dt;
    if (b.fireTimer <= 0.45 && b.telegraphTimer <= 0) b.telegraphTimer = 0.45;
    if (b.telegraphTimer > 0) b.telegraphTimer = Math.max(0, b.telegraphTimer - dt);

    if (b.fireTimer <= 0) {
      b.fireTimer = 1.85 * cadence;
      this.projectiles.push({
        x: b.x - 68,
        y: b.y,
        vx: -550,
        vy: 0,
        r: 14,
        fromPlayer: false,
      });
    }
  }

  private damageBoss(dmg: number): void {
    if (!this.boss) return;
    if (this.boss.shieldActive) {
      this.boss.shieldActive = false;
      this.boss.hitFlash = 0.16;
      sfx.playShieldBreak();
      this.emitGpuBurst(this.boss.x - 40, this.boss.y, 24, 0x38bdf8);
      return;
    }
    this.boss.hp = Math.max(0, this.boss.hp - dmg);
    this.boss.hitFlash = 0.18;
    this.hitstopTimer = 0.04;
    this.shakeCamera(0.01, 140);
    sfx.playBossHit();
    this.emitGpuBurst(this.boss.x - 25, this.boss.y, 24, 0xf5ca4c);

    // Boss recoil squash animation
    this.tweens.add({
      targets: this.bossSprite,
      scaleX: 0.48,
      scaleY: 0.64,
      duration: 90,
      yoyo: true,
      ease: 'Quad.Out',
    });

    if (this.boss.hp <= 0) {
      this.score += this.boss.cfg.bonusPts;
      this.hitstopTimer = 0.09;
      this.shakeCamera(0.025, 360);
      this.cameras.main.flash(260, 255, 230, 140);
      sfx.playBossDefeat();
      this.emitGpuBurst(this.boss.x, this.boss.y, 65, 0xf5ca4c);
      if (!this.cfg.isDemo && !this.cfg.isPractice) {
        profileService.getProfile().pilotStats.bossesDefeated++;
        profileService.unlockTrophy('boss');
      }
      this.boss = null;
      this.bossSprite.setVisible(false);
      this.onLevelCleared();
    }
  }

  private onLevelCleared(): void {
    const diff = DIFFICULTIES[this.diffId];
    sfx.playLevelClear();

    if (!this.cfg.isDemo && !this.cfg.isPractice) {
      profileService.recordLevelProgress(this.level.num, 100, this.coinsCollectedRun);
      profileService.addDistanceMeters(this.distanceM);
      profileService.addXp(140 + this.level.num * 18);
      if (diff.ticketBonus > 0) profileService.addTickets(diff.ticketBonus);

      if (this.level.num === 1) profileService.unlockTrophy('firstlv');
      if (!this.tookHitThisLevel && !this.checkpoint) profileService.unlockTrophy('nohit');
    }

    if (this.cfg.isBossRush) {
      const stages = [7, 15, 22];
      this.bossRushStage++;
      if (this.bossRushStage < stages.length) {
        this.startLevel(stages[this.bossRushStage], true);
        return;
      }
      const p = profileService.getProfile();
      if (p.bestBossRushSec === 0 || this.bossRushSec < p.bestBossRushSec) {
        p.bestBossRushSec = this.bossRushSec;
        profileService.save();
      }
      if (this.bossRushSec <= 60) profileService.unlockTrophy('boss60');
      this.ended = true;
      this.showVictoryOverlay(`⚔ BOSS RUSH TERMINÉ EN ${this.bossRushSec.toFixed(1)}s !`);
      return;
    }

    if (this.level.isGrail) {
      if (!this.cfg.isDemo && !this.cfg.isPractice) {
        profileService.addTickets(15);
        profileService.unlockSkinFree('diamond');
        profileService.unlockTrophy('grail25');
      }
      this.ended = true;
      this.showVictoryOverlay('🏆 LE GRAAL 25 ANS GT CONQUIS ! (+15 ★ & Skin 💎 Diamant offert !)');
      return;
    }

    if (this.levelIdx + 1 < LEVELS.length) {
      this.startLevel(this.levelIdx + 1, true);
    }
  }

  private onGameOver(): void {
    this.ended = true;
    const pct = this.boss
      ? ((this.boss.maxHp - this.boss.hp) / this.boss.maxHp) * 100
      : Math.min(99, (this.levelTime / this.level.dur) * 100);

    if (!this.cfg.isDemo && !this.cfg.isPractice) {
      profileService.recordLevelProgress(this.level.num, pct, this.coinsCollectedRun);
      profileService.addDistanceMeters(this.distanceM);
      profileService.addXp(Math.floor(this.score * 0.08));
    }

    if (profileService.getSettings().autoRetry && !leaderboardService.qualifiesForDailyTop5(this.score)) {
      this.autoRetryTimer = 0.6;
      return;
    }

    this.showGameOverOverlay();
  }

  private addFever(amount: number): void {
    if (this.feverTimer > 0) return;
    this.feverGauge = Math.min(100, this.feverGauge + amount);
    if (this.feverGauge >= 100) {
      this.feverGauge = 0;
      this.feverTimer = 8 + profileService.getUpgradeLevel('fever') * 1.5;
      sfx.setFever(true);
      sfx.playFever();
      this.shakeCamera(0.01, 180);
      this.cameras.main.flash(180, 245, 202, 76);
      this.emitGpuBurst(this.p1.x + 25, this.p1.y + 20, 36, 0xf5ca4c);
      if (!this.cfg.isDemo && !this.cfg.isPractice) {
        profileService.progressMission('fever', 1);
        const st = profileService.getProfile().pilotStats;
        st.fevers++;
        if (st.fevers >= 5) profileService.unlockTrophy('fever5');
      }
    }
  }

  private shakeCamera(intensity: number, durationMs: number): void {
    if (!profileService.getSettings().shake) return;
    this.cameras.main.shake(durationMs, intensity);
  }

  private emitGpuBurst(x: number, y: number, count: number, tint: number): void {
    this.gpuParticles.setParticleTint(tint);
    this.gpuParticles.explode(count, x, y);
  }

  private syncPlayerSprite(
    spr: Phaser.GameObjects.Sprite,
    p: PlayerPhysicsState,
    skinId: SkinId,
    isP2: boolean,
  ): void {
    if (!p.alive) {
      spr.setVisible(false);
      return;
    }
    const useSprite = p.mode === 'cube' || p.mode === 'inverted' || p.mode === 'rocket' || p.mode === 'spider';
    if (!useSprite) {
      // Ball & Wave use specialized glowing vector trails + core
      spr.setVisible(false);
      return;
    }

    const key =
      p.mode === 'rocket' ? 'spr_rocket' : p.mode === 'spider' ? 'spr_spider' : 'spr_fenwick';
    if (spr.texture.key !== key) spr.setTexture(key);

    spr.setVisible(true);
    spr.setPosition(p.x + p.w * 0.5, p.y + p.h * 0.5);
    spr.setRotation(p.rotation);

    const baseScale = p.mini ? 0.28 : p.mode === 'spider' ? 0.36 : 0.44;
    const flipY = p.gravityDir === -1 ? -1 : 1;
    spr.setScale(baseScale * p.scaleX, baseScale * p.scaleY * flipY);

    if (p.invulnTimer > 0 && Math.floor(this.timeSec * 20) % 2 === 0) {
      spr.setAlpha(0.45);
    } else {
      spr.setAlpha(1);
    }

    if (isP2) {
      spr.setTint(0x22d3ee);
    } else if (this.feverTimer > 0) {
      spr.setTint(0xfef08a);
    } else if (skinId === 'diamond') {
      const prism = [0xa5f3fc, 0xe879f9, 0xfef08a, 0x38bdf8];
      spr.setTint(prism[Math.floor(this.timeSec * 6) % prism.length]);
    } else {
      const tint = SKIN_TINTS[skinId] ?? 0xffffff;
      if (tint === 0xffffff) spr.clearTint();
      else spr.setTint(tint);
    }
  }

  private renderFrame(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

    // 1. Background: If Biome uses WebGL TileSprite, only draw crisp ceiling/floor rails + atmospheric tint!
    if (this.bgTileSprite.visible) {
      this.drawIllustratedRailsAndVignette(ctx);
    } else {
      drawBiomeBackground(ctx, this.level.biome, this.scroll, this.timeSec, profileService.getSettings().weather);
    }

    // 2. Champion #1 Holographic Ghost
    const ghost = leaderboardService.getDailyGhost();
    if (ghost && ghost.samples.length > 0 && !this.cfg.isDuel) {
      const idx = Math.min(ghost.samples.length - 1, Math.floor(this.timeSec * 20));
      const sample = ghost.samples[idx];
      if (sample) drawChampionGhost(ctx, 220, sample.y, ghost.name, this.timeSec);
    }

    // 3. Practice Checkpoint
    if (this.checkpoint) {
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(195, this.checkpoint.y, 4, 42);
      ctx.fillText('🚩', 197, this.checkpoint.y + 12);
    }

    // 4. Obstacles, Portals, Orbs, Pads, Collectibles, Projectiles
    drawObstaclesAndProps(
      ctx,
      this.obstacles,
      this.pads,
      this.orbs,
      this.portals,
      this.collectibles,
      this.projectiles,
      this.particles,
      this.timeSec,
    );

    // 5. Boss Native Sprite + Laser Telegraph + HP Bar
    if (this.boss) {
      this.bossSprite.setVisible(true);
      this.bossSprite.setPosition(this.boss.x, this.boss.y);
      this.bossSprite.setRotation(Math.sin(this.timeSec * 3.5) * 0.06);
      if (this.boss.hitFlash > 0) this.bossSprite.setTintFill(0xffffff);
      else this.bossSprite.clearTint();

      // Laser targeting sight + Boss Shield Dome + HP Bar
      ctx.save();
      if (this.boss.telegraphTimer > 0) {
        ctx.strokeStyle = `rgba(239, 68, 68, ${0.45 + Math.sin(this.timeSec * 42) * 0.35})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.moveTo(this.boss.x - 60, this.boss.y);
        ctx.lineTo(0, this.boss.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (this.boss.shieldActive) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.lineWidth = 5;
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(this.boss.x, this.boss.y, 92, Math.PI * 0.65, Math.PI * 1.35);
        ctx.stroke();
      }
      const bw = 130;
      const pct = Math.max(0, this.boss.hp / this.boss.maxHp);
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(5, 13, 28, 0.88)';
      ctx.fillRect(this.boss.x - bw * 0.5, this.boss.y - 98, bw, 12);
      ctx.fillStyle = pct > 0.35 ? this.boss.cfg.accent : '#ef4444';
      ctx.fillRect(this.boss.x - bw * 0.5 + 2, this.boss.y - 96, (bw - 4) * pct, 8);
      ctx.restore();
    } else {
      this.bossSprite.setVisible(false);
    }

    // 6. Sync Native WebGL Player Sprites + Draw Trails/Shields/Auras/Ball/Wave
    const profile = profileService.getProfile();
    const isPlat = profileService.getCompletionStats().isPlatinum;
    this.syncPlayerSprite(this.p1Sprite, this.p1, profile.skinId, false);
    if (this.p2) {
      this.syncPlayerSprite(this.p2Sprite, this.p2, 'cyber', true);
    }

    // Render trails, spider lightning, wave laser, ball gyro, shields, and platinum crown
    if (!this.p1Sprite.visible || this.p1.hasShield || this.bulldozerTimer > 0 || isPlat || this.p1.spiderFlashTimer > 0) {
      drawVehicle(ctx, this.p1, {
        skinId: profile.skinId,
        time: this.timeSec,
        fever: this.feverTimer > 0,
        bulldozer: this.bulldozerTimer > 0,
        isPlatinum: isPlat,
        label: this.cfg.isDuel ? 'J1' : undefined,
      });
    }
    if (this.p2 && (!this.p2Sprite.visible || this.p2.hasShield || this.p2.spiderFlashTimer > 0)) {
      drawVehicle(ctx, this.p2, {
        skinId: 'cyber',
        time: this.timeSec,
        fever: false,
        bulldozer: false,
        isPlatinum: false,
        label: 'J2',
        isPlayer2: true,
      });
    }

    // 7. FEVER Golden Vignette
    if (this.feverTimer > 0) {
      ctx.strokeStyle = `rgba(245, 202, 76, ${0.42 + Math.sin(this.timeSec * 14) * 0.25})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, LOGICAL_W - 10, LOGICAL_H - 10);
    }

    this.fxCanvasTex.refresh();
  }

  private drawIllustratedRailsAndVignette(ctx: CanvasRenderingContext2D): void {
    const accent = BIOME_META[this.level.biome]?.accent || '#f5ca4c';

    // Subtle dark readability vignette so foreground obstacles pop at 60 FPS
    ctx.fillStyle = 'rgba(5, 13, 28, 0.22)';
    ctx.fillRect(0, CEIL_Y, LOGICAL_W, GROUND_Y - CEIL_Y);

    // Top ceiling bar
    ctx.fillStyle = '#050b18';
    ctx.fillRect(0, 0, LOGICAL_W, CEIL_Y);
    ctx.fillStyle = accent;
    ctx.fillRect(0, CEIL_Y - 3, LOGICAL_W, 3);

    // Bottom metallic runway
    const floorGrad = ctx.createLinearGradient(0, GROUND_Y, 0, LOGICAL_H);
    floorGrad.addColorStop(0, '#0f1c33');
    floorGrad.addColorStop(1, '#040914');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, GROUND_Y, LOGICAL_W, LOGICAL_H - GROUND_Y);

    ctx.fillStyle = accent;
    ctx.fillRect(0, GROUND_Y, LOGICAL_W, 4);

    // High-speed scrolling runway chevrons
    const tileW = 84;
    const off = this.scroll % tileW;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    for (let x = -off; x < LOGICAL_W + tileW; x += tileW) {
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y + 14);
      ctx.lineTo(x + 26, GROUND_Y + 14);
      ctx.lineTo(x + 12, GROUND_Y + 34);
      ctx.lineTo(x - 14, GROUND_Y + 34);
      ctx.closePath();
      ctx.fill();
    }
  }

  // ---- Overlays ----

  private getOverlayRoot(): HTMLElement {
    return document.getElementById('ui-overlay')!;
  }

  private hideDomOverlay(): void {
    this.getOverlayRoot().innerHTML = '';
    this.modalOpen = false;
  }

  private showPauseOverlay(): void {
    const root = this.getOverlayRoot();
    root.innerHTML = `
      <div class="gt-modal-backdrop">
        <div class="gt-modal">
          <h2>⏸ PAUSE</h2>
          <p class="gt-sub">Niveau ${this.level.num} — ${this.level.name}</p>
          <div class="gt-btn-row">
            <button id="btnResume" class="gt-btn primary">▶ REPRENDRE</button>
            <button id="btnRestart" class="gt-btn">↺ REJOUER</button>
            <button id="btnQuit" class="gt-btn danger">🏠 MENU</button>
          </div>
        </div>
      </div>
    `;
    root.querySelector('#btnResume')?.addEventListener('click', () => {
      this.paused = false;
      this.hideDomOverlay();
    });
    root.querySelector('#btnRestart')?.addEventListener('click', () => {
      this.paused = false;
      this.hideDomOverlay();
      this.startLevel(this.levelIdx, false);
    });
    root.querySelector('#btnQuit')?.addEventListener('click', () => {
      this.hideDomOverlay();
      this.scene.start('MenuScene');
    });
  }

  private showDuelOverOverlay(winner: 'J1' | 'J2'): void {
    const root = this.getOverlayRoot();
    root.innerHTML = `
      <div class="gt-modal-backdrop">
        <div class="gt-modal">
          <h2>🏆 VICTOIRE ${winner} !</h2>
          <p class="gt-big-score">J1 : ${this.duelWinsP1} — J2 : ${this.duelWinsP2}</p>
          <div class="gt-btn-row">
            <button id="btnRematch" class="gt-btn primary">⚡ REVANCHE INSTANTANÉE</button>
            <button id="btnMenu" class="gt-btn">🏠 MENU</button>
          </div>
        </div>
      </div>
    `;
    root.querySelector('#btnRematch')?.addEventListener('click', () => {
      this.hideDomOverlay();
      this.scene.restart({
        ...this.cfg,
        duelWinsP1: this.duelWinsP1,
        duelWinsP2: this.duelWinsP2,
      });
    });
    root.querySelector('#btnMenu')?.addEventListener('click', () => {
      this.hideDomOverlay();
      this.scene.start('MenuScene');
    });
  }

  private showGameOverOverlay(): void {
    this.showEndOverlay('💥 COLLISION !', false);
  }

  private showVictoryOverlay(title: string): void {
    this.showEndOverlay(title, true);
  }

  private showEndOverlay(title: string, isVictory: boolean): void {
    const root = this.getOverlayRoot();
    const qualifies = !this.cfg.isPractice && leaderboardService.qualifiesForDailyTop5(this.score);
    const projRank = leaderboardService.getProjectedRank(this.score);
    const activeName = profileService.getActiveName();
    const profile = profileService.getProfile();
    const isPlat = profileService.getCompletionStats().isPlatinum;

    root.innerHTML = `
      <div class="gt-modal-backdrop">
        <div class="gt-modal">
          <h2>${title}</h2>
          <p class="gt-big-score">${Math.floor(this.score).toLocaleString('fr-FR')} PTS</p>
          <p class="gt-sub">Niveau ${this.level.num} • ${this.level.name} • ★ ${this.ticketsRun} Tickets</p>
          ${
            qualifies
              ? `<form id="recordForm" class="gt-record-form">
                  <div class="gt-badge-gold">🏆 TOP #${projRank} DU JOUR ! Enregistrez votre score :</div>
                  <div class="gt-input-row">
                    <input id="recordName" type="text" maxlength="20" value="${activeName.replace(/"/g, '&quot;')}" placeholder="Votre prénom / pseudo" />
                    <button type="submit" class="gt-btn primary">✓ VALIDER</button>
                  </div>
                </form>`
              : ''
          }
          <div class="gt-btn-row">
            <button id="btnRetry" class="gt-btn primary">${isVictory ? '▶ REJOUER' : '↺ RÉESSAYER (R)'}</button>
            <button id="btnCard" class="gt-btn gold">📸 CARTE RECORD PNG</button>
            <button id="btnMenu" class="gt-btn">🏠 MENU</button>
          </div>
        </div>
      </div>
    `;

    root.querySelector('#recordForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = root.querySelector<HTMLInputElement>('#recordName');
      const name = input?.value.trim() || activeName;
      await leaderboardService.submitScore(
        {
          name,
          score: this.score,
          level: this.level.num,
          difficulty: this.diffId,
          skin: profile.skinId,
        },
        this.ghostSamples,
      );
      sfx.playNewRecord();
      const form = root.querySelector('#recordForm');
      if (form) {
        form.innerHTML = `<div class="gt-badge-gold">✓ Score publié dans le Top 5 ${leaderboardService.isOnline() ? 'Live Firebase' : 'Local'} !</div>`;
      }
    });

    root.querySelector('#btnCard')?.addEventListener('click', () => {
      exportCollectorRecordCard({
        playerName: activeName,
        score: this.score,
        levelNum: this.level.num,
        levelName: this.level.name,
        difficulty: this.diffId,
        skinId: profile.skinId,
        rank: qualifies ? projRank : null,
        isPlatinum: isPlat,
      });
    });

    root.querySelector('#btnRetry')?.addEventListener('click', () => {
      this.hideDomOverlay();
      this.ended = false;
      this.startLevel(this.levelIdx, false);
    });

    root.querySelector('#btnMenu')?.addEventListener('click', () => {
      this.hideDomOverlay();
      this.scene.start('MenuScene');
    });
  }

  private openMysteryCrateModal(): void {
    this.modalOpen = true;
    const mythicUsed = profileService.isDailyMythicUsed();
    const pool = MYSTERY_CHOICES.filter((c) => !c.dailyMythic || !mythicUsed);
    const picks: MysteryChoice[] = [];
    const copy = [...pool];
    while (picks.length < 3 && copy.length > 0) {
      const idx = Math.floor(Math.random() * copy.length);
      picks.push(copy.splice(idx, 1)[0]);
    }

    const root = this.getOverlayRoot();
    root.innerHTML = `
      <div class="gt-modal-backdrop">
        <div class="gt-modal wide">
          <h2>🎁 CAISSE MYSTÈRE GT</h2>
          <p class="gt-sub">Choisissez 1 bonus immédiat pour cette manche :</p>
          <div class="gt-card-grid">
            ${picks
              .map(
                (p) => `
              <button class="gt-pick-card" data-pick="${p.id}" style="border-color:${p.color}">
                <span class="gt-rarity" style="color:${p.color}">${p.rarityLabel}</span>
                <strong>${p.title}</strong>
                <small>${p.desc}</small>
              </button>`,
              )
              .join('')}
          </div>
        </div>
      </div>
    `;

    root.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.applyBonusEffect(btn.dataset.pick!);
        this.hideDomOverlay();
      });
    });
  }

  private openMerchantModal(): void {
    this.modalOpen = true;
    const mythicUsed = profileService.isDailyMythicUsed();
    const pool = MERCHANT_ITEMS.filter((c) => !c.dailyMythic || !mythicUsed);
    const picks: MerchantItem[] = pool.slice(0, 3);
    const root = this.getOverlayRoot();
    root.innerHTML = `
      <div class="gt-modal-backdrop">
        <div class="gt-modal wide">
          <h2>🛒 MARCHAND LOGISTIQUE (★ ${this.ticketsRun} dispo)</h2>
          <div class="gt-card-grid">
            ${picks
              .map(
                (p) => `
              <button class="gt-pick-card" data-buy="${p.id}" data-cost="${p.cost}" ${this.ticketsRun < p.cost ? 'disabled' : ''} style="border-color:${p.color}">
                <span class="gt-rarity" style="color:${p.color}">${p.rarityLabel} • ★ ${p.cost}</span>
                <strong>${p.title}</strong>
                <small>${p.desc}</small>
              </button>`,
              )
              .join('')}
          </div>
          <div class="gt-btn-row"><button id="btnSkipShop" class="gt-btn">CONTINUER</button></div>
        </div>
      </div>
    `;

    root.querySelectorAll<HTMLButtonElement>('[data-buy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cost = Number(btn.dataset.cost || 0);
        if (this.ticketsRun >= cost) {
          this.ticketsRun -= cost;
          this.applyBonusEffect(btn.dataset.buy!);
        }
        this.hideDomOverlay();
      });
    });
    root.querySelector('#btnSkipShop')?.addEventListener('click', () => this.hideDomOverlay());
  }

  private applyBonusEffect(id: string): void {
    sfx.playNewRecord();
    switch (id) {
      case 'bulldozer':
        this.bulldozerTimer = 3.5;
        break;
      case 'bulldozer_pro':
        this.bulldozerTimer = 5.0;
        break;
      case 'slowmo':
        this.slowmoTimer = 6.0;
        break;
      case 'overdrive':
        this.overdriveTimer = 7.0;
        break;
      case 'shield':
        this.p1.hasShield = true;
        this.obstacles = this.obstacles.filter((o) => o.x > this.p1.x + 260);
        break;
      case 'double_shield':
        this.p1.hasShield = true;
        this.p1.extraShields++;
        break;
      case 'drone':
        this.droneTimer = 10;
        break;
      case 'drone_pro':
        this.droneTimer = 13;
        break;
      case 'rocket_boost':
        PhysicsController.applyMode(this.p1, 'rocket');
        break;
      case 'jetpack':
        this.jetpackTimer = 6;
        break;
      case 'level_warp':
        if (this.boss) this.damageBoss(1);
        else this.levelTime += this.level.dur * 0.2;
        break;
      case 'warp_mega':
        if (this.boss) this.damageBoss(2);
        else this.levelTime += this.level.dur * 0.3;
        break;
      case 'magnet_express':
        this.magnetTimer = 12;
        break;
      case 'perm_mult':
        this.permScoreMult = Math.min(1.3, this.permScoreMult + 0.1);
        break;
      case 'super_parcel':
      case 'super_parcel_4':
        this.superParcels += 3;
        if (!this.boss) this.score += 150;
        break;
      case 'jackpot25':
        profileService.markDailyMythicUsed();
        this.score += 450;
        this.p1.hasShield = true;
        this.bulldozerTimer = 4;
        break;
      case 'pack_prestige':
        profileService.markDailyMythicUsed();
        this.score += 500;
        this.p1.hasShield = true;
        this.p1.extraShields++;
        this.overdriveTimer = 8;
        break;
    }
  }
}
