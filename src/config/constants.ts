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
export type SkinId =
  | 'classic'
  | 'cyber'
  | 'gold'
  | 'tactical'
  | 'chrome'
  | 'diamond'
  | 'magma'
  | 'follow_erp'
  | 'emerald'
  | 'obsidian'
  | 'santa_sleigh';
export type UpgradeId =
  | 'magnet'
  | 'fever'
  | 'armor'
  | 'score'
  | 'emp_cd'
  | 'second_wind'
  | 'dash_power'
  | 'boss_slayer'
  | 'golden_touch';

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
    shortTag: '×0.85 • Bouclier',
    speedMult: 0.82,
    scoreMult: 0.85,
    gapMult: 1.24,
    corridorBonus: 28,
    startShield: true,
    ticketBonus: 0,
    bossHpBonus: -2,
    bossCadence: 1.22,
  },
  standard: {
    id: 'standard',
    label: 'Standard',
    shortTag: '×1.0 +1★',
    speedMult: 0.96,
    scoreMult: 1.0,
    gapMult: 1.06,
    corridorBonus: 10,
    startShield: false,
    ticketBonus: 1,
    bossHpBonus: 0,
    bossCadence: 1.0,
  },
  hard: {
    id: 'hard',
    label: 'Difficile',
    shortTag: '×1.35 +2★',
    speedMult: 1.12,
    scoreMult: 1.35,
    gapMult: 0.94,
    corridorBonus: -10,
    startShield: false,
    ticketBonus: 2,
    bossHpBonus: 2,
    bossCadence: 0.86,
  },
  expert: {
    id: 'expert',
    label: 'Expert 25 Ans',
    shortTag: '×1.75 +4★',
    speedMult: 1.24,
    scoreMult: 1.75,
    gapMult: 0.88,
    corridorBonus: -18,
    startShield: false,
    ticketBonus: 4,
    bossHpBonus: 3,
    bossCadence: 0.76,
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
  {
    id: 'magma',
    name: '🔥 Forge Magma',
    cost: 45,
    desc: 'Carbone volcanique incandescence lave + double échappement flammes 3D.',
    body1: '#1c1917',
    body2: '#ea580c',
    stripe: '#fbbf24',
    text: '#fef08a',
    cage: '#dc2626',
    trail: '249,115,22',
    wave: '#fb923c',
    swatch: 'linear-gradient(135deg,#1c1917 20%,#dc2626 60%,#fbbf24 100%)',
  },
  {
    id: 'follow_erp',
    name: '📡 Follow GT • CEA',
    cost: 55,
    desc: 'Bleu cobalt officiel #2c4da6 + antenne RFID & scanner laser rouge.',
    body1: '#2c4da6',
    body2: '#e30613',
    stripe: '#93c5fd',
    text: '#ffffff',
    cage: '#60a5fa',
    trail: '96,165,250',
    wave: '#38bdf8',
    swatch: 'linear-gradient(135deg,#1e3a8a 20%,#2c4da6 65%,#e30613 100%)',
  },
  {
    id: 'emerald',
    name: '🌿 Émeraude ISO 14001',
    cost: 75,
    desc: 'Châssis éco-énergie vert émeraude + anneaux orbitaux verts 3D.',
    body1: '#064e3b',
    body2: '#10b981',
    stripe: '#6ee7b7',
    text: '#ecfdf5',
    cage: '#34d399',
    trail: '52,211,153',
    wave: '#34d399',
    swatch: 'linear-gradient(135deg,#022c22 15%,#059669 60%,#6ee7b7 100%)',
  },
  {
    id: 'obsidian',
    name: '👑 Obsidienne Royale',
    cost: 120,
    desc: 'Noir mat absolu + couronne halo or 3D & éclairs impériaux.',
    body1: '#09090b',
    body2: '#27272a',
    stripe: '#f5ca4c',
    text: '#f5ca4c',
    cage: '#f5ca4c',
    trail: '245,202,76',
    wave: '#f5ca4c',
    swatch: 'linear-gradient(135deg,#09090b 35%,#27272a 65%,#f5ca4c 100%)',
  },
  {
    id: 'santa_sleigh',
    name: '🎅 Traîneau Père Noël',
    cost: 45,
    desc: 'Modèle 3D exclusif : Père Noël, traîneau or & Rodolphe le renne (ou GRATUIT en battant le Père Fouettard !).',
    body1: '#dc2626',
    body2: '#f5ca4c',
    stripe: '#ffffff',
    text: '#ffffff',
    cage: '#f5ca4c',
    trail: '239,68,68',
    wave: '#f5ca4c',
    swatch: 'linear-gradient(135deg,#dc2626 25%,#ffffff 55%,#f5ca4c 90%)',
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

export type SkillBranch = 'defense' | 'combat' | 'economy';

export interface UpgradeDef {
  id: UpgradeId;
  branch: SkillBranch;
  tier: 1 | 2 | 3;
  requires?: { id: UpgradeId; minLv: number };
  icon: string;
  name: string;
  costs: number[];
  desc: string;
}

export const UPGRADE_DEFS: UpgradeDef[] = [
  // Branch 1: DÉFENSE & SURVIE
  { id: 'armor', branch: 'defense', tier: 1, icon: '🛡', name: 'Armure EPI', costs: [15, 32, 60], desc: 'Invincibilité prolongée ; au Niv. 3 démarre avec un Bouclier EPI !' },
  { id: 'emp_cd', branch: 'defense', tier: 2, requires: { id: 'armor', minLv: 1 }, icon: '⚡', name: 'Condensateur EMP', costs: [18, 36, 65], desc: 'Recharge la capacité active DASH EMP +25 % / +50 % / +80 % plus vite.' },
  { id: 'second_wind', branch: 'defense', tier: 3, requires: { id: 'armor', minLv: 2 }, icon: '💠', name: 'Bouclier de Secours', costs: [75], desc: 'ULTIME : +1 Bouclier EPI de réserve automatique au début de chaque run !' },

  // Branch 2: VITESSE & COMBAT
  { id: 'fever', branch: 'combat', tier: 1, icon: '🔥', name: 'Batterie FEVER', costs: [12, 28, 55], desc: 'Prolonge le mode FEVER ×3 (8s → 9,5s → 11s → 12,5s).' },
  { id: 'dash_power', branch: 'combat', tier: 2, requires: { id: 'fever', minLv: 1 }, icon: '🚀', name: 'Surcharge Dash', costs: [18, 36, 65], desc: 'Prolonge la percée destructrice du DASH EMP (+0,25s / +0,5s / +0,8s).' },
  { id: 'boss_slayer', branch: 'combat', tier: 3, requires: { id: 'fever', minLv: 2 }, icon: '⚔', name: 'Colis Titan', costs: [75], desc: 'ULTIME : Démarre chaque combat de Boss avec +2 Super-Colis (×2 dégâts) !' },

  // Branch 3: ÉCONOMIE & SCORE
  { id: 'magnet', branch: 'economy', tier: 1, icon: '🧲', name: 'Aimant Pro', costs: [12, 28, 55], desc: 'Attire automatiquement les Tickets d’Or à distance (+90/+160/+240 px).' },
  { id: 'score', branch: 'economy', tier: 2, requires: { id: 'magnet', minLv: 1 }, icon: '★', name: 'Bonus 25 Ans', costs: [15, 32, 60], desc: 'Multiplicateur de score permanent (+5 % / +10 % / +15 %).' },
  { id: 'golden_touch', branch: 'economy', tier: 3, requires: { id: 'score', minLv: 2 }, icon: '👑', name: 'Touche d’Or 25A', costs: [80], desc: 'ULTIME : +1 Ticket bonus tous les 500 m & +25 % d’XP Pilote !' },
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
