import Phaser from 'phaser';
import { sfx } from '../audio/SoundFX';
import {
  DIFFICULTIES,
  getPilotGrade,
  KM_MILESTONES,
  LOGICAL_H,
  LOGICAL_W,
  MISSION_DEFS,
  MODE_META,
  SKINS,
  UPGRADE_DEFS,
  type DifficultyId,
  type SkinId,
  type UpgradeId,
} from '../config/constants';
import { BIOME_META, LEVELS, type BiomeId } from '../config/levels';
import { getLevelMedal, TROPHY_LIST } from '../config/trophies';
import { drawBiomeBackground } from '../rendering/biomes';
import { leaderboardService } from '../services/leaderboardService';
import { profileService } from '../services/profileService';

type MenuTab = 'play' | 'levels' | 'garage' | 'missions' | 'options' | 'help';

const SHOWCASE_KEYS = ['bg_warehouse', 'bg_transport', 'bg_cea_wafer', 'bg_defense', 'bg_aero'] as const;

export class MenuScene extends Phaser.Scene {
  private bgTile!: Phaser.GameObjects.TileSprite;
  private heroSpr!: Phaser.GameObjects.Sprite;
  private timeSec = 0;
  private lastBgIdx = 0;
  private activeTab: MenuTab = 'play';
  private unsubLb: (() => void) | null = null;

  constructor() {
    super({ key: 'MenuScene' });
  }

  public create(): void {
    this.bgTile = this.add
      .tileSprite(LOGICAL_W * 0.5, LOGICAL_H * 0.5, LOGICAL_W, LOGICAL_H, SHOWCASE_KEYS[0])
      .setDepth(0);

    // Atmospheric darken layer for crisp menu contrast
    this.add.rectangle(LOGICAL_W * 0.5, LOGICAL_H * 0.5, LOGICAL_W, LOGICAL_H, 0x050d1c, 0.44).setDepth(1);

    // Live animated HD Fenwick GT 25 showcase cruising along bottom edge
    this.heroSpr = this.add
      .sprite(160, LOGICAL_H - 42, 'spr_fenwick')
      .setScale(0.45)
      .setDepth(2);

    this.renderMenuUI();
    this.unsubLb = leaderboardService.subscribe(() => {
      if (this.activeTab === 'play') this.renderMenuUI();
    });

    this.events.once('shutdown', () => {
      this.unsubLb?.();
      const root = document.getElementById('ui-overlay');
      if (root) root.innerHTML = '';
    });
  }

  public update(_time: number, deltaMs: number): void {
    const dt = Math.min(0.05, deltaMs / 1000);
    this.timeSec += dt;
    this.bgTile.tilePositionX += 95 * dt;

    const bgIdx = Math.floor(this.timeSec / 6.5) % SHOWCASE_KEYS.length;
    if (bgIdx !== this.lastBgIdx) {
      this.lastBgIdx = bgIdx;
      this.bgTile.setTexture(SHOWCASE_KEYS[bgIdx]);
    }

    this.heroSpr.x = ((this.timeSec * 150) % (LOGICAL_W + 240)) - 120;
    this.heroSpr.y = LOGICAL_H - 42 + Math.sin(this.timeSec * 12) * 3;
  }

