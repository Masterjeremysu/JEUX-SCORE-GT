import type { BossConfig } from '../config/levels';
import type { Collectible, JumpOrb, JumpPad, Obstacle, Portal } from '../engine/LevelGenerator';

export interface ActiveBoss {
  cfg: BossConfig;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  fireTimer: number;
  telegraphTimer: number;
  shieldActive: boolean;
}

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  fromPlayer: boolean;
  superParcel?: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export function drawObstaclesAndProps(
  ctx: CanvasRenderingContext2D,
  obstacles: Obstacle[],
  pads: JumpPad[],
  orbs: JumpOrb[],
  portals: Portal[],
  collectibles: Collectible[],
  projectiles: Projectile[],
  particles: Particle[],
  time: number,
): void {
  // 1. Portals (Mode / Speed / Mini)
  for (const pt of portals) {
    const isSpeed = pt.kind.startsWith('speed_');
    const isMini = pt.kind.startsWith('mini_');
    const color = isSpeed
      ? '#f59e0b'
      : isMini
        ? '#ec4899'
        : pt.kind === 'spider'
          ? '#e879f9'
          : pt.kind === 'wave'
            ? '#38bdf8'
            : pt.kind === 'rocket'
              ? '#fb923c'
              : '#22d3ee';
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y + pt.h * 0.5, 16, pt.h * 0.46, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `${color}28`;
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(pt.kind.toUpperCase(), pt.x, pt.y + 18);
    ctx.restore();
  }

  // 2. Obstacles (Spikes, Blocks, Spinning Saws)
  for (const o of obstacles) {
    if (o.destroyed) continue;
    if (o.kind === 'block') {
      // Industrial Container Block
      const g = ctx.createLinearGradient(o.x, o.y, o.x, o.y + o.h);
      g.addColorStop(0, '#1e3a5f');
      g.addColorStop(1, '#0c1e3a');
      ctx.fillStyle = g;
      ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.strokeRect(o.x, o.y, o.w, o.h);
      // Hazard top strip
      ctx.fillStyle = '#f5ca4c';
      ctx.fillRect(o.x + 2, o.y + 2, o.w - 4, 5);
    } else if (o.kind === 'saw') {
      const cx = o.x + o.w * 0.5;
      const cy = o.y + o.h * 0.5;
      const r = o.w * 0.5;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(time * 9 + (o.phase || 0));
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const rad = i % 2 === 0 ? r : r * 0.7;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      // Laser-Edged Spike (floor or ceiling)
      const isCeil = o.kind === 'ceil_spike';
      ctx.save();
      const grad = ctx.createLinearGradient(o.x, o.y, o.x, o.y + o.h);
      grad.addColorStop(0, isCeil ? '#1e293b' : '#ef4444');
      grad.addColorStop(1, isCeil ? '#ef4444' : '#7f1d1d');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#fca5a5';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      if (isCeil) {
        ctx.moveTo(o.x, o.y);
        ctx.lineTo(o.x + o.w, o.y);
        ctx.lineTo(o.x + o.w * 0.5, o.y + o.h);
      } else {
        ctx.moveTo(o.x, o.y + o.h);
        ctx.lineTo(o.x + o.w * 0.5, o.y);
        ctx.lineTo(o.x + o.w, o.y + o.h);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  // 3. Jump Pads
  for (const pad of pads) {
    ctx.save();
    ctx.fillStyle = '#facc15';
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.roundRect(pad.x, pad.y, pad.w, pad.h, 5);
    ctx.fill();
    ctx.restore();
  }

  // 4. Jump Orbs
  for (const orb of orbs) {
    if (orb.used) continue;
    const pulse = 1 + Math.sin(time * 9) * 0.12;
    const col = orb.kind === 'blue' ? '#38bdf8' : '#facc15';
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = 3;
    ctx.shadowColor = col;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, orb.r * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `${col}44`;
    ctx.fill();
    ctx.restore();
  }

  // 5. Collectibles (Tickets, Secret Coins, Mystery Crates, Merchant, Shield, Parcels, Scanner)
  for (const c of collectibles) {
    if (c.collected) continue;
    const by = c.y + Math.sin(time * 5 + c.bobPhase) * 6;
    ctx.save();
    ctx.translate(c.x, by);
    if (c.kind === 'ticket') {
      ctx.fillStyle = '#f5ca4c';
      ctx.shadowColor = '#f5ca4c';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.roundRect(-12, -8, 24, 16, 4);
      ctx.fill();
      ctx.fillStyle = '#0c1e3a';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★', 0, 4);
    } else if (c.kind === 'coin') {
      const spinW = Math.max(4, Math.abs(Math.cos(time * 4)) * c.r);
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#f5ca4c';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.ellipse(0, 0, spinW, c.r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#92400e';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('25', 0, 4);
    } else if (c.kind === 'crate') {
      ctx.fillStyle = '#a855f7';
      ctx.strokeStyle = '#f5ca4c';
      ctx.lineWidth = 2.5;
      ctx.fillRect(-16, -16, 32, 32);
      ctx.strokeRect(-16, -16, 32, 32);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('?', 0, 6);
    } else if (c.kind === 'merchant') {
      ctx.fillStyle = '#0ea5e9';
      ctx.strokeStyle = '#f5ca4c';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-18, -16, 36, 32, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🛒', 0, 6);
    } else if (c.kind === 'shield') {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.32)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🛡', 0, 5);
    } else if (c.kind === 'parcel') {
      ctx.fillStyle = '#d97706';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      ctx.fillRect(-14, -14, 28, 28);
      ctx.strokeRect(-14, -14, 28, 28);
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('📦', 0, 5);
    } else if (c.kind === 'scanner') {
      // Follow GT Barcode Scanner Gate!
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.strokeRect(-16, -24, 32, 48);
      ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
      ctx.fillRect(-16, -24, 32, 48);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SCAN', 0, 3);
    }
    ctx.restore();
  }

  // 6. Projectiles
  for (const pr of projectiles) {
    ctx.save();
    ctx.translate(pr.x, pr.y);
    if (pr.fromPlayer) {
      ctx.fillStyle = pr.superParcel ? '#f5ca4c' : '#38bdf8';
      ctx.shadowColor = pr.superParcel ? '#f5ca4c' : '#38bdf8';
      ctx.shadowBlur = 14;
      ctx.fillRect(-12, -10, 24, 20);
      ctx.fillStyle = '#0c1e3a';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('GT', 0, 4);
    } else {
      ctx.fillStyle = '#ef4444';
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(0, 0, pr.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, pr.r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 7. Particles
  for (const pt of particles) {
    const a = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.globalAlpha = a;
    ctx.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

export function drawBoss(
  ctx: CanvasRenderingContext2D,
  boss: ActiveBoss,
  time: number,
): void {
  ctx.save();
  ctx.translate(boss.x, boss.y);

  // Laser targeting telegraph right before firing!
  if (boss.telegraphTimer > 0) {
    ctx.strokeStyle = `rgba(239, 68, 68, ${0.4 + Math.sin(time * 40) * 0.35})`;
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.moveTo(-45, 0);
    ctx.lineTo(-980, 0);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const flash = boss.hitFlash > 0;
  const bodyColor = flash ? '#ffffff' : boss.cfg.color;
  const accent = flash ? '#fef08a' : boss.cfg.accent;

  if (boss.cfg.id === 'oht_arm') {
    // Articulated Cleanroom OHT Robot Arm
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(0, -180);
    ctx.lineTo(18, -58);
    ctx.lineTo(0, 0);
    ctx.stroke();

    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-48, -42, 96, 84, 16);
    ctx.fill();
    ctx.stroke();

    // Glowing cyan scanning eye
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(-18, 0, 14 + Math.sin(time * 8) * 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (boss.cfg.id === 'mega_drone') {
    // Spinning Quad-Rotors
    const rotW = 36 + Math.sin(time * 50) * 14;
    ctx.fillStyle = 'rgba(226, 232, 240, 0.7)';
    ctx.fillRect(-52 - rotW * 0.5, -52, rotW, 4);
    ctx.fillRect(52 - rotW * 0.5, -52, rotW, 4);

    // Armored Drone Core
    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-56, 0);
    ctx.lineTo(-24, -40);
    ctx.lineTo(44, -36);
    ctx.lineTo(58, 0);
    ctx.lineTo(44, 36);
    ctx.lineTo(-24, 40);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ef4444';
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(-20, 0, 13, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // TITAN AUTOMATISÉ GT-25
    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-58, -56, 116, 112, 18);
    ctx.fill();
    ctx.stroke();

    // Golden 25 Reactor Core
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 22;
    ctx.beginPath();
    ctx.arc(-12, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0c1e3a';
    ctx.font = '900 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('25', -12, 6);

    // Energy Shield Dome
    if (boss.shieldActive) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 74, Math.PI * 0.65, Math.PI * 1.35);
      ctx.stroke();
    }
  }

  // Boss HP Bar right above boss
  const bw = 112;
  const pct = Math.max(0, boss.hp / boss.maxHp);
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(5, 13, 28, 0.85)';
  ctx.fillRect(-bw * 0.5, -76, bw, 12);
  ctx.fillStyle = pct > 0.35 ? accent : '#ef4444';
  ctx.fillRect(-bw * 0.5 + 2, -74, (bw - 4) * pct, 8);

  ctx.restore();
}
