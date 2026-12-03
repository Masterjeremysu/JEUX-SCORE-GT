import type { PlayMode } from './constants';

export type BiomeId =
  | 'warehouse'
  | 'transport'
  | 'cea_wafer'
  | 'defense'
  | 'aero'
  | 'space'
  | 'night_indus'
  | 'follow_gt'
  | 'geometry'
  | 'prestige'
  | 'christmas';

export type BossId = 'oht_arm' | 'mega_drone' | 'titan_25' | 'erp_bug' | 'fouettard';
export type LevelSignature =
  | 'classic'
  | 'pads_orbs'
  | 'elevators'
  | 'fragile_rush'
  | 'laser_rhythm'
  | 'saws_chaos'
  | 'speed_sprint'
  | 'gravity_mix';

export interface LevelDef {
  num: number;
  name: string;
  biome: BiomeId;
  mode: PlayMode;
  dur: number;
  speed: number;
  boss: BossId | null;
  signature?: LevelSignature;
  isGrail?: boolean;
}

export interface BiomeMeta {
  id: BiomeId;
  label: string;
  accent: string;
  skyTop: string;
  skyBottom: string;
  headlight: boolean;
  cleanroomSuit: boolean;
  isGeo: boolean;
}

export interface BossConfig {
  id: BossId;
  name: string;
  tag: string;
  baseHp: number;
  bonusPts: number;
  color: string;
  accent: string;
  dodges: boolean;
  shield: boolean;
  osc: number;
}

