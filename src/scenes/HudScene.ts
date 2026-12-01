import Phaser from 'phaser';
import { LOGICAL_H, LOGICAL_W, MODE_META, type PlayMode } from '../config/constants';
import { profileService, type ToastNotice } from '../services/profileService';

export interface HudStateSnapshot {
  score: number;
  levelNum: number;
  levelName: string;
  mode: PlayMode;
  progressPct: number;
  ticketsRun: number;
  feverPct: number;
  feverActive: boolean;
  styleRank: 'C' | 'B' | 'A' | 'S' | 'SS';
  combo: number;
  isDuel: boolean;
  duelWinsP1: number;
  duelWinsP2: number;
  isBoss: boolean;
  bossName: string;
  isPractice: boolean;
  isDemo: boolean;
  isEndless: boolean;
  isBossRush: boolean;
  bossRushSec: number;
  distanceM: number;
  fps: number;
}

export class HudScene extends Phaser.Scene {
  private scoreTxt!: Phaser.GameObjects.Text;
  private levelTxt!: Phaser.GameObjects.Text;
  private modeTxt!: Phaser.GameObjects.Text;
  private styleTxt!: Phaser.GameObjects.Text;
  private ticketsTxt!: Phaser.GameObjects.Text;
  private fpsTxt!: Phaser.GameObjects.Text;
  private duelTxt!: Phaser.GameObjects.Text;
  private demoBanner!: Phaser.GameObjects.Text;
  private progFill!: Phaser.GameObjects.Rectangle;
  private feverFill!: Phaser.GameObjects.Rectangle;
  private toastContainer!: Phaser.GameObjects.Container;
  private toastTitle!: Phaser.GameObjects.Text;
  private toastDesc!: Phaser.GameObjects.Text;
  private toastTimer = 0;
  private unsubToast: (() => void) | null = null;

  constructor() {
    super({ key: 'HudScene' });
  }

  public create(): void {
    // Top minimalist glass bar
    this.add.rectangle(LOGICAL_W * 0.5, 28, LOGICAL_W, 56, 0x050d1c, 0.72);

    this.levelTxt = this.add.text(18, 10, 'NIV. 1 • Quai de Départ', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '15px',
      fontStyle: '800',
      color: '#ffffff',
    });

