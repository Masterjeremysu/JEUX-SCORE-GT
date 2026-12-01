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
  | 'prestige';

export type BossId = 'oht_arm' | 'mega_drone' | 'titan_25' | 'erp_bug';

export interface LevelDef {
  num: number;
  name: string;
  biome: BiomeId;
  mode: PlayMode;
  dur: number;
  speed: number;
  boss: BossId | null;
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
  // CH.1 — Apprentissage fluide & accessible (390 -> 445 px/s)
  { num: 1, name: 'Quai de Départ', biome: 'warehouse', mode: 'cube', dur: 18, speed: 390, boss: null },
  { num: 2, name: 'Escaliers Conteneurs', biome: 'warehouse', mode: 'cube', dur: 19, speed: 405, boss: null },
  { num: 3, name: 'Monde à l’Envers • Quai', biome: 'warehouse', mode: 'inverted', dur: 19, speed: 415, boss: null },
  { num: 4, name: 'Fret Routier & Viaduc TGV', biome: 'transport', mode: 'cube', dur: 20, speed: 430, boss: null },
  { num: 5, name: 'Flip-Gravité • Autoroute', biome: 'transport', mode: 'ball', dur: 20, speed: 445, boss: null },
  // CH.2 — Montée technique & 1er Boss (460 -> 500 px/s)
  { num: 6, name: 'CEA Grenoble • ISO 4', biome: 'cea_wafer', mode: 'cube', dur: 21, speed: 460, boss: null },
  { num: 7, name: 'Onde Laser • Photolitho', biome: 'cea_wafer', mode: 'wave', dur: 21, speed: 465, boss: null },
  { num: 8, name: 'Boss • Bras-Robot OHT', biome: 'cea_wafer', mode: 'cube', dur: 99, speed: 475, boss: 'oht_arm' },
  { num: 9, name: 'Fret Ferroviaire TGV', biome: 'transport', mode: 'inverted', dur: 21, speed: 490, boss: null },
  { num: 10, name: 'Décollage Fusée • Orbite', biome: 'space', mode: 'rocket', dur: 22, speed: 500, boss: null },
  // CH.3 — Confirmation & Follow GT (515 -> 555 px/s)
  { num: 11, name: 'Base Défense • A400M', biome: 'defense', mode: 'cube', dur: 22, speed: 515, boss: null },
  { num: 12, name: 'Spider Téléport • Bunker', biome: 'defense', mode: 'spider', dur: 22, speed: 520, boss: null },
  { num: 13, name: 'Hangar Aéronautique', biome: 'aero', mode: 'cube', dur: 22, speed: 535, boss: null },
  { num: 14, name: 'Escadrille Fusée • Aéro', biome: 'aero', mode: 'rocket', dur: 22, speed: 535, boss: null },
  { num: 15, name: 'FOLLOW GT • ERP & Traçabilité', biome: 'follow_gt', mode: 'cube', dur: 23, speed: 555, boss: null },
  // CH.4 — Cyber & Data Haute Vitesse (560 -> 605 px/s)
  { num: 16, name: 'Boss • Méga-Drone Pic', biome: 'aero', mode: 'cube', dur: 99, speed: 555, boss: 'mega_drone' },
  { num: 17, name: 'Onde Laser • Cyber-Néon', biome: 'geometry', mode: 'wave', dur: 23, speed: 570, boss: null },
  { num: 18, name: 'Pôle Industrie • À l’Envers', biome: 'night_indus', mode: 'inverted', dur: 23, speed: 585, boss: null },
  { num: 19, name: 'Orbite Spatiale (Fusée)', biome: 'space', mode: 'rocket', dur: 23, speed: 585, boss: null },
  { num: 20, name: 'Boss • LE BUG (SSO-404)', biome: 'follow_gt', mode: 'cube', dur: 99, speed: 585, boss: 'erp_bug' },
  // CH.5 — Maîtrise & Graal 25 Ans (615 -> 665 px/s)
  { num: 21, name: 'Base Défense • Alerte', biome: 'defense', mode: 'cube', dur: 24, speed: 615, boss: null },
  { num: 22, name: 'CEA Wafer • Onde Hyper', biome: 'cea_wafer', mode: 'wave', dur: 24, speed: 620, boss: null },
  { num: 23, name: 'Boss • Titan GT-25', biome: 'night_indus', mode: 'cube', dur: 99, speed: 620, boss: 'titan_25' },
  { num: 24, name: 'Ultime Ascension (Fusée)', biome: 'geometry', mode: 'rocket', dur: 24, speed: 640, boss: null },
  { num: 25, name: '★ LE GRAAL • 25 ANS GT ★', biome: 'prestige', mode: 'cube', dur: 26, speed: 665, boss: null, isGrail: true },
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
};
