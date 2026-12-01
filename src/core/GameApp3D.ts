import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { sfx } from '../audio/SoundFX';
import {
  CEIL_Y,
  DIFFICULTIES,
  getPilotGrade,
  GROUND_Y,
  KM_MILESTONES,
  LOGICAL_W,
  MERCHANT_ITEMS,
  MISSION_DEFS,
  MODE_META,
  MYSTERY_CHOICES,
  SKINS,
  UPGRADE_DEFS,
  type DifficultyId,
  type MerchantItem,
  type MysteryChoice,
  type PlayMode,
  type SkinId,
  type UpgradeId,
} from '../config/constants';
import { BIOME_META, BOSS_CONFIGS, LEVELS, type BiomeId, type LevelDef } from '../config/levels';
import { getLevelMedal, TROPHY_LIST } from '../config/trophies';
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
import { exportCollectorRecordCard } from '../rendering/RecordCardGenerator';
import { Biome3DManager } from '../rendering3d/Biome3DManager';
import { Boss3D, type ActiveBossState } from '../rendering3d/Boss3D';
import { PX_PER_UNIT } from '../rendering3d/Coord3D';
import { Ghost3D, Vehicle3D } from '../rendering3d/Vehicle3D';
import { World3D, type Projectile3DState } from '../rendering3d/World3D';
import { leaderboardService, type GhostSample } from '../services/leaderboardService';
import { profileService, type ToastNotice } from '../services/profileService';

type AppView = 'menu' | 'playing';
type MenuTab = 'play' | 'levels' | 'garage' | 'missions' | 'options' | 'help';

export interface RunOptions {
  levelIdx?: number;
  isEndless?: boolean;
  isPractice?: boolean;
  isBossRush?: boolean;
  isDemo?: boolean;
  isDuel?: boolean;
}

const MODE_LIST: PlayMode[] = ['cube', 'rocket', 'inverted', 'ball', 'wave', 'spider'];
const MENU_BIOMES: BiomeId[] = ['prestige', 'follow_gt', 'geometry', 'space', 'transport', 'warehouse'];

export class GameApp3D {
  private readonly container: HTMLElement;
  private readonly uiOverlay: HTMLElement;
  private readonly hudLayer: HTMLElement;

  // Three.js WebGL2 + Bloom Post-Processing
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly composer: EffectComposer;
  private readonly bloomPass: UnrealBloomPass;

  // 3D Subsystems
  private readonly biome3D: Biome3DManager;
  private readonly world3D: World3D;
  private readonly p1Mesh: Vehicle3D;
  private readonly p2Mesh: Vehicle3D;
  private readonly ghostMesh: Ghost3D;
  private readonly bossMesh: Boss3D;

  // Core Game Engine
  private readonly inputMgr = new InputManager();
  private readonly demoAI = new DemoAI();
  private generator!: LevelGenerator;

  private view: AppView = 'menu';
  private activeTab: MenuTab = 'play';
  private runOpts: RunOptions = {};

  private levelIdx = 0;
  private level: LevelDef = LEVELS[0];
  private diffId: DifficultyId = 'standard';

  private p1: PlayerPhysicsState = createPlayerState(220, 'cube');
  private p2: PlayerPhysicsState | null = null;
  private duelWinsP1 = 0;
  private duelWinsP2 = 0;

  private obstacles: Obstacle[] = [];
  private pads: JumpPad[] = [];
  private orbs: JumpOrb[] = [];
  private portals: Portal[] = [];
  private collectibles: Collectible[] = [];
  private projectiles: Projectile3DState[] = [];
  private boss: ActiveBossState | null = null;

  private timeSec = 0;
  private levelTime = 0;
  private nextSpawnX = 760;
  private score = 0;
  private ticketsRun = 0;
  private distanceM = 0;
  private lastEndurance500m = 0;
  private bossRushStage = 0;
  private bossRushSec = 0;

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
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private tookHitThisLevel = false;
  private coinsCollectedRun: [boolean, boolean, boolean] = [false, false, false];
  private checkpoint: { y: number; mode: PlayMode; gravityDir: 1 | -1; levelTime: number } | null = null;
  private ghostSamples: GhostSample[] = [];
  private ghostRecordAcc = 0;

  private paused = false;
  private ended = false;
  private modalOpen = false;
  private autoRetryTimer = 0;

  private lastFrameMs = performance.now();
  private fpsSmooth = 60;

  constructor(container: HTMLElement, uiOverlay: HTMLElement) {
    this.container = container;
    this.uiOverlay = uiOverlay;

    // Create dedicated HUD layer
    this.hudLayer = document.createElement('div');
    this.hudLayer.id = 'gt-hud-layer';
    document.getElementById('app')?.appendChild(this.hudLayer);

    // 1. High-DPI WebGL2 Renderer with ACES Filmic Tone Mapping
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.container.appendChild(this.renderer.domElement);

    // 2. Scene & Cinematic 2.5D Perspective Camera
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.5, 220);
    this.camera.position.set(0, 10.6, 29.5);
    this.camera.lookAt(2.5, 9.4, 0);

