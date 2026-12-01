import { CEIL_Y, GROUND_Y, LOGICAL_W } from '../../config/constants';

export function drawCeaWaferBiome(
  ctx: CanvasRenderingContext2D,
  scroll: number,
  time: number,
): void {
  // ISO-4 Semiconductor Cleanroom gradient
  const grad = ctx.createLinearGradient(0, CEIL_Y, 0, GROUND_Y);
  grad.addColorStop(0, '#041426');
  grad.addColorStop(0.5, '#0b2c4a');
  grad.addColorStop(1, '#123d5e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, CEIL_Y, LOGICAL_W, GROUND_Y - CEIL_Y);

  // Cleanroom HEPA ceiling panels
  const panelW = 160;
  const pOff = (scroll * 0.25) % panelW;
  for (let x = -pOff; x < LOGICAL_W + panelW; x += panelW) {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.fillRect(x + 12, CEIL_Y + 6, 136, 10);
  }

  // Giant rotating Silicon Wafer silhouettes in cleanroom bays
  const bayW = 380;
  const bOff = (scroll * 0.2) % bayW;
  for (let x = -bOff; x < LOGICAL_W + bayW; x += bayW) {
    const cx = x + 190;
    const cy = 248;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(time * 0.25);

    const wGrad = ctx.createRadialGradient(0, 0, 10, 0, 0, 96);
    wGrad.addColorStop(0, 'rgba(56, 189, 248, 0.32)');
    wGrad.addColorStop(0.6, 'rgba(14, 165, 233, 0.14)');
    wGrad.addColorStop(1, 'rgba(250, 204, 21, 0.08)');
    ctx.fillStyle = wGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 96, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Lithography die grid
    for (let g = -64; g <= 64; g += 22) {
      ctx.beginPath();
      ctx.moveTo(g, -68);
      ctx.lineTo(g, 68);
      ctx.moveTo(-68, g);
      ctx.lineTo(68, g);
      ctx.stroke();
    }
    ctx.restore();

    // Cleanroom glass bay frame + ISO 4 tag
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 24, CEIL_Y + 40, 332, GROUND_Y - CEIL_Y - 56);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('CEA GRENOBLE • ISO 4 • WAFER FAB', x + 40, CEIL_Y + 62);
  }

  // Animated Overhead Hoist Transport (OHT) pods gliding on ceiling rail
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(0, CEIL_Y + 26, LOGICAL_W, 5);
  const podX = (time * 180 + scroll * 0.4) % (LOGICAL_W + 220) - 110;
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(podX, CEIL_Y + 30, 56, 24);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(podX + 10, CEIL_Y + 36, 36, 12);
}
