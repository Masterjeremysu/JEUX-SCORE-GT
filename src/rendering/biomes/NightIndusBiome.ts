import { CEIL_Y, GROUND_Y, LOGICAL_W } from '../../config/constants';

export function drawNightIndusBiome(
  ctx: CanvasRenderingContext2D,
  scroll: number,
  time: number,
): void {
  const grad = ctx.createLinearGradient(0, CEIL_Y, 0, GROUND_Y);
  grad.addColorStop(0, '#020612');
  grad.addColorStop(0.55, '#0b1830');
  grad.addColorStop(1, '#172a4f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, CEIL_Y, LOGICAL_W, GROUND_Y - CEIL_Y);

  // Industrial skyline & glowing factory chimneys
  const bW = 300;
  const bOff = (scroll * 0.2) % bW;
  for (let x = -bOff; x < LOGICAL_W + bW; x += bW) {
    ctx.fillStyle = '#091326';
    ctx.fillRect(x + 20, GROUND_Y - 190, 95, 190);
    ctx.fillRect(x + 140, GROUND_Y - 140, 110, 140);
    // Chimney + red warning light
    ctx.fillRect(x + 80, GROUND_Y - 260, 22, 70);
    if (Math.sin(time * 5 + x) > 0) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(x + 91, GROUND_Y - 265, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Warm lit factory windows
    ctx.fillStyle = 'rgba(96, 165, 250, 0.45)';
    for (let wy = GROUND_Y - 165; wy < GROUND_Y - 30; wy += 28) {
      ctx.fillRect(x + 34, wy, 20, 12);
      ctx.fillRect(x + 66, wy, 20, 12);
    }
  }
}
