import { GameApp3D } from './core/GameApp3D';
import './styles/ui.css';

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

const container = document.getElementById('game-container')!;
const uiOverlay = document.getElementById('ui-overlay')!;

new GameApp3D(container, uiOverlay);

// Register Offline PWA Service Worker
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