export const LEVELS: LevelDef[] = [
  // CH.1 — HUB LOGISTIQUE & DÉPART (390 -> 445 px/s)
  { num: 1, name: 'Quai de Départ', biome: 'warehouse', mode: 'cube', dur: 18, speed: 390, boss: null, signature: 'classic' },
  { num: 2, name: 'Tremplins & Orbes GT', biome: 'warehouse', mode: 'cube', dur: 19, speed: 405, boss: null, signature: 'pads_orbs' },
  { num: 3, name: 'Plafond Inversé • Quai', biome: 'warehouse', mode: 'inverted', dur: 19, speed: 415, boss: null, signature: 'gravity_mix' },
  { num: 4, name: 'Viaduc TGV • Ascenseurs', biome: 'transport', mode: 'cube', dur: 20, speed: 430, boss: null, signature: 'elevators' },
  { num: 5, name: 'Flip-Gravité • Autoroute', biome: 'transport', mode: 'ball', dur: 20, speed: 445, boss: null, signature: 'speed_sprint' },

  // CH.2 — CEA GRENOBLE • BIOLOGIE & MICRO-ÉLEC (460 -> 500 px/s)
  { num: 6, name: 'CEA ISO-4 • Passerelles', biome: 'cea_wafer', mode: 'cube', dur: 21, speed: 460, boss: null, signature: 'fragile_rush' },
  { num: 7, name: 'Onde Laser • Photolitho', biome: 'cea_wafer', mode: 'wave', dur: 21, speed: 465, boss: null, signature: 'laser_rhythm' },
  { num: 8, name: 'Boss • Bras-Robot OHT', biome: 'cea_wafer', mode: 'cube', dur: 99, speed: 475, boss: 'oht_arm', signature: 'classic' },
  { num: 9, name: 'Fret Ferroviaire • Scies', biome: 'transport', mode: 'inverted', dur: 21, speed: 490, boss: null, signature: 'saws_chaos' },
  { num: 10, name: 'Décollage Fusée • Orbite', biome: 'space', mode: 'rocket', dur: 22, speed: 500, boss: null, signature: 'speed_sprint' },

  // CH.3 — DÉFENSE, AÉRO & FOLLOW GT (515 -> 555 px/s)
  { num: 11, name: 'Base Défense • Lasers', biome: 'defense', mode: 'cube', dur: 22, speed: 515, boss: null, signature: 'laser_rhythm' },
  { num: 12, name: 'Spider Téléport • Bunker', biome: 'defense', mode: 'spider', dur: 22, speed: 520, boss: null, signature: 'gravity_mix' },
  { num: 13, name: 'Hangar SAFRAN • Kitting', biome: 'aero', mode: 'cube', dur: 22, speed: 535, boss: null, signature: 'elevators' },
  { num: 14, name: 'Escadrille Fusée • A350', biome: 'aero', mode: 'rocket', dur: 22, speed: 535, boss: null, signature: 'saws_chaos' },
  { num: 15, name: 'FOLLOW GT • ERP Stock', biome: 'follow_gt', mode: 'cube', dur: 23, speed: 555, boss: null, signature: 'pads_orbs' },

  // CH.4 — CYBER-DATA & SSO-404 (560 -> 605 px/s)
  { num: 16, name: 'Boss • Méga-Drone Pic', biome: 'aero', mode: 'cube', dur: 99, speed: 555, boss: 'mega_drone', signature: 'classic' },
  { num: 17, name: 'Onde Laser • Cyber-Néon', biome: 'geometry', mode: 'wave', dur: 23, speed: 570, boss: null, signature: 'laser_rhythm' },
  { num: 18, name: 'Pôle ISOVER • Inversé', biome: 'night_indus', mode: 'inverted', dur: 23, speed: 585, boss: null, signature: 'fragile_rush' },
  { num: 19, name: 'Orbite Spatiale • Turbo', biome: 'space', mode: 'rocket', dur: 23, speed: 585, boss: null, signature: 'speed_sprint' },
  { num: 20, name: 'Boss • LE BUG (SSO-404)', biome: 'follow_gt', mode: 'cube', dur: 99, speed: 585, boss: 'erp_bug', signature: 'laser_rhythm' },

  // CH.5 — MAÎTRISE & GRAAL 25 ANS (615 -> 660 px/s)
  { num: 21, name: 'Base Défense • Alerte', biome: 'defense', mode: 'cube', dur: 24, speed: 615, boss: null, signature: 'saws_chaos' },
  { num: 22, name: 'CEA Wafer • Onde Hyper', biome: 'cea_wafer', mode: 'wave', dur: 24, speed: 620, boss: null, signature: 'speed_sprint' },
  { num: 23, name: 'Boss • Titan GT-25', biome: 'night_indus', mode: 'cube', dur: 99, speed: 620, boss: 'titan_25', signature: 'classic' },
  { num: 24, name: 'Ultime Ascension (Fusée)', biome: 'geometry', mode: 'rocket', dur: 24, speed: 640, boss: null, signature: 'gravity_mix' },
  { num: 25, name: '★ LE GRAAL • 25 ANS GT ★', biome: 'prestige', mode: 'cube', dur: 26, speed: 660, boss: null, signature: 'pads_orbs', isGrail: true },

  // CH.6 — SAFRAN & TURBORÉACTEURS LEAP (620 -> 655 px/s)
  { num: 26, name: 'SAFRAN • Banc d’Essai', biome: 'aero', mode: 'cube', dur: 23, speed: 620, boss: null, signature: 'elevators' },
  { num: 27, name: 'Turbine LEAP • Slalom', biome: 'aero', mode: 'ball', dur: 23, speed: 630, boss: null, signature: 'saws_chaos' },
  { num: 28, name: 'A350 • Couloir Aérien', biome: 'aero', mode: 'rocket', dur: 23, speed: 635, boss: null, signature: 'laser_rhythm' },
  { num: 29, name: 'Tarmac Supersonique', biome: 'transport', mode: 'spider', dur: 24, speed: 645, boss: null, signature: 'speed_sprint' },
  { num: 30, name: 'Boss • Méga-Drone LEAP', biome: 'aero', mode: 'cube', dur: 99, speed: 650, boss: 'mega_drone', signature: 'pads_orbs' },

  // CH.7 — ISOVER & USINE 4.0 (635 -> 670 px/s)
  { num: 31, name: 'ISOVER • Ligne Continue', biome: 'night_indus', mode: 'cube', dur: 23, speed: 635, boss: null, signature: 'fragile_rush' },
  { num: 32, name: 'Four Industriel • Onde', biome: 'night_indus', mode: 'wave', dur: 23, speed: 645, boss: null, signature: 'saws_chaos' },
  { num: 33, name: 'Convoyeur In-Situ', biome: 'warehouse', mode: 'inverted', dur: 24, speed: 655, boss: null, signature: 'elevators' },
  { num: 34, name: 'AGV Autonome • Turbo', biome: 'warehouse', mode: 'ball', dur: 24, speed: 660, boss: null, signature: 'speed_sprint' },
  { num: 35, name: 'Boss • Bras OHT Mk.II', biome: 'cea_wafer', mode: 'cube', dur: 99, speed: 665, boss: 'oht_arm', signature: 'laser_rhythm' },

  // CH.8 — FOLLOW BY GT • CLOUD & IA (650 -> 685 px/s)
  { num: 36, name: 'FOLLOW GT • Flux RFID', biome: 'follow_gt', mode: 'cube', dur: 24, speed: 650, boss: null, signature: 'laser_rhythm' },
  { num: 37, name: 'Data Center • Spider', biome: 'follow_gt', mode: 'spider', dur: 24, speed: 660, boss: null, signature: 'fragile_rush' },
  { num: 38, name: 'Réseau Fibre • Onde', biome: 'geometry', mode: 'wave', dur: 24, speed: 670, boss: null, signature: 'speed_sprint' },
  { num: 39, name: 'Pare-Feu Quantique', biome: 'geometry', mode: 'ball', dur: 24, speed: 675, boss: null, signature: 'gravity_mix' },
  { num: 40, name: 'Boss • LE BUG (SSO Mk.II)', biome: 'follow_gt', mode: 'cube', dur: 99, speed: 680, boss: 'erp_bug', signature: 'saws_chaos' },

  // CH.9 — DÉFENSE & ORBITE PROFONDE (665 -> 700 px/s)
  { num: 41, name: 'Radar Tactique • Nuit', biome: 'defense', mode: 'cube', dur: 24, speed: 665, boss: null, signature: 'pads_orbs' },
  { num: 42, name: 'Bouclier Spatial • ISS', biome: 'space', mode: 'rocket', dur: 24, speed: 675, boss: null, signature: 'laser_rhythm' },
  { num: 43, name: 'Gravité Zéro • Spider', biome: 'space', mode: 'spider', dur: 25, speed: 685, boss: null, signature: 'gravity_mix' },
  { num: 44, name: 'Saut Orbital • Inversé', biome: 'space', mode: 'inverted', dur: 25, speed: 690, boss: null, signature: 'elevators' },
  { num: 45, name: 'Boss • Titan GT-25 Mk.II', biome: 'night_indus', mode: 'cube', dur: 99, speed: 695, boss: 'titan_25', signature: 'saws_chaos' },

  // CH.10 — PANTHÉON DES 25 ANS (685 -> 720 px/s)
  { num: 46, name: 'Gala GT • Ouverture', biome: 'prestige', mode: 'cube', dur: 25, speed: 685, boss: null, signature: 'pads_orbs' },
  { num: 47, name: 'Drones 25 • Onde Or', biome: 'prestige', mode: 'wave', dur: 25, speed: 695, boss: null, signature: 'speed_sprint' },
  { num: 48, name: 'Feux d’Artifice (Fusée)', biome: 'prestige', mode: 'rocket', dur: 25, speed: 705, boss: null, signature: 'laser_rhythm' },
  { num: 49, name: 'Épreuve des Maîtres', biome: 'geometry', mode: 'spider', dur: 26, speed: 710, boss: null, signature: 'fragile_rush' },
  { num: 50, name: '★ LÉGENDE GT • 25 ANS ★', biome: 'prestige', mode: 'cube', dur: 28, speed: 720, boss: null, signature: 'gravity_mix', isGrail: true },
];

