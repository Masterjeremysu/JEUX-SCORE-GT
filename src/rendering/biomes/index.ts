import { CEIL_Y, GROUND_Y, LOGICAL_H, LOGICAL_W } from '../../config/constants';
import { BIOME_META, type BiomeId } from '../../config/levels';
import { drawAeroBiome } from './AeroBiome';
import { drawCeaWaferBiome } from './CeaWaferBiome';
import { drawCyberBiome } from './CyberBiome';
import { drawDefenseBiome } from './DefenseBiome';
import { drawFollowGtBiome } from './FollowGtBiome';
import { drawNightIndusBiome } from './NightIndusBiome';
import { drawPrestigeGraalBiome } from './PrestigeGraalBiome';
import { drawSpaceBiome } from './SpaceBiome';
import { drawTransportBiome } from './TransportBiome';
import { drawWarehouseBiome } from './WarehouseBiome';

export function drawBiomeBackground(
  ctx: CanvasRenderingContext2D,
  biome: BiomeId,
  scroll: number,
  time: number,
  weatherOn: boolean,
): void {
  switch (biome) {
    case 'warehouse':
      drawWarehouseBiome(ctx, scroll, time);
      break;
    case 'transport':
      drawTransportBiome(ctx, scroll, time);
      break;
    case 'cea_wafer':
      drawCeaWaferBiome(ctx, scroll, time);
      break;
    case 'defense':
      drawDefenseBiome(ctx, scroll, time);
      break;
    case 'aero':
      drawAeroBiome(ctx, scroll, time);
      break;
    case 'space':
      drawSpaceBiome(ctx, scroll, time);
      break;
    case 'follow_gt':
      drawFollowGtBiome(ctx, scroll, time);
      break;
    case 'geometry':
      drawCyberBiome(ctx, scroll, time);
      break;
    case 'prestige':
      drawPrestigeGraalBiome(ctx, scroll, time);
      break;
    case 'night_indus':
      drawNightIndusBiome(ctx, scroll, time);
      break;
  }

  if (weatherOn) {
    drawDynamicWeather(ctx, biome, time);
  }

  drawCeilingAndFloor(ctx, biome, scroll);
}

function drawDynamicWeather(ctx: CanvasRenderingContext2D, biome: BiomeId, time: number): void {
  ctx.save();
  if (biome === 'night_indus' || biome === 'defense') {
    // Slanted neon rain
    ctx.strokeStyle = biome === 'defense' ? 'rgba(163,230,53,0.18)' : 'rgba(147,197,253,0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 36; i++) {
      const rx = ((i * 97 - time * 520) % LOGICAL_W + LOGICAL_W) % LOGICAL_W;
      const ry = CEIL_Y + ((i * 53 + time * 640) % (GROUND_Y - CEIL_Y));
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 8, ry + 18);
    }
    ctx.stroke();
  } else if (biome === 'prestige') {
    // Floating golden confetti
    for (let i = 0; i < 28; i++) {
      const cx = ((i * 113 - time * 85) % LOGICAL_W + LOGICAL_W) % LOGICAL_W;
      const cy = CEIL_Y + ((i * 67 + time * 72) % (GROUND_Y - CEIL_Y));
      ctx.fillStyle = i % 3 === 0 ? '#f5ca4c' : i % 3 === 1 ? '#38bdf8' : '#f43f5e';
      ctx.fillRect(cx, cy, 5, 3);
    }
  } else if (biome === 'cea_wafer' || biome === 'follow_gt') {
    // Laminar cleanroom / data motes
    ctx.fillStyle = 'rgba(125, 211, 252, 0.35)';
    for (let i = 0; i < 22; i++) {
      const mx = ((i * 131 - time * 110) % LOGICAL_W + LOGICAL_W) % LOGICAL_W;
      const my = CEIL_Y + 15 + ((i * 47 + Math.sin(time * 2 + i) * 18) % (GROUND_Y - CEIL_Y - 30));
      ctx.fillRect(mx, my, 3, 2);
    }
  }
  ctx.restore();
}

function drawCeilingAndFloor(
  ctx: CanvasRenderingContext2D,
  biome: BiomeId,
  scroll: number,
): void {
  const accent = BIOME_META[biome]?.accent || '#f5ca4c';

  // Top ceiling deck
  ctx.fillStyle = '#050b18';
  ctx.fillRect(0, 0, LOGICAL_W, CEIL_Y);
  ctx.fillStyle = accent;
  ctx.fillRect(0, CEIL_Y - 3, LOGICAL_W, 3);

  // Bottom concrete / metallic runway
  const floorGrad = ctx.createLinearGradient(0, GROUND_Y, 0, LOGICAL_H);
  floorGrad.addColorStop(0, '#0f1c33');
  floorGrad.addColorStop(1, '#040914');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, GROUND_Y, LOGICAL_W, LOGICAL_H - GROUND_Y);

  // Glowing top rail
  ctx.fillStyle = accent;
  ctx.fillRect(0, GROUND_Y, LOGICAL_W, 4);

  // High-speed scrolling runway chevrons (sense of velocity!)
  const tileW = 84;
  const off = scroll % tileW;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  for (let x = -off; x < LOGICAL_W + tileW; x += tileW) {
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y + 14);
    ctx.lineTo(x + 26, GROUND_Y + 14);
    ctx.lineTo(x + 12, GROUND_Y + 34);
    ctx.lineTo(x - 14, GROUND_Y + 34);
    ctx.closePath();
    ctx.fill();
  }
}