    // 3. Post-Processing Bloom Pipeline
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.55, // strength
      0.45, // radius
      0.72, // threshold
    );
    this.composer.addPass(this.bloomPass);

    // 4. 3D Engine Subsystems
    this.biome3D = new Biome3DManager(this.scene);
    this.world3D = new World3D(this.scene);
    this.p1Mesh = new Vehicle3D(this.scene, false);
    this.p2Mesh = new Vehicle3D(this.scene, true);
    this.p2Mesh.root.visible = false;
    this.ghostMesh = new Ghost3D(this.scene);
    this.bossMesh = new Boss3D(this.scene);

    this.biome3D.setBiome('prestige');
    this.inputMgr.attach(this.renderer.domElement);

    // Resize listener
    window.addEventListener('resize', () => this.onResize());
    leaderboardService.startRealtimeSync();
    leaderboardService.subscribe(() => {
      if (this.view === 'menu' && this.activeTab === 'play') this.renderMenu();
    });
    profileService.onToast((t) => this.showToast(t));

    this.renderMenu();
    requestAnimationFrame((now) => this.loop(now));
  }

  private onResize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  }

  private loop(nowMs: number): void {
    requestAnimationFrame((t) => this.loop(t));
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;
    this.fpsSmooth += (1 / dt - this.fpsSmooth) * 0.1;

    if (this.view === 'menu') {
      this.updateMenuShowcase(dt);
    } else {
      this.updateGame(dt);
    }

    this.composer.render();
  }

  private updateMenuShowcase(dt: number): void {
    this.timeSec += dt;
    const biome = MENU_BIOMES[Math.floor(this.timeSec / 7.5) % MENU_BIOMES.length];
    this.biome3D.setBiome(biome);
    this.biome3D.update(11 * dt, this.timeSec);

    // Showcase player 3D Fenwick cruising smoothly on the reflective runway!
    this.p1.alive = true;
    this.p1.mode = 'cube';
    this.p1.x = 340;
    this.p1.y = GROUND_Y - this.p1.h;
    this.p1.rotation = 0;
    this.p1.scaleX = 1;
    this.p1.scaleY = 1;
    this.p1Mesh.sync(
      this.p1,
      profileService.getProfile().skinId,
      this.timeSec,
      false,
      false,
      profileService.getCompletionStats().isPlatinum,
    );
    this.p2Mesh.root.visible = false;
    this.bossMesh.sync(null, this.timeSec);
    this.ghostMesh.sync(false, 0, 0, this.timeSec);

    // Gentle cinematic camera sway in menu
    this.camera.position.set(Math.sin(this.timeSec * 0.4) * 2.4, 8.2 + Math.cos(this.timeSec * 0.35) * 0.8, 24.5);
    this.camera.lookAt(-6, 4.2, 0);
  }

  // ===========================================================================
  // GAMEPLAY LAUNCH & LOOP
  // ===========================================================================
  public startRun(opts: RunOptions): void {
    this.runOpts = opts;
    this.view = 'playing';
    this.uiOverlay.innerHTML = '';
    this.inputMgr.reset();
    this.inputMgr.setDuelMode(Boolean(opts.isDuel));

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
    if (!opts.isDuel) {
      this.duelWinsP1 = 0;
      this.duelWinsP2 = 0;
    }

    const startIdx = opts.isBossRush
      ? 7
      : Math.max(0, Math.min(LEVELS.length - 1, opts.levelIdx ?? profile.lastLevelIdx ?? 0));
    this.startLevel(startIdx, false);
  }

  private startLevel(idx: number, keepScore: boolean): void {
    this.levelIdx = Math.max(0, Math.min(LEVELS.length - 1, idx));
    this.level = LEVELS[this.levelIdx];
    this.biome3D.setBiome(this.level.biome);

    this.levelTime = 0;
    this.nextSpawnX = 760;
    this.speedPortalMult = 1;
    this.tookHitThisLevel = false;
    this.coinsCollectedRun = [false, false, false];
    this.checkpoint = null;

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

    const seed = profileService.getSettings().deterministic
      ? (this.level.num * 2654435761) >>> 0
      : (Date.now() ^ (this.level.num * 9973)) >>> 0;
    this.generator = new LevelGenerator(seed, this.level.mode);

    this.p1 = createPlayerState(340, this.level.mode);
    const diff = DIFFICULTIES[this.diffId];
    if (diff.startShield || profileService.getUpgradeLevel('armor') >= 3) {
      this.p1.hasShield = true;
    }

    if (this.runOpts.isDuel) {
      this.p2 = createPlayerState(250, this.level.mode);
      this.p2.hasShield = diff.startShield;
    } else {
      this.p2 = null;
      this.p2Mesh.root.visible = false;
    }

    if (this.level.boss) {
      const bcfg = BOSS_CONFIGS[this.level.boss];
      const maxHp = Math.max(3, bcfg.baseHp + diff.bossHpBonus);
      this.boss = {
        cfg: bcfg,
        x: LOGICAL_W - 150,
        y: (CEIL_Y + GROUND_Y) * 0.5,
        hp: maxHp,
        maxHp,
        hitFlash: 0,
        fireTimer: 1.9,
        telegraphTimer: 0,
        shieldActive: bcfg.shield,
      };
      this.triggerShake(0.4, 0.35);
    } else {
      this.boss = null;
    }

    if (this.level.biome === 'cea_wafer' && !this.runOpts.isDemo && !this.runOpts.isPractice) {
      profileService.unlockTrophy('iso4');
    }

    if (!this.runOpts.isDemo && !this.runOpts.isPractice) {
      const pr = profileService.getLevelProgress(this.level.num);
      pr.attempts++;
      profileService.getProfile().pilotStats.attempts++;
      profileService.getProfile().lastLevelIdx = this.levelIdx;
      profileService.save();
    }

    sfx.startMusic(this.level.biome, Boolean(this.boss));
  }

  private updateGame(dt: number): void {
    const inp = this.inputMgr.poll();

    if (this.runOpts.isDemo && (inp.p1.justPressed || inp.pauseJustPressed)) {
      this.returnToMenu();
      return;
    }

    if (inp.pauseJustPressed && !this.ended && !this.modalOpen) {
      this.paused = !this.paused;
      if (this.paused) this.showPauseOverlay();
      else this.hideOverlay();
    }

    if (inp.retryJustPressed && !this.modalOpen) {
      this.hideOverlay();
      this.ended = false;
      this.paused = false;
      this.startLevel(this.levelIdx, false);
      return;
    }

    this.world3D.updateParticles(dt);

    if (this.ended) {
      if (this.autoRetryTimer > 0) {
        this.autoRetryTimer -= dt;
        if (this.autoRetryTimer <= 0) {
          this.hideOverlay();
          this.ended = false;
          this.startLevel(this.levelIdx, false);
        }
      }
      return;
    }

    if (this.paused || this.modalOpen) return;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    if (this.runOpts.isPractice && inp.checkpointJustPressed) {
      this.checkpoint = {
        y: this.p1.y,
        mode: this.p1.mode,
        gravityDir: this.p1.gravityDir,
        levelTime: this.levelTime,
      };
      this.world3D.spawnBurst(this.p1.x + 25, this.p1.y + 20, 16, 0x4ade80);
      sfx.playClick();
    }

    this.timeSec += dt;
    this.levelTime += dt;
    if (this.runOpts.isBossRush) this.bossRushSec += dt;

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

    this.biome3D.update(dx / PX_PER_UNIT, this.timeSec);

    // 500m Endurance Bonus
    this.distanceM += dx / 18;
    if (!this.runOpts.isDemo && !this.runOpts.isPractice) {
      const m500 = Math.floor(this.distanceM / 500);
      if (m500 > this.lastEndurance500m) {
        this.lastEndurance500m = m500;
        this.score += 250;
        this.ticketsRun += 2;
        profileService.addTickets(2);
        sfx.playBadge();
        this.world3D.spawnBurst(this.p1.x + 25, this.p1.y, 26, 0xf5ca4c);
      }
    }

    const upgScoreMul = 1 + profileService.getUpgradeLevel('score') * 0.05;
    const feverMul = this.feverTimer > 0 ? 3 : 1;
    const overMul = this.overdriveTimer > 0 ? 2 : 1;
    this.score += dt * 42 * diff.scoreMult * upgScoreMul * this.permScoreMult * feverMul * overMul;

    const progressPct = this.boss
      ? ((this.boss.maxHp - this.boss.hp) / this.boss.maxHp) * 100
      : this.runOpts.isEndless
        ? (this.levelTime * 4) % 100
        : Math.min(100, (this.levelTime / this.level.dur) * 100);

    // Spawn chunks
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

    // 120Hz Physics + Collision Engine
    const p1Ctrl = this.runOpts.isDemo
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
          this.world3D.spawnBurst(this.p1.x + 14, this.p1.y + this.p1.h, 10, 0xf5ca4c);
        },
        onFlip: () => {
          sfx.playFlip();
          this.world3D.spawnBurst(this.p1.x + 28, this.p1.y + 26, 12, 0x22d3ee);
        },
        onSpiderTeleport: (fromY, toY) => {
          sfx.playSpiderTeleport();
          this.triggerShake(0.35, 0.12);
          this.world3D.spawnBurst(this.p1.x + 28, fromY, 12, 0xe879f9);
          this.world3D.spawnBurst(this.p1.x + 28, toY, 16, 0x22d3ee);
        },
        onOrb: () => {
          sfx.playOrb();
          this.addFever(8);
          this.world3D.spawnBurst(this.p1.x + 28, this.p1.y + 26, 14, 0xfacc15);
        },
        onLand: () => {
          this.world3D.spawnBurst(this.p1.x + 20, this.p1.y + this.p1.h, 6, 0xe2e8f0);
        },
        onLethalObstacle: (o) => {
          if (this.bulldozerTimer > 0) {
            o.destroyed = true;
            this.score += 25;
            this.hitstopTimer = 0.03;
            this.triggerShake(0.45, 0.14);
            sfx.playBossHit();
            this.world3D.spawnBurst(o.x + o.w * 0.5, o.y + o.h * 0.5, 20, 0xe879f9);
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

    // Ghost sample
    this.ghostRecordAcc += dt;
    if (this.ghostRecordAcc >= 0.05 && this.ghostSamples.length < 2400) {
      this.ghostRecordAcc = 0;
      this.ghostSamples.push({
        t: this.timeSec,
        y: this.p1.y + this.p1.h * 0.5,
        m: Math.max(0, MODE_LIST.indexOf(this.p1.mode)),
      });
    }

    // Magnet & Drone
    const magnetRange =
      (this.magnetTimer > 0 ? 280 : 0) +
      (this.droneTimer > 0 ? 260 : 0) +
      profileService.getUpgradeLevel('magnet') * 80;
    if (magnetRange > 0) {
      const pcx = this.p1.x + this.p1.w * 0.5;
      const pcy = this.p1.y + this.p1.h * 0.5;
      for (const c of this.collectibles) {
        if (c.collected || c.kind !== 'ticket') continue;
        const dist = Math.hypot(pcx - c.x, pcy - c.y);
        if (dist < magnetRange && dist > 1) {
          c.x += ((pcx - c.x) / dist) * 540 * dt;
          c.y += ((pcy - c.y) / dist) * 540 * dt;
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

    this.handleTriggers(this.p1, false);
    if (this.p2 && this.p2.alive) this.handleTriggers(this.p2, true);

    if (this.boss) this.updateBoss(dt, diff.bossCadence);

    // Projectiles
    for (const pr of this.projectiles) {
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (pr.fromPlayer && this.boss) {
        if (Math.hypot(pr.x - this.boss.x, pr.y - this.boss.y) < 76) {
          pr.x = 99999;
          this.damageBoss(pr.superParcel ? 2 : 1);
        }
      } else if (!pr.fromPlayer) {
        if (Math.hypot(pr.x - (this.p1.x + this.p1.w * 0.5), pr.y - (this.p1.y + this.p1.h * 0.5)) < pr.r + 20) {
          pr.x = -999;
          this.handlePlayerHit(this.p1, false);
        }
      }
    }
    this.projectiles = this.projectiles.filter((pr) => pr.x > -60 && pr.x < LOGICAL_W + 60);

    if (!this.boss && !this.runOpts.isEndless && this.levelTime >= this.level.dur) {
      this.onLevelCleared();
    }

    // Sync 3D Scene
    const profile = profileService.getProfile();
    const isPlat = profileService.getCompletionStats().isPlatinum;
    this.p1Mesh.sync(this.p1, profile.skinId, this.timeSec, this.feverTimer > 0, this.bulldozerTimer > 0, isPlat);
    if (this.p2) this.p2Mesh.sync(this.p2, 'cyber', this.timeSec, false, false, false);
    this.bossMesh.sync(this.boss, this.timeSec);
    this.world3D.sync(this.obstacles, this.pads, this.orbs, this.portals, this.collectibles, this.projectiles, this.timeSec);

    const ghost = leaderboardService.getDailyGhost();
    if (ghost && ghost.samples.length > 0 && !this.runOpts.isDuel) {
      const s = ghost.samples[Math.min(ghost.samples.length - 1, Math.floor(this.timeSec * 20))];
      this.ghostMesh.sync(Boolean(s), 340, s ? s.y : 400, this.timeSec);
    } else {
      this.ghostMesh.sync(false, 0, 0, this.timeSec);
    }

    // Cinematic 2.5D Camera + Shake + Dynamic Bloom on FEVER (hero framed cleanly in left-third!)
    let sx = 0;
    let sy = 0;
    if (this.shakeTimer > 0 && profileService.getSettings().shake) {
      this.shakeTimer -= dt;
      sx = (Math.random() - 0.5) * this.shakeIntensity;
      sy = (Math.random() - 0.5) * this.shakeIntensity;
    }
    const targetZ = this.feverTimer > 0 ? 32.5 : this.boss ? 36.5 : 34.5;
    this.camera.position.z += (targetZ - this.camera.position.z) * Math.min(1, dt * 4);
    this.camera.position.x = -1.5 + sx;
    this.camera.position.y = 10.2 + sy;
    this.camera.lookAt(-0.5, 9.0, 0);
    this.bloomPass.strength = this.feverTimer > 0 ? 0.82 : 0.48;

    this.renderHud(progressPct);
  }

  private handleTriggers(p: PlayerPhysicsState, isP2: boolean): void {
    for (const pd of this.pads) {
      if (CollisionEngine.testPad(p, pd)) {
        pd.used = true;
        p.vy = pd.inverted ? 940 : -940;
        p.onGround = false;
        p.scaleX = 0.72;
        p.scaleY = 1.35;
        sfx.playPad();
        this.world3D.spawnBurst(pd.x + pd.w * 0.5, pd.y, 16, 0xfacc15);
      }
    }

    for (const pt of this.portals) {
      if (CollisionEngine.testPortal(p, pt)) {
        pt.used = true;
        sfx.playPortal();
        this.world3D.spawnBurst(pt.x, p.y + p.h * 0.5, 22, 0x22d3ee);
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
            if (!this.runOpts.isDemo && !this.runOpts.isPractice) {
              profileService.addTickets(gain);
              profileService.progressMission('tickets', gain);
            }
            this.world3D.spawnBurst(c.x, c.y, 12, 0xf5ca4c);
          } else if (c.kind === 'coin') {
            this.coinsCollectedRun[c.coinIdx ?? 0] = true;
            this.score += 180;
            this.addFever(22);
            this.styleScore += 15;
            sfx.playSecretCoin();
            this.world3D.spawnBurst(c.x, c.y, 24, 0xfef08a);
          } else if (c.kind === 'shield') {
            p.hasShield = true;
            sfx.playOrb();
            this.world3D.spawnBurst(c.x, c.y, 16, 0x38bdf8);
          } else if (c.kind === 'scanner') {
            sfx.playScannerBeep();
            this.score += 120;
            this.addFever(15);
            this.styleScore += 10;
            this.world3D.spawnBurst(c.x, c.y, 18, 0xef4444);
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
          } else if (c.kind === 'crate' && !this.runOpts.isDemo && !this.runOpts.isDuel) {
            sfx.playBadge();
            this.openMysteryCrateModal();
          } else if (c.kind === 'merchant' && !this.runOpts.isDemo && !this.runOpts.isDuel) {
            sfx.playClick();
            this.openMerchantModal();
          }
        }
      }

      for (const o of this.obstacles) {
        if (!o.destroyed && !o.nearMissed && o.x + o.w < p.x && Math.abs(o.y - p.y) < 95) {
          o.nearMissed = true;
          this.combo++;
          this.score += 25;
          this.styleScore += 8;
          this.addFever(9);
          sfx.playNearMiss();
          if (!this.runOpts.isDemo && !this.runOpts.isPractice) {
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
      this.triggerShake(0.65, 0.2);
      sfx.playShieldBreak();
      this.inputMgr.rumble(isP2 ? 1 : 0, 140, 0.7, 0.4);
      this.world3D.spawnBurst(p.x + p.w * 0.5, p.y + p.h * 0.5, 24, 0x38bdf8);
      return;
    }

    if (this.runOpts.isPractice && this.checkpoint && !isP2) {
      p.y = this.checkpoint.y;
      p.vy = 0;
      p.mode = this.checkpoint.mode;
      p.gravityDir = this.checkpoint.gravityDir;
      p.invulnTimer = 1.2;
      this.obstacles = this.obstacles.filter((o) => o.x > p.x + 280);
      sfx.playShieldBreak();
      this.world3D.spawnBurst(p.x + 25, p.y + 25, 20, 0x4ade80);
      return;
    }

    p.alive = false;
    this.hitstopTimer = 0.055;
    this.triggerShake(1.0, 0.26);
    sfx.playCrash();
    this.inputMgr.rumble(isP2 ? 1 : 0, 220, 0.9, 0.6);
    this.world3D.spawnBurst(p.x + p.w * 0.5, p.y + p.h * 0.5, 38, 0xef4444);

    if (this.runOpts.isDemo) {
      this.startLevel(this.levelIdx, false);
      return;
    }

    if (this.runOpts.isDuel) {
      if (isP2) this.duelWinsP1++;
      else this.duelWinsP2++;
      this.ended = true;
      this.showDuelOverOverlay(isP2 ? 'J1' : 'J2');
      return;
    }

    this.ended = true;
    const pct = this.boss
      ? ((this.boss.maxHp - this.boss.hp) / this.boss.maxHp) * 100
      : Math.min(99, (this.levelTime / this.level.dur) * 100);
    if (!this.runOpts.isPractice) {
      profileService.recordLevelProgress(this.level.num, pct, this.coinsCollectedRun);
      profileService.addDistanceMeters(this.distanceM);
      profileService.addXp(Math.floor(this.score * 0.08));
    }

    if (profileService.getSettings().autoRetry && !leaderboardService.qualifiesForDailyTop5(this.score)) {
      this.autoRetryTimer = 0.6;
      return;
    }
    this.showEndOverlay('💥 COLLISION !', false);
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
      this.projectiles.push({ x: b.x - 68, y: b.y, vx: -550, vy: 0, r: 14, fromPlayer: false });
    }
  }

  private damageBoss(dmg: number): void {
    if (!this.boss) return;
    if (this.boss.shieldActive) {
      this.boss.shieldActive = false;
      this.boss.hitFlash = 0.16;
      sfx.playShieldBreak();
      this.world3D.spawnBurst(this.boss.x - 40, this.boss.y, 24, 0x38bdf8);
      return;
    }
    this.boss.hp = Math.max(0, this.boss.hp - dmg);
    this.boss.hitFlash = 0.18;
    this.hitstopTimer = 0.04;
    this.triggerShake(0.6, 0.16);
    sfx.playBossHit();
    this.world3D.spawnBurst(this.boss.x - 25, this.boss.y, 22, 0xf5ca4c);

    if (this.boss.hp <= 0) {
      this.score += this.boss.cfg.bonusPts;
      this.hitstopTimer = 0.09;
      this.triggerShake(1.3, 0.4);
      sfx.playBossDefeat();
      this.world3D.spawnBurst(this.boss.x, this.boss.y, 60, 0xf5ca4c);
      if (!this.runOpts.isDemo && !this.runOpts.isPractice) {
        profileService.getProfile().pilotStats.bossesDefeated++;
        profileService.unlockTrophy('boss');
      }
      this.boss = null;
      this.onLevelCleared();
    }
  }

  private onLevelCleared(): void {
    const diff = DIFFICULTIES[this.diffId];
    sfx.playLevelClear();

    if (!this.runOpts.isDemo && !this.runOpts.isPractice) {
      profileService.recordLevelProgress(this.level.num, 100, this.coinsCollectedRun);
      profileService.addDistanceMeters(this.distanceM);
      profileService.addXp(140 + this.level.num * 18);
      if (diff.ticketBonus > 0) profileService.addTickets(diff.ticketBonus);
      if (this.level.num === 1) profileService.unlockTrophy('firstlv');
      if (!this.tookHitThisLevel && !this.checkpoint) profileService.unlockTrophy('nohit');
    }

    if (this.runOpts.isBossRush) {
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
      this.showEndOverlay(`⚔ BOSS RUSH TERMINÉ EN ${this.bossRushSec.toFixed(1)}s !`, true);
      return;
    }

    if (this.level.isGrail) {
      if (!this.runOpts.isDemo && !this.runOpts.isPractice) {
        profileService.addTickets(15);
        profileService.unlockSkinFree('diamond');
        profileService.unlockTrophy('grail25');
      }
      this.ended = true;
      this.showEndOverlay('🏆 LE GRAAL 25 ANS GT CONQUIS ! (+15 ★ & Skin 💎 Diamant offert !)', true);
      return;
    }

    if (this.levelIdx + 1 < LEVELS.length) {
      this.startLevel(this.levelIdx + 1, true);
    }
  }

  private addFever(amount: number): void {
    if (this.feverTimer > 0) return;
    this.feverGauge = Math.min(100, this.feverGauge + amount);
    if (this.feverGauge >= 100) {
      this.feverGauge = 0;
      this.feverTimer = 8 + profileService.getUpgradeLevel('fever') * 1.5;
      sfx.setFever(true);
      sfx.playFever();
      this.triggerShake(0.55, 0.2);
      this.world3D.spawnBurst(this.p1.x + 25, this.p1.y + 20, 32, 0xf5ca4c);
      if (!this.runOpts.isDemo && !this.runOpts.isPractice) {
        profileService.progressMission('fever', 1);
        const st = profileService.getProfile().pilotStats;
        st.fevers++;
        if (st.fevers >= 5) profileService.unlockTrophy('fever5');
      }
    }
  }

  private triggerShake(intensity: number, durSec: number): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, durSec);
  }

  private returnToMenu(): void {
    sfx.stopMusic();
    this.view = 'menu';
    this.hudLayer.innerHTML = '';
    this.hideOverlay();
    this.renderMenu();
  }

  // ===========================================================================
  // HUD, TOASTS & MENU UI
  // ===========================================================================
  private renderHud(progressPct: number): void {
    const mm = MODE_META[this.p1.mode];
    const styleRank =
      this.styleScore >= 95 ? 'SS' : this.styleScore >= 65 ? 'S' : this.styleScore >= 40 ? 'A' : this.styleScore >= 18 ? 'B' : 'C';
    if (styleRank === 'SS' && !this.runOpts.isDemo && !this.runOpts.isPractice) {
      profileService.unlockTrophy('styleSS');
    }
    const feverPct = this.feverTimer > 0 ? (this.feverTimer / 8) * 100 : this.feverGauge;
    const tag = this.runOpts.isBossRush
      ? `⚔ BOSS RUSH • ${this.bossRushSec.toFixed(1)}s`
      : this.runOpts.isEndless
        ? `∞ INFINI • ${Math.floor(this.distanceM)} m`
        : this.runOpts.isPractice
          ? `🚩 PRACTICE • NIV.${this.level.num}`
          : `NIV.${this.level.num} • ${this.level.name}`;

    this.hudLayer.innerHTML = `
      <div class="gt-hud-bar">
        <div class="gt-hud-left">
          <strong>${tag}</strong>
          <span style="color:${mm.color}">${mm.icon} ${mm.label}</span>
        </div>
        <div class="gt-hud-center">
          <div class="gt-hud-prog"><div style="width:${Math.min(100, Math.max(0, progressPct))}%"></div></div>
          <div class="gt-hud-fever ${this.feverTimer > 0 ? 'hot' : ''}">
            <span>FEVER</span>
            <div class="gt-hud-fever-track"><div style="width:${Math.min(100, feverPct)}%"></div></div>
          </div>
        </div>
        <div class="gt-hud-right">
          <span class="gt-style-rank rank-${styleRank}">${styleRank}</span>
          <div>
            <strong>${Math.floor(this.score).toLocaleString('fr-FR')} PTS</strong>
            <span>★ ${this.ticketsRun}${profileService.getSettings().showFps ? ` • ${Math.round(this.fpsSmooth)} FPS` : ''}</span>
          </div>
        </div>
      </div>
      ${this.runOpts.isDuel ? `<div class="gt-hud-duel">🎮 DUEL 2P — J1 : ${this.duelWinsP1} VS J2 : ${this.duelWinsP2}</div>` : ''}
      ${this.boss ? `<div class="gt-hud-boss">⚠️ ${this.boss.cfg.name} — PV : ${this.boss.hp}/${this.boss.maxHp}</div>` : ''}
      ${this.runOpts.isDemo ? `<div class="gt-hud-demo">📺 MODE DÉMO TV IA — TOUCHEZ L’ÉCRAN OU ESPACE POUR JOUER</div>` : ''}
    `;
  }

  private showToast(t: ToastNotice): void {
    const el = document.createElement('div');
    el.className = 'gt-toast';
    el.innerHTML = `<strong>${t.icon} ${t.title}</strong><span>${t.desc}</span>`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  private hideOverlay(): void {
    this.uiOverlay.innerHTML = '';
    this.modalOpen = false;
  }

  private showPauseOverlay(): void {
    this.uiOverlay.innerHTML = `
      <div class="gt-modal-backdrop"><div class="gt-modal">
        <h2>⏸ PAUSE</h2>
        <p class="gt-sub">Niveau ${this.level.num} — ${this.level.name}</p>
        <div class="gt-btn-row">
          <button id="btnResume" class="gt-btn primary">▶ REPRENDRE</button>
          <button id="btnRestart" class="gt-btn">↺ REJOUER</button>
          <button id="btnQuit" class="gt-btn danger">🏠 MENU</button>
        </div>
      </div></div>`;
    this.uiOverlay.querySelector('#btnResume')?.addEventListener('click', () => { this.paused = false; this.hideOverlay(); });
    this.uiOverlay.querySelector('#btnRestart')?.addEventListener('click', () => { this.paused = false; this.hideOverlay(); this.startLevel(this.levelIdx, false); });
    this.uiOverlay.querySelector('#btnQuit')?.addEventListener('click', () => this.returnToMenu());
  }

  private showDuelOverOverlay(winner: 'J1' | 'J2'): void {
    this.uiOverlay.innerHTML = `
      <div class="gt-modal-backdrop"><div class="gt-modal">
        <h2>🏆 VICTOIRE ${winner} !</h2>
        <p class="gt-big-score">J1 : ${this.duelWinsP1} — J2 : ${this.duelWinsP2}</p>
        <div class="gt-btn-row">
          <button id="btnRematch" class="gt-btn primary">⚡ REVANCHE INSTANTANÉE</button>
          <button id="btnMenu" class="gt-btn">🏠 MENU</button>
        </div>
      </div></div>`;
    this.uiOverlay.querySelector('#btnRematch')?.addEventListener('click', () => this.startRun({ ...this.runOpts, isDuel: true }));
    this.uiOverlay.querySelector('#btnMenu')?.addEventListener('click', () => this.returnToMenu());
  }

  private showEndOverlay(title: string, isVictory: boolean): void {
    const qualifies = !this.runOpts.isPractice && leaderboardService.qualifiesForDailyTop5(this.score);
    const projRank = leaderboardService.getProjectedRank(this.score);
    const activeName = profileService.getActiveName();
    const profile = profileService.getProfile();
    const isPlat = profileService.getCompletionStats().isPlatinum;

    this.uiOverlay.innerHTML = `
      <div class="gt-modal-backdrop"><div class="gt-modal">
        <h2>${title}</h2>
        <p class="gt-big-score">${Math.floor(this.score).toLocaleString('fr-FR')} PTS</p>
        <p class="gt-sub">Niveau ${this.level.num} • ${this.level.name} • ★ ${this.ticketsRun} Tickets</p>
        ${qualifies ? `<form id="recordForm" class="gt-record-form">
          <div class="gt-badge-gold">🏆 TOP #${projRank} DU JOUR ! Enregistrez votre score :</div>
          <div class="gt-input-row">
            <input id="recordName" type="text" maxlength="20" value="${activeName.replace(/"/g, '&quot;')}" />
            <button type="submit" class="gt-btn primary">✓ VALIDER</button>
          </div></form>` : ''}
        <div class="gt-btn-row">
          <button id="btnRetry" class="gt-btn primary">${isVictory ? '▶ REJOUER' : '↺ RÉESSAYER (R)'}</button>
          <button id="btnCard" class="gt-btn gold">📸 CARTE RECORD PNG</button>
          <button id="btnMenu" class="gt-btn">🏠 MENU</button>
        </div>
      </div></div>`;

    this.uiOverlay.querySelector('#recordForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = this.uiOverlay.querySelector<HTMLInputElement>('#recordName')?.value.trim() || activeName;
      await leaderboardService.submitScore({ name, score: this.score, level: this.level.num, difficulty: this.diffId, skin: profile.skinId }, this.ghostSamples);
      sfx.playNewRecord();
      const form = this.uiOverlay.querySelector('#recordForm');
      if (form) form.innerHTML = `<div class="gt-badge-gold">✓ Score publié dans le Top 5 ${leaderboardService.isOnline() ? 'Live Firebase' : 'Local'} !</div>`;
    });
    this.uiOverlay.querySelector('#btnCard')?.addEventListener('click', () => {
      exportCollectorRecordCard({ playerName: activeName, score: this.score, levelNum: this.level.num, levelName: this.level.name, difficulty: this.diffId, skinId: profile.skinId, rank: qualifies ? projRank : null, isPlatinum: isPlat });
    });
    this.uiOverlay.querySelector('#btnRetry')?.addEventListener('click', () => { this.hideOverlay(); this.ended = false; this.startLevel(this.levelIdx, false); });
    this.uiOverlay.querySelector('#btnMenu')?.addEventListener('click', () => this.returnToMenu());
  }

  private openMysteryCrateModal(): void {
    this.modalOpen = true;
    const pool = MYSTERY_CHOICES.filter((c) => !c.dailyMythic || !profileService.isDailyMythicUsed());
    const picks: MysteryChoice[] = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
    this.uiOverlay.innerHTML = `
      <div class="gt-modal-backdrop"><div class="gt-modal wide">
        <h2>🎁 CAISSE MYSTÈRE GT</h2>
        <div class="gt-card-grid">
          ${picks.map((p) => `<button class="gt-pick-card" data-pick="${p.id}" style="border-color:${p.color}"><span class="gt-rarity" style="color:${p.color}">${p.rarityLabel}</span><strong>${p.title}</strong><small>${p.desc}</small></button>`).join('')}
        </div>
      </div></div>`;
    this.uiOverlay.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach((b) => {
      b.addEventListener('click', () => { this.applyBonus(b.dataset.pick!); this.hideOverlay(); });
    });
  }

  private openMerchantModal(): void {
    this.modalOpen = true;
    const picks: MerchantItem[] = MERCHANT_ITEMS.filter((c) => !c.dailyMythic || !profileService.isDailyMythicUsed()).slice(0, 3);
    this.uiOverlay.innerHTML = `
      <div class="gt-modal-backdrop"><div class="gt-modal wide">
        <h2>🛒 MARCHAND LOGISTIQUE (★ ${this.ticketsRun} dispo)</h2>
        <div class="gt-card-grid">
          ${picks.map((p) => `<button class="gt-pick-card" data-buy="${p.id}" data-cost="${p.cost}" ${this.ticketsRun < p.cost ? 'disabled' : ''} style="border-color:${p.color}"><span class="gt-rarity" style="color:${p.color}">${p.rarityLabel} • ★ ${p.cost}</span><strong>${p.title}</strong><small>${p.desc}</small></button>`).join('')}
        </div>
        <div class="gt-btn-row"><button id="btnSkipShop" class="gt-btn">CONTINUER</button></div>
      </div></div>`;
    this.uiOverlay.querySelectorAll<HTMLButtonElement>('[data-buy]').forEach((b) => {
      b.addEventListener('click', () => {
        const cost = Number(b.dataset.cost || 0);
        if (this.ticketsRun >= cost) { this.ticketsRun -= cost; this.applyBonus(b.dataset.buy!); }
        this.hideOverlay();
      });
    });
    this.uiOverlay.querySelector('#btnSkipShop')?.addEventListener('click', () => this.hideOverlay());
  }

  private applyBonus(id: string): void {
    sfx.playNewRecord();
    if (id === 'bulldozer') this.bulldozerTimer = 3.5;
    else if (id === 'bulldozer_pro') this.bulldozerTimer = 5;
    else if (id === 'slowmo') this.slowmoTimer = 6;
    else if (id === 'overdrive') this.overdriveTimer = 7;
    else if (id === 'shield') { this.p1.hasShield = true; this.obstacles = this.obstacles.filter((o) => o.x > this.p1.x + 260); }
    else if (id === 'double_shield') { this.p1.hasShield = true; this.p1.extraShields++; }
    else if (id === 'drone') this.droneTimer = 10;
    else if (id === 'drone_pro') this.droneTimer = 13;
    else if (id === 'rocket_boost') PhysicsController.applyMode(this.p1, 'rocket');
    else if (id === 'jetpack') this.jetpackTimer = 6;
    else if (id === 'level_warp') { if (this.boss) this.damageBoss(1); else this.levelTime += this.level.dur * 0.2; }
    else if (id === 'warp_mega') { if (this.boss) this.damageBoss(2); else this.levelTime += this.level.dur * 0.3; }
    else if (id === 'magnet_express') this.magnetTimer = 12;
    else if (id === 'perm_mult') this.permScoreMult = Math.min(1.3, this.permScoreMult + 0.1);
    else if (id === 'super_parcel' || id === 'super_parcel_4') { this.superParcels += 3; if (!this.boss) this.score += 150; }
    else if (id === 'jackpot25') { profileService.markDailyMythicUsed(); this.score += 450; this.p1.hasShield = true; this.bulldozerTimer = 4; }
    else if (id === 'pack_prestige') { profileService.markDailyMythicUsed(); this.score += 500; this.p1.hasShield = true; this.p1.extraShields++; this.overdriveTimer = 8; }
  }

  private renderMenu(): void {
    const profile = profileService.getProfile();
    const activeName = profileService.getActiveName();
    const grade = getPilotGrade(profile.pilotXp);
    const cs = profileService.getCompletionStats();
    const settings = profileService.getSettings();

    this.uiOverlay.innerHTML = `
      <div class="gt-menu-shell">
        <header class="gt-menu-header">
          <div class="gt-brand">
            <img src="./logo-25ans.png" alt="GT Logistics 25 Ans" class="gt-logo-badge" />
            <div>
              <h1>JEUX SCORE GT <span class="gt-tag-25">3D • 25 ANS</span></h1>
              <p>Moteur 2.5D/3D Three.js + Bloom + 120 Hz + Firebase</p>
            </div>
          </div>
          <div class="gt-header-pills">
            <button id="btnSwitchProfile" class="gt-pill" type="button">${cs.isPlatinum ? '👑 ' : '👤 '}${activeName} • Niv.${grade.lv}</button>
            <span class="gt-pill gold">★ ${profile.bankedTickets} Tickets</span>
            <span class="gt-pill ${leaderboardService.isOnline() ? 'online' : ''}">${leaderboardService.isOnline() ? '🟢 Firebase Live' : '💾 Mode Local'}</span>
          </div>
        </header>
        <nav class="gt-tabs">
          <button class="gt-tab ${this.activeTab === 'play' ? 'active' : ''}" data-tab="play">▶ JOUER</button>
          <button class="gt-tab ${this.activeTab === 'levels' ? 'active' : ''}" data-tab="levels">🗺 25 NIVEAUX</button>
          <button class="gt-tab ${this.activeTab === 'garage' ? 'active' : ''}" data-tab="garage">🏎 GARAGE 3D</button>
          <button class="gt-tab ${this.activeTab === 'missions' ? 'active' : ''}" data-tab="missions">🏆 100 % & KM (${cs.pct}%)</button>
          <button class="gt-tab ${this.activeTab === 'options' ? 'active' : ''}" data-tab="options">⚙ OPTIONS</button>
          <button class="gt-tab ${this.activeTab === 'help' ? 'active' : ''}" data-tab="help">❓ AIDE</button>
        </nav>
        <main class="gt-tab-body">${this.renderTabBody(settings)}</main>
      </div>`;

    this.uiOverlay.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) => {
      b.addEventListener('click', () => { sfx.unlock(); sfx.playClick(); this.activeTab = b.dataset.tab as MenuTab; this.renderMenu(); });
    });
    this.uiOverlay.querySelector('#btnSwitchProfile')?.addEventListener('click', () => this.openProfileModal());
    this.bindMenuActions();
  }

  private renderTabBody(settings: ReturnType<typeof profileService.getSettings>): string {
    const profile = profileService.getProfile();
    const cs = profileService.getCompletionStats();
    if (this.activeTab === 'play') {
      const top5 = leaderboardService.getDailyTop5();
      const allTime = leaderboardService.getAllTimeTop20().slice(0, 5);
      const curLv = LEVELS[profile.lastLevelIdx] || LEVELS[0];
      return `<div class="gt-play-layout">
        <section class="gt-panel">
          <h3>DIFFICULTÉ</h3>
          <div class="gt-diff-row">${(Object.keys(DIFFICULTIES) as DifficultyId[]).map((id) => {
            const d = DIFFICULTIES[id];
            return `<button class="gt-diff-btn ${profile.diffId === id ? 'active' : ''}" data-diff="${id}"><strong>${d.label}</strong><span>${d.shortTag}</span></button>`;
          }).join('')}</div>
          <div class="gt-cta-grid">
            <button id="btnPlayCampaign" class="gt-btn primary xl">▶ CAMPAGNE 3D (NIV.${curLv.num})</button>
            <button id="btnPlayDuel" class="gt-btn duel xl">🎮 DUEL 2P (J1 vs J2)</button>
            <button id="btnPlayEndless" class="gt-btn">∞ MODE INFINI</button>
            <button id="btnPlayPractice" class="gt-btn">🚩 PRACTICE (CHECKPOINT C)</button>
            <button id="btnPlayBossRush" class="gt-btn gold">⚔ BOSS RUSH ${profile.bestBossRushSec > 0 ? `(${profile.bestBossRushSec.toFixed(1)}s)` : ''}</button>
            <button id="btnPlayDemo" class="gt-btn">📺 DÉMO TV (IA)</button>
          </div>
          ${settings.tournament ? '<div class="gt-tourney-banner">🏆 MODE TOURNOI ÉQUITABLE ACTIF</div>' : ''}
        </section>
        <section class="gt-panel">
          <h3>🏆 TOP 5 DU JOUR ${leaderboardService.isOnline() ? '(LIVE)' : '(LOCAL)'}</h3>
          <div class="gt-lb-list">${top5.length === 0 ? '<p class="gt-muted">Soyez le #1 du jour !</p>' : top5.map((e, i) => `<div class="gt-lb-row"><span>#${i + 1} ${e.name}</span><strong>${e.score.toLocaleString('fr-FR')} PTS</strong></div>`).join('')}</div>
          <h3 style="margin-top:12px;">🌟 TOP GÉNÉRAL</h3>
          <div class="gt-lb-list">${allTime.length === 0 ? '<p class="gt-muted">En attente de scores...</p>' : allTime.map((e, i) => `<div class="gt-lb-row"><span>#${i + 1} ${e.name} (Niv.${e.level})</span><strong>${e.score.toLocaleString('fr-FR')}</strong></div>`).join('')}</div>
        </section>
      </div>`;
    }
    if (this.activeTab === 'levels') {
      return `<div class="gt-levels-grid">${LEVELS.map((lv, idx) => {
        const pr = profileService.getLevelProgress(lv.num);
        const m = getLevelMedal(pr);
        const mi = m === 'gold' ? '🥇' : m === 'silver' ? '🥈' : m === 'bronze' ? '🥉' : '';
        return `<button class="gt-level-card ${lv.isGrail ? 'grail' : ''}" data-lv-idx="${idx}" style="border-left:4px solid ${BIOME_META[lv.biome].accent}">
          <div class="gt-lv-top"><strong>NIV.${lv.num} ${mi}</strong><span>${MODE_META[lv.mode].icon} ${pr.bestPct}%</span></div>
          <div class="gt-lv-name">${lv.name}</div>
          <div class="gt-lv-bot"><span>${BIOME_META[lv.biome].label}</span><span class="gt-coins">${pr.coins.map((c) => (c ? '★' : '☆')).join('')}</span></div>
        </button>`;
      }).join('')}</div>`;
    }
    if (this.activeTab === 'garage') {
      return `<div><h3>🎨 LIVRÉES 3D (★ ${profile.bankedTickets})</h3>
        <div class="gt-skin-grid">${SKINS.map((sk) => {
          const owned = Boolean(profile.unlockedSkins[sk.id]);
          const eq = profile.skinId === sk.id;
          return `<div class="gt-skin-card ${eq ? 'equipped' : ''}">
            <div class="gt-swatch" style="background:${sk.swatch};color:${sk.text}">GT 25</div>
            <strong>${sk.name}</strong><small>${sk.desc}</small>
            <button class="gt-btn ${eq ? 'primary' : ''}" data-skin="${sk.id}" ${!owned && profile.bankedTickets < sk.cost ? 'disabled' : ''}>${eq ? '✓ ÉQUIPÉ' : owned ? 'ÉQUIPER' : `★ DÉBLOQUER (${sk.cost})`}</button>
          </div>`;
        }).join('')}</div>
        <h3 style="margin-top:14px;">🔧 AMÉLIORATIONS</h3>
        <div class="gt-upg-grid">${UPGRADE_DEFS.map((u) => {
          const lv = profile.upgrades[u.id] || 0;
          const cost = lv < 3 ? u.costs[lv] : 0;
          return `<div class="gt-upg-card"><strong>${u.icon} ${u.name} (${lv}/3)</strong><small>${u.desc}</small>
            <button class="gt-btn" data-upg="${u.id}" ${lv >= 3 || profile.bankedTickets < cost ? 'disabled' : ''}>${lv >= 3 ? '✓ MAX' : `AMÉLIORER (★ ${cost})`}</button></div>`;
        }).join('')}</div></div>`;
    }
    if (this.activeTab === 'missions') {
      const missions = profileService.getDailyMissions();
      const km = (profile.pilotStats.distanceM || 0) / 1000;
      return `<div class="gt-missions-wrap">
        <div class="gt-panel"><h3>${cs.isPlatinum ? '👑 PLATINE 100 % !' : `🏆 CHASSE AU 100 % : ${cs.pct} %`}</h3>
          <div class="gt-progress-bar"><div style="width:${cs.pct}%"></div></div>
          <p class="gt-sub">Niveaux ${cs.lvDone}/${cs.totalLevels} • Pièces ${cs.totalCoins}/${cs.maxCoins} • Or 🥇 ${cs.goldMedals} • Trophées ${cs.badgeDone}/${cs.badgeTotal}</p></div>
        <div class="gt-panel"><h3>🛣️ ODOMÈTRE — ${km.toFixed(2)} KM</h3>
          <div class="gt-km-row">${KM_MILESTONES.map((m) => `<div class="gt-km-chip ${km >= m.km ? 'done' : ''}"><strong>${m.km} km</strong><span>${m.label}</span><small>+${m.reward} ★</small></div>`).join('')}</div></div>
        <div class="gt-panel"><h3>📅 MISSIONS DU JOUR</h3>
          <div class="gt-km-row">${MISSION_DEFS.map((m) => { const cur = missions[m.id] || { progress: 0, claimed: false }; return `<div class="gt-km-chip ${cur.claimed ? 'done' : ''}"><strong>${m.title}</strong><span>${cur.progress}/${m.target}</span><small>+${m.reward} ★</small></div>`; }).join('')}</div></div>
        <div class="gt-panel"><h3>🏅 LES 12 TROPHÉES</h3>
          <div class="gt-trophy-grid">${TROPHY_LIST.map((t) => `<div class="gt-trophy-card ${profile.unlockedBadges[t.id] ? 'unlocked' : ''}"><span>${t.icon}</span><div><strong>${t.title}</strong><small>${t.desc} (+${t.reward} ★)</small></div></div>`).join('')}</div></div>
      </div>`;
    }
    if (this.activeTab === 'options') {
      return `<div class="gt-panel gt-options-grid">
        <label class="gt-opt-row"><span>🔊 Audio global</span><button class="gt-btn ${settings.soundOn ? 'primary' : ''}" data-opt="soundOn">${settings.soundOn ? 'ON' : 'OFF'}</button></label>
        <label class="gt-opt-row"><span>🎲 Seed déterministe</span><button class="gt-btn ${settings.deterministic ? 'primary' : ''}" data-opt="deterministic">${settings.deterministic ? 'FIXE' : 'ALÉATOIRE'}</button></label>
        <label class="gt-opt-row"><span>🏆 Mode Tournoi Équitable</span><button class="gt-btn ${settings.tournament ? 'primary' : ''}" data-opt="tournament">${settings.tournament ? 'ACTIF' : 'OFF'}</button></label>
        <label class="gt-opt-row"><span>⚡ Auto-Retry (0,6s)</span><button class="gt-btn ${settings.autoRetry ? 'primary' : ''}" data-opt="autoRetry">${settings.autoRetry ? 'ON' : 'OFF'}</button></label>
        <label class="gt-opt-row"><span>📳 Tremblement Caméra 3D</span><button class="gt-btn ${settings.shake ? 'primary' : ''}" data-opt="shake">${settings.shake ? 'ON' : 'OFF'}</button></label>
        <label class="gt-opt-row"><span>📊 Compteur FPS</span><button class="gt-btn ${settings.showFps ? 'primary' : ''}" data-opt="showFps">${settings.showFps ? 'ON' : 'OFF'}</button></label>
      </div>`;
    }
    return `<div class="gt-panel gt-help">
      <h3>🎮 COMMANDES</h3>
      <ul>
        <li><strong>Solo</strong> : <code>Espace</code> / <code>W</code> / <code>↑</code> / Clic / Tactile • <code>C</code> Checkpoint • <code>R</code> Rejouer • <code>P</code> Pause</li>
        <li><strong>Duel 2P</strong> : J1 = <code>Espace</code>/<code>W</code>/Manette 1/Tactile Droit • J2 = <code>↑</code>/<code>Entrée</code>/Manette 2/Tactile Gauche</li>
      </ul>
      <h3 style="margin-top:10px;">🚀 LES 6 MODES 3D</h3>
      <ul>${Object.values(MODE_META).map((m) => `<li><strong>${m.icon} ${m.label}</strong> — ${m.hint}</li>`).join('')}</ul>
    </div>`;
  }

  private bindMenuActions(): void {
    this.uiOverlay.querySelectorAll<HTMLButtonElement>('[data-diff]').forEach((b) => {
      b.addEventListener('click', () => { profileService.getProfile().diffId = b.dataset.diff as DifficultyId; profileService.save(); sfx.playClick(); this.renderMenu(); });
    });
    this.uiOverlay.querySelector('#btnPlayCampaign')?.addEventListener('click', () => { sfx.unlock(); this.startRun({ levelIdx: profileService.getProfile().lastLevelIdx }); });
    this.uiOverlay.querySelector('#btnPlayDuel')?.addEventListener('click', () => { sfx.unlock(); this.startRun({ levelIdx: 0, isDuel: true }); });
    this.uiOverlay.querySelector('#btnPlayEndless')?.addEventListener('click', () => { sfx.unlock(); this.startRun({ levelIdx: 0, isEndless: true }); });
    this.uiOverlay.querySelector('#btnPlayPractice')?.addEventListener('click', () => { sfx.unlock(); this.startRun({ levelIdx: profileService.getProfile().lastLevelIdx, isPractice: true }); });
    this.uiOverlay.querySelector('#btnPlayBossRush')?.addEventListener('click', () => { sfx.unlock(); this.startRun({ isBossRush: true }); });
    this.uiOverlay.querySelector('#btnPlayDemo')?.addEventListener('click', () => { sfx.unlock(); this.startRun({ levelIdx: 0, isDemo: true }); });
    this.uiOverlay.querySelectorAll<HTMLButtonElement>('[data-lv-idx]').forEach((b) => {
      b.addEventListener('click', () => { sfx.unlock(); this.startRun({ levelIdx: Number(b.dataset.lvIdx || 0) }); });
    });
    this.uiOverlay.querySelectorAll<HTMLButtonElement>('[data-skin]').forEach((b) => {
      b.addEventListener('click', () => { if (profileService.buyOrEquipSkin(b.dataset.skin as SkinId)) { sfx.playNewRecord(); this.renderMenu(); } });
    });
    this.uiOverlay.querySelectorAll<HTMLButtonElement>('[data-upg]').forEach((b) => {
      b.addEventListener('click', () => { if (profileService.buyUpgrade(b.dataset.upg as UpgradeId)) { sfx.playNewRecord(); this.renderMenu(); } });
    });
    this.uiOverlay.querySelectorAll<HTMLButtonElement>('[data-opt]').forEach((b) => {
      b.addEventListener('click', () => {
        const k = b.dataset.opt as keyof ReturnType<typeof profileService.getSettings>;
        profileService.updateSettings({ [k]: !profileService.getSettings()[k] });
        sfx.playClick();
        this.renderMenu();
      });
    });
  }

  private openProfileModal(): void {
    const profiles = profileService.listProfiles();
    const active = profileService.getActiveName();
    const modal = document.createElement('div');
    modal.className = 'gt-modal-backdrop';
    modal.innerHTML = `<div class="gt-modal"><h2>👤 PROFILS TV</h2>
      <div class="gt-profile-chips">${profiles.map((p) => `<button class="gt-btn ${p.name === active ? 'primary' : ''}" data-prof="${p.name.replace(/"/g, '&quot;')}">${p.name} (★${p.data.bankedTickets})</button>`).join('')}</div>
      <form id="newProfForm" class="gt-input-row" style="margin-top:12px;"><input id="newProfInput" type="text" maxlength="14" placeholder="Nouveau pilote..." /><button type="submit" class="gt-btn primary">+ CRÉER</button></form>
      <div class="gt-btn-row"><button id="btnCloseProf" class="gt-btn">FERMER</button></div></div>`;
    this.uiOverlay.appendChild(modal);
    modal.querySelectorAll<HTMLButtonElement>('[data-prof]').forEach((b) => b.addEventListener('click', () => { profileService.switchProfile(b.dataset.prof!); this.renderMenu(); }));
    modal.querySelector('#newProfForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = modal.querySelector<HTMLInputElement>('#newProfInput')?.value.trim();
      if (v) { profileService.switchProfile(v); this.renderMenu(); }
    });
    modal.querySelector('#btnCloseProf')?.addEventListener('click', () => modal.remove());
  }
}