export const BIOME_META: Record<BiomeId, BiomeMeta> = {
  warehouse: { id: 'warehouse', label: 'Entrepôt GT Logistics', accent: '#f5ca4c', skyTop: '#0b162a', skyBottom: '#1c2f4d', headlight: false, cleanroomSuit: false, isGeo: false },
  transport: { id: 'transport', label: 'Transport & Viaduc TGV', accent: '#fb923c', skyTop: '#171033', skyBottom: '#ea580c', headlight: false, cleanroomSuit: false, isGeo: false },
  cea_wafer: { id: 'cea_wafer', label: 'CEA Grenoble • Wafer', accent: '#38bdf8', skyTop: '#081b2e', skyBottom: '#103b5c', headlight: false, cleanroomSuit: true, isGeo: false },
  defense: { id: 'defense', label: 'Base Défense • Armée', accent: '#a3e635', skyTop: '#0b1510', skyBottom: '#1e3322', headlight: false, cleanroomSuit: false, isGeo: false },
  aero: { id: 'aero', label: 'Hangar Aéronautique', accent: '#fbbf24', skyTop: '#0a192f', skyBottom: '#1d406b', headlight: false, cleanroomSuit: false, isGeo: false },
  space: { id: 'space', label: 'Spatial & Orbite GT', accent: '#c084fc', skyTop: '#030510', skyBottom: '#140c30', headlight: false, cleanroomSuit: false, isGeo: false },
  night_indus: { id: 'night_indus', label: 'Pôle Industrie (Nuit)', accent: '#60a5fa', skyTop: '#040914', skyBottom: '#112240', headlight: true, cleanroomSuit: false, isGeo: false },
  follow_gt: { id: 'follow_gt', label: 'Follow By GT • CEA Leti', accent: '#60a5fa', skyTop: '#162962', skyBottom: '#2c4da6', headlight: false, cleanroomSuit: false, isGeo: false },
  geometry: { id: 'geometry', label: 'Cyber-Néon Synthwave', accent: '#22d3ee', skyTop: '#0a021c', skyBottom: '#2d0652', headlight: false, cleanroomSuit: false, isGeo: true },
  prestige: { id: 'prestige', label: 'Hall Prestige • 25 Ans GT', accent: '#f5ca4c', skyTop: '#060b18', skyBottom: '#23163b', headlight: true, cleanroomSuit: false, isGeo: false },
  christmas: { id: 'christmas', label: 'Atelier du Pôle Nord • Noël GT', accent: '#ef4444', skyTop: '#071428', skyBottom: '#1e3a5f', headlight: true, cleanroomSuit: false, isGeo: false },
};

