import { CEIL_Y, GROUND_Y, LOGICAL_W } from '../../config/constants';

export function drawAeroBiome(
  ctx: CanvasRenderingContext2D,
  scroll: number,
  time: number,
): void {
  // Aerospace assembly hangar gradient
  const grad = ctx.createLinearGradient(0, CEIL_Y, 0, GROUND_Y);
  grad.addColorStop(0, '#071529');
  grad.addColorStop(0.5, '#123054');
  grad.addColorStop(1, '#1e4a7a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, CEIL_Y, LOGICAL_W, GROUND_Y - CEIL_Y);

  // Steel roof trusses
  const tW = 140;
  const tOff = (scroll * 0.3) % tW;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
  ctx.lineWidth = 2;
  for (let x = -tOff; x < LOGICAL_W + tW; x += tW) {
    ctx.beginPath();
    ctx.moveTo(x, CEIL_Y);
    ctx.lineTo(x + tW * 0.5, CEIL_Y + 46);
    ctx.lineTo(x + tW, CEIL_Y);
    ctx.stroke();
  }

  // Monumental Airbus A350 silhouette in final assembly bay
  const bayW = 760;
  const bOff = (scroll * 0.18) % bayW;
  for (let x = -bOff; x < LOGICAL_W + bayW; x += bayW) {
    const ax = x + 120;
    const ay = 278;
    // Fuselage
    ctx.fillStyle = 'rgba(226, 232, 240, 0.18)';
    ctx.beginPath();
    ctx.roundRect(ax, ay - 38, 420, 74, [48, 12, 12, 30]);
    ctx.fill();
    // Tail fin
    ctx.beginPath();
    ctx.moveTo(ax + 345, ay - 36);
    ctx.lineTo(ax + 408, ay - 125);
    ctx.lineTo(ax + 432, ay - 125);
    ctx.lineTo(ax + 412, ay - 36);
    ctx.closePath();
    ctx.fill();
    // Cockpit windows
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(ax + 18, ay - 18, 26, 10);
    // Yellow assembly scaffolding
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(ax + 70, ay + 36, 280, GROUND_Y - (ay + 36));
    // Pulsing hangar beacon
    ctx.fillStyle = `rgba(251, 191, 36, ${0.4 + Math.sin(time * 4) * 0.35})`;
    ctx.beginPath();
    ctx.arc(ax + 420, ay - 125, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}
