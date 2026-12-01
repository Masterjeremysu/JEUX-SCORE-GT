export const LOGICAL_W = 1280;
export const LOGICAL_H = 540;
export const GROUND_Y = 448;
export const CEIL_Y = 58;

export const COLORS = {
  navy: '#0c1e3a',
  navyDeep: '#050d1c',
  red: '#e30613',
  gold: '#d4a017',
  goldBright: '#f5ca4c',
  white: '#ffffff',
  cyan: '#22d3ee',
  hazardYellow: '#f5b800',
  hazardBlack: '#141923',
  followBlue: '#2c4da6',
} as const;

export type DifficultyId = 'chill' | 'standard' | 'hard' | 'expert';
export type PlayMode = 'cube' | 'rocket' | 'inverted' | 'ball' | 'wave' | 'spider';
export type SkinId = 'classic' | 'cyber' | 'gold' | 'tactical' | 'chrome' | 'diamond';
export type UpgradeId = 'magnet' | 'fever' | 'armor' | 'score';

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  shortTag: string;
  speedMult: number;
  scoreMult: number;
  gapMult: number;
  corridorBonus: number;
  startShield: boolean;
  ticketBonus: number;
  bossHpBonus: number;
  bossCadence: number;
}

export const DIFFICULTIES: Record<DifficultyId, DifficultyConfig> = {
  chill: {
    id: 'chill',
    label: 'Détente',
    shortTag: '×0.8',
    speedMult: 0.85,
    scoreMult: 0.80,
    gapMult: 1.15,
    corridorBonus: 18,
    startShield: true,
    ticketBonus: 0,
    bossHpBonus: -1,
    bossCadence: 1.16,
  },
  standard: {
    id: 'standard',
    label: 'Standard',
    shortTag: '×1.0',
    speedMult: 1.00,
    scoreMult: 1.00,
    gapMult: 1.00,
    corridorBonus: 0,
    startShield: false,
    ticketBonus: 0,
    bossHpBonus: 0,
    bossCadence: 1.00,
  },
  hard: {
    id: 'hard',
    label: 'Difficile',
    shortTag: '×1.25 +1★',
    speedMult: 1.12,
    scoreMult: 1.25,
    gapMult: 0.94,
    corridorBonus: -12,
    startShield: false,
    ticketBonus: 1,
    bossHpBonus: 2,
    bossCadence: 0.86,
  },
  expert: {
    id: 'expert',
    label: 'Expert 25 Ans',
    shortTag: '⚡EXP ×1.5 +2★',
    speedMult: 1.22,
    scoreMult: 1.50,
    gapMult: 0.88,
    corridorBonus: -22,
    startShield: false,
    ticketBonus: 2,
    bossHpBonus: 4,
    bossCadence: 0.75,
  },
};

export interface KmMilestone {
  km: number;
  label: string;
  title: string;
  reward: number;
}

export const KM_MILESTONES: KmMilestone[] = [
  { km: 1, label: 'Bassens', title: 'Entrepôt de Bassens', reward: 5 },
  { km: 5, label: 'Toulouse Aéro', title: 'Corridor Bordeaux–Toulouse', reward: 8 },
  { km: 15, label: 'CEA Grenoble', title: 'Liaison CEA Grenoble', reward: 12 },
  { km: 30, label: 'France GT', title: 'Réseau France GT Logistics', reward: 18 },
  { km: 60, label: 'Europe', title: 'Express Europe GT', reward: 25 },
  { km: 100, label: 'Légende 25A', title: 'Légende 25 Ans GT', reward: 40 },
];

export interface ModeMeta {
  icon: string;
  label: string;
  hint: string;
  color: string;
}

export const MODE_META: Record<PlayMode, ModeMeta> = {
  cube: { icon: '🚜', label: 'Fenwick (Dash)', hint: 'Sauter • Orbes ◉ • Blocs ▲', color: '#f5ca4c' },
  rocket: { icon: '🚀', label: 'Fusée (Gravité)', hint: 'Maintenir pour monter', color: '#fb923c' },
  inverted: { icon: '🔄', label: 'Monde à l’Envers', hint: 'Plafond inversé !', color: '#a855f7' },
  ball: { icon: '⚡', label: 'Flip-Gravité (Ball)', hint: 'Appuyer = Inverser gravité', color: '#22d3ee' },
  wave: { icon: '🌊', label: 'Onde Laser (Wave)', hint: 'Maintenir = 45° ↑ / Relâcher = 45° ↓', color: '#38bdf8' },
  spider: { icon: '🕷️', label: 'Spider (Téléport)', hint: 'Appuyer = Téléportation verticale instantanée !', color: '#e879f9' },
};

