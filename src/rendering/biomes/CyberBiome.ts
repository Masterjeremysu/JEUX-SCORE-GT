import { CEIL_Y, GROUND_Y, LOGICAL_W } from '../../config/constants';

export function drawCyberBiome(
  ctx: CanvasRenderingContext2D,
  scroll: number,
  time: number,
): void {
  // Synthwave Neon Cyber sky
  const grad = ctx.createLinearGradient(0, CEIL_Y, 0, GROUND_Y);
  grad.addColorStop(0, '#070116');
  grad.addColorStop(0.52, '#240548');
  grad.addColorStop(1, '#581c87');
  ctx.fillStyle = grad;
  ctx.fillRect(0, CEIL_Y, LOGICAL_W, GROUND_Y - CEIL_Y);

  // Retro Synthwave Sun with horizontal scanline cuts
  const sunX = LOGICAL_W * 0.5;
  const sunY = 260;
  const sunGrad = ctx.createLinearGradient(sunX, sunY - 95, sunX, sunY + 95);
  sunGrad.addColorStop(0, '#fef08a');
  sunGrad.addColorStop(0.45, '#f43f5e');
  sunGrad.addColorStop(1, '#a855f7');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 92, 0, Math.PI * 2);
  ctx.fill();

  // Scanline cutouts
  ctx.fillStyle = '#240548';
  for (let sy = sunY + 12; sy < sunY + 92; sy += 13) {
    ctx.fillRect(sunX - 96, sy, 192, 4);
  }

  // Perspective neon horizon grid
  const horY = 330;
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.34)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    const y = horY + t * t * (GROUND_Y - horY);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(LOGICAL_W, y);
    ctx.stroke();
  }

  const gOff = (scroll * 0.45) % 80;
  for (let i = -8; i <= 20; i++) {
    const bx = i * 80 - gOff;
    ctx.beginPath();
    ctx.moveTo(LOGICAL_W * 0.5 + (bx - LOGICAL_W * 0.5) * 0.25, horY);
    ctx.lineTo(bx, GROUND_Y);
    ctx.stroke();
  }

  // Floating glowing geometric neon prisms
  for (let i = 0; i < 6; i++) {
    const px = ((i * 250 - scroll * 0.32) % (LOGICAL_W + 200) + (LOGICAL_W + 200)) % (LOGICAL_W + 200) - 80;
    const py = 120 + (i % 3) * 58 + Math.sin(time * 2.5 + i) * 14;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(time * 0.8 + i);
    ctx.strokeStyle = i % 2 === 0 ? '#22d3ee' : '#e879f9';
    ctx.lineWidth = 2;
    ctx.strokeRect(-18, -18, 36, 36);
    ctx.restore();
  }
}
