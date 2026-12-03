import {
  KM_MILESTONES,
  MISSION_DEFS,
  SKINS,
  UPGRADE_DEFS,
  type DifficultyId,
  type SkinId,
  type UpgradeId,
} from '../config/constants';
import {
  TROPHIES,
  computeCompletionStats,
  type CompletionStats,
  type LevelProgressEntry,
  type TrophyId,
} from '../config/trophies';
import { getDateStamp } from './leaderboardService';
import { loadCloudProfile, onGoogleAuthChange, saveCloudProfile, signInWithGoogle, signOutGoogle } from './firebase';

export interface PilotStats {
  attempts: number;
  distanceM: number;
  nearMisses: number;
  bossesDefeated: number;
  fevers: number;
  claimedKm: Record<string, boolean>;
}

export interface GameSettings {
  musicVol: number;
  sfxVol: number;
  soundOn: boolean;
  deterministic: boolean;
  shake: boolean;
  weather: boolean;
  showFps: boolean;
  tournament: boolean;
  autoRetry: boolean;
  tvPerfMode?: boolean;
}

export interface MissionProgress {
  progress: number;
  claimed: boolean;
}

export interface ProfileData {
  bankedTickets: number;
  pilotXp: number;
  unlockedSkins: Partial<Record<SkinId, boolean>>;
  skinId: SkinId;
  upgrades: Record<UpgradeId, number>;
  unlockedBadges: Partial<Record<TrophyId, boolean>>;
  levelProgress: Record<string, LevelProgressEntry>;
  pilotStats: PilotStats;
  lastLevelIdx: number;
  diffId: DifficultyId;
  bestBossRushSec: number;
  seasonXp?: number;
  seasonClaimed?: Record<number, boolean>;
  lastDailyGiftDate?: string;
}

interface ProfilesStore {
  active: string;
  map: Record<string, ProfileData>;
}

export interface ToastNotice {
  icon: string;
  title: string;
  desc: string;
}

const PROFILES_KEY = 'gt_logistics_25ans_profiles_v2';
const SETTINGS_KEY = 'gt_logistics_25ans_settings';

function createDefaultProfile(): ProfileData {
  return {
    bankedTickets: 0,
    pilotXp: 0,
    unlockedSkins: { classic: true },
    skinId: 'classic',
    upgrades: {
      magnet: 0,
      fever: 0,
      armor: 0,
      score: 0,
      emp_cd: 0,
      second_wind: 0,
      dash_power: 0,
      boss_slayer: 0,
      golden_touch: 0,
    },
    unlockedBadges: {},
    levelProgress: {},
    pilotStats: {
      attempts: 0,
      distanceM: 0,
      nearMisses: 0,
      bossesDefeated: 0,
      fevers: 0,
      claimedKm: {},
    },
    lastLevelIdx: 0,
    diffId: 'standard',
    bestBossRushSec: 0,
  };
}

class ProfileService {
  private store: ProfilesStore;
  private settings: GameSettings;
  private missions: Record<string, MissionProgress>;
  private toastListeners = new Set<(toast: ToastNotice) => void>();
  private googleUid: string | null = null;
  private googleEmail: string | null = null;
  private cloudSyncTimer: number | null = null;

  constructor() {
    this.store = this.loadStore();
    this.settings = this.loadSettings();
    this.missions = this.loadDailyMissions();
    onGoogleAuthChange((user) => {
      this.googleUid = user?.uid ?? null;
      this.googleEmail = user?.email ?? null;
      if (user) {
        const displayName = (user.displayName || user.email?.split('@')[0] || 'Pilote GT').slice(0, 18);
        loadCloudProfile(user.uid)
          .then((cloud) => {
            if (cloud?.profile) {
              const merged = { ...createDefaultProfile(), ...(cloud.profile as ProfileData) };
              this.store.map[displayName] = merged;
              this.store.active = displayName;
              localStorage.setItem(PROFILES_KEY, JSON.stringify(this.store));
              this.emitToast('☁️', 'Cloud synchronisé !', `Profil ${displayName} restauré depuis Google.`);
            } else {
              this.store.active = displayName;
              if (!this.store.map[displayName]) this.store.map[displayName] = this.getProfile();
              this.save();
            }
          })
          .catch(() => {});
      }
    });
  }

