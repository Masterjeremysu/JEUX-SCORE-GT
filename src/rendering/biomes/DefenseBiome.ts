import { CEIL_Y, GROUND_Y, LOGICAL_W } from '../../config/constants';

export function drawDefenseBiome(
  ctx: CanvasRenderingContext2D,
  scroll: number,
  time: number,
): void {
  // Tactical twilight sky
  const grad = ctx.createLinearGradient(0, CEIL_Y, 0, GROUND_Y);
  grad.addColorStop(0, '#070f0a');
  grad.addColorStop(0.55, '#13261a');
  grad.addColorStop(1, '#1e3a24');
  ctx.fillStyle = grad;
  ctx.fillRect(0, CEIL_Y, LOGICAL_W, GROUND_Y - CEIL_Y);

  // Sweeping volumetric air-base searchlights
  for (let i = 0; i < 3; i++) {
    const baseX = 240 + i * 410;
    const angle = -Math.PI * 0.5 + Math.sin(time * (0.9 + i * 0.3) + i * 2) * 0.45;
    ctx.save();
    ctx.translate(baseX, GROUND_Y);
    ctx.rotate(angle);
    const beam = ctx.createLinearGradient(0, 0, 420, 0);
    beam.addColorStop(0, 'rgba(163, 230, 53, 0.22)');
    beam.addColorStop(1, 'rgba(163, 230, 53, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(420, -48);
    ctx.lineTo(420, 48);
    ctx.lineTo(0, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Hangars & radar dome silhouettes
  const hW = 460;
  const hOff = (scroll * 0.22) % hW;
  for (let x = -hOff; x < LOGICAL_W + hW; x += hW) {
    ctx.fillStyle = '#0d1a11';
    ctx.beginPath();
    ctx.arc(x + 140, GROUND_Y, 110, Math.PI, 0);
    ctx.fill();
    // Radar dome
    ctx.fillStyle = '#182b1e';
    ctx.fillRect(x + 310, GROUND_Y - 120, 40, 120);
    ctx.beginPath();
    ctx.arc(x + 330, GROUND_Y - 135, 34, 0, Math.PI * 2);
    ctx.fill();
    // Blinking red aviation beacon
    if (Math.sin(time * 6) > 0) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(x + 330, GROUND_Y - 172, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Animated Rafale fighter jet streaking across the sky
  const jetX = LOGICAL_W + 200 - ((time * 420) % (LOGICAL_W + 600));
  const jetY = 148 + Math.sin(time * 2.5) * 14;
  ctx.save();
  ctx.translate(jetX, jetY);
  // Afterburner glow
  const ab = ctx.createLinearGradient(42, 0, 115, 0);
  ab.addColorStop(0, 'rgba(251, 146, 60, 0.95)');
  ab.addColorStop(0.5, 'rgba(56, 189, 248, 0.5)');
  ab.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = ab;
  ctx.beginPath();
  ctx.moveTo(42, -4);
  ctx.lineTo(115, 0);
  ctx.lineTo(42, 4);
  ctx.closePath();
  ctx.fill();
  // Delta-wing Rafale silhouette
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.moveTo(-42, 2);
  ctx.lineTo(10, -14);
  ctx.lineTo(42, -6);
  ctx.lineTo(42, 8);
  ctx.lineTo(8, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a3e635';
  ctx.fillRect(-10, -5, 16, 4);
  ctx.restore();

  // Animated Combat Helicopter patrolling mid-sky
  const heliX = ((time * 110) % (LOGICAL_W + 300)) - 150;
  const heliY = 225 + Math.cos(time * 3) * 10;
  ctx.save();
  ctx.translate(heliX, heliY);
  ctx.fillStyle = '#1f2e22';
  ctx.fillRect(-28, -8, 48, 16);
  ctx.fillRect(-52, -3, 28, 6);
  // Spinning main rotor blur
  const rotorW = 36 + Math.sin(time * 45) * 18;
  ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
  ctx.fillRect(-rotorW, -16, rotorW * 2, 3);
  ctx.restore();
}
