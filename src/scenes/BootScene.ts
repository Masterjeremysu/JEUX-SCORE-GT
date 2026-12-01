import Phaser from 'phaser';
import { LOGICAL_H, LOGICAL_W } from '../config/constants';
import { leaderboardService } from '../services/leaderboardService';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  public preload(): void {
    // Sleek Phaser-native loading bar
    const cx = LOGICAL_W * 0.5;
    const cy = LOGICAL_H * 0.5;

    this.add.rectangle(cx, cy, LOGICAL_W, LOGICAL_H, 0x050d1c);
    this.add
      .text(cx, cy - 52, 'GT LOGISTICS • 25 ANS', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '36px',
        fontStyle: '900',
        color: '#f5ca4c',
      })
      .setOrigin(0.5);

    this.add
      .text(cx, cy - 12, 'INITIALISATION DU MOTEUR PHASER 3...', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '14px',
        color: '#94a3b8',
      })
      .setOrigin(0.5);

    const barBg = this.add.rectangle(cx, cy + 28, 360, 12, 0x1e293b).setOrigin(0.5);
    const barFill = this.add.rectangle(cx - 180, cy + 28, 0, 12, 0xf5ca4c).setOrigin(0, 0.5);

    this.load.on('progress', (val: number) => {
      barFill.width = Math.max(8, 360 * val);
    });

    this.load.on('complete', () => {
      barBg.destroy();
      barFill.destroy();
    });

    this.load.image('logo25', './logo-25ans.png');
  }

  public create(): void {
    leaderboardService.startRealtimeSync();
    this.scene.start('MenuScene');
  }
}
