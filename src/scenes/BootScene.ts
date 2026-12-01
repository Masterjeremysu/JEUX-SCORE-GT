import Phaser from 'phaser';
import { LOGICAL_H, LOGICAL_W } from '../config/constants';
import { leaderboardService } from '../services/leaderboardService';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  public preload(): void {
    const cx = LOGICAL_W * 0.5;
    const cy = LOGICAL_H * 0.5;

    this.add.rectangle(cx, cy, LOGICAL_W, LOGICAL_H, 0x050d1c);
    this.add
      .text(cx, cy - 52, 'GT LOGISTICS • 25 ANS', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '38px',
        fontStyle: '900',
        color: '#f5ca4c',
      })
      .setOrigin(0.5);

    this.add
      .text(cx, cy - 10, 'CHARGEMENT DES ASSETS HD & MOTEUR 120 HZ...', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '14px',
        color: '#94a3b8',
      })
      .setOrigin(0.5);

    const barBg = this.add.rectangle(cx, cy + 28, 380, 12, 0x1e293b).setOrigin(0.5);
    const barFill = this.add.rectangle(cx - 190, cy + 28, 0, 12, 0xf5ca4c).setOrigin(0, 0.5);

    this.load.on('progress', (val: number) => {
      barFill.width = Math.max(8, 380 * val);
    });

    this.load.on('complete', () => {
      barBg.destroy();
      barFill.destroy();
    });

    // Official Logo
    this.load.image('logo25', './logo-25ans.png');

    // AAA Illustrated Hero & Boss Sprites (Transparent RGBA PNG)
    this.load.image('spr_fenwick', './assets/sprites/fenwick.png');
    this.load.image('spr_rocket', './assets/sprites/rocket.png');
    this.load.image('spr_spider', './assets/sprites/spider.png');
    this.load.image('spr_boss_oht', './assets/sprites/boss_oht.png');
    this.load.image('spr_boss_drone', './assets/sprites/boss_drone.png');
    this.load.image('spr_boss_titan', './assets/sprites/boss_titan.png');

    // AAA Illustrated Seamless Parallax Biome Backdrops (1280x480)
    this.load.image('bg_warehouse', './assets/biomes/warehouse.jpg');
    this.load.image('bg_transport', './assets/biomes/transport.jpg');
    this.load.image('bg_cea_wafer', './assets/biomes/cea_wafer.jpg');
    this.load.image('bg_defense', './assets/biomes/defense.jpg');
    this.load.image('bg_aero', './assets/biomes/aero.jpg');
  }

  public create(): void {
    // Generate crisp glowing spark particle texture for native WebGL GPU ParticleEmitters
    const g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0xffffff, 1);
    g.fillCircle(8, 8, 8);
    g.generateTexture('px_glow', 16, 16);
    g.destroy();

    leaderboardService.startRealtimeSync();
    this.scene.start('MenuScene');
  }
}
