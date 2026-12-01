import { CEIL_Y, GROUND_Y, LOGICAL_W } from '../../config/constants';

export function drawWarehouseBiome(
  ctx: CanvasRenderingContext2D,
  scroll: number,
  time: number,
): void {
  // Deep warehouse atmospheric gradient
  const grad = ctx.createLinearGradient(0, CEIL_Y, 0, GROUND_Y);
  grad.addColorStop(0, '#071224');
  grad.addColorStop(0.55, '#112442');
  grad.addColorStop(1, '#1c3454');
  ctx.fillStyle = grad;
  ctx.fillRect(0, CEIL_Y, LOGICAL_W, GROUND_Y - CEIL_Y);

  // Volumetric skylight shafts
  const lightSpacing = 320;
  const lightOff = (scroll * 0.14) % lightSpacing;
  ctx.save();
  for (let x = -lightOff; x < LOGICAL_W + lightSpacing; x += lightSpacing) {
    const beam = ctx.createLinearGradient(x, CEIL_Y, x + 70, GROUND_Y);
    beam.addColorStop(0, 'rgba(245, 202, 76, 0.16)');
    beam.addColorStop(1, 'rgba(245, 202, 76, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(x - 18, CEIL_Y);
    ctx.lineTo(x + 36, CEIL_Y);
    ctx.lineTo(x + 115, GROUND_Y);
    ctx.lineTo(x - 65, GROUND_Y);
    ctx.closePath();
    ctx.fill();

    // Ceiling fixture
    ctx.fillStyle = '#f5ca4c';
    ctx.fillRect(x - 14, CEIL_Y + 2, 46, 5);
  }
  ctx.restore();

  // Far parallax: towering industrial racks
  const rackW = 240;
  const farOff = (scroll * 0.22) % rackW;
  for (let x = -farOff; x < LOGICAL_W + rackW; x += rackW) {
    ctx.fillStyle = 'rgba(10, 22, 42, 0.72)';
    ctx.fillRect(x + 16, CEIL_Y + 55, 14, GROUND_Y - CEIL_Y - 55);
    ctx.fillRect(x + 188, CEIL_Y + 55, 14, GROUND_Y - CEIL_Y - 55);

    // Shelves + pallets
    for (let sy = CEIL_Y + 115; sy < GROUND_Y - 40; sy += 78) {
      ctx.fillStyle = '#1e3a5f';
      ctx.fillRect(x + 16, sy, 186, 8);
      // Colored cargo boxes
      ctx.fillStyle = '#b45309';
      ctx.fillRect(x + 34, sy - 34, 46, 34);
      ctx.fillStyle = '#0c1e3a';
      ctx.fillRect(x + 92, sy - 42, 54, 42);
      ctx.strokeStyle = 'rgba(245, 202, 76, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 92, sy - 42, 54, 42);
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(x + 152, sy - 28, 30, 28);
    }
  }

  // Animated overhead gantry crane
  const craneX = ((LOGICAL_W + 260) - ((time * 52 + scroll * 0.3) % (LOGICAL_W + 320)));
  ctx.fillStyle = '#f5b800';
  ctx.fillRect(0, CEIL_Y + 24, LOGICAL_W, 8);
  ctx.fillStyle = '#e30613';
  ctx.fillRect(craneX, CEIL_Y + 18, 84, 22);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(craneX + 38, CEIL_Y + 40, 4, 34 + Math.sin(time * 2.4) * 12);

  // Mid parallax: GT Logistics 25 Ans wall banners
  const banW = 540;
  const banOff = (scroll * 0.42) % banW;
  for (let x = -banOff; x < LOGICAL_W + banW; x += banW) {
    ctx.fillStyle = 'rgba(12, 30, 58, 0.85)';
    ctx.strokeStyle = '#f5ca4c';
    ctx.lineWidth = 2;
    ctx.fillRect(x + 60, CEIL_Y + 72, 165, 50);
    ctx.strokeRect(x + 60, CEIL_Y + 72, 165, 50);
    ctx.fillStyle = '#f5ca4c';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('GT LOGISTICS', x + 84, CEIL_Y + 95);
    ctx.fillStyle = '#e30613';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('★ 25 ANS D’EXCELLENCE ★', x + 70, CEIL_Y + 112);
  }
}
