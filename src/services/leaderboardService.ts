import {
  addDoc,
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import type { DifficultyId, SkinId } from '../config/constants';
import { getFirestoreDb, isFirebaseConfigured } from './firebase';

export interface ScoreEntry {
  id?: string;
  name: string;
  score: number;
  level: number;
  difficulty: DifficultyId;
  skin: SkinId;
  time?: string;
}

export interface GhostSample {
  t: number; // time in seconds (quantized to 0.05s)
  y: number; // player center Y
  m: number; // mode index 0..5
}

export interface DailyGhostData {
  name: string;
  score: number;
  samples: GhostSample[];
}

export function getDateStamp(): string {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
}

function getDailyLocalKey(): string {
  return `gt_logistics_25ans_top5_${getDateStamp()}`;
}

function getAllTimeLocalKey(): string {
  return 'gt_logistics_25ans_alltime_top20';
}

function getGhostLocalKey(): string {
  return `gt_logistics_25ans_ghost_${getDateStamp()}`;
}

/** Compress ghost samples into compact base string: "t,y,m;t,y,m;..." */
export function compressGhostSamples(samples: GhostSample[]): string {
  const capped = samples.slice(0, 2400);
  const parts: string[] = new Array(capped.length);
  for (let i = 0; i < capped.length; i++) {
    const s = capped[i];
    parts[i] = `${Math.round(s.t * 20)},${Math.round(s.y)},${s.m}`;
  }
  return parts.join(';');
}

export function decompressGhostSamples(raw: string): GhostSample[] {
  if (!raw || typeof raw !== 'string') return [];
  const chunks = raw.split(';');
  const out: GhostSample[] = [];
  for (let i = 0; i < chunks.length; i++) {
    const p = chunks[i].split(',');
    if (p.length < 3) continue;
    const t = Number(p[0]) / 20;
    const y = Number(p[1]);
    const m = Number(p[2]);
    if (Number.isFinite(t) && Number.isFinite(y) && Number.isFinite(m)) {
      out.push({ t, y, m });
    }
  }
  return out;
}

class LeaderboardService {
  private dailyTop5: ScoreEntry[] = [];
  private allTimeTop20: ScoreEntry[] = [];
  private dailyGhost: DailyGhostData | null = null;
  private online = false;
  private unsubs: Unsubscribe[] = [];
  private listeners = new Set<() => void>();

  constructor() {
    this.dailyTop5 = this.loadLocalDaily();
    this.allTimeTop20 = this.loadLocalAllTime();
    this.dailyGhost = this.loadLocalGhost();
  }

  public isOnline(): boolean {
    return this.online && isFirebaseConfigured;
  }

  public getDailyTop5(): ScoreEntry[] {
    return this.dailyTop5;
  }

  public getAllTimeTop20(): ScoreEntry[] {
    return this.allTimeTop20;
  }

  public getDailyGhost(): DailyGhostData | null {
    return this.dailyGhost;
  }

  public subscribe(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  private emit(): void {
    this.listeners.forEach((cb) => {
      try {
        cb();
      } catch {
        // ignore listener error
      }
    });
  }

  public startRealtimeSync(): void {
    this.stopRealtimeSync();
    const db = getFirestoreDb();
    if (!db) {
      this.online = false;
      this.emit();
      return;
    }

    const today = getDateStamp();

    try {
      // 1. Daily Top 5
      const dailyCol = collection(db, 'leaderboard_daily', today, 'scores');
      const qDaily = query(dailyCol, orderBy('score', 'desc'), limit(5));
      this.unsubs.push(
        onSnapshot(
          qDaily,
          (snap) => {
            this.online = true;
            const list: ScoreEntry[] = [];
            snap.forEach((d) => {
              const data = d.data();
              list.push({
                id: d.id,
                name: String(data.name || 'Pilote GT').slice(0, 20),
                score: Math.floor(Number(data.score) || 0),
                level: Math.max(1, Math.min(25, Math.floor(Number(data.level) || 1))),
                difficulty: (data.difficulty as DifficultyId) || 'standard',
                skin: (data.skin as SkinId) || 'classic',
              });
            });
            if (list.length > 0) {
              this.dailyTop5 = list.slice(0, 5);
              this.saveLocalDaily(this.dailyTop5);
            }
            this.emit();
          },
          () => {
            this.online = false;
            this.emit();
          },
        ),
      );

      // 2. All-Time Top 20
      const allCol = collection(db, 'leaderboard_alltime');
      const qAll = query(allCol, orderBy('score', 'desc'), limit(20));
      this.unsubs.push(
        onSnapshot(
          qAll,
          (snap) => {
            const list: ScoreEntry[] = [];
            snap.forEach((d) => {
              const data = d.data();
              list.push({
                id: d.id,
                name: String(data.name || 'Pilote GT').slice(0, 20),
                score: Math.floor(Number(data.score) || 0),
                level: Math.max(1, Math.min(25, Math.floor(Number(data.level) || 1))),
                difficulty: (data.difficulty as DifficultyId) || 'standard',
                skin: (data.skin as SkinId) || 'classic',
              });
            });
            if (list.length > 0) {
              this.allTimeTop20 = list.slice(0, 20);
              this.saveLocalAllTime(this.allTimeTop20);
            }
            this.emit();
          },
          () => {
            // fallback stays active
          },
        ),
      );

      // 3. Shared Daily #1 Ghost
      const ghostDoc = doc(db, 'ghosts', `daily_${today}`);
      this.unsubs.push(
        onSnapshot(
          ghostDoc,
          (snap) => {
            if (!snap.exists()) return;
            const data = snap.data();
            const samples = decompressGhostSamples(String(data.samples || ''));
            if (samples.length > 5) {
              this.dailyGhost = {
                name: String(data.name || 'Champion').slice(0, 20),
                score: Math.floor(Number(data.score) || 0),
                samples,
              };
              this.saveLocalGhost(this.dailyGhost);
              this.emit();
            }
          },
          () => {
            // fallback stays active
          },
        ),
      );
    } catch {
      this.online = false;
    }
  }

  public stopRealtimeSync(): void {
    this.unsubs.forEach((u) => {
      try {
        u();
      } catch {
        // ignore
      }
    });
    this.unsubs = [];
  }

  public qualifiesForDailyTop5(score: number): boolean {
    const s = Math.floor(score);
    return s >= 20 && (this.dailyTop5.length < 5 || s > this.dailyTop5[this.dailyTop5.length - 1].score);
  }

  public getProjectedRank(score: number): number {
    const s = Math.floor(score);
    let r = 1;
    for (const e of this.dailyTop5) {
      if (s <= e.score) r++;
    }
    return r;
  }

  public async submitScore(
    entry: Omit<ScoreEntry, 'id' | 'time'>,
    ghostSamples?: GhostSample[],
  ): Promise<void> {
    const cleanName = (entry.name || '').trim().replace(/\s+/g, ' ').slice(0, 20) || 'Pilote GT';
    const cleanScore = Math.max(20, Math.min(500000, Math.floor(entry.score)));
    const cleanLevel = Math.max(1, Math.min(25, Math.floor(entry.level)));

    const nowTime = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    const fullEntry: ScoreEntry = {
      name: cleanName,
      score: cleanScore,
      level: cleanLevel,
      difficulty: entry.difficulty,
      skin: entry.skin,
      time: nowTime,
    };

    // Always update local immediately for instant feedback & offline resilience
    this.dailyTop5 = [...this.dailyTop5, fullEntry]
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
    this.saveLocalDaily(this.dailyTop5);

    this.allTimeTop20 = [...this.allTimeTop20, fullEntry]
      .sort((a, b) => b.score - a.score)
      .slice(0, 20);
    this.saveLocalAllTime(this.allTimeTop20);

    const isNewDailyBest =
      !this.dailyGhost || cleanScore > this.dailyGhost.score;

    if (isNewDailyBest && ghostSamples && ghostSamples.length > 5) {
      this.dailyGhost = { name: cleanName, score: cleanScore, samples: ghostSamples.slice(0, 2400) };
      this.saveLocalGhost(this.dailyGhost);
    }

    this.emit();

    // Push to Firestore if configured
    const db = getFirestoreDb();
    if (!db) return;

    const today = getDateStamp();
    const firestoreSkin = entry.skin === 'santa_sleigh' ? 'classic' : entry.skin;
    const payload = {
      name: cleanName,
      score: cleanScore,
      level: cleanLevel,
      difficulty: entry.difficulty,
      skin: firestoreSkin,
      createdAt: serverTimestamp(),
    };

    try {
      await Promise.all([
        addDoc(collection(db, 'leaderboard_daily', today, 'scores'), payload),
        addDoc(collection(db, 'leaderboard_alltime'), payload),
      ]);

      if (isNewDailyBest && ghostSamples && ghostSamples.length > 5) {
        const compressed = compressGhostSamples(ghostSamples);
        if (compressed.length <= 58000) {
          await setDoc(doc(db, 'ghosts', `daily_${today}`), {
            name: cleanName,
            score: cleanScore,
            samples: compressed,
            updatedAt: serverTimestamp(),
          });
        }
      }
      this.online = true;
    } catch {
      // Offline or rules error — local data is already saved
      this.online = false;
    }
  }

  public clearLocalDailyTop5(): void {
    this.dailyTop5 = [];
    try {
      localStorage.removeItem(getDailyLocalKey());
    } catch {
      // ignore
    }
    this.emit();
  }

  private loadLocalDaily(): ScoreEntry[] {
    try {
      const r = localStorage.getItem(getDailyLocalKey());
      if (!r) return [];
      const arr = JSON.parse(r);
      return Array.isArray(arr) ? arr.slice(0, 5) : [];
    } catch {
      return [];
    }
  }

  private saveLocalDaily(list: ScoreEntry[]): void {
    try {
      localStorage.setItem(getDailyLocalKey(), JSON.stringify(list.slice(0, 5)));
    } catch {
      // ignore
    }
  }

  private loadLocalAllTime(): ScoreEntry[] {
    try {
      const r = localStorage.getItem(getAllTimeLocalKey());
      if (!r) return [];
      const arr = JSON.parse(r);
      return Array.isArray(arr) ? arr.slice(0, 20) : [];
    } catch {
      return [];
    }
  }

  private saveLocalAllTime(list: ScoreEntry[]): void {
    try {
      localStorage.setItem(getAllTimeLocalKey(), JSON.stringify(list.slice(0, 20)));
    } catch {
      // ignore
    }
  }

  private loadLocalGhost(): DailyGhostData | null {
    try {
      const r = localStorage.getItem(getGhostLocalKey());
      if (!r) return null;
      const g = JSON.parse(r);
      if (g && typeof g.samples === 'string') {
        return { name: g.name, score: g.score, samples: decompressGhostSamples(g.samples) };
      }
      if (g && Array.isArray(g.samples)) return g as DailyGhostData;
      return null;
    } catch {
      return null;
    }
  }

  private saveLocalGhost(ghost: DailyGhostData): void {
    try {
      localStorage.setItem(
        getGhostLocalKey(),
        JSON.stringify({
          name: ghost.name,
          score: ghost.score,
          samples: compressGhostSamples(ghost.samples),
        }),
      );
    } catch {
      // ignore
    }
  }
}

export const leaderboardService = new LeaderboardService();
