import { DIFFICULTIES, type DifficultyId, type SkinId } from '../config/constants';
import { getSkinDef } from '../rendering3d/Vehicle3D';

export interface RecordCardPayload {
  playerName: string;
  score: number;
  levelNum: number;
  levelName: string;
  difficulty: DifficultyId;
  skinId: SkinId;
  rank: number | null;
  isPlatinum: boolean;
  dateLabel?: string;
}

/**
 * Generates and downloads a 1200x630 Collector PNG Record Card
 * featuring the official GT Logistics 25 Ans logo medallion.
 * Contains zero mention of external games or URLs.
 */
export async function exportCollectorRecordCard(payload: RecordCardPayload): Promise<void> {
  const W = 1200;
  const H = 630;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Royal Navy & Gold metallic backdrop
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#050d1c');
  bg.addColorStop(0.5, '#0c1e3a');
  bg.addColorStop(1, '#191030');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle diagonal speed ribbons
  ctx.fillStyle = 'rgba(245, 202, 76, 0.06)';
  ctx.beginPath();
  ctx.moveTo(760, 0);
  ctx.lineTo(1200, 0);
  ctx.lineTo(980, H);
  ctx.lineTo(540, H);
  ctx.closePath();
  ctx.fill();

  // Collector Gold Frame
  ctx.strokeStyle = '#f5ca4c';
  ctx.lineWidth = 6;
  ctx.strokeRect(22, 22, W - 44, H - 44);
  ctx.strokeStyle = 'rgba(227, 6, 19, 0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(34, 34, W - 68, H - 68);

  // Header Badge
  ctx.fillStyle = '#f5ca4c';
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillText('CARTE RECORD OFFICIELLE • GT LOGISTICS 25 ANS', 72, 92);

  // Player Name + Crown if Platinum
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 56px system-ui, sans-serif';
  const displayName = `${payload.isPlatinum ? '👑 ' : ''}${payload.playerName}`;
  ctx.fillText(displayName, 72, 178);

  // Giant Score Display
  const scoreGrad = ctx.createLinearGradient(72, 220, 72, 345);
  scoreGrad.addColorStop(0, '#fef08a');
  scoreGrad.addColorStop(1, '#d4a017');
  ctx.fillStyle = scoreGrad;
  ctx.font = '900 116px system-ui, sans-serif';
  ctx.fillText(`${Math.floor(payload.score).toLocaleString('fr-FR')} PTS`, 72, 326);

  // Stats Pills
  const diff = DIFFICULTIES[payload.difficulty] || DIFFICULTIES.standard;
  const skin = getSkinDef(payload.skinId);
  const pills = [
    `NIVEAU ${payload.levelNum} • ${payload.levelName}`,
    `DIFFICULTÉ : ${diff.label.toUpperCase()}`,
    `LIVRÉE : ${skin.name}`,
  ];
  if (payload.rank && payload.rank <= 5) {
    pills.unshift(`🏆 TOP #${payload.rank} DU JOUR`);
  }

  let py = 395;
  ctx.font = '700 22px system-ui, sans-serif';
  for (const text of pills.slice(0, 4)) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.beginPath();
    ctx.roundRect(72, py - 28, 660, 40, 10);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(text, 92, py);
    py += 50;
  }

  // Official Circular 25 Ans Logo Medallion on right
  const cx = 970;
  const cy = 315;
  const rad = 148;
  ctx.save();
  ctx.shadowColor = 'rgba(245, 202, 76, 0.45)';
  ctx.shadowBlur = 32;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, rad + 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f5ca4c';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.restore();

  try {
    const img = await loadImage('./logo-25ans.png');
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(img, cx - rad, cy - rad, rad * 2, rad * 2);
    ctx.restore();
  } catch {
    ctx.fillStyle = '#0c1e3a';
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('25 ANS', cx, cy + 14);
  }

  // Footer Edition Stamp (no URL, no external game mention)
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.textAlign = 'right';
  const dateStr = payload.dateLabel || new Date().toLocaleDateString('fr-FR');
  ctx.fillText(`JEUX SCORE GT • ÉDITION COLLECTOR 25 ANS • ${dateStr}`, W - 64, H - 54);

  // Trigger download
  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `GT-Logistics-25Ans-Record-${Math.floor(payload.score)}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}
