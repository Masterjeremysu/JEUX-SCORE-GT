import Phaser from 'phaser';
import { LOGICAL_H, LOGICAL_W } from './config/constants';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { HudScene } from './scenes/HudScene';
import { MenuScene } from './scenes/MenuScene';
import './styles/ui.css';

// Mobile Android/iOS Virtual Keyboard viewport handling (zero clipped modals!)
function setupVisualViewportGuard(): void {
  const vv = window.visualViewport;
  if (!vv) return;
  const sync = () => {
    const keyboardHeight = Math.max(0, window.innerHeight - vv.height);
    document.documentElement.style.setProperty('--vvh', `${vv.height}px`);
    document.body.classList.toggle('kbd-open', keyboardHeight > 120);
  };
  vv.addEventListener('resize', sync);
  vv.addEventListener('scroll', sync);
  sync();
}

setupVisualViewportGuard();

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: LOGICAL_W,
  height: LOGICAL_H,
  backgroundColor: '#050d1c',
  fps: {
    target: 60,
    forceSetTimeOut: false,
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: LOGICAL_W,
    height: LOGICAL_H,
  },
  render: {
    antialias: true,
    powerPreference: 'high-performance',
  },
  scene: [BootScene, MenuScene, GameScene, HudScene],
};

new Phaser.Game(config);
