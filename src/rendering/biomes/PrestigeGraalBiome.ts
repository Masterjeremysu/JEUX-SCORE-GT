import { CEIL_Y, GROUND_Y, LOGICAL_W } from '../../config/constants';

export function drawPrestigeGraalBiome(
  ctx: CanvasRenderingContext2D,
  scroll: number,
  time: number,
): void {
  // Royal 25th Anniversary Gala Hall gradient
  const grad = ctx.createLinearGradient(0, CEIL_Y, 0, GROUND_Y);
  grad.addColorStop(0, '#050816');
  grad.addColorStop(0.55, '#190e30');
  grad.addColorStop(1, '#3b102c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, CEIL_Y, LOGICAL_W, GROUND_Y - CEIL_Y);

  // Sweeping Golden Gala Spotlights
  for (let i = 0; i < 4; i++) {
    const sx = 180 + i * 310;
    const ang = -Math.PI * 0.5 + Math.sin(time * 1.4 + i * 1.7) * 0.52;
    ctx.save();
    ctx.translate(sx, GROUND_Y);
    ctx.rotate(ang);
    const beam = ctx.createLinearGradient(0, 0, 440, 0);
    beam.addColorStop(0, 'rgba(245, 202, 76, 0.28)');
    beam.addColorStop(1, 'rgba(245, 202, 76, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(440, -64);
    ctx.lineTo(440, 64);
    ctx.lineTo(0, 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Celebratory Animated Fireworks bursts!
  for (let f = 0; f < 4; f++) {
    const phase = (time * 0.72 + f * 0.27) % 1;
    const fx = 200 + ((f * 317 + Math.floor(time * 0.72 + f * 0.27) * 149) % (LOGICAL_W - 400));
    const fy = 115 + ((f * 67) % 120);
    const radius = phase * 76;
    const alpha = Math.max(0, 1 - phase);
    const color = f % 2 === 0 ? `rgba(245, 202, 76, ${alpha})` : `rgba(56, 189, 248, ${alpha})`;
    ctx.fillStyle = color;
    for (let s = 0; s < 14; s++) {
      const a = (s / 14) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(fx + Math.cos(a) * radius, fy + Math.sin(a) * radius + phase * 18, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Golden triumphal colonnade
  const colW = 260;
  const cOff = (scroll * 0.26) % colW;
  for (let x = -cOff; x < LOGICAL_W + colW; x += colW) {
    ctx.fillStyle = 'rgba(245, 202, 76, 0.14)';
    ctx.fillRect(x + 20, CEIL_Y + 12, 22, GROUND_Y - CEIL_Y - 12);
    ctx.fillStyle = '#f5ca4c';
    ctx.fillRect(x + 14, CEIL_Y + 12, 34, 8);
  }

  // Floating 25 ANS PRESTIGE emblem watermark
  ctx.save();
  ctx.fillStyle = 'rgba(245, 202, 76, 0.15)';
  ctx.font = '900 108px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('25 ANS GT', LOGICAL_W * 0.5, 265 + Math.sin(time * 2) * 8);
  ctx.restore();

  // Royal Crimson & Gold Velvet Carpet along the ground!
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(0, GROUND_Y - 10, LOGICAL_W, 10);
  ctx.fillStyle = '#f5ca4c';
  ctx.fillRect(0, GROUND_Y - 12, LOGICAL_W, 3);
}