  public getGoogleEmail(): string | null {
    return this.googleEmail;
  }

  public async connectGoogle(): Promise<boolean> {
    try {
      const user = await signInWithGoogle();
      return Boolean(user);
    } catch {
      this.emitToast('⚠️', 'Connexion Google', 'Activez Google dans Firebase Console → Authentication.');
      return false;
    }
  }

  public async disconnectGoogle(): Promise<void> {
    await signOutGoogle();
    this.googleUid = null;
    this.googleEmail = null;
    this.emitToast('👋', 'Déconnecté', 'Vous jouez maintenant en mode local.');
  }

  public onToast(cb: (toast: ToastNotice) => void): () => void {
    this.toastListeners.add(cb);
    return () => this.toastListeners.delete(cb);
  }

  private emitToast(icon: string, title: string, desc: string): void {
    const t = { icon, title, desc };
    this.toastListeners.forEach((cb) => cb(t));
  }

  public getActiveName(): string {
    return this.store.active;
  }

  public getProfile(): ProfileData {
    if (!this.store.map[this.store.active]) {
      this.store.map[this.store.active] = createDefaultProfile();
    }
    return this.store.map[this.store.active];
  }

  public listProfiles(): Array<{ name: string; data: ProfileData }> {
    return Object.entries(this.store.map).map(([name, data]) => ({ name, data }));
  }

  public switchProfile(rawName: string): ProfileData {
    const clean = (rawName || '').trim().replace(/\s+/g, ' ').slice(0, 14) || 'Pilote GT';
    this.saveStore();
    this.store.active = clean;
    if (!this.store.map[clean]) {
      this.store.map[clean] = createDefaultProfile();
    }
    this.saveStore();
    return this.store.map[clean];
  }

  public getSettings(): GameSettings {
    return this.settings;
  }