export interface SkinDef {
  id: SkinId;
  name: string;
  cost: number;
  desc: string;
  body1: string;
  body2: string;
  stripe: string;
  text: string;
  cage: string;
  trail: string;
  wave: string;
  swatch: string;
}

export const SKINS: SkinDef[] = [
  {
    id: 'classic',
    name: 'GT 25 Ans Officiel',
    cost: 0,
    desc: 'Livrée sport bleu marine & rouge GT, double bande racing & jantes alliage.',
    body1: '#0c1e3a',
    body2: '#e11d48',
    stripe: '#ffffff',
    text: '#f5ca4c',
    cage: '#0f172a',
    trail: '34,211,238',
    wave: '#22d3ee',
    swatch: 'linear-gradient(135deg,#0c1e3a 42%,#ffffff 46%,#e11d48 52%)',
  },
  {
    id: 'cyber',
    name: 'Cyber Néon Tron',
    cost: 15,
    desc: 'Carbone noir + circuit néon cyan/magenta animé & pneus lumineux.',
    body1: '#090d16',
    body2: '#1e1b4b',
    stripe: '#22d3ee',
    text: '#e879f9',
    cage: '#22d3ee',
    trail: '232,121,249',
    wave: '#e879f9',
    swatch: 'repeating-linear-gradient(45deg,#090d16 0 8px,#1e1b4b 8px 14px,#22d3ee 14px 16px)',
  },
  {
    id: 'gold',
    name: 'Or Massif Prestige',
    cost: 35,
    desc: 'Lingot d’or poli 25 Ans avec reflet métallique balayant & jantes or.',
    body1: '#92400e',
    body2: '#f5ca4c',
    stripe: '#fef08a',
    text: '#050d1c',
    cage: '#f5ca4c',
    trail: '245,202,76',
    wave: '#f5ca4c',
    swatch: 'linear-gradient(135deg,#78350f 15%,#f5ca4c 52%,#fef08a 75%,#b45309 100%)',
  },
  {
    id: 'tactical',
    name: 'Camo Furtif Défense',
    cost: 60,
    desc: 'Vrai camouflage militaire multi-tons, viseur laser rouge & pneus crantés.',
    body1: '#1c261d',
    body2: '#365314',
    stripe: '#84cc16',
    text: '#f8fafc',
    cage: '#3f6212',
    trail: '132,204,22',
    wave: '#84cc16',
    swatch: 'radial-gradient(circle at 25% 30%,#4d5d40 0 28%,transparent 29%),radial-gradient(circle at 75% 70%,#14532d 0 32%,transparent 33%),linear-gradient(135deg,#1f2937,#374151)',
  },
  {
    id: 'chrome',
    name: 'Spatial Chrome NASA',
    cost: 95,
    desc: 'Coque titane blanc céramique, tuiles thermiques & tuyères plasma bleu.',
    body1: '#f1f5f9',
    body2: '#0284c7',
    stripe: '#38bdf8',
    text: '#0c1e3a',
    cage: '#38bdf8',
    trail: '56,189,248',
    wave: '#38bdf8',
    swatch: 'linear-gradient(135deg,#ffffff 38%,#cbd5e1 52%,#0284c7 68%,#0369a1 100%)',
  },
  {
    id: 'diamond',
    name: '💎 Diamant 25 Ans',
    cost: 150,
    desc: 'Ultime prisme cristal 25 Ans (ou GRATUIT en terminant le Niveau 25 !).',
    body1: '#cffafe',
    body2: '#38bdf8',
    stripe: '#ffffff',
    text: '#0c1e3a',
    cage: '#e0f2fe',
    trail: '125,211,252',
    wave: '#a5f3fc',
    swatch: 'linear-gradient(135deg,#ffffff 18%,#67e8f9 48%,#c084fc 78%,#f5ca4c 100%)',
  },
];

