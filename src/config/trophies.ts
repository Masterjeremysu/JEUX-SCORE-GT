import { SKINS, UPGRADE_DEFS, type SkinId, type UpgradeId } from './constants';
import { LEVELS } from './levels';

export type TrophyId =
  | 'firstlv'
  | 'iso4'
  | 'boss'
  | 'nohit'
  | 'nearmiss'
  | 'styleSS'
  | 'fever5'
  | 'coins30'
  | 'boss60'
  | 'gold5'
  | 'grail25'
  | 'plat100';

export interface TrophyDef {
  id: TrophyId;
  icon: string;
  title: string;
  desc: string;
  reward: number;
}

export const TROPHIES: Record<TrophyId, TrophyDef> = {
  firstlv: { id: 'firstlv', icon: '🏁', title: 'Premiers Pas', desc: 'Terminer le Niveau 1', reward: 5 },
  iso4: { id: 'iso4', icon: '🧪', title: 'Accès ISO 4', desc: 'Atteindre CEA Grenoble • Wafer', reward: 5 },
  boss: { id: 'boss', icon: '📦', title: 'Dompteur de Boss', desc: 'Vaincre un Boss industriel', reward: 10 },
  nohit: { id: 'nohit', icon: '✨', title: 'Sans Égratignure', desc: 'Finir un niveau sans dégât ni checkpoint', reward: 15 },
  nearmiss: { id: 'nearmiss', icon: '⚡', title: 'Roi du Frôlement', desc: 'Réussir 15 Frôlements cumulés', reward: 15 },
  styleSS: { id: 'styleSS', icon: '🔥', title: 'Maître Style SS', desc: 'Atteindre le Rang SS en partie', reward: 15 },
  fever5: { id: 'fever5', icon: '🌟', title: 'Fièvre 25 Ans', desc: 'Activer 5 fois le mode FEVER', reward: 15 },
  coins30: { id: 'coins30', icon: '⭐', title: 'Chasseur d’Étoiles', desc: 'Récolter 30 Pièces Secrètes', reward: 20 },
  boss60: { id: 'boss60', icon: '⚔', title: 'Tueur de Titans', desc: 'Boss Rush en moins de 60 sec', reward: 25 },
  gold5: { id: 'gold5', icon: '🥇', title: 'Perfectionniste', desc: 'Obtenir 5 Médailles Or (100 % + 3 ★)', reward: 25 },
  grail25: { id: 'grail25', icon: '🏆', title: 'GRAAL 25 ANS !', desc: 'Finir le Niv. 25 (+Skin Diamant)', reward: 30 },
  plat100: { id: 'plat100', icon: '👑', title: 'LÉGENDE 100 %', desc: 'Compléter 100 % du jeu !', reward: 50 },
};

export const TROPHY_LIST: TrophyDef[] = Object.values(TROPHIES);

export interface LevelProgressEntry {
  bestPct: number;
  attempts: number;
  coins: [boolean, boolean, boolean];
}

export interface CompletionStats {
  pct: number;
  lvDone: number;
  totalLevels: number;
  totalCoins: number;
  maxCoins: number;
  goldMedals: number;
  silverMedals: number;
  bronzeMedals: number;
  badgeDone: number;
  badgeTotal: number;
  isPlatinum: boolean;
}

export function getLevelMedal(pr?: LevelProgressEntry): 'gold' | 'silver' | 'bronze' | null {
  if (!pr || (pr.bestPct || 0) < 100) return null;
  const c = Array.isArray(pr.coins) ? pr.coins.filter(Boolean).length : 0;
  if (c >= 3) return 'gold';
  if (c >= 1) return 'silver';
  return 'bronze';
}

export function computeCompletionStats(
  levelProgress: Record<string, LevelProgressEntry>,
  unlockedBadges: Partial<Record<TrophyId, boolean>>,
  unlockedSkins: Partial<Record<SkinId, boolean>>,
  upgrades: Record<UpgradeId, number>,
): CompletionStats {
  let lvDone = 0;
  let totalCoins = 0;
  let goldMedals = 0;
  let silverMedals = 0;
  let bronzeMedals = 0;

  for (const lv of LEVELS) {
    const pr = levelProgress[String(lv.num)];
    if (!pr) continue;
    const c = Array.isArray(pr.coins) ? pr.coins.filter(Boolean).length : 0;
    totalCoins += c;
    if ((pr.bestPct || 0) >= 100) {
      lvDone++;
      if (c >= 3) goldMedals++;
      else if (c >= 1) silverMedals++;
      else bronzeMedals++;
    }
  }

  const badgeKeys = Object.keys(TROPHIES) as TrophyId[];
  const badgeTotal = badgeKeys.length;
  const badgeDone = badgeKeys.filter((k) => Boolean(unlockedBadges[k])).length;
  const skinDone = SKINS.filter((s) => Boolean(unlockedSkins[s.id])).length;
  const upgPts = UPGRADE_DEFS.reduce((acc, u) => acc + Math.min(u.costs.length, Number(upgrades?.[u.id]) || 0), 0);
  const maxUpgPts = UPGRADE_DEFS.reduce((acc, u) => acc + u.costs.length, 0);
  const garageFrac = (skinDone + upgPts) / (SKINS.length + maxUpgPts);

  const pct = Math.min(
    100,
    Math.round(
      (lvDone / LEVELS.length) * 40 +
        (totalCoins / (LEVELS.length * 3)) * 25 +
        (badgeDone / badgeTotal) * 20 +
        garageFrac * 15,
    ),
  );

  return {
    pct,
    lvDone,
    totalLevels: LEVELS.length,
    totalCoins,
    maxCoins: LEVELS.length * 3,
    goldMedals,
    silverMedals,
    bronzeMedals,
    badgeDone,
    badgeTotal,
    isPlatinum: pct >= 100,
  };
}
