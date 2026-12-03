import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { sfx, SOUNDTRACK_LIST, type TrackId } from '../audio/SoundFX';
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
import { BIOME_META, BOSS_CONFIGS, CHRISTMAS_SPECIAL_LEVEL, LEVELS, type BiomeId, type LevelDef } from '../config/levels';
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
import { CameraRig3D } from '../rendering3d/CameraRig3D';
import { PX_PER_UNIT, toWorldX, toWorldY } from '../rendering3d/Coord3D';
import { JuiceFX3D } from '../rendering3d/JuiceFX3D';
import { Ghost3D, Vehicle3D } from '../rendering3d/Vehicle3D';
import { World3D, type Projectile3DState } from '../rendering3d/World3D';
import { getCountdownToMidnight, getTodayDailyChallenge, type DailyChallengeConfig } from '../config/dailyChallenge';
import { leaderboardService, type GhostSample } from '../services/leaderboardService';
import { submitUserFeedback, type FeedbackCategory } from '../services/feedbackService';
import { profileService, type ToastNotice } from '../services/profileService';
import { ICONS } from '../ui/icons';

type AppView = 'menu' | 'garage' | 'levels' | 'playing';
type DrawerTab = 'none' | 'play' | 'missions' | 'options' | 'help' | 'leaderboard' | 'feedback';

export interface RunOptions {
  levelIdx?: number;
  isEndless?: boolean;
  isPractice?: boolean;
  isBossRush?: boolean;
  isDemo?: boolean;
  isDuel?: boolean;
  isDailyChallenge?: boolean;
  isExpress60?: boolean;
  isChristmas?: boolean;
}

const MODE_LIST: PlayMode[] = ['cube', 'rocket', 'inverted', 'ball', 'wave', 'spider'];
const MENU_BIOMES: BiomeId[] = ['prestige', 'warehouse', 'aero', 'cea_wafer', 'follow_gt'];

export class GameApp3D {
  private readonly container: HTMLElement;
  private readonly uiOverlay: HTMLElement;
  private readonly hudLayer: HTMLElement;
  private readonly fxLayer: HTMLElement;

  // Three.js WebGL2 + Bloom
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly composer: EffectComposer;
  private readonly bloomPass: UnrealBloomPass;

  // 3D Subsystems
  private readonly biome3D: Biome3DManager;
  private readonly world3D: World3D;
  private readonly camRig: CameraRig3D;
  private readonly p1Mesh: Vehicle3D;
  private readonly p2Mesh: Vehicle3D;
  private readonly ghostMesh: Ghost3D;
  private readonly bossMesh: Boss3D;
  private readonly juice3D: JuiceFX3D;
  private readonly turntableMesh: THREE.Mesh;
  private dailyConfig: DailyChallengeConfig | null = null;

  // Engine
  private readonly inputMgr = new InputManager();
  private readonly demoAI = new DemoAI();
  private generator!: LevelGenerator;

  private view: AppView = 'menu';
  private drawer: DrawerTab = 'none';
  private missionsTab: 'season' | 'daily' | 'trophies' = 'season';
  private garageTab: 'skins' | 'skills' = 'skins';
  private lbTab: 'daily' | 'world' | 'me' = 'daily';
  private fbCategory: FeedbackCategory = 'idea';
  private fbRating = 5;
  private fbSent = false;
  private fbError = '';
  private garagePreviewMode: PlayMode = 'cube';
  private garagePreviewSkin: SkinId | null = null;
  private garageYaw = 0;
  private garagePitch = 0;
  private garageDragging = false;
  private garageLastX = 0;
  private garageLastY = 0;
  private selectedMapLvIdx = 0;
  private selectedChapter = 0;
  private runOpts: RunOptions = {};

  private levelIdx = 0;
  private level: LevelDef = LEVELS[0];
  private diffId: DifficultyId = 'standard';

  private p1: PlayerPhysicsState = createPlayerState(340, 'cube');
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
  private expressTimer = 60;

  private speedPortalMult = 1;
  private turboBoostTimer = 0;
  private abilityCharge = 100; // 0..100 for Active Dash + EMP!
  private dashEmpTimer = 0;
  private countdownTimer = 0;
  private photoFinishTimer = 0;
  private photoFinishCallback: (() => void) | null = null;
  private bossPhase2Triggered = false;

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
  private idleMenuSec = 0;
  private hudDirtyAcc = 0;

  private lastFrameMs = performance.now();
  private fpsSmooth = 60;
  private lowFpsSec = 0;
  private autoPerfMode = false;

  constructor(container: HTMLElement, uiOverlay: HTMLElement) {
    this.container = container;
    this.uiOverlay = uiOverlay;

    const appEl = document.getElementById('app')!;
    this.hudLayer = document.createElement('div');
    this.hudLayer.id = 'gt-hud-layer';
    appEl.appendChild(this.hudLayer);

    this.fxLayer = document.createElement('div');
    this.fxLayer.id = 'gt-fx-layer';
    appEl.appendChild(this.fxLayer);

    // 1. Adaptive WebGL2 Renderer (Smart TV & Low-End GPU friendly!)
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    const initDpr = window.innerWidth >= 1600 ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    this.renderer.setPixelRatio(initDpr);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.container.appendChild(this.renderer.domElement);

    // 2. Scene, Subtle Studio PBR Environment Map (zero white blowout!) & Camera Rig
    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.28;
    pmrem.dispose();
    this.camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.5, 240);
    this.camRig = new CameraRig3D(this.camera);

