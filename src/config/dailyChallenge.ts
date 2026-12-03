import { getDateStamp } from '../services/leaderboardService';
import { LEVELS, type LevelDef } from './levels';

export type DailyModifierId =
  | 'lunar'
  | 'turbo'
  | 'coin_rain'
  | 'orbital_sprint'
  | 'sudden_death'
  | 'flow_overdrive';

export interface DailyModifier {
  id: DailyModifierId;
  name: string;
  badge: string;
  description: string;
  accent: string;
  gravityMul: number;
  speedMul: number;
  scoreMul: number;
  coinRain: boolean;
  oneLife: boolean;
  flowOverdrive: boolean;
}

export const DAILY_MODIFIERS: DailyModifier[] = [
  {
    id: 'lunar',
    name: 'GRAVITÉ LUNAIRE',
    badge: '0.65× GRAVITÉ',
    description: 'Sauts longue portée en apesanteur • +25% Score',
    accent: '#38BDF8',
    gravityMul: 0.65,
    speedMul: 1.04,
    scoreMul: 1.25,
    coinRain: false,
    oneLife: false,
    flowOverdrive: false,
  },
  {
    id: 'turbo',
    name: 'TURBO HYPERDRIVE',
    badge: 'VITESSE ×1.30',
    description: 'Cadence haute vitesse non-stop • +40% Score',
    accent: '#F59E0B',
    gravityMul: 1.05,
    speedMul: 1.3,
    scoreMul: 1.4,
    coinRain: false,
    oneLife: false,
    flowOverdrive: false,
  },
  {
    id: 'coin_rain',
    name: 'PLUIE DE PIÈCES',
    badge: 'JACKPOT ×2',
    description: 'Vagues bonus de pièces & billets • +30% Score',
    accent: '#FACC15',
    gravityMul: 1.0,
    speedMul: 1.08,
    scoreMul: 1.3,
    coinRain: true,
    oneLife: false,
    flowOverdrive: false,
  },
  {
    id: 'orbital_sprint',
    name: 'ORBITE SUPERSONIQUE',
    badge: 'LUNAIRE + TURBO',
    description: 'Faible gravité + vitesse élevée • +35% Score',
    accent: '#A78BFA',
    gravityMul: 0.76,
    speedMul: 1.22,
    scoreMul: 1.35,
    coinRain: false,
    oneLife: false,
    flowOverdrive: false,
  },
  {
    id: 'sudden_death',
    name: 'MORT SUBITE (1 VIE)',
    badge: 'SANS BOUCLIER',
    description: 'Zéro erreur tolérée • +50% Score',
    accent: '#EF4444',
    gravityMul: 1.0,
    speedMul: 1.12,
    scoreMul: 1.5,
    coinRain: false,
    oneLife: true,
    flowOverdrive: false,
  },
  {
    id: 'flow_overdrive',
    name: 'OVERDRIVE FLOW ×3',
    badge: 'COMBO TURBO',
    description: 'Jauge Flow 2× plus rapide • +30% Score',
    accent: '#10B981',
    gravityMul: 1.0,
    speedMul: 1.14,
    scoreMul: 1.3,
    coinRain: false,
    oneLife: false,
    flowOverdrive: true,
  },
];

export interface DailyChallengeConfig {
  dateStamp: string;
  dateLabelFr: string;
  seed: number;
  modifier: DailyModifier;
  levelDef: LevelDef;
}

/** Deterministic string hash (FNV-1a 32-bit) */
function hashString(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Returns today's deterministic Daily Challenge (identical for all GT players worldwide,
 * automatically rotates every day at 00:00 local time).
 */
export function getTodayDailyChallenge(): DailyChallengeConfig {
  const dateStamp = getDateStamp(); // YYYY-MM-DD
  const [y, m, d] = dateStamp.split('-');
  const dateLabelFr = `${d}/${m}/${y}`;
  const seed = hashString(`GT25_DAILY_${dateStamp}`);

  const modifier = DAILY_MODIFIERS[seed % DAILY_MODIFIERS.length];
  // Deterministically pick one of the 50 Studio 3D levels for today's biome & music
  const template = LEVELS[(seed >>> 4) % LEVELS.length] || LEVELS[0];

  const levelDef: LevelDef = {
    ...template,
    num: 25, // Keep <= 25 for Firestore leaderboard validation compatibility
    name: `DÉFI DU JOUR • ${dateLabelFr}`,
    dur: 42,
    speed: Math.round(455 * modifier.speedMul),
    boss: null, // Pure high-score sprint
  };

  return {
    dateStamp,
    dateLabelFr,
    seed,
    modifier,
    levelDef,
  };
}

/** Live countdown string until midnight ("HH:MM:SS") */
export function getCountdownToMidnight(): string {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const diffSec = Math.max(0, Math.floor((midnight.getTime() - now.getTime()) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}