  public updateSettings(patch: Partial<GameSettings>): GameSettings {
    this.settings = { ...this.settings, ...patch };
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      // ignore
    }
    return this.settings;
  }

  public getUpgradeLevel(id: UpgradeId): number {
    if (this.settings.tournament) return 0; // Fair Tournament Mode
    const def = UPGRADE_DEFS.find((u) => u.id === id);
    const maxLv = def ? def.costs.length : 3;
    return Math.min(maxLv, Math.max(0, Number(this.getProfile().upgrades[id]) || 0));
  }

  public isSkillPrerequisiteMet(id: UpgradeId): boolean {
    const def = UPGRADE_DEFS.find((u) => u.id === id);
    if (!def || !def.requires) return true;
    const reqLv = Number(this.getProfile().upgrades[def.requires.id]) || 0;
    return reqLv >= def.requires.minLv;
  }

  public buyUpgrade(id: UpgradeId): boolean {
    const p = this.getProfile();
    const def = UPGRADE_DEFS.find((u) => u.id === id);
    if (!def) return false;
    if (!this.isSkillPrerequisiteMet(id)) return false;
    const lv = Number(p.upgrades[id]) || 0;
    if (lv >= def.costs.length) return false;
    const cost = def.costs[lv];
    if (p.bankedTickets < cost) return false;
    p.bankedTickets -= cost;
    p.upgrades[id] = lv + 1;
    this.checkPlatinumCompletion();
    this.saveStore();
    return true;
  }

  public buyOrEquipSkin(id: SkinId): boolean {
    const p = this.getProfile();
    const sk = SKINS.find((s) => s.id === id);
    if (!sk) return false;
    if (p.unlockedSkins[id]) {
      p.skinId = id;
      this.saveStore();
      return true;
    }
    if (p.bankedTickets < sk.cost) return false;
    p.bankedTickets -= sk.cost;
    p.unlockedSkins[id] = true;
    p.skinId = id;
    this.checkPlatinumCompletion();
    this.saveStore();
    return true;
  }

  public unlockSkinFree(id: SkinId): void {
    const p = this.getProfile();
    if (!p.unlockedSkins[id]) {
      p.unlockedSkins[id] = true;
      this.saveStore();
    }
  }

  public addTickets(amount: number): void {
    if (amount <= 0) return;
    this.getProfile().bankedTickets += Math.floor(amount);
    this.saveStore();
  }

  public addXp(amount: number): void {
    if (amount <= 0) return;
    this.getProfile().pilotXp += Math.round(amount);
    this.saveStore();
  }

  public getLevelProgress(lvNum: number): LevelProgressEntry {
    const p = this.getProfile();
    const k = String(lvNum);
    if (!p.levelProgress[k]) {
      p.levelProgress[k] = { bestPct: 0, attempts: 0, coins: [false, false, false] };
    }
    return p.levelProgress[k];
  }

  public recordLevelProgress(lvNum: number, pct: number, coinsCollected?: [boolean, boolean, boolean]): void {
    const pr = this.getLevelProgress(lvNum);
    if (pct > pr.bestPct) pr.bestPct = Math.min(100, Math.round(pct));
    if (coinsCollected) {
      for (let i = 0; i < 3; i++) {
        if (coinsCollected[i]) pr.coins[i] = true;
      }
    }
    this.checkMilestoneTrophies();
    this.saveStore();
  }

  public addDistanceMeters(meters: number): void {
    if (meters <= 0) return;
    const st = this.getProfile().pilotStats;
    st.distanceM += meters;
    const km = st.distanceM / 1000;
    for (const m of KM_MILESTONES) {
      const key = String(m.km);
      if (km >= m.km && !st.claimedKm[key]) {
        st.claimedKm[key] = true;
        this.getProfile().bankedTickets += m.reward;
        this.emitToast('🛣️', `PALIER ${m.km} KM : ${m.label}`, `+${m.reward} ★ Tickets d’Or ! (${m.title})`);
      }
    }
    this.saveStore();
  }

  public unlockTrophy(id: TrophyId): boolean {
    const p = this.getProfile();
    if (p.unlockedBadges[id]) return false;
    const def = TROPHIES[id];
    if (!def) return false;
    p.unlockedBadges[id] = true;
    p.bankedTickets += def.reward;
    this.emitToast(def.icon, `TROPHÉE : ${def.title}`, `${def.desc} (+${def.reward} ★)`);
    if (id !== 'plat100') {
      this.checkPlatinumCompletion();
    }
    this.saveStore();
    return true;
  }

  public checkMilestoneTrophies(): void {
    const cs = this.getCompletionStats();
    if (cs.totalCoins >= 30) this.unlockTrophy('coins30');
    if (cs.goldMedals >= 5) this.unlockTrophy('gold5');
    this.checkPlatinumCompletion();
  }

  public checkPlatinumCompletion(): void {
    const p = this.getProfile();
    if (p.unlockedBadges.plat100) return;
    const cs = this.getCompletionStats();
    if (cs.pct >= 99 && Object.keys(TROPHIES).filter((k) => k !== 'plat100').every((k) => p.unlockedBadges[k as TrophyId])) {
      this.unlockTrophy('plat100');
    } else if (cs.pct >= 100) {
      this.unlockTrophy('plat100');
    }
  }

  public getCompletionStats(): CompletionStats {
    const p = this.getProfile();
    return computeCompletionStats(p.levelProgress, p.unlockedBadges, p.unlockedSkins, p.upgrades);
  }

  public getDailyMissions(): Record<string, MissionProgress> {
    return this.missions;
  }

  public progressMission(id: 'nearmiss' | 'fever' | 'tickets', delta = 1): void {
    const def = MISSION_DEFS.find((m) => m.id === id);
    if (!def) return;
    const cur = this.missions[id] || (this.missions[id] = { progress: 0, claimed: false });
    if (cur.claimed) return;
    cur.progress = Math.min(def.target, cur.progress + delta);
    if (cur.progress >= def.target && !cur.claimed) {
      cur.claimed = true;
      this.addTickets(def.reward);
      this.emitToast('★', `MISSION : ${def.title}`, `+${def.reward} Tickets d’Or ajoutés au Garage !`);
    }
    try {
      localStorage.setItem(`gt_logistics_25ans_missions_${getDateStamp()}`, JSON.stringify(this.missions));
    } catch {
      // ignore
    }
  }

  public isDailyMythicUsed(): boolean {
    try {
      return localStorage.getItem(`gt_logistics_25ans_mythic_${getDateStamp()}`) === '1';
    } catch {
      return false;
    }
  }

  public markDailyMythicUsed(): void {
    try {
      localStorage.setItem(`gt_logistics_25ans_mythic_${getDateStamp()}`, '1');
    } catch {
      // ignore
    }
  }

  public save(): void {
    this.saveStore();
  }

  private loadStore(): ProfilesStore {
    try {
      const r = localStorage.getItem(PROFILES_KEY);
      if (r) {
        const parsed = JSON.parse(r) as ProfilesStore;
        if (parsed && parsed.active && parsed.map) return parsed;
      }
    } catch {
      // ignore
    }
    return { active: 'Pilote GT', map: { 'Pilote GT': createDefaultProfile() } };
  }

  private saveStore(): void {
    try {
      localStorage.setItem(PROFILES_KEY, JSON.stringify(this.store));
    } catch {
      // ignore
    }
  }

  private loadSettings(): GameSettings {
    const def: GameSettings = {
      musicVol: 100,
      sfxVol: 100,
      soundOn: true,
      deterministic: true,
      shake: true,
      weather: true,
      showFps: false,
      tournament: false,
      autoRetry: false,
    };
    try {
      const r = localStorage.getItem(SETTINGS_KEY);
      return r ? { ...def, ...JSON.parse(r) } : def;
    } catch {
      return def;
    }
  }

  private loadDailyMissions(): Record<string, MissionProgress> {
    try {
      const r = localStorage.getItem(`gt_logistics_25ans_missions_${getDateStamp()}`);
      if (r) return JSON.parse(r);
    } catch {
      // ignore
    }
    const init: Record<string, MissionProgress> = {};
    MISSION_DEFS.forEach((m) => {
      init[m.id] = { progress: 0, claimed: false };
    });
    return init;
  }

  public exportSaveCode(): string {
    const payload = { n: this.store.active, p: this.getProfile() };
    return 'GT25-' + btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
  }

  public canClaimDailySeasonGift(): boolean {
    const p = this.getProfile();
    return p.lastDailyGiftDate !== getDateStamp();
  }

  public claimDailySeasonGift(): boolean {
    const p = this.getProfile();
    const today = getDateStamp();
    if (p.lastDailyGiftDate === today) return false;
    p.lastDailyGiftDate = today;
    p.seasonXp = (p.seasonXp || 0) + 250;
    p.pilotXp += 250;
    this.save();
    this.emitToast('🎁', 'Cadeau Quotidien !', '+250 EXP de Saison 1 réclamés !');
    return true;
  }

  public claimSeasonTier(tier: number, ticketReward: number, freeSkinId?: SkinId): boolean {
    const p = this.getProfile();
    const xp = p.seasonXp || 0;
    const reqs = [0, 150, 350, 600, 900, 1250, 1650, 2100, 2600, 3200, 3900, 4700, 5600, 6600, 7800, 9200];
    if (xp < (reqs[tier] ?? tier * 500)) return false;
    if (!p.seasonClaimed) p.seasonClaimed = {};
    if (p.seasonClaimed[tier]) return false;
    p.seasonClaimed[tier] = true;
    if (ticketReward > 0) p.bankedTickets += ticketReward;
    if (freeSkinId) {
      p.unlockedSkins[freeSkinId] = true;
      this.emitToast('👑', `Palier ${tier} • Skin Débloqué !`, `Skin "${freeSkinId}" offert dans votre Garage 3D !`);
    } else {
      this.emitToast('🏆', `Palier Saison ${tier} réclamé !`, `+${ticketReward} ★ Tickets ajoutés au Garage !`);
    }
    this.save();
    return true;
  }

  public importSaveCode(raw: string): boolean {
    try {
      const cleaned = raw.trim().replace(/^GT25-/, '');
      const parsed = JSON.parse(decodeURIComponent(escape(atob(cleaned)))) as { n?: string; p?: ProfileData };
      if (!parsed || !parsed.p || typeof parsed.p.bankedTickets !== 'number') return false;
      const name = (parsed.n || this.store.active || 'Pilote GT').slice(0, 18);
      this.store.map[name] = { ...createDefaultProfile(), ...parsed.p };
      this.store.active = name;
      this.save();
      this.emitToast('💾', 'Profil importé !', `Bienvenue ${name} (★ ${parsed.p.bankedTickets})`);
      return true;
    } catch {
      return false;
    }
  }
}

export const profileService = new ProfileService();