export interface PilotGrade {
  minXp: number;
  lv: number;
  title: string;
}

export const PILOT_GRADES: PilotGrade[] = [
  { minXp: 0, lv: 1, title: 'Apprenti Cariste' },
  { minXp: 250, lv: 2, title: 'Cariste Confirmé' },
  { minXp: 650, lv: 3, title: 'Chef de Quai' },
  { minXp: 1300, lv: 4, title: 'Pilote Express' },
  { minXp: 2200, lv: 5, title: 'As Logistique' },
  { minXp: 3500, lv: 6, title: 'Commandant GT' },
  { minXp: 5500, lv: 7, title: '★ Légende 25 Ans ★' },
];

export function getPilotGrade(xp: number): PilotGrade {
  let g = PILOT_GRADES[0];
  for (const p of PILOT_GRADES) {
    if (xp >= p.minXp) g = p;
  }
  return g;
}

export interface UpgradeDef {
  id: UpgradeId;
  icon: string;
  name: string;
  costs: [number, number, number];
  desc: string;
}

export const UPGRADE_DEFS: UpgradeDef[] = [
  { id: 'magnet', icon: '🧲', name: 'Aimant Pro', costs: [12, 28, 55], desc: 'Attire automatiquement les Tickets d’Or à distance (+90/+160/+240 px).' },
  { id: 'fever', icon: '🔥', name: 'Batterie FEVER', costs: [12, 28, 55], desc: 'Prolonge le mode FEVER ×3 (8s → 9,5s → 11s → 12,5s).' },
  { id: 'armor', icon: '◈', name: 'Armure EPI', costs: [15, 32, 60], desc: 'Invincibilité prolongée ; au Niv. 3 démarre avec un Bouclier EPI !' },
  { id: 'score', icon: '★', name: 'Bonus 25 Ans', costs: [12, 28, 55], desc: 'Multiplicateur de score permanent (+5 % / +10 % / +15 %).' },
];

export interface MissionDef {
  id: 'nearmiss' | 'fever' | 'tickets';
  title: string;
  target: number;
  reward: number;
}

export const MISSION_DEFS: MissionDef[] = [
  { id: 'nearmiss', title: '4 Frôlements Extrêmes', target: 4, reward: 6 },
  { id: 'fever', title: 'Activer 2× le mode FEVER', target: 2, reward: 8 },
  { id: 'tickets', title: 'Collecter 10 Tickets d’Or', target: 10, reward: 5 },
];

export interface MysteryChoice {
  id: string;
  rarity: 'standard' | 'rare' | 'epic' | 'legendary';
  rarityLabel: string;
  weight: number;
  dailyMythic?: boolean;
  color: string;
  title: string;
  desc: string;
}