    // 3. Cinema-Calibrated Half-Res Bloom (threshold 0.96 = walls/steel NEVER blow out!)
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(window.innerWidth * 0.5)), Math.max(1, Math.floor(window.innerHeight * 0.5))),
      0.14,
      0.28,
      0.96,
    );
    this.composer.addPass(this.bloomPass);

    // 4. 3D Subsystems
    this.biome3D = new Biome3DManager(this.scene);
    this.world3D = new World3D(this.scene);
    this.p1Mesh = new Vehicle3D(this.scene, false);
    this.p2Mesh = new Vehicle3D(this.scene, true);
    this.p2Mesh.root.visible = false;
    this.ghostMesh = new Ghost3D(this.scene);
    this.bossMesh = new Boss3D(this.scene);
    this.juice3D = new JuiceFX3D();
    this.scene.add(this.juice3D.group);

    // 3D Lit Turntable Pedestal for Garage 3D mode!
    this.turntableMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.6, 0.5, 32),
      new THREE.MeshStandardMaterial({
        color: 0x0c1e3a,
        emissive: 0xf5ca4c,
        emissiveIntensity: 0.45,
        metalness: 0.88,
        roughness: 0.2,
      }),
    );
    this.turntableMesh.position.set(-15, 0.25, 0);
    this.turntableMesh.visible = false;
    this.scene.add(this.turntableMesh);

    this.biome3D.setBiome('prestige');
    this.inputMgr.attach(this.renderer.domElement);

    // Interactive 360° + Vertical Tilt Drag-to-Rotate inside the 3D Showroom Garage (works on mouse & touch!)
    window.addEventListener('pointerdown', (e) => {
      if (this.view !== 'garage') return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('.gt-garage-panel, button, select, input')) return;
      this.garageDragging = true;
      this.garageLastX = e.clientX;
      this.garageLastY = e.clientY;
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.garageDragging || this.view !== 'garage') return;
      this.garageYaw += (e.clientX - this.garageLastX) * 0.012;
      this.garagePitch = Math.max(-0.45, Math.min(0.45, this.garagePitch + (e.clientY - this.garageLastY) * 0.008));
      this.garageLastX = e.clientX;
      this.garageLastY = e.clientY;
    });
    window.addEventListener('pointerup', () => {
      this.garageDragging = false;
    });
    window.addEventListener(
      'wheel',
      (e) => {
        if (this.view !== 'garage') return;
        const target = e.target as HTMLElement | null;
        if (target?.closest('.gt-garage-panel')) return;
        this.camRig.adjustGarageZoom(e.deltaY > 0 ? 0.08 : -0.08);
      },
      { passive: true },
    );

    window.addEventListener('resize', () => this.onResize());
    leaderboardService.startRealtimeSync();
    leaderboardService.subscribe(() => {
      if (this.view === 'menu' && this.drawer === 'none') this.renderTitleScreen();
    });
    profileService.onToast((t) => this.showToast(t));

    // Reset 45s TV Attract Mode timer on any user interaction
    const resetIdle = () => {
      this.idleMenuSec = 0;
    };
    window.addEventListener('pointerdown', resetIdle, { passive: true });
    window.addEventListener('keydown', resetIdle, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        sfx.stopMusic();
        if (this.view === 'playing' && !this.ended && !this.paused && !this.runOpts.isDemo) {
          this.paused = true;
          this.showPauseOverlay();
        }
      }
    });

    this.renderTitleScreen();
    requestAnimationFrame((now) => this.loop(now));
  }

  private onResize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const isPerf = this.autoPerfMode || Boolean(profileService.getSettings().tvPerfMode);
    const dpr = isPerf ? (w >= 1600 ? 0.8 : 1) : w >= 1600 ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    this.renderer.setPixelRatio(dpr);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
  }

  private loop(nowMs: number): void {
    requestAnimationFrame((t) => this.loop(t));
    if (document.hidden) {
      this.lastFrameMs = nowMs;
      return;
    }
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;
    this.fpsSmooth += (1 / dt - this.fpsSmooth) * 0.1;

    // Auto-Adaptive 60 FPS: if < 42 FPS for 1.5s, switch to direct WebGL rendering (no Bloom + no CSS blur!)
    if (!this.autoPerfMode) {
      if (this.fpsSmooth < 42) {
        this.lowFpsSec += dt;
        if (this.lowFpsSec >= 1.5) {
          this.autoPerfMode = true;
          document.body.classList.add('gt-perf-mode');
          this.onResize();
        }
      } else {
        this.lowFpsSec = Math.max(0, this.lowFpsSec - dt);
      }
    }

    const usePerf = this.autoPerfMode || Boolean(profileService.getSettings().tvPerfMode);
    document.body.classList.toggle('gt-perf-mode', usePerf);

    if (this.view === 'menu') {
      this.updateTitleShowcase(dt);
    } else if (this.view === 'garage') {
      this.updateGarageTurntable(dt);
    } else if (this.view === 'levels') {
      this.updateLevelMapShowcase(dt);
    } else {
      const juiceScale = this.juice3D.stepTimeScale(dt);
      this.updateGame(dt * juiceScale);
    }

    if (usePerf) {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }
  }

  private updateTitleShowcase(dt: number): void {
    this.timeSec += dt;
    if (this.drawer === 'none') {
      this.idleMenuSec += dt;
      if (this.idleMenuSec >= 45) {
        this.idleMenuSec = 0;
        this.startRun({ levelIdx: 0, isDemo: true });
        return;
      }
    } else {
      this.idleMenuSec = 0;
    }
    this.turntableMesh.visible = false;
    const biome = MENU_BIOMES[Math.floor(this.timeSec / 7.5) % MENU_BIOMES.length];
    this.biome3D.setBiome(biome);
    this.biome3D.update(10 * dt, this.timeSec);

    this.p1.alive = true;
    this.p1.mode = 'cube';
    this.p1.gravityDir = 1;
    this.p1.waveTrail = [];
    this.p1.x = 640;
    this.p1.y = GROUND_Y - this.p1.h;
    this.p1.rotation = 0;
    this.p1.scaleX = 1;
    this.p1.scaleY = 1;
    if (
      this.obstacles.length ||
      this.collectibles.length ||
      this.pads.length ||
      this.orbs.length ||
      this.portals.length ||
      this.projectiles.length
    ) {
      this.obstacles = [];
      this.collectibles = [];
      this.pads = [];
      this.orbs = [];
      this.portals = [];
      this.projectiles = [];
      this.world3D.sync([], [], [], [], [], [], this.timeSec);
    }
    this.p1Mesh.sync(
      this.p1,
      profileService.getProfile().skinId,
      this.timeSec,
      dt,
      false,
      false,
      profileService.getCompletionStats().isPlatinum,
    );
    this.p1Mesh.root.rotation.y = 0.22;
    this.p2Mesh.root.visible = false;
    this.bossMesh.sync(null, this.timeSec);
    this.ghostMesh.sync(false, 0, 0, this.timeSec);

    this.camRig.updateTitleCamera(dt, this.timeSec);
  }

  private updateGarageTurntable(dt: number): void {
    this.timeSec += dt;
    this.biome3D.setBiome('prestige');
    this.biome3D.update(2.2 * dt, this.timeSec);
    if (!this.garageDragging) {
      this.garageYaw += dt * 0.65;
    }

    this.turntableMesh.visible = true;
    this.turntableMesh.position.set(0, 0.25, 0);
    this.turntableMesh.rotation.y = this.garageYaw;

    this.p1.alive = true;
    this.p1.mode = this.garagePreviewMode;
    this.p1.gravityDir = 1;
    this.p1.x = 640;
    this.p1.y = GROUND_Y - this.p1.h - (this.garagePreviewMode === 'rocket' || this.garagePreviewMode === 'wave' ? 38 : 12);
    this.p1.rotation = 0;
    this.p1.scaleX = 1.25;
    this.p1.scaleY = 1.25;

    const showSkin = this.garagePreviewSkin ?? profileService.getProfile().skinId;
    this.p1Mesh.sync(
      this.p1,
      showSkin,
      this.timeSec,
      dt,
      false,
      false,
      profileService.getCompletionStats().isPlatinum,
    );
    this.p1Mesh.root.rotation.y = this.garageYaw;
    this.p1Mesh.root.rotation.x = this.garagePitch;
    this.p2Mesh.root.visible = false;
    this.bossMesh.sync(null, this.timeSec);
    this.ghostMesh.sync(false, 0, 0, this.timeSec);

    this.camRig.updateGarageCamera(dt);
  }

  private updateLevelMapShowcase(dt: number): void {
    this.timeSec += dt;
    const lv = LEVELS[this.selectedMapLvIdx] || LEVELS[0];
    this.turntableMesh.visible = false;
    // Live 3D Biome morphs immediately to the selected level's world!
    this.biome3D.setBiome(lv.biome);
    this.biome3D.update(13 * dt, this.timeSec);

    // Live 3D vehicle preview matches the selected level's gameplay mode!
    this.p1.alive = true;
    this.p1.mode = lv.mode;
    this.p1.gravityDir = lv.mode === 'inverted' ? -1 : 1;
    this.p1.x = 640;
    this.p1.y = lv.mode === 'inverted' ? CEIL_Y + 6 : lv.mode === 'rocket' || lv.mode === 'wave' ? 250 : GROUND_Y - this.p1.h;
    this.p1.rotation = 0;
    this.p1.scaleX = 1.05;
    this.p1.scaleY = 1.05;
    this.p1Mesh.sync(
      this.p1,
      profileService.getProfile().skinId,
      this.timeSec,
      dt,
      false,
      false,
      profileService.getCompletionStats().isPlatinum,
    );
    this.p1Mesh.root.rotation.y = 0.18;
    this.p2Mesh.root.visible = false;

    // If the selected level is a Boss level, show the live 3D Boss hovering in the background!
    if (lv.boss) {
      const bcfg = BOSS_CONFIGS[lv.boss];
      this.bossMesh.sync(
        {
          cfg: bcfg,
          x: LOGICAL_W - 220,
          y: 230 + Math.sin(this.timeSec * 2.2) * 35,
          hp: bcfg.baseHp,
          maxHp: bcfg.baseHp,
          hitFlash: 0,
          fireTimer: 9,
          telegraphTimer: 0,
          shieldActive: bcfg.shield,
        },
        this.timeSec,
      );
    } else {
      this.bossMesh.sync(null, this.timeSec);
    }
    this.ghostMesh.sync(false, 0, 0, this.timeSec);
    this.camRig.updateTitleCamera(dt, this.timeSec);
  }

  // ===========================================================================
  // GAMEPLAY
  // ===========================================================================
  public startRun(opts: RunOptions): void {
    this.runOpts = opts;
    this.view = 'playing';
    this.drawer = 'none';
    this.turntableMesh.visible = false;
    this.p1Mesh.root.rotation.y = 0;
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
    this.abilityCharge = 100;
    this.dashEmpTimer = 0;
    this.turboBoostTimer = 0;
    this.expressTimer = 60;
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

    if (opts.isDuel) {
      this.countdownTimer = 2.4;
      this.showBanner('🎮 DUEL 2P — PRÊTS ? 3 • 2 • 1 • GO !', '#38bdf8');
    }
  }

  private startLevel(idx: number, keepScore: boolean): void {
    this.juice3D.clear();
    if (this.runOpts.isChristmas) {
      this.dailyConfig = null;
      this.levelIdx = 0;
      this.level = CHRISTMAS_SPECIAL_LEVEL;
    } else if (this.runOpts.isDailyChallenge) {
      this.dailyConfig = getTodayDailyChallenge();
      this.levelIdx = 0;
      this.level = this.dailyConfig.levelDef;
    } else {
      this.dailyConfig = null;
      this.levelIdx = Math.max(0, Math.min(LEVELS.length - 1, idx));
      this.level = LEVELS[this.levelIdx];
    }
    this.biome3D.setBiome(this.level.biome);
    this.world3D.setBiomeTheme(BIOME_META[this.level.biome].accent, this.level.biome === 'christmas');

    this.levelTime = 0;
    this.nextSpawnX = 820;
    this.speedPortalMult = 1;
    this.turboBoostTimer = 0;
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

    this.bossPhase2Triggered = false;
    this.photoFinishTimer = 0;
    this.photoFinishCallback = null;

    const seed = this.dailyConfig
      ? this.dailyConfig.seed
      : profileService.getSettings().deterministic
        ? (this.level.num * 2654435761) >>> 0
        : (Date.now() ^ (this.level.num * 9973)) >>> 0;
    this.generator = new LevelGenerator(seed, this.level.mode);

    this.p1 = createPlayerState(340, this.level.mode);
    const diff = DIFFICULTIES[this.diffId];
    if (!this.dailyConfig?.modifier.oneLife) {
      if (diff.startShield || profileService.getUpgradeLevel('armor') >= 3) {
        this.p1.hasShield = true;
      }
      if (profileService.getUpgradeLevel('second_wind') >= 1) {
        this.p1.extraShields += 1;
      }
    }
    if (this.runOpts.isChristmas) {
      this.showBanner('🎄 SPÉCIAL NOËL — LE PÈRE FOUETTARD ATTAQUE !', '#ef4444');
    }

    if (this.dailyConfig) {
      this.showBanner(`📅 ${this.dailyConfig.levelDef.name} — ${this.dailyConfig.modifier.name}`, this.dailyConfig.modifier.accent);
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
      this.triggerShake(0.45, 0.35);
      if (profileService.getUpgradeLevel('boss_slayer') >= 1) {
        this.superParcels += 2;
      }
      this.showBanner(`⚠️ ALERTE BOSS — ${bcfg.name}`, '#ef4444');
    } else {
      this.boss = null;
      if (!this.runOpts.isDuel) {
        this.showBanner(`NIVEAU ${this.level.num} • ${this.level.name.toUpperCase()}`, BIOME_META[this.level.biome].accent);
      }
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

    sfx.startMusic(this.level.biome, this.level.boss || false);
  }

  private updateGame(dt: number): void {
    const inp = this.inputMgr.poll();

    if (this.runOpts.isDemo && (inp.p1.justPressed || inp.pauseJustPressed)) {
      this.returnToMenu();
      return;
    }

    if (inp.cameraJustPressed) {
      const nextPreset = this.camRig.cyclePreset();
      sfx.playClick();
      this.spawnFloatingPopup(`🎥 CAMÉRA : ${nextPreset}`, '#38bdf8');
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

    if (this.countdownTimer > 0) {
      this.countdownTimer = Math.max(0, this.countdownTimer - dt);
      this.syncVisualsAndCamera(dt);
      return;
    }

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

    if (this.runOpts.isExpress60 && this.countdownTimer <= 0) {
      this.expressTimer -= dt;
      if (this.expressTimer <= 0) {
        this.expressTimer = 0;
        this.ended = true;
        sfx.playNewRecord();
        this.showEndOverlay(`🚚 LIVRAISON EXPRESS TERMINÉE ! (${Math.floor(this.score).toLocaleString('fr-FR')} PTS)`, true);
        return;
      }
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    // Cinematic Photo-Finish Slow-Motion (0.32x time dilation + fireworks!)
    if (this.photoFinishTimer > 0) {
      this.photoFinishTimer -= dt;
      const slowDt = dt * 0.32;
      this.timeSec += slowDt;
      this.biome3D.update(3 * slowDt, this.timeSec, sfx.getBeatPulse());
      this.syncVisualsAndCamera(dt);
      if (this.photoFinishTimer <= 0) {
        const cb = this.photoFinishCallback;
        this.photoFinishCallback = null;
        cb?.();
      }
      return;
    }

    // Active Ability: DASH TURBO + EMP SHOCKWAVE (Shift / E / LT / HUD Button)
    if (inp.abilityJustPressed && this.abilityCharge >= 100 && !this.runOpts.isDemo) {
      this.abilityCharge = 0;
      const dashBonus = profileService.getUpgradeLevel('dash_power') * 0.26;
      this.dashEmpTimer = 0.48 + dashBonus;
      this.turboBoostTimer = Math.max(this.turboBoostTimer, 0.9 + dashBonus * 0.5);
      this.hitstopTimer = 0.035;
      this.triggerShake(0.6, 0.22);
      this.p1Mesh.triggerEmpRing();
      sfx.playFever();
      this.world3D.spawnBurst(this.p1.x + 30, this.p1.y + 24, 28, 0x22d3ee);
      // EMP destroys all enemy projectiles on screen!
      const cleared = this.projectiles.filter((pr) => !pr.fromPlayer).length;
      this.projectiles = this.projectiles.filter((pr) => pr.fromPlayer);
      this.spawnFloatingPopup(cleared > 0 ? `⚡ DASH EMP (${cleared} TIR ANNULÉ !)` : '⚡ DASH TURBO !', '#22d3ee');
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
      this.spawnFloatingPopup('🚩 CHECKPOINT POSÉ !', '#4ade80');
    }

    this.timeSec += dt;
    this.levelTime += dt;
    if (this.runOpts.isBossRush) this.bossRushSec += dt;

    // Recharge Active Ability smoothly (boosted by Condensateur EMP skill!)
    const empRateMul = 1 + [0, 0.25, 0.5, 0.8][profileService.getUpgradeLevel('emp_cd')] || 1;
    this.abilityCharge = Math.min(100, this.abilityCharge + dt * 13 * empRateMul);
    if (this.dashEmpTimer > 0) this.dashEmpTimer = Math.max(0, this.dashEmpTimer - dt);
    if (this.turboBoostTimer > 0) this.turboBoostTimer = Math.max(0, this.turboBoostTimer - dt);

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
    const turboMul = this.turboBoostTimer > 0 ? 1.24 : 1.0;
    const speedPx = this.level.speed * diff.speedMult * this.speedPortalMult * slowMul * feverSpeedMul * turboMul;
    const dx = speedPx * dt;

    const beatPulse = sfx.getBeatPulse();
    this.biome3D.update(dx / PX_PER_UNIT, this.timeSec, beatPulse);

    this.distanceM += dx / 18;
    if (!this.runOpts.isDemo && !this.runOpts.isPractice) {
      const m500 = Math.floor(this.distanceM / 500);
      if (m500 > this.lastEndurance500m) {
        this.lastEndurance500m = m500;
        this.score += 250;
        const tGain = 2 + (profileService.getUpgradeLevel('golden_touch') >= 1 ? 1 : 0);
        this.ticketsRun += tGain;
        profileService.addTickets(tGain);
        sfx.playBadge();
        this.world3D.spawnBurst(this.p1.x + 25, this.p1.y, 26, 0xf5ca4c);
        this.spawnFloatingPopup(`🛣️ ${m500 * 500}m ENDURANCE +250 PTS (+${tGain}★) !`, '#f5ca4c');
      }
    }

    const upgScoreMul = 1 + profileService.getUpgradeLevel('score') * 0.05;
    const feverMul = this.feverTimer > 0 ? 3 : 1;
    const overMul = this.overdriveTimer > 0 ? 2 : 1;
    const dailyScoreMul = this.dailyConfig ? this.dailyConfig.modifier.scoreMul : 1;
    this.score += dt * 42 * diff.scoreMult * upgScoreMul * this.permScoreMult * feverMul * overMul * dailyScoreMul;

    // 3D Juice FX: Flow x2 / x3 / Turbo / Fever speed lines + sparks + confetti + shockwaves
    const flowLineIntensity =
      this.feverTimer > 0 || this.turboBoostTimer > 0 || this.dashEmpTimer > 0
        ? 1.0
        : this.combo >= 18
          ? 0.92
          : this.combo >= 8
            ? 0.55
            : this.dailyConfig?.modifier.flowOverdrive
              ? 0.45
              : 0;
    this.juice3D.update(dt, speedPx / PX_PER_UNIT, flowLineIntensity);

    const progressPct = this.boss
      ? ((this.boss.maxHp - this.boss.hp) / this.boss.maxHp) * 100
      : this.runOpts.isEndless
        ? (this.levelTime * 4) % 100
        : Math.min(100, (this.levelTime / this.level.dur) * 100);

    // Spawn chunks
    this.nextSpawnX -= dx;
    while (this.nextSpawnX < LOGICAL_W + 340) {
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
      // Daily Challenge "PLUIE DE PIÈCES" modifier: spawn extra golden ticket arc!
      if (this.dailyConfig?.modifier.coinRain) {
        const midX = (this.nextSpawnX + chunk.nextX) * 0.5;
        for (let ci = -1; ci <= 1; ci++) {
          this.collectibles.push({
            x: midX + ci * 56,
            y: 360 - Math.abs(ci) * 34,
            r: 18,
            kind: 'ticket',
            bobPhase: ci * 0.9,
          });
        }
      }
      this.nextSpawnX = chunk.nextX;
    }

    // Update dynamic obstacles (moving elevators, fragile countdown, rhythmic laser gates)
    for (const o of this.obstacles) {
      o.x -= dx;
      if (o.kind === 'moving_block' && o.baseY !== undefined) {
        o.y = o.baseY + Math.sin(this.timeSec * (o.freq || 2.2) + (o.phase || 0)) * (o.ampY || 44);
      } else if (o.kind === 'fragile_block' && o.steppedTimer !== undefined) {
        o.steppedTimer -= dt;
        if (o.steppedTimer <= 0) {
          o.destroyed = true;
          this.world3D.spawnBurst(o.x + o.w * 0.5, o.y + o.h * 0.5, 14, 0xfb923c);
        }
      } else if (o.kind === 'laser_gate') {
        o.laserActive = Math.sin(this.timeSec * 2.4 + (o.phase || 0)) > -0.15;
      }
    }
    for (const pd of this.pads) pd.x -= dx;
    for (const orb of this.orbs) orb.x -= dx;
    for (const pt of this.portals) pt.x -= dx;
    for (const c of this.collectibles) c.x -= dx;

    this.obstacles = this.obstacles.filter((o) => o.x + o.w > -120 && !o.destroyed);
    this.pads = this.pads.filter((pd) => pd.x + pd.w > -80);
    this.orbs = this.orbs.filter((orb) => orb.x > -80);
    this.portals = this.portals.filter((pt) => pt.x > -80);
    this.collectibles = this.collectibles.filter((c) => c.x > -80 && !c.collected);

    // Demo TV auto-cycles cinematic 3D cameras every 14s (2.5D -> ISO -> CHASE) for maximum wow-factor!
    if (this.runOpts.isDemo && Math.floor(this.timeSec / 14) !== Math.floor((this.timeSec - dt) / 14)) {
      const nextCam = this.camRig.cyclePreset();
      if (nextCam === 'TOP') this.camRig.cyclePreset(); // keep 2.5D, ISO & CHASE for TV presentation
    }

    // 120Hz Physics + Collision Engine
    const p1Ctrl = this.runOpts.isDemo
      ? this.demoAI.decide(this.p1, this.obstacles, this.orbs, speedPx, dt)
      : inp.p1;

    // Demo AI pro-move: intentionally fires DASH EMP shockwave on tight traps!
    if (this.runOpts.isDemo && 'wantDashEmp' in p1Ctrl && p1Ctrl.wantDashEmp && this.dashEmpTimer <= 0) {
      this.dashEmpTimer = 0.45;
      this.p1Mesh.triggerEmpRing();
      this.world3D.spawnBurst(this.p1.x + 30, this.p1.y + 24, 24, 0x22d3ee);
      this.spawnFloatingPopup('⚡ IA DASH EMP !', '#22d3ee');
    }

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
          this.juice3D.spawnJumpOrLandSparks(
            toWorldX(this.p1.x + 18),
            toWorldY(this.p1.y + this.p1.h),
            isDouble ? 'double' : 'jump',
          );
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
          this.juice3D.spawnShockwave(toWorldX(this.p1.x + 28), toWorldY(this.p1.y + 26), 0xfacc15, 3.2);
        },
        onLand: () => {
          this.world3D.spawnBurst(this.p1.x + 20, this.p1.y + this.p1.h, 6, 0xe2e8f0);
          this.juice3D.spawnJumpOrLandSparks(
            toWorldX(this.p1.x + 22),
            toWorldY(this.p1.y + this.p1.h),
            'land',
          );
        },
        onLethalObstacle: (o) => {
          if (this.bulldozerTimer > 0 || this.dashEmpTimer > 0) {
            o.destroyed = true;
            this.score += 35;
            this.hitstopTimer = 0.03;
            this.triggerShake(0.45, 0.14);
            sfx.playBossHit();
            this.world3D.spawnBurst(o.x + o.w * 0.5, o.y + o.h * 0.5, 22, 0x22d3ee);
            return;
          }
          this.handlePlayerHit(this.p1, false);
        },
      },
      this.dailyConfig?.modifier.gravityMul ?? 1.0,
    );

    if (this.p2 && this.p2.alive) {
      PhysicsController.step(this.p2, dt, inp.p2.held, inp.p2.justPressed, this.obstacles, this.orbs, speedPx, false, {
        onJump: (d) => sfx.playJump(d),
        onFlip: () => sfx.playFlip(),
        onSpiderTeleport: () => sfx.playSpiderTeleport(),
        onOrb: () => sfx.playOrb(),
        onLethalObstacle: () => this.handlePlayerHit(this.p2!, true),
      });
    }

    // Ghost sample
    this.ghostRecordAcc += dt;
    if (this.ghostRecordAcc >= 0.05 && this.ghostSamples.length < 2400) {
      this.ghostRecordAcc = 0;
      this.ghostSamples.push({ t: this.timeSec, y: this.p1.y + this.p1.h * 0.5, m: Math.max(0, MODE_LIST.indexOf(this.p1.mode)) });
    }

    // Magnet & Drone
    const magnetRange = (this.magnetTimer > 0 ? 280 : 0) + (this.droneTimer > 0 ? 260 : 0) + profileService.getUpgradeLevel('magnet') * 80;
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
        this.projectiles.push({ x: this.p1.x + 80, y: this.p1.y - 16, vx: 820, vy: (this.boss.y - (this.p1.y - 16)) * 1.4, r: 10, fromPlayer: true });
      }
    }

    this.handleTriggers(this.p1, false);
    if (this.p2 && this.p2.alive) this.handleTriggers(this.p2, true);

    if (this.boss) this.updateBoss(dt, diff.bossCadence);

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

    this.syncVisualsAndCamera(dt);

    // Update HUD smoothly (~30Hz DOM refresh for zero jank)
    this.hudDirtyAcc += dt;
    if (this.hudDirtyAcc >= 0.033) {
      this.hudDirtyAcc = 0;
      this.renderHud(progressPct);
    }
  }

  private syncVisualsAndCamera(dt: number): void {
    const profile = profileService.getProfile();
    const isPlat = profileService.getCompletionStats().isPlatinum;
    this.p1Mesh.sync(this.p1, profile.skinId, this.timeSec, dt, this.feverTimer > 0, this.bulldozerTimer > 0 || this.dashEmpTimer > 0, isPlat);
    if (this.p2) this.p2Mesh.sync(this.p2, 'cyber', this.timeSec, dt, false, false, false);
    this.bossMesh.sync(this.boss, this.timeSec);
    this.world3D.sync(this.obstacles, this.pads, this.orbs, this.portals, this.collectibles, this.projectiles, this.timeSec);

    const ghost = leaderboardService.getDailyGhost();
    if (ghost && ghost.samples.length > 0 && !this.runOpts.isDuel) {
      const s = ghost.samples[Math.min(ghost.samples.length - 1, Math.floor(this.timeSec * 20))];
      this.ghostMesh.sync(Boolean(s), 340, s ? s.y : 400, this.timeSec);
    } else {
      this.ghostMesh.sync(false, 0, 0, this.timeSec);
    }

    this.camRig.updateGameplayCamera(dt, {
      playerY: this.p1.y + this.p1.h * 0.5,
      playerVy: this.p1.vy,
      fever: this.feverTimer > 0,
      turbo: this.turboBoostTimer > 0 || this.dashEmpTimer > 0,
      bossActive: Boolean(this.boss),
      shakeEnabled: profileService.getSettings().shake,
    });
    this.bloomPass.strength = this.feverTimer > 0 || this.dashEmpTimer > 0 ? 0.85 : 0.48;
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
          if (!isP2) {
            this.generator.setMode(pt.kind);
            this.spawnFloatingPopup(`${MODE_META[pt.kind].icon} ${MODE_META[pt.kind].label.toUpperCase()}`, MODE_META[pt.kind].color);
          }
        }
      }
    }

    if (!isP2) {
      const pcx = p.x + p.w * 0.5;
      const pcy = p.y + p.h * 0.5;
      for (const c of this.collectibles) {
        if (c.collected) continue;
        if (Math.hypot(pcx - c.x, pcy - c.y) < c.r + 28) {
          c.collected = true;
          if (c.kind === 'ticket') {
            const gain = this.overdriveTimer > 0 ? 2 : 1;
            this.ticketsRun += gain;
            this.score += 35 * gain;
            this.addFever(12);
            this.abilityCharge = Math.min(100, this.abilityCharge + 10);
            this.styleScore += 6;
            sfx.playTicket();
            if (!this.runOpts.isDemo && !this.runOpts.isPractice) {
              profileService.addTickets(gain);
              profileService.progressMission('tickets', gain);
            }
            if (this.runOpts.isExpress60) {
              this.expressTimer = Math.min(60, this.expressTimer + 2.5);
              this.score += 120;
              this.spawnFloatingPopup('⏱ +2.5s EXPRESS !', '#22d3ee');
            }
            this.world3D.spawnBurst(c.x, c.y, 12, 0xf5ca4c);
          } else if (c.kind === 'turbo_ring') {
            this.turboBoostTimer = 1.4;
            this.score += 100;
            this.addFever(16);
            this.abilityCharge = Math.min(100, this.abilityCharge + 22);
            sfx.playPortal();
            this.world3D.spawnBurst(c.x, c.y, 24, 0x22d3ee);
            this.spawnFloatingPopup('🌀 ANNEAU TURBO +100 !', '#22d3ee');
          } else if (c.kind === 'coin') {
            this.coinsCollectedRun[c.coinIdx ?? 0] = true;
            this.score += 180;
            this.addFever(22);
            this.styleScore += 15;
            sfx.playSecretCoin();
            this.world3D.spawnBurst(c.x, c.y, 24, 0xfef08a);
            this.spawnFloatingPopup('⭐ PIÈCE SECRÈTE +180 !', '#fef08a');
          } else if (c.kind === 'shield') {
            p.hasShield = true;
            sfx.playOrb();
            this.world3D.spawnBurst(c.x, c.y, 16, 0x38bdf8);
            this.spawnFloatingPopup('🛡 BOUCLIER EPI !', '#38bdf8');
          } else if (c.kind === 'scanner') {
            sfx.playScannerBeep();
            this.score += 120;
            this.addFever(15);
            this.styleScore += 10;
            this.world3D.spawnBurst(c.x, c.y, 18, 0xef4444);
            this.spawnFloatingPopup('📡 SCAN FOLLOW GT +120 !', '#60a5fa');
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
          const flowMult = this.combo >= 10 ? 3 : this.combo >= 5 ? 2 : 1;
          this.score += 25 * flowMult;
          this.styleScore += 8 * flowMult;
          this.addFever(9);
          this.abilityCharge = Math.min(100, this.abilityCharge + 8);
          sfx.playNearMiss();
          if (this.combo === 5) this.spawnFloatingPopup('FLOW ×2 !', '#38bdf8');
          else if (this.combo === 10) this.spawnFloatingPopup('OVERDRIVE ×3 !', '#f5ca4c');
          else if (this.combo % 3 === 0) this.spawnFloatingPopup(`FRÔLEMENT ×${this.combo} !`, '#f5ca4c');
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

    // In Demo TV mode, if a rare extreme trap hits, trigger a badass EMP Smash instead of dying/blinking!
    if (this.runOpts.isDemo) {
      this.dashEmpTimer = 0.4;
      this.p1Mesh.triggerEmpRing();
      this.obstacles = this.obstacles.filter((o) => o.x > p.x + 160 || o.x + o.w < p.x - 40);
      this.world3D.spawnBurst(p.x + p.w * 0.5, p.y + p.h * 0.5, 22, 0x22d3ee);
      return;
    }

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
    const pct = this.boss ? ((this.boss.maxHp - this.boss.hp) / this.boss.maxHp) * 100 : Math.min(99, (this.levelTime / this.level.dur) * 100);
    if (!this.runOpts.isPractice) {
      profileService.recordLevelProgress(this.level.num, pct, this.coinsCollectedRun);
      profileService.addDistanceMeters(this.distanceM);
      profileService.addXp(Math.floor(this.score * 0.08));
    }

    sfx.stopMusic();
    if (profileService.getSettings().autoRetry && !leaderboardService.qualifiesForDailyTop5(this.score)) {
      this.autoRetryTimer = 0.6;
      return;
    }
    this.showEndOverlay('COLLISION !', false);
  }

  private updateBoss(dt: number, cadence: number): void {
    const b = this.boss!;
    const isPhase2 = b.hp <= Math.ceil(b.maxHp * 0.5);
    if (isPhase2 && !this.bossPhase2Triggered) {
      this.bossPhase2Triggered = true;
      this.triggerShake(0.9, 0.35);
      sfx.playFever();
      this.showBanner(`🔥 PHASE 2 — ${b.cfg.name} ENRAGÉ !`, '#ef4444');
      this.world3D.spawnBurst(b.x, b.y, 35, 0xef4444);
    }

    const oscMul = isPhase2 ? 1.35 : 1.0;
    b.y = (CEIL_Y + GROUND_Y) * 0.5 + Math.sin(this.timeSec * b.cfg.osc * oscMul) * 116;
    if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
    b.fireTimer -= dt;
    if (b.fireTimer <= 0.45 && b.telegraphTimer <= 0) b.telegraphTimer = 0.45;
    if (b.telegraphTimer > 0) b.telegraphTimer = Math.max(0, b.telegraphTimer - dt);
    if (b.fireTimer <= 0) {
      b.fireTimer = (isPhase2 ? 1.48 : 1.85) * cadence;
      if (isPhase2) {
        // Phase 2 Enraged: Triple Fan Spread!
        for (const vy of [-130, 0, 130]) {
          this.projectiles.push({ x: b.x - 68, y: b.y, vx: -570, vy, r: 13, fromPlayer: false });
        }
      } else {
        this.projectiles.push({ x: b.x - 68, y: b.y, vx: -550, vy: 0, r: 14, fromPlayer: false });
      }
    }
  }

  private damageBoss(dmg: number): void {
    if (!this.boss) return;
    if (this.boss.shieldActive) {
      this.boss.shieldActive = false;
      this.boss.hitFlash = 0.16;
      sfx.playShieldBreak();
      this.world3D.spawnBurst(this.boss.x - 40, this.boss.y, 24, 0x38bdf8);
      this.spawnFloatingPopup('🛡 BOUCLIER BOSS BRISÉ !', '#38bdf8');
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
      this.juice3D.triggerHitStop(0.42, 0.14);
      this.juice3D.spawnShockwave(toWorldX(this.boss.x), toWorldY(this.boss.y), 0xfbbf24, 11);
      this.juice3D.spawnVictoryConfetti(toWorldX(this.boss.x), toWorldY(this.boss.y));
      this.triggerShake(1.3, 0.4);
      sfx.playBossDefeat();
      this.world3D.spawnBurst(this.boss.x, this.boss.y, 60, 0xf5ca4c);
      if (!this.runOpts.isDemo && !this.runOpts.isPractice) {
        profileService.getProfile().pilotStats.bossesDefeated++;
        profileService.unlockTrophy('boss');
      }
      this.boss = null;
      this.showBanner('💥 BOSS DÉTRUIT ! PHOTO FINISH !', '#f5ca4c');
      this.photoFinishTimer = 1.25;
      this.photoFinishCallback = () => this.onLevelCleared();
    }
  }

  private onLevelCleared(): void {
    const diff = DIFFICULTIES[this.diffId];
    sfx.playLevelClear();
    this.juice3D.spawnVictoryConfetti(toWorldX(this.p1.x + 120), toWorldY(this.p1.y));
    this.juice3D.spawnShockwave(toWorldX(this.p1.x + 60), toWorldY(this.p1.y + 20), 0x38bdf8, 8.5);

    if (this.runOpts.isChristmas) {
      if (!this.runOpts.isDemo && !this.runOpts.isPractice) {
        profileService.unlockSkinFree('santa_sleigh');
        profileService.addTickets(10);
        profileService.addXp(450);
      }
      this.ended = true;
      this.showEndOverlay('🎅 PÈRE FOUETTARD VAINCU ! (+10 ★ & Traîneau du Père Noël débloqué dans le Garage 3D !)', true);
      return;
    }

    if (this.dailyConfig) {
      const bonus = Math.round(500 * this.dailyConfig.modifier.scoreMul);
      this.score += bonus;
      if (!this.runOpts.isDemo && !this.runOpts.isPractice) {
        profileService.addXp(320);
        profileService.addTickets(5);
      }
      this.ended = true;
      this.showEndOverlay(`📅 DÉFI DU JOUR RÉUSSI ! (${this.dailyConfig.modifier.name} • +${bonus} PTS & +5 ★)`, true);
      return;
    }

    if (!this.runOpts.isDemo && !this.runOpts.isPractice) {
      profileService.recordLevelProgress(this.level.num, 100, this.coinsCollectedRun);
      profileService.addDistanceMeters(this.distanceM);
      profileService.addXp(140 + this.level.num * 18);
      if (diff.ticketBonus > 0) profileService.addTickets(diff.ticketBonus);
      if (this.level.num === 1) profileService.unlockTrophy('firstlv');
      if (!this.tookHitThisLevel && !this.checkpoint) profileService.unlockTrophy('nohit');
    }

    if (this.runOpts.isBossRush) {
      const stages = [7, 15, 19, 22];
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
      this.spawnFloatingPopup('🔥 MODE FEVER ×3 !', '#f5ca4c');
      if (!this.runOpts.isDemo && !this.runOpts.isPractice) {
        profileService.progressMission('fever', 1);
        const st = profileService.getProfile().pilotStats;
        st.fevers++;
        if (st.fevers >= 5) profileService.unlockTrophy('fever5');
      }
    }
  }

  private triggerShake(intensity: number, durSec: number): void {
    this.camRig.triggerShake(intensity, durSec);
  }

  private returnToMenu(): void {
    sfx.stopMusic();
    this.view = 'menu';
    this.drawer = 'none';
    this.hudLayer.innerHTML = '';
    this.hideOverlay();
    this.renderTitleScreen();
  }

  // ===========================================================================
  // CINEMATICS, FLOATING POPUPS & HUD
  // ===========================================================================
  private showBanner(text: string, color: string): void {
    const el = document.createElement('div');
    el.className = 'gt-cine-banner';
    el.style.borderColor = color;
    el.style.color = color;
    el.textContent = text;
    this.fxLayer.appendChild(el);
    setTimeout(() => el.remove(), 2200);
  }

  private spawnFloatingPopup(text: string, color: string): void {
    const el = document.createElement('div');
    el.className = 'gt-float-pop';
    el.style.color = color;
    el.textContent = text;
    this.fxLayer.appendChild(el);
    setTimeout(() => el.remove(), 1100);
  }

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

    const empReady = this.abilityCharge >= 100;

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
      <div class="gt-hud-actions">
        <button id="btnHudCam" class="gt-hud-pill" type="button">🎥 ${this.camRig.getPreset()} (V)</button>
        ${!this.runOpts.isDemo ? `<button id="btnHudEmp" class="gt-hud-pill ${empReady ? 'ready' : ''}" type="button">⚡ DASH EMP ${Math.floor(this.abilityCharge)}% (Shift)</button>` : ''}
      </div>
      ${this.runOpts.isDuel ? `<div class="gt-hud-duel">🎮 DUEL 2P — J1 : ${this.duelWinsP1} VS J2 : ${this.duelWinsP2}</div>` : ''}
      ${this.runOpts.isExpress60 ? `<div class="gt-hud-boss" style="border-color:#22d3ee;color:#22d3ee">🚚 LIVRAISON EXPRESS — ⏱ ${Math.max(0, this.expressTimer).toFixed(1)}s</div>` : ''}
      ${this.boss ? `<div class="gt-hud-boss">⚠️ ${this.boss.cfg.name} — PV : ${this.boss.hp}/${this.boss.maxHp}</div>` : ''}
      ${this.runOpts.isDemo ? `<div class="gt-hud-demo">📺 MODE DÉMO TV IA — TOUCHEZ L’ÉCRAN OU ESPACE POUR JOUER</div>` : ''}
    `;

    this.hudLayer.querySelector('#btnHudCam')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.inputMgr.triggerCameraSwitch();
    });
    this.hudLayer.querySelector('#btnHudEmp')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.inputMgr.triggerAbility();
    });
  }

  private showToast(t: ToastNotice): void {
    const el = document.createElement('div');
    el.className = 'gt-toast';
    el.innerHTML = `<strong>${t.icon} ${t.title}</strong><span>${t.desc}</span>`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  private toggleFullscreen(): void {
    const doc = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => Promise<void> };
    const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
    try {
      if (doc.fullscreenElement || doc.webkitFullscreenElement) {
        (doc.exitFullscreen || doc.webkitExitFullscreen)?.call(doc);
      } else {
        (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el);
        const orient = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
        orient?.lock?.('landscape').catch(() => {});
      }
    } catch {
      // ignore on unsupported browsers (iOS Safari)
    }
  }

  private tryAutoMobileFullscreen(): void {
    if (window.innerWidth <= 960 && !document.fullscreenElement) {
      const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
      try {
        (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el);
      } catch {
        // ignore
      }
    }
  }

  private hideOverlay(): void {
    this.uiOverlay.innerHTML = '';
    this.modalOpen = false;
  }

  // ===========================================================================
  // MASTER FULL-SCREEN GAME TITLE UI & 3D GARAGE TURNTABLE
  // ===========================================================================
  private renderTitleScreen(): void {
    const profile = profileService.getProfile();
    const activeName = profileService.getActiveName();
    const grade = getPilotGrade(profile.pilotXp);
    const cs = profileService.getCompletionStats();
    const top5 = leaderboardService.getDailyTop5();
    const curLv = LEVELS[profile.lastLevelIdx] || LEVELS[0];

    this.uiOverlay.innerHTML = `
      <div class="gt-game-title-hud">
        <!-- Top Bar: Official Logo + Pilot Pills -->
        <header class="gt-title-top">
          <div class="gt-brand-hero">
            <img src="./logo-25ans.png" alt="GT Logistics 25 Ans" class="gt-logo-hero" />
            <div>
              <h1>GT 25 <span class="gt-tag-25">FLOW RUNNER</span></h1>
              <p>STUDIO 3D • 50 NIVEAUX • 10 CHAPITRES • 4 BOSS</p>
            </div>
          </div>
          <div class="gt-header-pills">
            <button id="btnSwitchProfile" class="gt-pill" type="button">${ICONS.user(14)} ${activeName} • Niv.${grade.lv}</button>
            <span class="gt-pill gold">${ICONS.star(13)} ${profile.bankedTickets}</span>
            <span class="gt-pill ${leaderboardService.isOnline() ? 'online' : ''}">${leaderboardService.isOnline() ? 'LIVE' : 'LOCAL'}</span>
            <button id="btnTopLeaderboard" class="gt-pill gold" type="button" title="Arène Classements Jour & Monde">${ICONS.trophy(14)} TOP</button>
            <button id="btnOpenFeedback" class="gt-pill" type="button" title="Donner votre avis / Signaler un bug">💬 AVIS</button>
            <button id="btnOpenHelp" class="gt-pill" type="button" title="Guide des commandes">${ICONS.help(14)}</button>
            <button id="btnFullscreen" class="gt-pill" type="button" title="Plein écran">${ICONS.fullscreen(14)}</button>
          </div>
        </header>

        <!-- Left Studio Navigation (4 Clean Entries — 3D Stage Wide Open!) -->
        <aside class="gt-arcade-dock">
          <button id="btnOpenPlayMenu" class="gt-blade hero">
            <span class="gt-blade-inner">
              <span class="gt-blade-icon">${ICONS.play(20)}</span>
              <span><strong>JOUER</strong><small>Campagne • Express 60s • Duel 2P</small></span>
            </span>
          </button>
          <button id="btnOpenGarage" class="gt-blade gold">
            <span class="gt-blade-inner">
              <span class="gt-blade-icon">${ICONS.garage(19)}</span>
              <span><strong>GARAGE 3D</strong><small>Showroom 5 Véhicules &amp; Arbre</small></span>
            </span>
          </button>
          <button id="btnOpenMissions" class="gt-blade cyan">
            <span class="gt-blade-inner">
              <span class="gt-blade-icon">${ICONS.trophy(19)}</span>
              <span><strong>PROGRESSION</strong><small>${cs.pct}% Platine • Missions &amp; Trophées</small></span>
            </span>
          </button>
          <button id="btnOpenOptions" class="gt-blade duel">
            <span class="gt-blade-inner">
              <span class="gt-blade-icon">${ICONS.settings(19)}</span>
              <span><strong>PARAMÈTRES</strong><small>Audio • Caméra • TV 60 FPS</small></span>
            </span>
          </button>
        </aside>

        <!-- Bottom-Right Floating Difficulty + Top 5 Live Card -->
        <aside class="gt-floating-right">
          <div class="gt-diff-strip">
            ${(Object.keys(DIFFICULTIES) as DifficultyId[])
              .map((id) => `<button class="gt-diff-pill ${profile.diffId === id ? 'active' : ''}" data-diff="${id}">${DIFFICULTIES[id].label}</button>`)
              .join('')}
          </div>
          <div class="gt-podium-card gt-gamer-ticker" id="btnOpenLeaderboard" style="cursor:pointer" title="Ouvrir l'Arène Classements Jour & Monde">
            <div class="gt-gamer-ticker-head">
              <h4><span class="gt-live-dot"></span> TOP 5 DU JOUR</h4>
              <span class="gt-gamer-open-pill">MONDE &amp; STATS →</span>
            </div>
            ${
              top5.length === 0
                ? '<p class="gt-muted">Aucun score — soyez le #1 !</p>'
                : top5
                    .map(
                      (e, i) => `
                  <div class="gt-lb-row gt-lb-rank-${i + 1}">
                    <span class="gt-lb-player"><b class="gt-lb-medal">${i === 0 ? '👑' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`}</b> ${e.name}</span>
                    <strong>${e.score.toLocaleString('fr-FR')}</strong>
                  </div>`,
                    )
                    .join('')
            }
          </div>
          <div class="gt-tv-qr">
            <img src="https://api.qrserver.com/v1/create-qr-code/?size=84x84&margin=4&data=https%3A%2F%2Fgt25-flow-runner.vercel.app" alt="QR Code Mobile" width="68" height="68" loading="lazy" />
            <div>
              <strong>📱 JOUER SUR MOBILE</strong>
              <span>Scannez pour votre propre profil &amp; garage !</span>
            </div>
          </div>
        </aside>

        ${this.drawer !== 'none' ? `<section class="gt-drawer">${this.renderDrawerContent()}</section>` : ''}
      </div>
    `;

    this.bindTitleActions();
  }

  private renderGarage3DUI(): void {
    const profile = profileService.getProfile();
    const previewSkinId = this.garagePreviewSkin ?? profile.skinId;
    const previewSkin = SKINS.find((s) => s.id === previewSkinId) || SKINS[0];
    const vehicles: Array<{ mode: PlayMode; label: string }> = [
      { mode: 'cube', label: '🚜 Fenwick GT' },
      { mode: 'rocket', label: '🚀 Fusée 25' },
      { mode: 'ball', label: '⚡ Ball Gyro' },
      { mode: 'wave', label: '🌊 Onde Laser' },
      { mode: 'spider', label: '🕷️ Spider Mech' },
    ];

    const renderSkillBranch = (branch: 'defense' | 'combat' | 'economy', title: string, accent: string) => {
      const nodes = UPGRADE_DEFS.filter((u) => u.branch === branch).sort((a, b) => a.tier - b.tier);
      return `
        <div class="gt-tree-branch" style="--branch-accent:${accent}">
          <div class="gt-branch-title">${title}</div>
          ${nodes
            .map((u, idx) => {
              const lv = Number(profile.upgrades[u.id]) || 0;
              const maxLv = u.costs.length;
              const reqMet = profileService.isSkillPrerequisiteMet(u.id);
              const cost = lv < maxLv ? u.costs[lv] : 0;
              const canBuy = reqMet && lv < maxLv && profile.bankedTickets >= cost;
              const stateCls = lv >= maxLv ? 'maxed' : !reqMet ? 'locked' : lv > 0 ? 'unlocked' : '';
              return `
                ${idx > 0 ? `<div class="gt-tree-link ${reqMet ? 'active' : ''}"></div>` : ''}
                <div class="gt-skill-node ${stateCls}">
                  <div class="gt-skill-head">
                    <span class="gt-skill-icon">${u.icon}</span>
                    <div>
                      <strong>${u.name}</strong>
                      <span class="gt-skill-lvl">${u.tier === 3 ? '★ ULTIME' : `Niv.${lv}/${maxLv}`}</span>
                    </div>
                  </div>
                  <small>${u.desc}</small>
                  ${
                    !reqMet && u.requires
                      ? `<div class="gt-skill-req">🔒 Requis : ${UPGRADE_DEFS.find((x) => x.id === u.requires!.id)?.name} Niv.${u.requires.minLv}</div>`
                      : `<button class="gt-btn ${lv >= maxLv ? 'gold' : canBuy ? 'primary' : ''}" data-upg="${u.id}" ${!canBuy ? 'disabled' : ''}>
                          ${lv >= maxLv ? '✓ MAÎTRISÉ' : `★ DÉBLOQUER (${cost})`}
                        </button>`
                  }
                </div>`;
            })
            .join('')}
        </div>`;
    };

    this.uiOverlay.innerHTML = `
      <div class="gt-garage-hud">
        <div class="gt-garage-top">
          <button id="btnGarageBack" class="gt-btn">← RETOUR AU HALL</button>
          <span class="gt-pill gold">★ ${profile.bankedTickets} Tickets d’Or</span>
          <span class="gt-pill">🖱 Glisser pour tourner 360°</span>
        </div>

        <!-- Bottom-Left 3D Vehicle Switcher Bar on the Turntable -->
        <div class="gt-vehicle-switcher">
          <div class="gt-preview-badge">APERÇU 3D : <strong>${previewSkin.name}</strong></div>
          <div class="gt-veh-pills">
            ${vehicles
              .map(
                (v) => `<button class="gt-veh-btn ${this.garagePreviewMode === v.mode ? 'active' : ''}" data-gmode="${v.mode}">${v.label}</button>`,
              )
              .join('')}
          </div>
        </div>

        <!-- Right Showroom Drawer (10 Skins OR 3-Branch Skill Tree) -->
        <aside class="gt-garage-drawer ${this.garageTab === 'skills' ? 'wide-tree' : ''}">
          <div class="gt-garage-tabs">
            <button class="gt-tab ${this.garageTab === 'skins' ? 'active' : ''}" data-gtab="skins">🎨 LIVRÉES 3D (${SKINS.length})</button>
            <button class="gt-tab ${this.garageTab === 'skills' ? 'active' : ''}" data-gtab="skills">🌳 ARBRE DE COMPÉTENCES</button>
          </div>
          ${
            this.garageTab === 'skins'
              ? `<p class="gt-sub">Cliquez sur une livrée pour la prévisualiser en 3D sur les 5 véhicules !</p>
                 <div class="gt-skin-list">
                   ${SKINS.map((sk) => {
                     const owned = Boolean(profile.unlockedSkins[sk.id]);
                     const eq = profile.skinId === sk.id;
                     const isPrev = previewSkinId === sk.id;
                     return `<div class="gt-skin-row ${eq ? 'equipped' : isPrev ? 'previewing' : ''}" data-prev-skin="${sk.id}">
                       <div class="gt-swatch-sm" style="background:${sk.swatch}"></div>
                       <div class="gt-skin-meta"><strong>${sk.name}</strong><small>${sk.desc}</small></div>
                       <button class="gt-btn ${eq ? 'primary' : ''}" data-skin="${sk.id}" ${!owned && profile.bankedTickets < sk.cost ? 'disabled' : ''}>
                         ${eq ? '✓ ÉQUIPÉ' : owned ? 'ÉQUIPER' : `★${sk.cost}`}
                       </button>
                     </div>`;
                   }).join('')}
                 </div>`
              : `<p class="gt-sub">Débloquez vos branches pour atteindre les pouvoirs ULTIMES (neutralisés en Mode Tournoi).</p>
                 <div class="gt-skill-tree">
                   ${renderSkillBranch('defense', '🛡 DÉFENSE & EMP', '#38bdf8')}
                   ${renderSkillBranch('combat', '⚡ VITESSE & COMBAT', '#e879f9')}
                   ${renderSkillBranch('economy', '★ ÉCONOMIE 25 ANS', '#f5ca4c')}
                 </div>`
          }
        </aside>
      </div>
    `;

    this.uiOverlay.querySelector('#btnGarageBack')?.addEventListener('click', () => {
      sfx.playClick();
      this.garagePreviewSkin = null;
      this.view = 'menu';
      this.renderTitleScreen();
    });
    this.uiOverlay.querySelectorAll<HTMLButtonElement>('[data-gtab]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.playClick();
        this.garageTab = b.dataset.gtab as 'skins' | 'skills';
        this.renderGarage3DUI();
      });
    });
    this.uiOverlay.querySelectorAll<HTMLButtonElement>('[data-gmode]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.playClick();
        this.garagePreviewMode = b.dataset.gmode as PlayMode;
        this.renderGarage3DUI();
      });
    });
    this.uiOverlay.querySelectorAll<HTMLElement>('[data-prev-skin]').forEach((row) => {
      row.addEventListener('click', () => {
        this.garagePreviewSkin = row.dataset.prevSkin as SkinId;
        this.renderGarage3DUI();
      });
    });
    this.uiOverlay.querySelectorAll<HTMLButtonElement>('[data-skin]').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = b.dataset.skin as SkinId;
        this.garagePreviewSkin = id;
        if (profileService.buyOrEquipSkin(id)) {
          sfx.playNewRecord();
          this.renderGarage3DUI();
        }
      });
    });
    this.uiOverlay.querySelectorAll<HTMLButtonElement>('[data-upg]').forEach((b) => {
      b.addEventListener('click', () => {
        if (profileService.buyUpgrade(b.dataset.upg as UpgradeId)) {
          sfx.playNewRecord();
          this.renderGarage3DUI();
        }
      });
    });
  }

  private renderCampaignMapUI(): void {
    const chapters = [
      { id: 0, title: 'CH.1 • HUB LOGISTIQUE', sub: 'Niv. 1 – 5', accent: '#f5ca4c' },
      { id: 1, title: 'CH.2 • CEA & ORBITE', sub: 'Niv. 6 – 10', accent: '#38bdf8' },
      { id: 2, title: 'CH.3 • DÉFENSE & FOLLOW GT', sub: 'Niv. 11 – 15', accent: '#60a5fa' },
      { id: 3, title: 'CH.4 • CYBER & SSO-404', sub: 'Niv. 16 – 20', accent: '#e879f9' },
      { id: 4, title: 'CH.5 • LE GRAAL 25 ANS', sub: 'Niv. 21 – 25', accent: '#fbbf24' },
      { id: 5, title: 'CH.6 • SAFRAN LEAP', sub: 'Niv. 26 – 30', accent: '#fb923c' },
      { id: 6, title: 'CH.7 • ISOVER 4.0', sub: 'Niv. 31 – 35', accent: '#facc15' },
      { id: 7, title: 'CH.8 • FOLLOW CLOUD', sub: 'Niv. 36 – 40', accent: '#3b82f6' },
      { id: 8, title: 'CH.9 • ORBITE PROFONDE', sub: 'Niv. 41 – 45', accent: '#a855f7' },
      { id: 9, title: 'CH.10 • PANTHÉON 25A', sub: 'Niv. 46 – 50', accent: '#f43f5e' },
    ];

    const startIdx = this.selectedChapter * 5;
    const chLevels = LEVELS.slice(startIdx, startIdx + 5);
    const selLv = LEVELS[this.selectedMapLvIdx] || chLevels[0];
    const selPr = profileService.getLevelProgress(selLv.num);
    const selMedal = getLevelMedal(selPr);
    const selBiome = BIOME_META[selLv.biome];
    const selMode = MODE_META[selLv.mode];
    const cs = profileService.getCompletionStats();
    const speedStars = selLv.speed >= 640 ? '⚡⚡⚡⚡' : selLv.speed >= 575 ? '⚡⚡⚡' : selLv.speed >= 515 ? '⚡⚡' : '⚡';

    this.uiOverlay.innerHTML = `
      <div class="gt-map-hud">
        <!-- Top Bar -->
        <header class="gt-map-top">
          <button id="btnMapBack" class="gt-btn">← RETOUR AU HALL</button>
          <div class="gt-map-summary">
            <span class="gt-pill gold">🗺 ${cs.lvDone}/25 Niveaux</span>
            <span class="gt-pill">⭐ ${cs.totalCoins}/75 Pièces</span>
            <span class="gt-pill">🥇 ${cs.goldMedals} Or</span>
          </div>
        </header>

        <!-- 5 Story Chapter Tabs -->
        <nav class="gt-chapter-tabs">
          ${chapters
            .map((ch) => {
              const chDone = LEVELS.slice(ch.id * 5, ch.id * 5 + 5).filter((l) => profileService.getLevelProgress(l.num).bestPct >= 100).length;
              return `<button class="gt-ch-tab ${this.selectedChapter === ch.id ? 'active' : ''}" data-ch="${ch.id}" style="--ch-col:${ch.accent}">
                <strong>${ch.title}</strong>
                <span>${ch.sub} • ${chDone}/5</span>
              </button>`;
            })
            .join('')}
        </nav>

        <!-- Connected 5-Node Journey Path (Zero Scrollbar!) -->
        <section class="gt-map-road">
          <div class="gt-road-line"></div>
          ${chLevels
            .map((lv, localIdx) => {
              const absIdx = startIdx + localIdx;
              const pr = profileService.getLevelProgress(lv.num);
              const medal = getLevelMedal(pr);
              const medalIcon = medal === 'gold' ? '🥇' : medal === 'silver' ? '🥈' : medal === 'bronze' ? '🥉' : '';
              const isSel = absIdx === this.selectedMapLvIdx;
              const isDone = pr.bestPct >= 100;
              const bm = BIOME_META[lv.biome];
              const mm = MODE_META[lv.mode];
              return `
                <button class="gt-map-node ${isSel ? 'selected' : ''} ${isDone ? 'done' : ''} ${lv.boss ? 'boss' : ''} ${lv.isGrail ? 'grail' : ''}"
                        data-map-lv="${absIdx}" style="--node-col:${bm.accent}">
                  <div class="gt-node-badge">${lv.boss ? '💀 BOSS' : lv.isGrail ? '👑 GRAAL' : `NIV.${lv.num}`}</div>
                  <div class="gt-node-circle">
                    <span class="gt-node-icon">${lv.boss ? '⚔' : lv.isGrail ? '🏆' : mm.icon}</span>
                    <span class="gt-node-pct">${pr.bestPct}%</span>
                  </div>
                  <div class="gt-node-title">${lv.name}</div>
                  <div class="gt-node-stars">${pr.coins.map((c) => (c ? '★' : '☆')).join('')} ${medalIcon}</div>
                </button>`;
            })
            .join('')}
        </section>

        <!-- Selected Level Mission Briefing Dock -->
        <footer class="gt-briefing-dock" style="border-color:${selBiome.accent}">
          <div class="gt-brief-left">
            <div class="gt-brief-tags">
              <span class="gt-brief-pill" style="background:${selBiome.accent};color:#050d1c">NIVEAU ${selLv.num}</span>
              <span class="gt-brief-pill">${selBiome.label}</span>
              <span class="gt-brief-pill" style="color:${selMode.color}">${selMode.icon} ${selMode.label}</span>
              <span class="gt-brief-pill">Vitesse ${speedStars}</span>
              ${selLv.boss ? '<span class="gt-brief-pill boss-tag">⚔ COMBAT DE BOSS</span>' : ''}
            </div>
            <h2>${selLv.name}</h2>
            <div class="gt-brief-stats">
              <div class="gt-brief-bar"><div style="width:${selPr.bestPct}%;background:${selBiome.accent}"></div></div>
              <span>Record : <strong>${selPr.bestPct}%</strong> • Essais : ${selPr.attempts} • Pièces : ${selPr.coins.map((c) => (c ? '★' : '☆')).join('')} ${selMedal ? (selMedal === 'gold' ? '🥇' : selMedal === 'silver' ? '🥈' : '🥉') : ''}</span>
            </div>
          </div>
          <div class="gt-brief-actions">
            <button id="btnMapLaunch" class="gt-btn primary xl">▶ LANCER NIV.${selLv.num}</button>
            <button id="btnMapPractice" class="gt-btn">🚩 PRACTICE (C)</button>
          </div>
        </footer>
      </div>
    `;

    this.uiOverlay.querySelector('#btnMapBack')?.addEventListener('click', () => {
      sfx.playClick();
      this.view = 'menu';
      this.renderTitleScreen();
    });
    this.uiOverlay.querySelectorAll<HTMLButtonElement>('[data-ch]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.playClick();
        this.selectedChapter = Number(b.dataset.ch || 0);
        this.selectedMapLvIdx = this.selectedChapter * 5;
        this.renderCampaignMapUI();
      });
    });
    this.uiOverlay.querySelectorAll<HTMLButtonElement>('[data-map-lv]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.playClick();
        const idx = Number(b.dataset.mapLv || 0);
        if (idx === this.selectedMapLvIdx) {
          // Double-click / click already selected node launches immediately!
          sfx.unlock();
          this.startRun({ levelIdx: idx });
        } else {
          this.selectedMapLvIdx = idx;
          this.renderCampaignMapUI();
        }
      });
    });
    this.uiOverlay.querySelector('#btnMapLaunch')?.addEventListener('click', () => {
      sfx.unlock();
      this.startRun({ levelIdx: this.selectedMapLvIdx });
    });
    this.uiOverlay.querySelector('#btnMapPractice')?.addEventListener('click', () => {
      sfx.unlock();
      this.startRun({ levelIdx: this.selectedMapLvIdx, isPractice: true });
    });
  }

  private renderDrawerContent(): string {
    const profile = profileService.getProfile();
    const cs = profileService.getCompletionStats();
    const settings = profileService.getSettings();
    const drawerTitle =
      this.drawer === 'play'
        ? 'CHOISIR UN MODE DE JEU'
        : this.drawer === 'leaderboard'
          ? 'ARÈNE CLASSEMENTS • GT 25 ANS'
          : this.drawer === 'feedback'
            ? 'VOTRE AVIS • GT 25 ANS'
            : this.drawer.toUpperCase();
    const closeBtn = `<div class="gt-drawer-head"><h3>${drawerTitle}</h3><button id="btnCloseDrawer" class="gt-btn">${ICONS.close(14)} FERMER</button></div>`;

    if (this.drawer === 'feedback') {
      const cats: Array<{ id: FeedbackCategory; label: string }> = [
        { id: 'idea', label: '💡 Idée' },
        { id: 'bug', label: '🐛 Bug' },
        { id: 'balance', label: '⚖️ Équilibrage' },
        { id: 'praise', label: '⭐ Bravo' },
      ];
      return `${closeBtn}
      <div class="gt-fb-wrap">
        ${
          this.fbSent
            ? `<div class="gt-fb-success">
                <strong>✓ MERCI POUR VOTRE RETOUR !</strong>
                <p>Votre message a bien été transmis à l'équipe GT 25 • Flow Runner.</p>
                <button id="btnFbReset" class="gt-btn" type="button">Envoyer un autre avis</button>
              </div>`
            : `<p class="gt-fb-sub">Une idée de niveau, un bug sur mobile ou un retour sur la difficulté ? Dites-nous tout en 10 secondes.</p>
              <div class="gt-fb-cats">
                ${cats
                  .map(
                    (c) =>
                      `<button type="button" class="gt-fb-cat ${this.fbCategory === c.id ? 'active' : ''}" data-fbcat="${c.id}">${c.label}</button>`,
                  )
                  .join('')}
              </div>
              <div class="gt-fb-stars" aria-label="Note sur 5">
                <span>Note globale :</span>
                <div>
                  ${[1, 2, 3, 4, 5]
                    .map(
                      (n) =>
                        `<button type="button" class="gt-fb-star ${n <= this.fbRating ? 'on' : ''}" data-fbstar="${n}">★</button>`,
                    )
                    .join('')}
                </div>
              </div>
              <textarea id="fbMessage" class="gt-fb-input" rows="3" maxlength="400" placeholder="Écrivez votre message ici (ex : le niveau Noël est top, super fluide sur mobile)..."></textarea>
              ${this.fbError ? `<div class="gt-fb-err">${this.fbError}</div>` : ''}
              <div class="gt-fb-actions">
                <span class="gt-fb-author">Signé : <strong>${profileService.getActiveName()}</strong></span>
                <button id="btnSendFeedback" class="gt-btn gt-btn-primary" type="button">ENVOYER MON AVIS →</button>
              </div>`
        }
      </div>`;
    }

    if (this.drawer === 'leaderboard') {
      const dailyList = leaderboardService.getDailyTop5();
      const worldList = leaderboardService.getAllTimeTop20();
      const dailyCfg = getTodayDailyChallenge();
      const activeList = this.lbTab === 'daily' ? dailyList : worldList;
      const top3 = [activeList[1], activeList[0], activeList[2]]; // #2 left, #1 center, #3 right
      const rest = activeList.slice(3);
      const isOnline = leaderboardService.isOnline();
      const pStats = profile.pilotStats;
      const curSkin = SKINS.find((s) => s.id === profile.skinId) || SKINS[0];

      const renderPedestal = (entry: (typeof activeList)[0] | undefined, rank: 1 | 2 | 3) => {
        const badge = rank === 1 ? '👑 #1 OR' : rank === 2 ? '🥈 #2 ARGENT' : '🥉 #3 BRONZE';
        if (!entry) {
          return `<div class="gt-esport-pedestal rank-${rank} empty">
            <div class="gt-ep-badge">${badge}</div>
            <div class="gt-ep-name">Place libre</div>
            <div class="gt-ep-score">—</div>
          </div>`;
        }
        const sk = SKINS.find((s) => s.id === entry.skin) || SKINS[0];
        const diffLbl = DIFFICULTIES[entry.difficulty]?.label || 'Standard';
        return `<div class="gt-esport-pedestal rank-${rank}">
          <div class="gt-ep-badge">${badge}</div>
          <div class="gt-ep-swatch" style="background:${sk.swatch}"></div>
          <div class="gt-ep-name">${entry.name}</div>
          <div class="gt-ep-score">${entry.score.toLocaleString('fr-FR')} <span>PTS</span></div>
          <div class="gt-ep-meta">NIV.${entry.level} • ${diffLbl}</div>
        </div>`;
      };

      return `${closeBtn}
      <div class="gt-esport-arena">
        <div class="gt-esport-tabs">
          <button class="gt-esport-tab ${this.lbTab === 'daily' ? 'active' : ''}" data-lbtab="daily">
            <span class="gt-live-dot"></span> TOP 5 DU JOUR
          </button>
          <button class="gt-esport-tab ${this.lbTab === 'world' ? 'active' : ''}" data-lbtab="world">
            🌍 TOP 20 MONDE
          </button>
          <button class="gt-esport-tab ${this.lbTab === 'me' ? 'active' : ''}" data-lbtab="me">
            ⚡ MES RECORDS
          </button>
          <span class="gt-esport-status ${isOnline ? 'online' : ''}">${isOnline ? '● CLOUD LIVE' : '○ MODE LOCAL'}</span>
        </div>

        ${
          this.lbTab === 'me'
            ? `<div class="gt-esport-me-grid">
                <div class="gt-esport-stat-card accent-gold"><small>NIVEAUX TERMINÉS</small><strong>${cs.lvDone} / 50</strong></div>
                <div class="gt-esport-stat-card accent-cyan"><small>DISTANCE TOTALE</small><strong>${((pStats.distanceM || 0) / 1000).toFixed(1)} KM</strong></div>
                <div class="gt-esport-stat-card accent-red"><small>BOSS VAINCUS</small><strong>${pStats.bossesDefeated || 0}</strong></div>
                <div class="gt-esport-stat-card"><small>PROGRESSION PLATINE</small><strong>${cs.pct}%</strong></div>
                <div class="gt-esport-stat-card"><small>SKIN ÉQUIPÉ</small><strong>${curSkin.name}</strong></div>
                <div class="gt-esport-stat-card"><small>DIFFICULTÉ ACTIVE</small><strong>${DIFFICULTIES[profile.diffId]?.label || 'Standard'}</strong></div>
              </div>`
            : `
              ${
                this.lbTab === 'daily'
                  ? `<div class="gt-esport-daily-bar">
                      <span>⚡ Défi actif : <strong>${dailyCfg.modifier.name}</strong> (${dailyCfg.modifier.badge})</span>
                      <span>Reset dans <strong>${getCountdownToMidnight()}</strong></span>
                    </div>`
                  : `<div class="gt-esport-daily-bar">
                      <span>🏆 Hall of Fame Mondial • GT Logistics 25 Ans</span>
                      <span>Top 20 tous modes confondus</span>
                    </div>`
              }
              <div class="gt-esport-podium">
                ${renderPedestal(top3[0], 2)}
                ${renderPedestal(top3[1], 1)}
                ${renderPedestal(top3[2], 3)}
              </div>
              ${
                rest.length > 0
                  ? `<div class="gt-esport-list">
                      ${rest
                        .map((e, idx) => {
                          const rank = idx + 4;
                          const sk = SKINS.find((s) => s.id === e.skin) || SKINS[0];
                          const diffLbl = DIFFICULTIES[e.difficulty]?.label || 'Standard';
                          return `<div class="gt-esport-row">
                            <span class="gt-er-rank">#${rank}</span>
                            <span class="gt-er-dot" style="background:${sk.swatch}"></span>
                            <span class="gt-er-name">${e.name}</span>
                            <span class="gt-er-tag">NIV.${e.level} • ${diffLbl}</span>
                            <strong class="gt-er-score">${e.score.toLocaleString('fr-FR')}</strong>
                          </div>`;
                        })
                        .join('')}
                    </div>`
                  : ''
              }
            `
        }
      </div>`;
    }

    if (this.drawer === 'play') {
      const curLv = LEVELS[profile.lastLevelIdx] || LEVELS[0];
      const daily = getTodayDailyChallenge();
      const dailyTop3 = leaderboardService.getDailyTop5().slice(0, 3);
      const podiumHtml =
        dailyTop3.length > 0
          ? dailyTop3
              .map(
                (e, i) =>
                  `<span style="margin-right:8px;font-size:11px;color:${i === 0 ? '#facc15' : '#cbd5e1'}">#${i + 1} ${e.name} (${e.score})</span>`,
              )
              .join('')
          : `<span style="font-size:11px;color:#94a3b8">Aucun score aujourd'hui — Sois le #1 !</span>`;
      return `${closeBtn}
      <div class="gt-play-hub">
        <div class="gt-play-hero-row">
          <button id="btnPlayCampaign" class="gt-play-hero-btn">
            <span class="gt-ph-ico">${ICONS.play(24)}</span>
            <div>
              <span class="gt-ph-kicker">CAMPAGNE • CONTINUER</span>
              <strong>NIV.${curLv.num} — ${curLv.name}</strong>
              <small>${cs.lvDone}/50 niveaux terminés</small>
            </div>
          </button>
          <button id="btnOpenLevels" class="gt-play-map-btn">
            ${ICONS.map(22)}
            <strong>CARTE 10 CHAPITRES</strong>
            <small>50 niveaux uniques</small>
          </button>
        </div>

        <div class="gt-mode-grid-pro">
          <button id="btnPlayDaily" class="gt-mode-card-pro accent-gold" style="grid-column:1 / -1;border-color:${daily.modifier.accent};background:linear-gradient(120deg,rgba(15,23,42,0.92),rgba(30,41,59,0.75))">
            ${ICONS.calendar(22)}
            <div style="width:100%">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
                <strong>DÉFI DU JOUR • ${daily.modifier.name}</strong>
                <span style="font-size:11px;font-weight:800;padding:2px 8px;border-radius:999px;background:${daily.modifier.accent}26;color:${daily.modifier.accent};border:1px solid ${daily.modifier.accent}66">${daily.modifier.badge} • Reset ${getCountdownToMidnight()}</span>
              </div>
              <small style="display:block;margin-top:2px">${daily.modifier.description}</small>
              <div style="margin-top:4px;opacity:0.95">${podiumHtml}</div>
            </div>
          </button>
          <button id="btnPlayChristmas" class="gt-mode-card-pro accent-red" style="border-color:#ef4444;background:linear-gradient(120deg,rgba(127,29,29,0.55),rgba(15,23,42,0.85))">
            ${ICONS.boss(20)}
            <div><strong>SPÉCIAL NOËL • PÈRE FOUETTARD</strong><small>Cannes à sucre, cadeaux, oranges & charbon !</small></div>
          </button>
          <button id="btnPlayExpress" class="gt-mode-card-pro accent-gold">
            ${ICONS.clock(20)}
            <div><strong>LIVRAISON EXPRESS 60s</strong><small>Chrono arcade (+2.5s / ticket)</small></div>
          </button>
          <button id="btnPlayDuel" class="gt-mode-card-pro accent-cyan">
            ${ICONS.duel(20)}
            <div><strong>DUEL 2P LOCAL</strong><small>J1 vs J2 sur le même écran</small></div>
          </button>
          <button id="btnPlayBossRush" class="gt-mode-card-pro accent-red">
            ${ICONS.boss(20)}
            <div><strong>BOSS RUSH (4 BOSS)</strong><small>OHT • Méga-Drone • LE BUG • Titan</small></div>
          </button>
          <button id="btnPlayEndless" class="gt-mode-card-pro">
            ${ICONS.infinity(20)}
            <div><strong>MODE INFINI</strong><small>Vitesse croissante sans limite</small></div>
          </button>
          <button id="btnPlayPractice" class="gt-mode-card-pro">
            ${ICONS.flag(20)}
            <div><strong>ENTRAÎNEMENT (PRACTICE)</strong><small>Checkpoints libres (touche C)</small></div>
          </button>
          <button id="btnPlayDemo" class="gt-mode-card-pro">
            ${ICONS.tv(20)}
            <div><strong>DÉMO TV IA</strong><small>Pilote automatique pour borne TV</small></div>
          </button>
        </div>
      </div>`;
    }

    if (this.drawer === 'missions') {
      const missions = profileService.getDailyMissions();
      const km = (profile.pilotStats.distanceM || 0) / 1000;
      const unlockedCount = Object.keys(profile.unlockedBadges).length;
      const kmPct = Math.min(100, (km / 100) * 100);
      return `${closeBtn}
      <div class="gt-missions-pro">
        <div class="gt-plat-hero">
          <div class="gt-plat-top">
            <div>
              <span class="gt-plat-kicker">PROGRESSION GLOBALE</span>
              <h3>${cs.isPlatinum ? '👑 PLATINE 100 % !' : '🏆 OBJECTIF 100 % PLATINE'}</h3>
            </div>
            <div class="gt-plat-pct">${cs.pct}%</div>
          </div>
          <div class="gt-progress-bar"><div style="width:${cs.pct}%"></div></div>
          <div class="gt-plat-stats">
            <span>🗺 Niveaux <strong>${cs.lvDone}/${cs.totalLevels}</strong></span>
            <span>⭐ Pièces <strong>${cs.totalCoins}/${cs.maxCoins}</strong></span>
            <span>🥇 Or <strong>${cs.goldMedals}</strong></span>
            <span>🏅 Trophées <strong>${cs.badgeDone}/${cs.badgeTotal}</strong></span>
          </div>
        </div>

        <div class="gt-m-tabs" style="grid-template-columns:repeat(3,1fr)">
          <button class="gt-m-tab ${this.missionsTab === 'season' ? 'active' : ''}" data-mtab="season">SAISON 1 • PASS 25A</button>
          <button class="gt-m-tab ${this.missionsTab === 'daily' ? 'active' : ''}" data-mtab="daily">MISSIONS &amp; KM</button>
          <button class="gt-m-tab ${this.missionsTab === 'trophies' ? 'active' : ''}" data-mtab="trophies">12 TROPHÉES (${unlockedCount}/12)</button>
        </div>

        ${
          this.missionsTab === 'season'
            ? (() => {
                const sXp = profile.seasonXp || 0;
                const canGift = profileService.canClaimDailySeasonGift();
                const tiers: Array<{ t: number; xp: number; label: string; reward: number; skin?: SkinId; rarity: 'common' | 'rare' | 'epic' | 'legend' }> = [
                  { t: 1, xp: 150, label: 'Pack Bienvenue', reward: 8, rarity: 'common' },
                  { t: 2, xp: 350, label: 'Prime Quai GT', reward: 10, rarity: 'common' },
                  { t: 3, xp: 600, label: 'Caisse Logistique', reward: 12, rarity: 'rare' },
                  { t: 4, xp: 900, label: 'Prime CEA ISO-4', reward: 15, rarity: 'rare' },
                  { t: 5, xp: 1250, label: 'SKIN CYBER-NÉON', reward: 10, skin: 'cyber', rarity: 'epic' },
                  { t: 6, xp: 1650, label: 'Prime SAFRAN', reward: 18, rarity: 'rare' },
                  { t: 7, xp: 2100, label: 'Caisse Épique', reward: 22, rarity: 'epic' },
                  { t: 8, xp: 2600, label: 'Prime ISOVER', reward: 25, rarity: 'rare' },
                  { t: 9, xp: 3200, label: 'Prime Follow GT', reward: 30, rarity: 'epic' },
                  { t: 10, xp: 3900, label: 'SKIN OR 25 ANS', reward: 20, skin: 'gold', rarity: 'legend' },
                  { t: 11, xp: 4700, label: 'Coffre Spatial', reward: 35, rarity: 'epic' },
                  { t: 12, xp: 5600, label: 'Trésor Défense', reward: 40, rarity: 'epic' },
                  { t: 13, xp: 6600, label: 'Caisse Suprême', reward: 45, rarity: 'epic' },
                  { t: 14, xp: 7800, label: 'Prime Panthéon', reward: 55, rarity: 'legend' },
                  { t: 15, xp: 9200, label: 'SKIN OBSIDIENNE', reward: 60, skin: 'obsidian', rarity: 'legend' },
                ];
                const curTier = tiers.filter((tr) => sXp >= tr.xp).length;
                const nextTr = tiers[curTier] || tiers[tiers.length - 1];
                const prevXp = curTier > 0 ? tiers[curTier - 1].xp : 0;
                const barPct = curTier >= tiers.length ? 100 : Math.min(100, Math.round(((sXp - prevXp) / Math.max(1, nextTr.xp - prevXp)) * 100));
                return `
                  <div class="gt-bp-layout">
                    <div class="gt-bp-left">
                      <div class="gt-bp-banner">
                        <span class="gt-bp-kicker">PASS DE SAISON GRATUIT</span>
                        <h4>SAISON 1 • 25 ANS GT</h4>
                        <div class="gt-bp-tier-row">
                          <strong>PALIER ${curTier}/15</strong>
                          <span>${sXp.toLocaleString('fr-FR')} / ${nextTr.xp.toLocaleString('fr-FR')} EXP</span>
                        </div>
                        <div class="gt-daily-bar"><div style="width:${barPct}%"></div></div>
                      </div>
                      <button id="btnClaimDailyGift" class="gt-bp-gift-btn ${canGift ? 'ready' : ''}" ${canGift ? '' : 'disabled'}>
                        ${canGift ? 'RÉCLAMER CADEAU QUOTIDIEN (+250 EXP)' : 'CADEAU DU JOUR RÉCLAMÉ ✓'}
                      </button>
                      <div class="gt-bp-howto">
                        <span><strong>+140 EXP</strong> Niveau</span>
                        <span><strong>+300 EXP</strong> Boss</span>
                        <span><strong>+250 EXP</strong> Cadeau/j</span>
                      </div>
                    </div>
                    <div class="gt-bp-track">
                      ${tiers
                        .map((tr) => {
                          const unlocked = sXp >= tr.xp;
                          const claimed = Boolean(profile.seasonClaimed?.[tr.t]);
                          return `<div class="gt-bp-card rarity-${tr.rarity} ${claimed ? 'claimed' : unlocked ? 'ready' : 'locked'}">
                            <span class="gt-bp-num">P.${tr.t}</span>
                            <strong>${tr.label}</strong>
                            <small>${tr.xp} EXP</small>
                            ${
                              claimed
                                ? '<span class="gt-bp-done">✓ REÇU</span>'
                                : unlocked
                                  ? `<button class="gt-bp-claim" data-claim-tier="${tr.t}" data-tier-rew="${tr.reward}" data-tier-skin="${tr.skin || ''}">RÉCLAMER</button>`
                                  : `<span class="gt-bp-rew">${tr.skin ? 'SKIN + ' : ''}+${tr.reward}★</span>`
                            }
                          </div>`;
                        })
                        .join('')}
                    </div>
                  </div>`;
              })()
            : this.missionsTab === 'daily'
            ? `
          <div class="gt-m-section">
            <div class="gt-m-sec-head"><h4>📅 DÉFIS QUOTIDIENS</h4><span>Réinitialisés chaque jour</span></div>
            <div class="gt-daily-list">
              ${MISSION_DEFS.map((m) => {
                const cur = missions[m.id] || { progress: 0, claimed: false };
                const pct = Math.min(100, Math.round((cur.progress / m.target) * 100));
                return `
                  <div class="gt-daily-card ${cur.claimed ? 'done' : ''}">
                    <div class="gt-daily-head">
                      <strong>${m.title}</strong>
                      <span class="gt-daily-reward ${cur.claimed ? 'done' : ''}">${cur.claimed ? '✓ GAGNÉ' : `+${m.reward} ★`}</span>
                    </div>
                    <div class="gt-daily-bar-row">
                      <div class="gt-daily-bar"><div style="width:${pct}%"></div></div>
                      <small>${Math.min(cur.progress, m.target)} / ${m.target}</small>
                    </div>
                  </div>`;
              }).join('')}
            </div>
          </div>

          <div class="gt-m-section">
            <div class="gt-m-sec-head"><h4>🛣️ ODOMÈTRE GT LOGISTICS</h4><strong class="gt-km-val">${km.toFixed(2)} KM</strong></div>
            <div class="gt-daily-bar" style="margin-bottom:10px"><div style="width:${kmPct}%"></div></div>
            <div class="gt-km-grid-pro">
              ${KM_MILESTONES.map((m) => `
                <div class="gt-km-node ${km >= m.km ? 'done' : ''}">
                  <span class="gt-km-dist">${m.km} km</span>
                  <strong>${m.label}</strong>
                  <small>${km >= m.km ? '✓ Débloqué' : `+${m.reward} ★`}</small>
                </div>`).join('')}
            </div>
          </div>`
            : `
          <div class="gt-trophy-grid-pro">
            ${TROPHY_LIST.map((t) => {
              const ok = Boolean(profile.unlockedBadges[t.id]);
              return `
                <div class="gt-trophy-pro ${ok ? 'unlocked' : ''}">
                  <span class="gt-tp-ico">${t.icon}</span>
                  <div class="gt-tp-body">
                    <div class="gt-tp-head">
                      <strong>${t.title}</strong>
                      <span class="gt-tp-badge ${ok ? 'ok' : ''}">${ok ? '✓' : `+${t.reward}★`}</span>
                    </div>
                    <small>${t.desc}</small>
                  </div>
                </div>`;
            }).join('')}
          </div>`
        }
      </div>`;
    }

    if (this.drawer === 'options') {
      const forced = sfx.getForcedTrack();
      const toggle = (key: string, label: string, sub: string, active: boolean, onTxt = 'ACTIF', offTxt = 'OFF') => `
        <div class="gt-opt-card ${active ? 'is-on' : ''}">
          <div><strong>${label}</strong><small>${sub}</small></div>
          <button class="gt-switch ${active ? 'on' : ''}" data-opt="${key}">${active ? onTxt : offTxt}</button>
        </div>`;
      return `${closeBtn}<div class="gt-opt-grid-pro">
        <div class="gt-opt-card is-on">
          <div><strong>🎥 Caméra 3D par défaut</strong><small>2.5D Arcade • ISO 3/4 • Poursuite • Top-Down</small></div>
          <button class="gt-switch on" id="btnOptCam">${this.camRig.getPreset()}</button>
        </div>
        <div class="gt-opt-card is-on">
          <div><strong>🎵 Jukebox BO (${SOUNDTRACK_LIST.length} Pistes Synthwave)</strong><small>Écoute libre ou changement automatique par Biome & Boss</small></div>
          <select id="selJukebox" class="gt-jukebox-sel">
            <option value="auto" ${forced === 'auto' ? 'selected' : ''}>AUTO (Par Biome & Boss)</option>
            ${SOUNDTRACK_LIST.map((t) => `<option value="${t.id}" ${forced === t.id ? 'selected' : ''}>${t.title} (${t.bpm} BPM • ${t.genre})</option>`).join('')}
          </select>
        </div>
        ${toggle('soundOn', '🔊 Synthé & Effets Audio', 'BO multipiste Synthwave + SFX WebAudio', settings.soundOn, 'ON', 'MUET')}
        ${toggle('deterministic', '🎲 Tracé Déterministe', 'Même parcours pour comparer les scores', settings.deterministic, 'FIXE', 'ALÉATOIRE')}
        ${toggle('tournament', '🏆 Mode Tournoi Équitable', 'Neutralise l’arbre de compétences (TV)', settings.tournament, 'ACTIF', 'OFF')}
        ${toggle('autoRetry', '⚡ Auto-Retry Instantané', 'Relance automatique en 0,6s après crash', settings.autoRetry, '0,6s', 'OFF')}
        ${toggle('shake', '📳 Tremblements Caméra 3D', 'Impacts Boss, Dash EMP et téléportations', settings.shake, 'ON', 'OFF')}
        ${toggle('tvPerfMode', '⚡ Mode Performance TV (60 FPS)', 'Coupe le Bloom & le flou CSS pour Smart TV / petits PC', Boolean(settings.tvPerfMode), '60 FPS', 'AUTO')}
        ${toggle('showFps', '📊 Compteur FPS', 'Affiche les images par seconde en HUD', settings.showFps, 'ON', 'OFF')}
        <div class="gt-opt-card is-on">
          <div><strong>☁️ Compte Google Cloud</strong><small>${profileService.getGoogleEmail() ? `Connecté : ${profileService.getGoogleEmail()}` : 'Synchronisez votre progression sur tous vos appareils'}</small></div>
          <div style="display:flex;gap:6px">
            ${
              profileService.getGoogleEmail()
                ? '<button class="gt-btn" id="btnGoogleLogout" type="button">DÉCONNEXION</button>'
                : '<button class="gt-btn primary" id="btnGoogleLogin" type="button">CONNEXION GOOGLE</button>'
            }
          </div>
        </div>
        <div class="gt-opt-card is-on">
          <div><strong>💾 Transfert de Profil (Mobile ↔ PC)</strong><small>Copiez ou importez votre code de sauvegarde GT25</small></div>
          <div style="display:flex;gap:6px">
            <button class="gt-btn" id="btnExportSave" type="button">📋 COPIER</button>
            <button class="gt-btn primary" id="btnImportSave" type="button">📥 IMPORTER</button>
          </div>
        </div>
      </div>`;
    }

    return `${closeBtn}<div class="gt-guide-pro">
      <div class="gt-guide-keys">
        <div class="gt-key-card"><kbd>ESPACE</kbd> / <kbd>W</kbd> / <kbd>↑</kbd><span>Sauter • Voler • Flip • Téléport</span></div>
        <div class="gt-key-card accent"><kbd>SHIFT</kbd> / <kbd>E</kbd> / <kbd>LT</kbd><span>Capacité Active DASH + EMP</span></div>
        <div class="gt-key-card"><kbd>V</kbd><span>Switcher Caméra (2.5D / ISO / CHASE / TOP)</span></div>
        <div class="gt-key-card"><kbd>C</kbd> / <kbd>R</kbd> / <kbd>P</kbd><span>Checkpoint • Rejouer • Pause</span></div>
      </div>
      <div class="gt-guide-modes">
        ${Object.values(MODE_META)
          .map(
            (m) => `<div class="gt-mode-tile" style="border-left:4px solid ${m.color}">
              <span class="gt-mt-ico">${m.icon}</span>
              <div><strong>${m.label}</strong><small>${m.hint}</small></div>
            </div>`,
          )
          .join('')}
      </div>
    </div>`;
  }

  private bindTitleActions(): void {
    this.uiOverlay.querySelector('#btnSwitchProfile')?.addEventListener('click', () => this.openProfileModal());
    this.uiOverlay.querySelector('#btnFullscreen')?.addEventListener('click', () => this.toggleFullscreen());
    this.uiOverlay.querySelector('#btnOpenPlayMenu')?.addEventListener('click', () => {
      sfx.unlock();
      sfx.playClick();
      this.drawer = 'play';
      this.renderTitleScreen();
    });
    this.uiOverlay.querySelector('#btnPlayCampaign')?.addEventListener('click', () => {
      sfx.unlock();
      this.tryAutoMobileFullscreen();
      this.startRun({ levelIdx: profileService.getProfile().lastLevelIdx });
    });
    this.uiOverlay.querySelector('#btnPlayDuel')?.addEventListener('click', () => { sfx.unlock(); this.startRun({ levelIdx: 0, isDuel: true }); });
    this.uiOverlay.querySelector('#btnOpenGarage')?.addEventListener('click', () => { sfx.unlock(); sfx.playClick(); this.view = 'garage'; this.drawer = 'none'; this.renderGarage3DUI(); });
    this.uiOverlay.querySelector('#btnOpenLevels')?.addEventListener('click', () => {
      sfx.unlock();
      sfx.playClick();
      this.selectedMapLvIdx = profileService.getProfile().lastLevelIdx || 0;
      this.selectedChapter = Math.floor(this.selectedMapLvIdx / 5);
      this.view = 'levels';
      this.drawer = 'none';
      this.renderCampaignMapUI();
    });
    this.uiOverlay.querySelector('#btnOpenMissions')?.addEventListener('click', () => { sfx.playClick(); this.drawer = 'missions'; this.renderTitleScreen(); });
    this.uiOverlay.querySelector('#btnOpenOptions')?.addEventListener('click', () => { sfx.playClick(); this.drawer = 'options'; this.renderTitleScreen(); });
    this.uiOverlay.querySelector('#btnOpenHelp')?.addEventListener('click', () => { sfx.playClick(); this.drawer = 'help'; this.renderTitleScreen(); });
    this.uiOverlay.querySelector('#btnCloseDrawer')?.addEventListener('click', () => { sfx.playClick(); this.drawer = 'none'; this.renderTitleScreen(); });
    const openLb = () => {
      sfx.playClick();
      this.drawer = 'leaderboard';
      this.renderTitleScreen();
    };
    this.uiOverlay.querySelector('#btnOpenLeaderboard')?.addEventListener('click', openLb);
    this.uiOverlay.querySelector('#btnTopLeaderboard')?.addEventListener('click', openLb);
    this.uiOverlay.querySelector('#btnOpenFeedback')?.addEventListener('click', () => {
      sfx.playClick();
      this.fbSent = false;
      this.fbError = '';
      this.drawer = 'feedback';
      this.renderTitleScreen();
    });
    this.uiOverlay.querySelectorAll<HTMLButtonElement>('[data-fbcat]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.playClick();
        this.fbCategory = (b.dataset.fbcat as FeedbackCategory) || 'idea';
        this.renderTitleScreen();
      });
    });
    this.uiOverlay.querySelectorAll<HTMLButtonElement>('[data-fbstar]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.playClick();
        this.fbRating = Number(b.dataset.fbstar || 5);
        this.renderTitleScreen();
      });
    });
    this.uiOverlay.querySelector('#btnFbReset')?.addEventListener('click', () => {
      sfx.playClick();
      this.fbSent = false;
      this.fbError = '';
      this.renderTitleScreen();
    });
    this.uiOverlay.querySelector('#btnSendFeedback')?.addEventListener('click', async () => {
      const ta = this.uiOverlay.querySelector<HTMLTextAreaElement>('#fbMessage');
      const btn = this.uiOverlay.querySelector<HTMLButtonElement>('#btnSendFeedback');
      const msg = ta?.value || '';
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'ENVOI EN COURS...';
      }
      const res = await submitUserFeedback({
        category: this.fbCategory,
        rating: this.fbRating,
        message: msg,
        author: profileService.getActiveName(),
      });
      if (res.ok) {
        sfx.playNewRecord();
        this.fbSent = true;
        this.fbError = '';
      } else {
        this.fbError = res.error || 'Erreur lors de l’envoi.';
      }
      this.renderTitleScreen();
    });
    this.uiOverlay.querySelectorAll<HTMLButtonElement>('[data-lbtab]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.playClick();
        this.lbTab = (b.dataset.lbtab as 'daily' | 'world' | 'me') || 'daily';
        this.renderTitleScreen();
      });
    });
    this.uiOverlay.querySelectorAll<HTMLButtonElement>('[data-mtab]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.playClick();
        this.missionsTab = (b.dataset.mtab as 'season' | 'daily' | 'trophies') || 'season';
        this.renderTitleScreen();
      });
    });
    this.uiOverlay.querySelector('#btnClaimDailyGift')?.addEventListener('click', () => {
      if (profileService.claimDailySeasonGift()) {
        sfx.playNewRecord();
        this.renderTitleScreen();
      }
    });
    this.uiOverlay.querySelector('.gt-bp-track')?.addEventListener(
      'wheel',
      (e) => {
        const we = e as WheelEvent;
        const el = e.currentTarget as HTMLElement;
        if (Math.abs(we.deltaY) > Math.abs(we.deltaX)) {
          el.scrollLeft += we.deltaY;
        }
      },
      { passive: true },
    );
    this.uiOverlay.querySelectorAll<HTMLButtonElement>('[data-claim-tier]').forEach((b) => {
      b.addEventListener('click', () => {
        const tier = Number(b.dataset.claimTier || 0);
        const rew = Number(b.dataset.tierRew || 0);
        const skin = (b.dataset.tierSkin || undefined) as SkinId | undefined;
        if (profileService.claimSeasonTier(tier, rew, skin)) {
          sfx.playNewRecord();
          this.renderTitleScreen();
        }
      });
    });
    this.uiOverlay.querySelector('#btnPlayDaily')?.addEventListener('click', () => {
      sfx.unlock();
      // Daily Challenge: shared date seed, starts at Chapter 2/3 mix for instant fun!
      const dayIdx = new Date().getDate() % 15;
      this.startRun({ levelIdx: dayIdx, isDailyChallenge: true });
    });
    this.uiOverlay.querySelector('#btnPlayChristmas')?.addEventListener('click', () => {
      sfx.unlock();
      this.startRun({ levelIdx: 0, isChristmas: true });
    });
    this.uiOverlay.querySelector('#btnPlayExpress')?.addEventListener('click', () => {
      sfx.unlock();
      this.tryAutoMobileFullscreen();
      this.startRun({ levelIdx: 0, isEndless: true, isExpress60: true });
    });
    this.uiOverlay.querySelector('#btnPlayEndless')?.addEventListener('click', () => { sfx.unlock(); this.startRun({ levelIdx: 0, isEndless: true }); });
    this.uiOverlay.querySelector('#btnPlayPractice')?.addEventListener('click', () => { sfx.unlock(); this.startRun({ levelIdx: profileService.getProfile().lastLevelIdx, isPractice: true }); });
    this.uiOverlay.querySelector('#btnPlayBossRush')?.addEventListener('click', () => { sfx.unlock(); this.startRun({ isBossRush: true }); });
    this.uiOverlay.querySelector('#btnPlayDemo')?.addEventListener('click', () => { sfx.unlock(); this.startRun({ levelIdx: 0, isDemo: true }); });

    this.uiOverlay.querySelectorAll<HTMLButtonElement>('[data-diff]').forEach((b) => {
      b.addEventListener('click', () => { profileService.getProfile().diffId = b.dataset.diff as DifficultyId; profileService.save(); sfx.playClick(); this.renderTitleScreen(); });
    });
    this.uiOverlay.querySelectorAll<HTMLButtonElement>('[data-lv-idx]').forEach((b) => {
      b.addEventListener('click', () => { sfx.unlock(); this.startRun({ levelIdx: Number(b.dataset.lvIdx || 0) }); });
    });
    this.uiOverlay.querySelector('#btnOptCam')?.addEventListener('click', () => {
      this.camRig.cyclePreset();
      sfx.playClick();
      this.renderTitleScreen();
    });
    this.uiOverlay.querySelector('#btnGoogleLogin')?.addEventListener('click', async () => {
      sfx.playClick();
      const ok = await profileService.connectGoogle();
      if (ok) this.renderTitleScreen();
    });
    this.uiOverlay.querySelector('#btnGoogleLogout')?.addEventListener('click', async () => {
      sfx.playClick();
      await profileService.disconnectGoogle();
      this.renderTitleScreen();
    });
    this.uiOverlay.querySelector('#btnExportSave')?.addEventListener('click', () => {
      const code = profileService.exportSaveCode();
      navigator.clipboard?.writeText(code).catch(() => {});
      this.showToast({ icon: '📋', title: 'Code GT25 copié !', desc: 'Collez-le sur un autre appareil dans Options → Importer.' });
    });
    this.uiOverlay.querySelector('#btnImportSave')?.addEventListener('click', () => {
      const code = window.prompt('Collez votre code de sauvegarde GT25-... :');
      if (code && profileService.importSaveCode(code)) {
        sfx.playNewRecord();
        this.renderTitleScreen();
      } else if (code) {
        this.showToast({ icon: '⚠️', title: 'Code invalide', desc: 'Vérifiez que tout le code GT25-... est bien collé.' });
      }
    });
    this.uiOverlay.querySelector<HTMLSelectElement>('#selJukebox')?.addEventListener('change', (e) => {
      const val = (e.target as HTMLSelectElement).value as TrackId | 'auto';
      sfx.unlock();
      sfx.setForcedTrack(val);
      if (val === 'auto') {
        sfx.stopMusic();
      } else {
        sfx.startMusic('menu_chill', false);
      }
    });
    this.uiOverlay.querySelectorAll<HTMLButtonElement>('[data-opt]').forEach((b) => {
      b.addEventListener('click', () => {
        const k = b.dataset.opt as keyof ReturnType<typeof profileService.getSettings>;
        profileService.updateSettings({ [k]: !profileService.getSettings()[k] });
        sfx.playClick();
        this.renderTitleScreen();
      });
    });
  }

  private showPauseOverlay(): void {
    this.uiOverlay.innerHTML = `<div class="gt-modal-backdrop"><div class="gt-modal">
      <h2>⏸ PAUSE</h2><p class="gt-sub">Niveau ${this.level.num} — ${this.level.name}</p>
      <div class="gt-btn-row">
        <button id="btnResume" class="gt-btn primary">▶ REPRENDRE</button>
        <button id="btnRestart" class="gt-btn">↺ REJOUER</button>
        <button id="btnQuit" class="gt-btn danger">🏠 MENU</button>
      </div></div></div>`;
    this.uiOverlay.querySelector('#btnResume')?.addEventListener('click', () => { this.paused = false; this.hideOverlay(); });
    this.uiOverlay.querySelector('#btnRestart')?.addEventListener('click', () => { this.paused = false; this.hideOverlay(); this.startLevel(this.levelIdx, false); });
    this.uiOverlay.querySelector('#btnQuit')?.addEventListener('click', () => this.returnToMenu());
  }

  private showDuelOverOverlay(winner: 'J1' | 'J2'): void {
    this.uiOverlay.innerHTML = `<div class="gt-modal-backdrop"><div class="gt-modal">
      <h2>🏆 VICTOIRE ${winner} !</h2><p class="gt-big-score">J1 : ${this.duelWinsP1} — J2 : ${this.duelWinsP2}</p>
      <div class="gt-btn-row">
        <button id="btnRematch" class="gt-btn primary">⚡ REVANCHE INSTANTANÉE</button>
        <button id="btnMenu" class="gt-btn">🏠 MENU</button>
      </div></div></div>`;
    this.uiOverlay.querySelector('#btnRematch')?.addEventListener('click', () => this.startRun({ ...this.runOpts, isDuel: true }));
    this.uiOverlay.querySelector('#btnMenu')?.addEventListener('click', () => this.returnToMenu());
  }

  private showEndOverlay(title: string, isVictory: boolean): void {
    const qualifies = !this.runOpts.isPractice && leaderboardService.qualifiesForDailyTop5(this.score);
    const projRank = leaderboardService.getProjectedRank(this.score);
    const activeName = profileService.getActiveName();
    const profile = profileService.getProfile();
    const isPlat = profileService.getCompletionStats().isPlatinum;

    this.uiOverlay.innerHTML = `<div class="gt-modal-backdrop"><div class="gt-modal">
      <h2>${title}</h2><p class="gt-big-score">${Math.floor(this.score).toLocaleString('fr-FR')} PTS</p>
      <p class="gt-sub">Niveau ${this.level.num} • ${this.level.name} • ★ ${this.ticketsRun} Tickets</p>
      ${qualifies ? `<form id="recordForm" class="gt-record-form"><div class="gt-badge-gold">🏆 TOP #${projRank} DU JOUR !</div>
        <div class="gt-input-row"><input id="recordName" type="text" maxlength="20" value="${activeName.replace(/"/g, '&quot;')}" />
        <button type="submit" class="gt-btn primary">✓ VALIDER</button></div></form>` : ''}
      <div class="gt-btn-row">
        <button id="btnRetry" class="gt-btn primary">${isVictory ? '▶ REJOUER' : '↺ RÉESSAYER (R)'}</button>
        <button id="btnCard" class="gt-btn gold">📸 CARTE RECORD PNG</button>
        <button id="btnMenu" class="gt-btn">🏠 MENU</button>
      </div></div></div>`;

    this.uiOverlay.querySelector('#recordForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = this.uiOverlay.querySelector<HTMLInputElement>('#recordName')?.value.trim() || activeName;
      await leaderboardService.submitScore({ name, score: this.score, level: this.level.num, difficulty: this.diffId, skin: profile.skinId }, this.ghostSamples);
      sfx.playNewRecord();
      const form = this.uiOverlay.querySelector('#recordForm');
      if (form) form.innerHTML = `<div class="gt-badge-gold">✓ Publié dans le Top 5 ${leaderboardService.isOnline() ? 'Live Firebase' : 'Local'} !</div>`;
    });
    this.uiOverlay.querySelector('#btnCard')?.addEventListener('click', () => {
      exportCollectorRecordCard({ playerName: activeName, score: this.score, levelNum: this.level.num, levelName: this.level.name, difficulty: this.diffId, skinId: profile.skinId, rank: qualifies ? projRank : null, isPlatinum: isPlat });
    });
    this.uiOverlay.querySelector('#btnRetry')?.addEventListener('click', () => { this.hideOverlay(); this.ended = false; this.startLevel(this.levelIdx, false); });
    this.uiOverlay.querySelector('#btnMenu')?.addEventListener('click', () => this.returnToMenu());
  }

  private getBonusIcon(id: string): string {
    const map: Record<string, string> = {
      bulldozer: '⚡',
      bulldozer_pro: '⚡',
      slowmo: '⏱',
      overdrive: '🌟',
      shield: '🛡',
      double_shield: '💠',
      drone: '🤖',
      drone_pro: '🤖',
      rocket_boost: '🚀',
      jetpack: '🔥',
      level_warp: '⏩',
      warp_mega: '⏩',
      jackpot25: '🏆',
      pack_prestige: '👑',
      super_parcel: '📦',
      super_parcel_4: '📦',
      magnet_express: '🧲',
      perm_mult: '📈',
    };
    return map[id] || '★';
  }

  private openMysteryCrateModal(): void {
    this.modalOpen = true;
    const pool = MYSTERY_CHOICES.filter((c) => !c.dailyMythic || !profileService.isDailyMythicUsed());
    const picks: MysteryChoice[] = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
    this.uiOverlay.innerHTML = `
      <div class="gt-loot-backdrop">
        <div class="gt-loot-stage">
          <div class="gt-loot-header">
            <span class="gt-loot-eyebrow">⚡ BONUS LOGISTIQUE DÉBLOQUÉ</span>
            <h2>🎁 CAISSE MYSTÈRE GT 25 ANS</h2>
            <p>Choisissez 1 pouvoir immédiat (clic ou touches <code>1</code> / <code>2</code> / <code>3</code>)</p>
          </div>
          <div class="gt-foil-grid">
            ${picks
              .map(
                (p, idx) => `
              <button class="gt-foil-card rarity-${p.rarity}" data-pick="${p.id}" style="--card-col:${p.color};--delay:${idx * 90}ms">
                <div class="gt-foil-sheen"></div>
                <div class="gt-foil-top">
                  <span class="gt-foil-rarity">${p.rarityLabel}</span>
                  <span class="gt-foil-key">${idx + 1}</span>
                </div>
                <div class="gt-foil-emblem">${this.getBonusIcon(p.id)}</div>
                <strong class="gt-foil-title">${p.title}</strong>
                <p class="gt-foil-desc">${p.desc}</p>
                <div class="gt-foil-cta">ACTIVER CE POUVOIR</div>
              </button>`,
              )
              .join('')}
          </div>
        </div>
      </div>`;

    const choose = (id: string) => {
      window.removeEventListener('keydown', onKey);
      this.applyBonus(id);
      this.hideOverlay();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '1' && picks[0]) choose(picks[0].id);
      else if (e.key === '2' && picks[1]) choose(picks[1].id);
      else if (e.key === '3' && picks[2]) choose(picks[2].id);
    };
    window.addEventListener('keydown', onKey);
    this.uiOverlay.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach((b) =>
      b.addEventListener('click', () => choose(b.dataset.pick!)),
    );
  }

  private openMerchantModal(): void {
    this.modalOpen = true;
    const picks: MerchantItem[] = MERCHANT_ITEMS.filter((c) => !c.dailyMythic || !profileService.isDailyMythicUsed())
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);
    this.uiOverlay.innerHTML = `
      <div class="gt-loot-backdrop">
        <div class="gt-loot-stage">
          <div class="gt-loot-header">
            <span class="gt-loot-eyebrow">★ ${this.ticketsRun} TICKETS DISPONIBLES SUR CETTE MANCHE</span>
            <h2>🛒 MARCHAND LOGISTIQUE PRO</h2>
            <p>Équipez un module exclusif avant de reprendre la piste</p>
          </div>
          <div class="gt-foil-grid">
            ${picks
              .map(
                (p, idx) => `
              <button class="gt-foil-card rarity-${p.rarity}" data-buy="${p.id}" data-cost="${p.cost}" ${this.ticketsRun < p.cost ? 'disabled' : ''} style="--card-col:${p.color};--delay:${idx * 90}ms">
                <div class="gt-foil-sheen"></div>
                <div class="gt-foil-top">
                  <span class="gt-foil-rarity">${p.rarityLabel}</span>
                  <span class="gt-foil-price">★ ${p.cost}</span>
                </div>
                <div class="gt-foil-emblem">${this.getBonusIcon(p.id)}</div>
                <strong class="gt-foil-title">${p.title}</strong>
                <p class="gt-foil-desc">${p.desc}</p>
                <div class="gt-foil-cta">${this.ticketsRun >= p.cost ? `ACHETER (★ ${p.cost})` : 'TICKETS INSUFFISANTS'}</div>
              </button>`,
              )
              .join('')}
          </div>
          <div class="gt-btn-row"><button id="btnSkipShop" class="gt-btn">▶ CONTINUER LA COURSE</button></div>
        </div>
      </div>`;

    this.uiOverlay.querySelectorAll<HTMLButtonElement>('[data-buy]').forEach((b) => {
      b.addEventListener('click', () => {
        const cost = Number(b.dataset.cost || 0);
        if (this.ticketsRun >= cost) {
          this.ticketsRun -= cost;
          this.applyBonus(b.dataset.buy!);
        }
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
    modal.querySelectorAll<HTMLButtonElement>('[data-prof]').forEach((b) => b.addEventListener('click', () => { profileService.switchProfile(b.dataset.prof!); this.renderTitleScreen(); }));
    modal.querySelector('#newProfForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = modal.querySelector<HTMLInputElement>('#newProfInput')?.value.trim();
      if (v) { profileService.switchProfile(v); this.renderTitleScreen(); }
    });
    modal.querySelector('#btnCloseProf')?.addEventListener('click', () => modal.remove());
  }
}
