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

// Register Offline PWA Service Worker with Automatic Update Reload
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });
    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        reg.update().catch(() => {});
        document.addEventListener('visibilitychange', () => {
          if (!document.hidden) reg.update().catch(() => {});
        });
      })
      .catch(() => {});
  });
}
