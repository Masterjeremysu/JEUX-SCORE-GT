import { CEIL_Y, GROUND_Y, LOGICAL_W } from '../../config/constants';

export function drawSpaceBiome(
  ctx: CanvasRenderingContext2D,
  scroll: number,
  time: number,
): void {
  // Deep space cosmic nebula
  const grad = ctx.createLinearGradient(0, CEIL_Y, 0, GROUND_Y);
  grad.addColorStop(0, '#02040d');
  grad.addColorStop(0.55, '#0b0a24');
  grad.addColorStop(1, '#1c1042');
  ctx.fillStyle = grad;
  ctx.fillRect(0, CEIL_Y, LOGICAL_W, GROUND_Y - CEIL_Y);

  // Twinkling parallax starfield (zero allocation)
  for (let i = 0; i < 65; i++) {
    const sx = ((i * 197 - scroll * (0.05 + (i % 3) * 0.04)) % LOGICAL_W + LOGICAL_W) % LOGICAL_W;
    const sy = CEIL_Y + 12 + ((i * 89) % (GROUND_Y - CEIL_Y - 60));
    const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(time * (1.2 + (i % 4) * 0.6) + i));
    ctx.fillStyle = i % 5 === 0 ? `rgba(192, 132, 252, ${twinkle})` : `rgba(255, 255, 255, ${twinkle})`;
    const sz = i % 7 === 0 ? 2.6 : 1.5;
    ctx.fillRect(sx, sy, sz, sz);
  }

  // Earth glowing atmospheric curvature at horizon
  const earthGrad = ctx.createRadialGradient(LOGICAL_W * 0.5, GROUND_Y + 460, 420, LOGICAL_W * 0.5, GROUND_Y + 460, 610);
  earthGrad.addColorStop(0, '#0284c7');
  earthGrad.addColorStop(0.7, '#0ea5e9');
  earthGrad.addColorStop(0.84, 'rgba(56, 189, 248, 0.55)');
  earthGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = earthGrad;
  ctx.beginPath();
  ctx.arc(LOGICAL_W * 0.5, GROUND_Y + 460, 610, Math.PI * 1.1, Math.PI * 1.9);
  ctx.fill();

  // Animated International Space Station (ISS) cruising in orbit
  const issX = LOGICAL_W + 180 - ((time * 48) % (LOGICAL_W + 460));
  const issY = 162 + Math.sin(time * 0.9) * 10;
  ctx.save();
  ctx.translate(issX, issY);
  // Central truss
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(-75, -4, 150, 8);
  // Golden solar arrays
  ctx.fillStyle = '#d97706';
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 1;
  for (const ox of [-62, -36, 36, 62]) {
    ctx.fillRect(ox - 9, -46, 18, 38);
    ctx.strokeRect(ox - 9, -46, 18, 38);
    ctx.fillRect(ox - 9, 8, 18, 38);
    ctx.strokeRect(ox - 9, 8, 18, 38);
  }
  // Habitation module
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-16, -12, 32, 24);
  ctx.restore();
}
