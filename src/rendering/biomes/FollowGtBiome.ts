import { CEIL_Y, COLORS, GROUND_Y, LOGICAL_W } from '../../config/constants';

export function drawFollowGtBiome(
  ctx: CanvasRenderingContext2D,
  scroll: number,
  time: number,
): void {
  // Signature Follow By GT Logistics • CEA Leti cobalt blue (#2c4da6)
  const grad = ctx.createLinearGradient(0, CEIL_Y, 0, GROUND_Y);
  grad.addColorStop(0, '#102154');
  grad.addColorStop(0.5, COLORS.followBlue);
  grad.addColorStop(1, '#1b357d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, CEIL_Y, LOGICAL_W, GROUND_Y - CEIL_Y);

  // Subtle RFID / ERP data grid
  const gridW = 90;
  const gOff = (scroll * 0.28) % gridW;
  ctx.strokeStyle = 'rgba(147, 197, 253, 0.14)';
  ctx.lineWidth = 1;
  for (let x = -gOff; x < LOGICAL_W + gridW; x += gridW) {
    ctx.beginPath();
    ctx.moveTo(x, CEIL_Y);
    ctx.lineTo(x, GROUND_Y);
    ctx.stroke();
  }
  for (let y = CEIL_Y + 40; y < GROUND_Y; y += 56) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(LOGICAL_W, y);
    ctx.stroke();
  }

  // Live animated WMS Telemetry Screens + Official red "cea" badge
  const bayW = 460;
  const bOff = (scroll * 0.25) % bayW;
  for (let x = -bOff; x < LOGICAL_W + bayW; x += bayW) {
    const sx = x + 55;
    const sy = CEIL_Y + 54;
    const sw = 270;
    const sh = 148;

    // Glass WMS screen frame
    ctx.fillStyle = 'rgba(7, 17, 46, 0.84)';
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(sx, sy, sw, sh, 10);
    ctx.fill();
    ctx.stroke();

    // Header bar: FOLLOW BY GT LOGISTICS + red CEA badge
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(sx + 2, sy + 2, sw - 4, 28);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('FOLLOW BY GT • ERP WMS', sx + 12, sy + 20);

    // Official red "cea" badge
    ctx.fillStyle = '#e30613';
    ctx.beginPath();
    ctx.roundRect(sx + sw - 54, sy + 5, 44, 22, 4);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 13px system-ui, sans-serif';
    ctx.fillText('cea', sx + sw - 44, sy + 20);

    // Animated stock bars
    for (let b = 0; b < 6; b++) {
      const bh = 24 + Math.abs(Math.sin(time * 2.2 + b * 0.9)) * 46;
      ctx.fillStyle = b % 2 === 0 ? '#38bdf8' : '#f5ca4c';
      ctx.fillRect(sx + 18 + b * 24, sy + 118 - bh, 14, bh);
    }

    // Animated Barcode + Sweeping Red Laser Scanner Beam!
    const bx = sx + 174;
    const by = sy + 52;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bx, by, 78, 52);
    ctx.fillStyle = '#0f172a';
    for (let k = 0; k < 14; k++) {
      const bw = k % 3 === 0 ? 4 : 2;
      ctx.fillRect(bx + 6 + k * 5, by + 6, bw, 40);
    }
    // Sweeping red scanner laser line
    const laserY = by + 6 + ((Math.sin(time * 6.5) + 1) * 0.5) * 38;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(bx - 6, laserY);
    ctx.lineTo(bx + 84, laserY);
    ctx.stroke();

    // Live traceability footer
    ctx.fillStyle = '#93c5fd';
    ctx.font = '10px monospace';
    ctx.fillText('CEA LETI • RFID SYNC 99.98% OK', sx + 12, sy + 136);
  }
}