export const BOSS_CONFIGS: Record<BossId, BossConfig> = {
  oht_arm: {
    id: 'oht_arm',
    name: 'BRAS-ROBOT OHT • SALLE BLANCHE',
    tag: 'OHT-ISO4',
    baseHp: 6,
    bonusPts: 450,
    color: '#0e3a5c',
    accent: '#38bdf8',
    dodges: true,
    shield: false,
    osc: 2.5,
  },
  mega_drone: {
    id: 'mega_drone',
    name: 'MÉGA-DRONE PIC DE COMMANDES',
    tag: 'DRONE-GT',
    baseHp: 8,
    bonusPts: 600,
    color: '#0c1e3a',
    accent: '#e30613',
    dodges: true,
    shield: false,
    osc: 2.9,
  },
  titan_25: {
    id: 'titan_25',
    name: 'TITAN AUTOMATISÉ GT-25',
    tag: 'TITAN-25',
    baseHp: 10,
    bonusPts: 900,
    color: '#1e293b',
    accent: '#f5ca4c',
    dodges: true,
    shield: true,
    osc: 2.6,
  },
  erp_bug: {
    id: 'erp_bug',
    name: '👾 LE BUG • CONNEXION SSO EXPIRÉE (404)',
    tag: 'SSO-404',
    baseHp: 9,
    bonusPts: 750,
    color: '#2c4da6',
    accent: '#ff1e56',
    dodges: true,
    shield: false,
    osc: 3.3,
  },
  fouettard: {
    id: 'fouettard',
    name: '🎅 LE PÈRE FOUETTARD (ORANGES & CHARBON)',
    tag: 'NOËL-BOSS',
    baseHp: 8,
    bonusPts: 800,
    color: '#1c1917',
    accent: '#f97316',
    dodges: true,
    shield: true,
    osc: 2.8,
  },
};

export const CHRISTMAS_SPECIAL_LEVEL: LevelDef = {
  num: 25,
  name: 'SPÉCIAL NOËL • PÈRE FOUETTARD',
  biome: 'christmas',
  mode: 'cube',
  dur: 99,
  speed: 455,
  boss: 'fouettard',
  signature: 'classic',
};
