import { CEIL_Y, GROUND_Y, LOGICAL_W } from '../../config/constants';

export function drawTransportBiome(
  ctx: CanvasRenderingContext2D,
  scroll: number,
  time: number,
): void {
  // Golden hour sunset sky
  const grad = ctx.createLinearGradient(0, CEIL_Y, 0, GROUND_Y);
  grad.addColorStop(0, '#120d2e');
  grad.addColorStop(0.45, '#4c1d57');
  grad.addColorStop(0.78, '#c2410c');
  grad.addColorStop(1, '#fb923c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, CEIL_Y, LOGICAL_W, GROUND_Y - CEIL_Y);

  // Glowing sunset sun
  const sunX = 960;
  const sunY = 235;
  const sunGrad = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 130);
  sunGrad.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
  sunGrad.addColorStop(0.4, 'rgba(251, 146, 60, 0.45)');
  sunGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 130, 0, Math.PI * 2);
  ctx.fill();

  // Distant mountain silhouette
  const mW = 420;
  const mOff = (scroll * 0.08) % mW;
  ctx.fillStyle = '#1e163d';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  for (let x = -mOff - mW; x < LOGICAL_W + mW; x += mW) {
    ctx.lineTo(x + 120, GROUND_Y - 140);
    ctx.lineTo(x + 240, GROUND_Y - 95);
    ctx.lineTo(x + 340, GROUND_Y - 165);
    ctx.lineTo(x + mW, GROUND_Y - 80);
  }
  ctx.lineTo(LOGICAL_W, GROUND_Y);
  ctx.closePath();
  ctx.fill();

  // Viaduct railway bridge
  const archW = 160;
  const archOff = (scroll * 0.28) % archW;
  const deckY = 290;
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(0, deckY, LOGICAL_W, 18);
  for (let x = -archOff; x < LOGICAL_W + archW; x += archW) {
    ctx.fillStyle = '#111827';
    ctx.fillRect(x, deckY + 18, 28, GROUND_Y - deckY - 18);
    ctx.beginPath();
    ctx.arc(x + archW * 0.5 + 14, deckY + 62, 54, Math.PI, 0);
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#1f2937';
    ctx.stroke();
  }

  // Animated High-Speed TGV Train zooming across the viaduct!
  const tgvCycle = (time * 520) % (LOGICAL_W + 900);
  const tgvX = LOGICAL_W + 250 - tgvCycle;
  const tgvY = deckY - 26;
  // Headlight cone
  const hl = ctx.createLinearGradient(tgvX, tgvY + 14, tgvX - 200, tgvY + 14);
  hl.addColorStop(0, 'rgba(254, 249, 195, 0.72)');
  hl.addColorStop(1, 'rgba(254, 249, 195, 0)');
  ctx.fillStyle = hl;
  ctx.beginPath();
  ctx.moveTo(tgvX, tgvY + 12);
  ctx.lineTo(tgvX - 190, tgvY - 18);
  ctx.lineTo(tgvX - 190, tgvY + 34);
  ctx.closePath();
  ctx.fill();

  // TGV aerodynamic nose + coaches
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(tgvX, tgvY + 24);
  ctx.lineTo(tgvX + 36, tgvY + 4);
  ctx.lineTo(tgvX + 380, tgvY + 4);
  ctx.lineTo(tgvX + 380, tgvY + 26);
  ctx.closePath();
  ctx.fill();
  // GT Red & Navy racing stripe on TGV
  ctx.fillStyle = '#e30613';
  ctx.fillRect(tgvX + 26, tgvY + 15, 354, 5);
  ctx.fillStyle = '#0c1e3a';
  for (let wx = tgvX + 54; wx < tgvX + 360; wx += 28) {
    ctx.fillRect(wx, tgvY + 8, 18, 5);
  }
}
