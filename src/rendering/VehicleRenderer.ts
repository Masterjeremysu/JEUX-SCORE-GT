import { SKINS, type SkinDef, type SkinId } from '../config/constants';
import type { PlayerPhysicsState } from '../engine/PhysicsController';

export interface VehicleRenderOptions {
  skinId: SkinId;
  time: number;
  fever: boolean;
  bulldozer: boolean;
  isPlatinum: boolean;
  label?: string;
  isPlayer2?: boolean;
}

export function getSkinDef(id: SkinId): SkinDef {
  return SKINS.find((s) => s.id === id) || SKINS[0];
}

export function drawChampionGhost(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  name: string,
  time: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = 0.42 + Math.sin(time * 7) * 0.1;

  // Holographic cyan glow
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 34);
  glow.addColorStop(0, 'rgba(34, 211, 238, 0.7)');
  glow.addColorStop(1, 'rgba(34, 211, 238, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();

  // Hologram chassis outline
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 2;
  ctx.strokeRect(-22, -19, 44, 38);
  ctx.fillStyle = 'rgba(34, 211, 238, 0.18)';
  ctx.fillRect(-22, -19, 44, 38);

  // Label #1
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = '#67e8f9';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`👻 #1 ${name}`, 0, -26);
  ctx.restore();
}