    this.modeTxt = this.add.text(18, 30, '🚜 Fenwick (Dash)', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '12px',
      fontStyle: '700',
      color: '#38bdf8',
    });

    // Center Level Progress Bar
    this.add.rectangle(LOGICAL_W * 0.5, 18, 360, 10, 0x1e293b).setOrigin(0.5);
    this.progFill = this.add.rectangle(LOGICAL_W * 0.5 - 180, 18, 0, 10, 0xf5ca4c).setOrigin(0, 0.5);

    // FEVER Bar right underneath
    this.add.rectangle(LOGICAL_W * 0.5, 36, 220, 8, 0x1e293b).setOrigin(0.5);
    this.feverFill = this.add.rectangle(LOGICAL_W * 0.5 - 110, 36, 0, 8, 0x22d3ee).setOrigin(0, 0.5);
    this.add
      .text(LOGICAL_W * 0.5 - 160, 30, 'FEVER', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '10px',
        fontStyle: '900',
        color: '#f5ca4c',
      })
      .setOrigin(0, 0);

    // Right: Score + Style Rank + Tickets
    this.styleTxt = this.add
      .text(LOGICAL_W - 220, 10, 'C', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '28px',
        fontStyle: '900',
        color: '#94a3b8',
      })
      .setOrigin(0.5, 0);

    this.scoreTxt = this.add
      .text(LOGICAL_W - 18, 8, '0 PTS', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '22px',
        fontStyle: '900',
        color: '#f5ca4c',
      })
      .setOrigin(1, 0);

    this.ticketsTxt = this.add
      .text(LOGICAL_W - 18, 34, '★ 0', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: '700',
        color: '#fef08a',
      })
      .setOrigin(1, 0);

    // Duel 2P Score Counter
    this.duelTxt = this.add
      .text(LOGICAL_W * 0.5, 72, '', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '16px',
        fontStyle: '900',
        color: '#ffffff',
        backgroundColor: '#0c1e3acc',
        padding: { x: 14, y: 5 },
      })
      .setOrigin(0.5)
      .setVisible(false);

    // Demo TV Banner
    this.demoBanner = this.add
      .text(LOGICAL_W * 0.5, LOGICAL_H - 36, '📺 MODE DÉMO TV IA — APPUYEZ SUR ESPACE OU TOUCHEZ L’ÉCRAN POUR JOUER !', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '15px',
        fontStyle: '900',
        color: '#fef08a',
        backgroundColor: '#0c1e3add',
        padding: { x: 16, y: 6 },
      })
      .setOrigin(0.5)
      .setVisible(false);

    this.fpsTxt = this.add
      .text(14, LOGICAL_H - 24, '', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#4ade80',
      })
      .setVisible(false);

    // Toast notification banner (Trophies / KM Milestones / Missions)
    const toastBg = this.add.rectangle(0, 0, 420, 62, 0x0c1e3a, 0.95).setStrokeStyle(2, 0xf5ca4c);
    this.toastTitle = this.add
      .text(0, -12, '', { fontFamily: 'system-ui, sans-serif', fontSize: '15px', fontStyle: '900', color: '#f5ca4c' })
      .setOrigin(0.5);
    this.toastDesc = this.add
      .text(0, 11, '', { fontFamily: 'system-ui, sans-serif', fontSize: '12px', color: '#e2e8f0' })
      .setOrigin(0.5);
    this.toastContainer = this.add.container(LOGICAL_W * 0.5, -50, [toastBg, this.toastTitle, this.toastDesc]);

    this.unsubToast = profileService.onToast((t) => this.showToast(t));
    this.events.on('hud:update', this.onHudUpdate, this);
    this.events.once('shutdown', () => {
      this.unsubToast?.();
      this.events.off('hud:update', this.onHudUpdate, this);
    });
  }

  public showToast(t: ToastNotice): void {
    this.toastTitle.setText(`${t.icon} ${t.title}`);
    this.toastDesc.setText(t.desc);
    this.toastTimer = 3.2;
    this.tweens.killTweensOf(this.toastContainer);
    this.tweens.add({
      targets: this.toastContainer,
      y: 96,
      duration: 280,
      ease: 'Back.Out',
    });
  }

  public update(_time: number, delta: number): void {
    if (this.toastTimer > 0) {
      this.toastTimer -= delta / 1000;
      if (this.toastTimer <= 0) {
        this.tweens.add({
          targets: this.toastContainer,
          y: -50,
          duration: 240,
          ease: 'Cubic.In',
        });
      }
    }
  }

  private onHudUpdate(snap: HudStateSnapshot): void {
    const tag = snap.isBossRush
      ? `⚔ BOSS RUSH • ${snap.bossRushSec.toFixed(1)}s`
      : snap.isEndless
        ? `∞ INFINI • ${Math.floor(snap.distanceM)} m`
        : snap.isPractice
          ? `🚩 PRACTICE • NIV.${snap.levelNum} (${Math.floor(snap.progressPct)}%)`
          : `NIV.${snap.levelNum} • ${snap.levelName}`;
    this.levelTxt.setText(tag);

    const mm = MODE_META[snap.mode];
    this.modeTxt.setText(`${mm.icon} ${mm.label}`);
    this.modeTxt.setColor(mm.color);

    this.scoreTxt.setText(`${Math.floor(snap.score).toLocaleString('fr-FR')} PTS`);
    this.ticketsTxt.setText(`★ ${snap.ticketsRun}`);

    this.progFill.width = 360 * Math.max(0, Math.min(1, snap.progressPct / 100));
    this.feverFill.width = 220 * Math.max(0, Math.min(1, snap.feverPct / 100));
    this.feverFill.setFillStyle(snap.feverActive ? 0xf5ca4c : 0x22d3ee);

    const rankColors: Record<string, string> = {
      C: '#94a3b8',
      B: '#38bdf8',
      A: '#4ade80',
      S: '#f5ca4c',
      SS: '#e879f9',
    };
    this.styleTxt.setText(snap.styleRank);
    this.styleTxt.setColor(rankColors[snap.styleRank] || '#ffffff');

    if (snap.isDuel) {
      this.duelTxt.setVisible(true);
      this.duelTxt.setText(`🎮 DUEL 2P — J1 : ${snap.duelWinsP1}  VS  J2 : ${snap.duelWinsP2}`);
    } else {
      this.duelTxt.setVisible(false);
    }

    this.demoBanner.setVisible(snap.isDemo);

    const showFps = profileService.getSettings().showFps;
    this.fpsTxt.setVisible(showFps);
    if (showFps) {
      this.fpsTxt.setText(`${Math.round(snap.fps)} FPS`);
    }
  }
}