export const MYSTERY_CHOICES: MysteryChoice[] = [
  { id: 'bulldozer', rarity: 'epic', rarityLabel: 'ÉPIQUE', weight: 11, color: '#e879f9', title: 'Mode Bulldozer (3,5s)', desc: 'Éclate les pics et obstacles sur votre passage (+25 pts chacun) !' },
  { id: 'slowmo', rarity: 'rare', rarityLabel: 'RARE', weight: 18, color: '#22d3ee', title: 'Chrono-Frein (6s)', desc: 'Ralentit la piste de 25 % pour passer les sections techniques avec précision' },
  { id: 'overdrive', rarity: 'rare', rarityLabel: 'RARE', weight: 17, color: '#f5ca4c', title: 'Overdrive ×2 (7s)', desc: 'Double tous vos points, Tickets d’Or et combos avec aura dorée' },
  { id: 'shield', rarity: 'standard', rarityLabel: 'STANDARD', weight: 22, color: '#38bdf8', title: 'Bouclier EPI + Choc', desc: 'Absorbe une collision et nettoie les obstacles juste devant vous' },
  { id: 'drone', rarity: 'epic', rarityLabel: 'ÉPIQUE', weight: 13, color: '#c084fc', title: 'Drone Escorte GT (10s)', desc: 'Vole devant vous, aspire les Tickets d’Or et tire sur les Boss' },
  { id: 'rocket_boost', rarity: 'epic', rarityLabel: 'ÉPIQUE', weight: 11, color: '#fb923c', title: 'Fusée Express (4,5s)', desc: 'Passe en Fusée temporaire pour survoler la zone (pilotage requis !)' },
  { id: 'jetpack', rarity: 'rare', rarityLabel: 'RARE', weight: 16, color: '#34d399', title: 'Jet-Pack Tactique (6s)', desc: 'Jusqu’à 4 sauts enchaînés en plein air (idéal sur plateformes fragiles)' },
  { id: 'level_warp', rarity: 'rare', rarityLabel: 'RARE', weight: 14, color: '#60a5fa', title: 'Saut de Niveau (+20 %)', desc: 'Fait avancer la jauge du niveau de +20 % (ou -1 PV sur le Boss)' },
  { id: 'jackpot25', rarity: 'legendary', rarityLabel: '★ MYTHIQUE 1×/JOUR', weight: 4, dailyMythic: true, color: '#f5ca4c', title: 'JACKPOT 25 ANS GT', desc: 'UNIQUE AUJOURD’HUI : +450 PTS + Bouclier EPI + 4s Bulldozer doré !' },
  { id: 'super_parcel', rarity: 'standard', rarityLabel: 'STANDARD', weight: 18, color: '#f87171', title: 'Colis Super-Charge ×3', desc: 'Vos 3 prochains colis infligent ×2 dégâts aux Boss (+150 pts hors Boss)' },
];

export interface MerchantItem {
  id: string;
  cost: number;
  rarity: 'standard' | 'rare' | 'epic' | 'legendary';
  rarityLabel: string;
  dailyMythic?: boolean;
  color: string;
  title: string;
  desc: string;
}

export const MERCHANT_ITEMS: MerchantItem[] = [
  { id: 'double_shield', cost: 3, rarity: 'epic', rarityLabel: 'EXCLUSIF MARCHAND', color: '#38bdf8', title: 'Double Bouclier EPI', desc: 'Active un Bouclier EPI + 1 bouclier de réserve automatique en cas de choc !' },
  { id: 'perm_mult', cost: 4, rarity: 'rare', rarityLabel: '★ BONUS RUN', color: '#f5ca4c', title: 'Turbo Score +10 %', desc: 'Augmente votre multiplicateur de points (+10 %, max ×1,30) sur cette partie !' },
  { id: 'bulldozer_pro', cost: 3, rarity: 'epic', rarityLabel: 'VERSION PRO', color: '#e879f9', title: 'Bulldozer Pro (5s)', desc: 'Éclate tous les obstacles devant vous pendant 5 secondes (+25 pts chacun) !' },
  { id: 'drone_pro', cost: 3, rarity: 'epic', rarityLabel: 'VERSION PRO', color: '#c084fc', title: 'Drone Escorte Pro (13s)', desc: 'Aspire les Tickets d’Or et mitraille les Boss pendant 13 secondes !' },
  { id: 'warp_mega', cost: 3, rarity: 'rare', rarityLabel: 'EXPRESS', color: '#60a5fa', title: 'Saut de Niveau (+30 %)', desc: 'Propulse immédiatement +30 % de la jauge du niveau (ou -2 PV au Boss) !' },
  { id: 'magnet_express', cost: 2, rarity: 'standard', rarityLabel: 'TACTIQUE', color: '#22d3ee', title: 'Aimant Or (12s)', desc: 'Attire automatiquement tous les Tickets d’Or de la piste pendant 12s !' },
  { id: 'super_parcel_4', cost: 2, rarity: 'standard', rarityLabel: 'TACTIQUE', color: '#f87171', title: 'Super-Colis ×3', desc: 'Charge 3 Super-Colis Dorés ×2 dégâts (+150 pts bonus hors Boss) !' },
  { id: 'pack_prestige', cost: 5, rarity: 'legendary', rarityLabel: '★ MYTHIQUE 1×/JOUR', dailyMythic: true, color: '#f5ca4c', title: 'PACK PRESTIGE 25 ANS', desc: 'UNIQUE AUJOURD’HUI : +500 PTS + Double Bouclier + Overdrive ×2 (8s) !' },
];