export function drawVehicle(
  ctx: CanvasRenderingContext2D,
  p: PlayerPhysicsState,
  opts: VehicleRenderOptions,
): void {
  if (!p.alive) return;
  const sk = opts.isPlayer2
    ? {
        ...getSkinDef('cyber'),
        body1: '#0f172a',
        body2: '#06b6d4',
        stripe: '#67e8f9',
        trail: '34,211,238',
        wave: '#22d3ee',
      }
    : getSkinDef(opts.skinId);

  const cx = p.x + p.w * 0.5;
  const cy = p.y + p.h * 0.5;

  // 1. Spider Instant Neon Lightning Teleport Bolt!
  if (p.spiderFlashTimer > 0) {
    const a = p.spiderFlashTimer / 0.22;
    ctx.save();
    ctx.strokeStyle = `rgba(232, 121, 249, ${a})`;
    ctx.lineWidth = 6 * a;
    ctx.shadowColor = '#e879f9';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.moveTo(cx, p.spiderFromY);
    const steps = 6;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const ly = p.spiderFromY + (p.spiderToY - p.spiderFromY) * t;
      const jitter = (i % 2 === 0 ? 1 : -1) * 14 * a;
      ctx.lineTo(cx + jitter, ly);
    }
    ctx.lineTo(cx, p.spiderToY);
    ctx.stroke();
    ctx.restore();
  }

  // 2. Wave Glowing Zig-Zag Laser Trail
  if (p.mode === 'wave' && p.waveTrail.length > 1) {
    ctx.save();
    ctx.strokeStyle = opts.fever ? '#f5ca4c' : sk.wave;
    ctx.lineWidth = p.mini ? 4 : 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = opts.fever ? '#f5ca4c' : sk.wave;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(p.waveTrail[0].x, p.waveTrail[0].y);
    for (let i = 1; i < p.waveTrail.length; i++) {
      ctx.lineTo(p.waveTrail[i].x, p.waveTrail[i].y);
    }
    ctx.lineTo(cx, cy);
    ctx.stroke();
    ctx.restore();
  }

  // 3. Motion Afterimage Trail
  if (p.trail.length > 2) {
    ctx.save();
    for (let i = 0; i < p.trail.length; i++) {
      const t = i / p.trail.length;
      const pt = p.trail[i];
      ctx.fillStyle = opts.fever
        ? `rgba(245, 202, 76, ${t * 0.35})`
        : `rgba(${sk.trail}, ${t * 0.28})`;
      const r = (p.mini ? 5 : 8) * t;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 4. 100 % Platinum Orbiting Aura & Golden Crown
  if (opts.isPlatinum && !opts.isPlayer2) {
    ctx.save();
    const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, 46);
    aura.addColorStop(0, 'rgba(254, 240, 138, 0.34)');
    aura.addColorStop(0.6, 'rgba(56, 189, 248, 0.18)');
    aura.addColorStop(1, 'rgba(245, 202, 76, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, 46, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 3; i++) {
      const a = opts.time * 3.8 + (i * Math.PI * 2) / 3;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * 34, cy + Math.sin(a) * 24, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('👑', cx, p.y - 10);
    ctx.restore();
  }

  // 5. Vehicle Body with Squash & Stretch + Gravity Flip
  ctx.save();
  if (p.invulnTimer > 0 && Math.floor(opts.time * 20) % 2 === 0) {
    ctx.globalAlpha = 0.55;
  }
  ctx.translate(cx, cy);
  ctx.rotate(p.rotation);
  ctx.scale(p.scaleX, p.scaleY * (p.gravityDir === -1 && p.mode !== 'ball' ? -1 : 1));

  const hw = p.w * 0.5;
  const hh = p.h * 0.5;

  if (p.mode === 'rocket') {
    // Animated Plasma Rocket Thruster Flame
    const flameLen = 22 + Math.sin(opts.time * 48) * 10;
    const fGrad = ctx.createLinearGradient(-hw, 0, -hw - flameLen, 0);
    fGrad.addColorStop(0, '#fef08a');
    fGrad.addColorStop(0.5, '#fb923c');
    fGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = fGrad;
    ctx.beginPath();
    ctx.moveTo(-hw, -8);
    ctx.lineTo(-hw - flameLen, 0);
    ctx.lineTo(-hw, 8);
    ctx.closePath();
    ctx.fill();

    // Sleek Aerospace Rocket Hull
    ctx.fillStyle = sk.body1;
    ctx.beginPath();
    ctx.moveTo(hw + 6, 0);
    ctx.quadraticCurveTo(hw - 6, -hh, -hw, -hh + 5);
    ctx.lineTo(-hw, hh - 5);
    ctx.quadraticCurveTo(hw - 6, hh, hw + 6, 0);
    ctx.closePath();
    ctx.fill();

    // Racing stripe & cockpit dome
    ctx.fillStyle = sk.body2;
    ctx.fillRect(-hw + 4, -5, p.w - 10, 10);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.ellipse(6, -4, 10, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.mode === 'wave') {
    // Razor-Sharp Laser Dart
    ctx.fillStyle = sk.body2;
    ctx.strokeStyle = sk.stripe;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(hw + 8, 0);
    ctx.lineTo(-hw, -hh + 4);
    ctx.lineTo(-hw + 10, 0);
    ctx.lineTo(-hw, hh - 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(4, 0, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.mode === 'ball') {
    // Gyroscopic Gravity-Flip Orb
    ctx.fillStyle = sk.body1;
    ctx.strokeStyle = sk.stripe;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, hh, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = sk.body2;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-hh + 4, 0);
    ctx.lineTo(hh - 4, 0);
    ctx.moveTo(0, -hh + 4);
    ctx.lineTo(0, hh - 4);
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.mode === 'spider') {
    // Articulated Cyber-Spider Mech
    const legSwing = Math.sin(opts.time * 24) * 5;
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 3;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * 8, 2);
      ctx.lineTo(dir * 22, -6 + legSwing * dir);
      ctx.lineTo(dir * 26, hh);
      ctx.stroke();
    }
    ctx.fillStyle = sk.body1;
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-hw + 4, -hh + 4, p.w - 8, p.h - 14, 8);
    ctx.fill();
    ctx.stroke();
    // Glowing neon visor eye
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(4, -6, 12, 7);
  } else {
    // FENWICK GT 25 ANS (Cube & Inverted)
    // Chassis body
    ctx.fillStyle = sk.body1;
    ctx.beginPath();
    ctx.roundRect(-hw, -hh + 12, p.w - 8, p.h - 18, 6);
    ctx.fill();

    // Red/accent hood + racing stripe
    ctx.fillStyle = sk.body2;
    ctx.fillRect(-hw + 2, -hh + 14, p.w - 14, 12);
    ctx.fillStyle = sk.stripe;
    ctx.fillRect(-hw + 2, -hh + 24, p.w - 14, 3);

    // Roll-cage & pilot silhouette
    ctx.strokeStyle = sk.cage;
    ctx.lineWidth = 3;
    ctx.strokeRect(-hw + 6, -hh + 2, p.w - 22, 16);
    ctx.fillStyle = '#f5ca4c';
    ctx.beginPath();
    ctx.arc(-4, -hh + 9, 5, 0, Math.PI * 2);
    ctx.fill();

    // Articulated Front Forks (tilt up slightly when airborne!)
    const forkLift = p.onGround ? 0 : -6;
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(hw - 8, -hh + 4, 4, p.h - 8);
    ctx.fillStyle = '#f5ca4c';
    ctx.fillRect(hw - 4, hh - 10 + forkLift, 14, 4);

    // Diamond / Gold Animated Shimmer Overlay
    if (sk.id === 'diamond' || sk.id === 'gold') {
      const sheenX = ((opts.time * 90) % (p.w + 24)) - hw - 12;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.fillRect(sheenX, -hh + 12, 8, p.h - 18);
    }

    // Spinning Alloy Wheels
    drawWheel(ctx, -hw + 11, hh - 5, 8, sk.stripe, opts.time);
    drawWheel(ctx, hw - 15, hh - 5, 8, sk.stripe, opts.time);
  }

  ctx.restore();

  // 6. Shield EPI Dome / Bulldozer Aura
  if (p.hasShield || opts.bulldozer) {
    ctx.save();
    ctx.strokeStyle = opts.bulldozer ? '#e879f9' : '#38bdf8';
    ctx.lineWidth = 3;
    ctx.shadowColor = opts.bulldozer ? '#e879f9' : '#38bdf8';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(p.w, p.h) * 0.68, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 7. Duel J1/J2 Floating Tag
  if (opts.label) {
    ctx.save();
    ctx.fillStyle = opts.isPlayer2 ? '#22d3ee' : '#f5ca4c';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(opts.label, cx, p.y - 10);
    ctx.restore();
  }
}

function drawWheel(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  r: number,
  rimColor: string,
  time: number,
): void {
  ctx.save();
  ctx.translate(wx, wy);
  ctx.rotate(time * 16);
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-r * 0.55, 0);
  ctx.lineTo(r * 0.55, 0);
  ctx.stroke();
  ctx.restore();
}