  private renderMenuUI(): void {
    const root = document.getElementById('ui-overlay');
    if (!root) return;

    const profile = profileService.getProfile();
    const activeName = profileService.getActiveName();
    const grade = getPilotGrade(profile.pilotXp);
    const cs = profileService.getCompletionStats();
    const settings = profileService.getSettings();

    root.innerHTML = `
      <div class="gt-menu-shell">
        <header class="gt-menu-header">
          <div class="gt-brand">
            <img src="./logo-25ans.png" alt="GT Logistics 25 Ans" class="gt-logo-badge" />
            <div>
              <h1>JEUX SCORE GT <span class="gt-tag-25">25 ANS</span></h1>
              <p>GT Logistics • Édition Phaser 3 + Firebase</p>
            </div>
          </div>
          <div class="gt-header-pills">
            <button id="btnSwitchProfile" class="gt-pill" type="button">
              ${cs.isPlatinum ? '👑 ' : '👤 '}${activeName} • Niv.${grade.lv}
            </button>
            <span class="gt-pill gold">★ ${profile.bankedTickets} Tickets</span>
            <span class="gt-pill ${leaderboardService.isOnline() ? 'online' : ''}">
              ${leaderboardService.isOnline() ? '🟢 Firebase Live' : '💾 Mode Local'}
            </span>
          </div>
        </header>

        <nav class="gt-tabs">
          <button class="gt-tab ${this.activeTab === 'play' ? 'active' : ''}" data-tab="play">▶ JOUER</button>
          <button class="gt-tab ${this.activeTab === 'levels' ? 'active' : ''}" data-tab="levels">🗺 25 NIVEAUX</button>
          <button class="gt-tab ${this.activeTab === 'garage' ? 'active' : ''}" data-tab="garage">🏎 GARAGE</button>
          <button class="gt-tab ${this.activeTab === 'missions' ? 'active' : ''}" data-tab="missions">🏆 100 % & KM (${cs.pct}%)</button>
          <button class="gt-tab ${this.activeTab === 'options' ? 'active' : ''}" data-tab="options">⚙ OPTIONS</button>
          <button class="gt-tab ${this.activeTab === 'help' ? 'active' : ''}" data-tab="help">❓ AIDE</button>
        </nav>

        <main class="gt-tab-body">
          ${this.renderTabBody(settings)}
        </main>
      </div>
    `;

    // Bind navigation
    root.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.unlock();
        sfx.playClick();
        this.activeTab = btn.dataset.tab as MenuTab;
        this.renderMenuUI();
      });
    });

    root.querySelector('#btnSwitchProfile')?.addEventListener('click', () => {
      sfx.unlock();
      sfx.playClick();
      this.openProfileSwitcher();
    });

    this.bindTabActions(root);
  }

  private renderTabBody(settings: ReturnType<typeof profileService.getSettings>): string {
    const profile = profileService.getProfile();
    const cs = profileService.getCompletionStats();

    if (this.activeTab === 'play') {
      const top5 = leaderboardService.getDailyTop5();
      const allTime = leaderboardService.getAllTimeTop20().slice(0, 5);
      const curLv = LEVELS[profile.lastLevelIdx] || LEVELS[0];

      return `
        <div class="gt-play-layout">
          <section class="gt-panel">
            <h3>DIFFICULTÉ</h3>
            <div class="gt-diff-row">
              ${(Object.keys(DIFFICULTIES) as DifficultyId[])
                .map((id) => {
                  const d = DIFFICULTIES[id];
                  return `<button class="gt-diff-btn ${profile.diffId === id ? 'active' : ''}" data-diff="${id}">
                    <strong>${d.label}</strong>
                    <span>${d.shortTag}</span>
                  </button>`;
                })
                .join('')}
            </div>

            <div class="gt-cta-grid">
              <button id="btnPlayCampaign" class="gt-btn primary xl">▶ CAMPAGNE (NIV.${curLv.num})</button>
              <button id="btnPlayDuel" class="gt-btn duel xl">🎮 DUEL 2P (J1 vs J2)</button>
              <button id="btnPlayEndless" class="gt-btn">∞ MODE INFINI</button>
              <button id="btnPlayPractice" class="gt-btn">🚩 PRACTICE (CHECKPOINT C)</button>
              <button id="btnPlayBossRush" class="gt-btn gold">⚔ BOSS RUSH ${profile.bestBossRushSec > 0 ? `(${profile.bestBossRushSec.toFixed(1)}s)` : ''}</button>
              <button id="btnPlayDemo" class="gt-btn">📺 DÉMO TV (IA)</button>
            </div>
            ${settings.tournament ? '<div class="gt-tourney-banner">🏆 MODE TOURNOI ÉQUITABLE ACTIF (Upgrades neutralisés)</div>' : ''}
          </section>

          <section class="gt-panel">
            <h3>🏆 TOP 5 DU JOUR ${leaderboardService.isOnline() ? '(LIVE)' : '(LOCAL)'}</h3>
            <div class="gt-lb-list">
              ${
                top5.length === 0
                  ? '<p class="gt-muted">Aucun record aujourd’hui — soyez le #1 !</p>'
                  : top5
                      .map(
                        (e, i) => `
                  <div class="gt-lb-row">
                    <span>#${i + 1} ${e.name}</span>
                    <strong>${e.score.toLocaleString('fr-FR')} PTS</strong>
                  </div>`,
                      )
                      .join('')
              }
            </div>
            <h3 style="margin-top:12px;">🌟 TOP GÉNÉRAL</h3>
            <div class="gt-lb-list compact">
              ${
                allTime.length === 0
                  ? '<p class="gt-muted">En attente de scores historiques...</p>'
                  : allTime
                      .map(
                        (e, i) => `
                  <div class="gt-lb-row">
                    <span>#${i + 1} ${e.name} (Niv.${e.level})</span>
                    <strong>${e.score.toLocaleString('fr-FR')}</strong>
                  </div>`,
                      )
                      .join('')
              }
            </div>
          </section>
        </div>
      `;
    }

    if (this.activeTab === 'levels') {
      return `
        <div class="gt-levels-grid">
          ${LEVELS.map((lv, idx) => {
            const pr = profileService.getLevelProgress(lv.num);
            const medal = getLevelMedal(pr);
            const medalIcon = medal === 'gold' ? '🥇' : medal === 'silver' ? '🥈' : medal === 'bronze' ? '🥉' : '';
            const coins = pr.coins.map((c) => (c ? '★' : '☆')).join('');
            const bm = BIOME_META[lv.biome];
            const mm = MODE_META[lv.mode];
            return `
              <button class="gt-level-card ${lv.isGrail ? 'grail' : ''}" data-lv-idx="${idx}" style="border-left:4px solid ${bm.accent}">
                <div class="gt-lv-top">
                  <strong>NIV.${lv.num} ${medalIcon}</strong>
                  <span>${mm.icon} ${pr.bestPct}%</span>
                </div>
                <div class="gt-lv-name">${lv.name}</div>
                <div class="gt-lv-bot">
                  <span>${bm.label}</span>
                  <span class="gt-coins">${coins}</span>
                </div>
              </button>
            `;
          }).join('')}
        </div>
      `;
    }

    if (this.activeTab === 'garage') {
      return `
        <div class="gt-garage-wrap">
          <h3>🎨 LIVRÉES & SKINS (★ ${profile.bankedTickets} en coffre)</h3>
          <div class="gt-skin-grid">
            ${SKINS.map((sk) => {
              const owned = Boolean(profile.unlockedSkins[sk.id]);
              const eq = profile.skinId === sk.id;
              const canBuy = profile.bankedTickets >= sk.cost;
              return `
                <div class="gt-skin-card ${eq ? 'equipped' : ''}">
                  <div class="gt-swatch" style="background:${sk.swatch};color:${sk.text}">GT 25</div>
                  <strong>${sk.name}</strong>
                  <small>${sk.desc}</small>
                  <button class="gt-btn ${eq ? 'primary' : ''}" data-skin="${sk.id}" ${!owned && !canBuy ? 'disabled' : ''}>
                    ${eq ? '✓ ÉQUIPÉ' : owned ? 'ÉQUIPER' : `★ DÉBLOQUER (${sk.cost})`}
                  </button>
                </div>
              `;
            }).join('')}
          </div>

          <h3 style="margin-top:14px;">🔧 AMÉLIORATIONS PERMANENTES</h3>
          <div class="gt-upg-grid">
            ${UPGRADE_DEFS.map((u) => {
              const lv = profile.upgrades[u.id] || 0;
              const nextCost = lv < 3 ? u.costs[lv] : 0;
              const canBuy = lv < 3 && profile.bankedTickets >= nextCost;
              return `
                <div class="gt-upg-card">
                  <strong>${u.icon} ${u.name} (Niv.${lv}/3)</strong>
                  <small>${u.desc}</small>
                  <button class="gt-btn" data-upg="${u.id}" ${lv >= 3 || !canBuy ? 'disabled' : ''}>
                    ${lv >= 3 ? '✓ MAX' : `AMÉLIORER (★ ${nextCost})`}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    if (this.activeTab === 'missions') {
      const missions = profileService.getDailyMissions();
      const km = (profile.pilotStats.distanceM || 0) / 1000;
      return `
        <div class="gt-missions-wrap">
          <div class="gt-panel">
            <h3>${cs.isPlatinum ? '👑 PLATINE 100 % !' : `🏆 CHASSE AU 100 % PLATINE : ${cs.pct} %`}</h3>
            <div class="gt-progress-bar"><div style="width:${cs.pct}%"></div></div>
            <p class="gt-sub">
              Niveaux : ${cs.lvDone}/${cs.totalLevels} • Pièces Secrètes : ${cs.totalCoins}/${cs.maxCoins} • Médailles Or : 🥇 ${cs.goldMedals} • Trophées : ${cs.badgeDone}/${cs.badgeTotal}
            </p>
          </div>

          <div class="gt-panel">
            <h3>🛣️ ODOMÈTRE & CARNET DE ROUTE GT — ${km.toFixed(2)} KM</h3>
            <div class="gt-km-row">
              ${KM_MILESTONES.map((m) => {
                const done = km >= m.km;
                return `<div class="gt-km-chip ${done ? 'done' : ''}">
                  <strong>${m.km} km</strong>
                  <span>${m.label}</span>
                  <small>+${m.reward} ★</small>
                </div>`;
              }).join('')}
            </div>
          </div>

          <div class="gt-panel">
            <h3>📅 MISSIONS DU JOUR</h3>
            <div class="gt-km-row">
              ${MISSION_DEFS.map((m) => {
                const cur = missions[m.id] || { progress: 0, claimed: false };
                return `<div class="gt-km-chip ${cur.claimed ? 'done' : ''}">
                  <strong>${m.title}</strong>
                  <span>${cur.progress}/${m.target}</span>
                  <small>+${m.reward} ★</small>
                </div>`;
              }).join('')}
            </div>
          </div>

          <div class="gt-panel">
            <h3>🏅 LES 12 TROPHÉES</h3>
            <div class="gt-trophy-grid">
              ${TROPHY_LIST.map((t) => {
                const unlocked = Boolean(profile.unlockedBadges[t.id]);
                return `<div class="gt-trophy-card ${unlocked ? 'unlocked' : ''}">
                  <span>${t.icon}</span>
                  <div>
                    <strong>${t.title}</strong>
                    <small>${t.desc} (+${t.reward} ★)</small>
                  </div>
                </div>`;
              }).join('')}
            </div>
          </div>
        </div>
      `;
    }

    if (this.activeTab === 'options') {
      return `
        <div class="gt-panel gt-options-grid">
          <label class="gt-opt-row">
            <span>🔊 Audio global</span>
            <button class="gt-btn ${settings.soundOn ? 'primary' : ''}" data-opt="soundOn">${settings.soundOn ? 'ON' : 'OFF'}</button>
          </label>
          <label class="gt-opt-row">
            <span>🎵 Volume Musique (${settings.musicVol}%)</span>
            <input type="range" min="0" max="100" value="${settings.musicVol}" id="rngMusic" />
          </label>
          <label class="gt-opt-row">
            <span>⚡ Volume SFX (${settings.sfxVol}%)</span>
            <input type="range" min="0" max="100" value="${settings.sfxVol}" id="rngSfx" />
          </label>
          <label class="gt-opt-row">
            <span>🎲 Niveaux déterministes (Seed fixe)</span>
            <button class="gt-btn ${settings.deterministic ? 'primary' : ''}" data-opt="deterministic">${settings.deterministic ? 'FIXE' : 'ALÉATOIRE'}</button>
          </label>
          <label class="gt-opt-row">
            <span>🏆 Mode Tournoi Équitable (TV)</span>
            <button class="gt-btn ${settings.tournament ? 'primary' : ''}" data-opt="tournament">${settings.tournament ? 'ACTIF' : 'OFF'}</button>
          </label>
          <label class="gt-opt-row">
            <span>⚡ Auto-Retry instantané (0,6s)</span>
            <button class="gt-btn ${settings.autoRetry ? 'primary' : ''}" data-opt="autoRetry">${settings.autoRetry ? 'ON' : 'OFF'}</button>
          </label>
          <label class="gt-opt-row">
            <span>📳 Tremblements Caméra</span>
            <button class="gt-btn ${settings.shake ? 'primary' : ''}" data-opt="shake">${settings.shake ? 'ON' : 'OFF'}</button>
          </label>
          <label class="gt-opt-row">
            <span>🌧 Météo Dynamique</span>
            <button class="gt-btn ${settings.weather ? 'primary' : ''}" data-opt="weather">${settings.weather ? 'ON' : 'OFF'}</button>
          </label>
          <label class="gt-opt-row">
            <span>📊 Compteur FPS</span>
            <button class="gt-btn ${settings.showFps ? 'primary' : ''}" data-opt="showFps">${settings.showFps ? 'ON' : 'OFF'}</button>
          </label>
        </div>
      `;
    }

    // Help tab
    return `
      <div class="gt-panel gt-help">
        <h3>🎮 COMMANDES MULTI-SUPPORTS</h3>
        <ul>
          <li><strong>Solo Clavier / Souris</strong> : <code>Espace</code>, <code>W</code>, <code>↑</code> ou Clic gauche • <code>C</code> Checkpoint (Practice) • <code>R</code> Rejouer • <code>P</code>/<code>Échap</code> Pause</li>
          <li><strong>Duel 2 Joueurs Local</strong> : <strong>J1</strong> = <code>Espace</code> / <code>W</code> / Manette 1 / Tactile Droit • <strong>J2</strong> = <code>↑</code> / <code>Entrée</code> / Manette 2 / Tactile Gauche</li>
          <li><strong>Double Manette Xbox / PS5</strong> : Bouton A/Croix ou Gâchette RT/R2 (+ vibrations haptiques)</li>
        </ul>
        <h3 style="margin-top:12px;">🚀 LES 6 MODES DE PILOTAGE</h3>
        <ul>
          ${Object.values(MODE_META)
            .map((m) => `<li><strong>${m.icon} ${m.label}</strong> — ${m.hint}</li>`)
            .join('')}
        </ul>
      </div>
    `;
  }

  private bindTabActions(root: HTMLElement): void {
    // Difficulty
    root.querySelectorAll<HTMLButtonElement>('[data-diff]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.unlock();
        sfx.playClick();
        profileService.getProfile().diffId = b.dataset.diff as DifficultyId;
        profileService.save();
        this.renderMenuUI();
      });
    });

    // Launch buttons
    root.querySelector('#btnPlayCampaign')?.addEventListener('click', () => {
      sfx.unlock();
      this.scene.start('GameScene', { levelIdx: profileService.getProfile().lastLevelIdx });
    });
    root.querySelector('#btnPlayDuel')?.addEventListener('click', () => {
      sfx.unlock();
      this.scene.start('GameScene', { levelIdx: 0, isDuel: true });
    });
    root.querySelector('#btnPlayEndless')?.addEventListener('click', () => {
      sfx.unlock();
      this.scene.start('GameScene', { levelIdx: 0, isEndless: true });
    });
    root.querySelector('#btnPlayPractice')?.addEventListener('click', () => {
      sfx.unlock();
      this.scene.start('GameScene', { levelIdx: profileService.getProfile().lastLevelIdx, isPractice: true });
    });
    root.querySelector('#btnPlayBossRush')?.addEventListener('click', () => {
      sfx.unlock();
      this.scene.start('GameScene', { isBossRush: true });
    });
    root.querySelector('#btnPlayDemo')?.addEventListener('click', () => {
      sfx.unlock();
      this.scene.start('GameScene', { levelIdx: 0, isDemo: true });
    });

    // Level cards
    root.querySelectorAll<HTMLButtonElement>('[data-lv-idx]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.unlock();
        this.scene.start('GameScene', { levelIdx: Number(b.dataset.lvIdx || 0) });
      });
    });

    // Skins
    root.querySelectorAll<HTMLButtonElement>('[data-skin]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.unlock();
        if (profileService.buyOrEquipSkin(b.dataset.skin as SkinId)) {
          sfx.playNewRecord();
          this.renderMenuUI();
        }
      });
    });

    // Upgrades
    root.querySelectorAll<HTMLButtonElement>('[data-upg]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.unlock();
        if (profileService.buyUpgrade(b.dataset.upg as UpgradeId)) {
          sfx.playNewRecord();
          this.renderMenuUI();
        }
      });
    });

    // Options toggles
    root.querySelectorAll<HTMLButtonElement>('[data-opt]').forEach((b) => {
      b.addEventListener('click', () => {
        const key = b.dataset.opt as keyof ReturnType<typeof profileService.getSettings>;
        const cur = profileService.getSettings();
        profileService.updateSettings({ [key]: !cur[key] });
        sfx.playClick();
        this.renderMenuUI();
      });
    });

    root.querySelector<HTMLInputElement>('#rngMusic')?.addEventListener('input', (e) => {
      const val = Number((e.target as HTMLInputElement).value);
      profileService.updateSettings({ musicVol: val });
    });
    root.querySelector<HTMLInputElement>('#rngSfx')?.addEventListener('input', (e) => {
      const val = Number((e.target as HTMLInputElement).value);
      profileService.updateSettings({ sfxVol: val });
    });
  }

  private openProfileSwitcher(): void {
    const root = document.getElementById('ui-overlay');
    if (!root) return;
    const profiles = profileService.listProfiles();
    const active = profileService.getActiveName();

    const modal = document.createElement('div');
    modal.className = 'gt-modal-backdrop';
    modal.innerHTML = `
      <div class="gt-modal">
        <h2>👤 PROFILS PILOTES TV</h2>
        <div class="gt-profile-chips">
          ${profiles
            .map(
              (p) => `
            <button class="gt-btn ${p.name === active ? 'primary' : ''}" data-prof="${p.name.replace(/"/g, '&quot;')}">
              ${p.name === active ? '✓ ' : ''}${p.name} (★${p.data.bankedTickets})
            </button>`,
            )
            .join('')}
        </div>
        <form id="newProfForm" class="gt-input-row" style="margin-top:12px;">
          <input id="newProfInput" type="text" maxlength="14" placeholder="Nouveau pilote (prénom)..." />
          <button type="submit" class="gt-btn primary">+ CRÉER</button>
        </form>
        <div class="gt-btn-row"><button id="btnCloseProf" class="gt-btn">FERMER</button></div>
      </div>
    `;
    root.appendChild(modal);

    modal.querySelectorAll<HTMLButtonElement>('[data-prof]').forEach((b) => {
      b.addEventListener('click', () => {
        profileService.switchProfile(b.dataset.prof!);
        sfx.playClick();
        this.renderMenuUI();
      });
    });

    modal.querySelector('#newProfForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = modal.querySelector<HTMLInputElement>('#newProfInput');
      if (inp && inp.value.trim()) {
        profileService.switchProfile(inp.value.trim());
        sfx.playNewRecord();
        this.renderMenuUI();
      }
    });

    modal.querySelector('#btnCloseProf')?.addEventListener('click', () => modal.remove());
  }
}
