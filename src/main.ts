import './style.css';
import { audio } from './game/audio';
import { GameEngine, type HudSnapshot } from './game/engine';
import { HERO_DEFS, HERO_ORDER } from './game/heroes';
import { ACHIEVEMENT_DEFS, progress, type AchievementDef } from './game/progress';
import { loadSprites, type SpriteBank } from './game/sprites';
import type { EnemyKind, HeroId, PassiveId, UpgradeOption, WeaponId } from './game/types';
import {
  EVOLUTION_RECIPES,
  EXCLUSIVE_WEAPON_IDS,
  PASSIVE_DEFS,
  SHARED_WEAPON_IDS,
  WEAPON_DEFS,
} from './game/weapons';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const hudEl = document.getElementById('hud')!;
const xpBarFill = document.getElementById('xp-bar-fill')!;
const levelBadge = document.getElementById('level-badge')!;
const timerDisplay = document.getElementById('timer-display')!;
const waveLabel = document.getElementById('wave-label')!;
const killCountEl = document.getElementById('kill-count')!;
const weaponSlotsEl = document.getElementById('weapon-slots')!;
const passiveSlotsEl = document.getElementById('passive-slots')!;
const bossBarEl = document.getElementById('boss-bar')!;
const bossNameEl = document.getElementById('boss-name')!;
const bossHpFillEl = document.getElementById('boss-hp-fill')!;

const titleScreen = document.getElementById('title-screen')!;
const heroGridEl = document.getElementById('hero-grid')!;
const levelupScreen = document.getElementById('levelup-screen')!;
const upgradeCardsEl = document.getElementById('upgrade-cards')!;
const pauseScreen = document.getElementById('pause-screen')!;
const gameoverScreen = document.getElementById('gameover-screen')!;
const gameoverTitle = document.getElementById('gameover-title')!;
const gameoverSubtitle = document.getElementById('gameover-subtitle')!;
const finalTimeEl = document.getElementById('final-time')!;
const finalKillsEl = document.getElementById('final-kills')!;
const finalLevelEl = document.getElementById('final-level')!;
const finalBestEl = document.getElementById('final-best')!;
const bestRecordEl = document.getElementById('best-record')!;

const codexScreen = document.getElementById('codex-screen')!;
const codexTabsEl = document.getElementById('codex-tabs')!;
const codexSummaryEl = document.getElementById('codex-summary')!;
const codexListEl = document.getElementById('codex-list')!;
const openCodexBtn = document.getElementById('open-codex-btn')!;
const closeCodexBtn = document.getElementById('close-codex-btn')!;

const achScreen = document.getElementById('achievements-screen')!;
const achSummaryEl = document.getElementById('ach-summary')!;
const achListEl = document.getElementById('ach-list')!;
const openAchBtn = document.getElementById('open-ach-btn')!;
const closeAchBtn = document.getElementById('close-ach-btn')!;

const achToastEl = document.getElementById('achievement-toast')!;
const toastIconEl = document.getElementById('toast-icon')!;
const toastTitleEl = document.getElementById('toast-title')!;

const startBtn = document.getElementById('start-btn')!;
const resumeBtn = document.getElementById('resume-btn')!;
const restartFromPauseBtn = document.getElementById('restart-from-pause-btn')!;
const titleFromPauseBtn = document.getElementById('title-from-pause-btn')!;
const retryBtn = document.getElementById('retry-btn')!;
const titleFromGameoverBtn = document.getElementById('title-from-gameover-btn')!;
const muteBtn = document.getElementById('mute-btn')!;
const pauseBtn = document.getElementById('pause-btn')!;

const ENEMY_INFO: Record<EnemyKind, { name: string; desc: string }> = {
  bat: { name: '크림슨 임프', desc: '빠른 속도로 무리 지어 돌진하는 하급 악마.' },
  skeleton: { name: '던전 스켈레톤', desc: '어둠 속에서 되살아난 끈질긴 해골 전사.' },
  ghoul: { name: '가면 오크 약탈자', desc: '높은 체력과 빠른 발로 압박하는 중급 몬스터.' },
  knight: { name: '호른 데몬 전사', desc: '단단한 체력과 강력한 공격력을 지닌 정예 악마.' },
  reaper: { name: '블러드 리퍼 (보스)', desc: '주기적으로 강림하는 거대 보스. 처치 시 보물상자를 드랍.' },
};

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

let toastTimer = 0;
function showAchievementToast(ach: AchievementDef): void {
  toastIconEl.textContent = ach.icon;
  toastTitleEl.textContent = ach.title;
  achToastEl.classList.remove('hidden');
  audio.playChest();
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    achToastEl.classList.add('hidden');
  }, 3400);
}

progress.setOnAchievementUnlock(showAchievementToast);

async function bootstrap(): Promise<void> {
  const sprites: SpriteBank = await loadSprites();
  let currentCodexTab = 'shared';

  function iconImg(id: WeaponId | PassiveId | 'heal_gold'): string {
    return `<img class="pixel-icon" src="${sprites.icons[id]}" alt="" />`;
  }

  function refreshTitleMeta(): void {
    const d = progress.data;
    const totalCodex =
      SHARED_WEAPON_IDS.length +
      EXCLUSIVE_WEAPON_IDS.length +
      EVOLUTION_RECIPES.length +
      Object.keys(PASSIVE_DEFS).length +
      Object.keys(ENEMY_INFO).length;
    const seenCodex =
      d.seenWeapons.length + d.seenEvolutions.length + d.seenPassives.length + d.seenEnemies.length;
    openCodexBtn.textContent = `📖 도감 (${seenCodex}/${totalCodex})`;
    openAchBtn.textContent = `🏆 업적 (${d.unlockedAchievements.length}/${ACHIEVEMENT_DEFS.length})`;
    bestRecordEl.textContent =
      d.bestTime > 0
        ? `🏆 최고 생존: ${formatTime(d.bestTime)} · 누적 처치: ${d.totalKills.toLocaleString()}마리`
        : '';
  }

  function renderCodex(): void {
    const d = progress.data;
    codexListEl.innerHTML = '';

    if (currentCodexTab === 'shared' || currentCodexTab === 'exclusive') {
      const ids = currentCodexTab === 'shared' ? SHARED_WEAPON_IDS : EXCLUSIVE_WEAPON_IDS;
      const seenCount = ids.filter((id) => d.seenWeapons.includes(id)).length;
      codexSummaryEl.textContent = `수집률: ${seenCount} / ${ids.length}`;

      ids.forEach((id) => {
        const def = WEAPON_DEFS[id];
        const unlocked = d.seenWeapons.includes(id);
        const heroBadge = def.exclusiveFor ? `[${HERO_DEFS[def.exclusiveFor].name} 전용]` : '[공용]';
        const el = document.createElement('div');
        el.className = `codex-item${unlocked ? '' : ' locked'}`;
        el.innerHTML = `
          <div class="codex-icon"><img src="${sprites.icons[id]}" alt="" /></div>
          <div>
            <div class="codex-name">${unlocked ? def.name : '???'}</div>
            <div class="codex-meta">${heroBadge}</div>
            <div class="codex-desc">${def.summary}</div>
          </div>
        `;
        codexListEl.appendChild(el);
      });
    } else if (currentCodexTab === 'evolutions') {
      codexSummaryEl.textContent = `해금된 초월 무기: ${d.seenEvolutions.length} / ${EVOLUTION_RECIPES.length}`;
      EVOLUTION_RECIPES.forEach((rec) => {
        const unlocked = d.seenEvolutions.includes(rec.baseWeapon);
        const baseDef = WEAPON_DEFS[rec.baseWeapon];
        const passDef = PASSIVE_DEFS[rec.passive];
        const el = document.createElement('div');
        el.className = `codex-item evo${unlocked ? '' : ' locked'}`;
        el.innerHTML = `
          <div class="codex-icon"><img src="${sprites.icons[rec.baseWeapon]}" alt="" /></div>
          <div>
            <div class="codex-name">★ ${rec.evolvedName}</div>
            <div class="codex-meta">${baseDef.name} Lv.5 + ${passDef.name}</div>
            <div class="codex-desc">${rec.evolvedDesc}</div>
          </div>
        `;
        codexListEl.appendChild(el);
      });
    } else if (currentCodexTab === 'passives') {
      const ids = Object.keys(PASSIVE_DEFS) as PassiveId[];
      codexSummaryEl.textContent = `수집률: ${d.seenPassives.length} / ${ids.length}`;
      ids.forEach((id) => {
        const def = PASSIVE_DEFS[id];
        const unlocked = d.seenPassives.includes(id);
        const el = document.createElement('div');
        el.className = `codex-item${unlocked ? '' : ' locked'}`;
        el.innerHTML = `
          <div class="codex-icon"><img src="${sprites.icons[id]}" alt="" /></div>
          <div>
            <div class="codex-name">${def.name}</div>
            <div class="codex-meta">최대 Lv.${def.maxLevel}</div>
            <div class="codex-desc">${def.description}</div>
          </div>
        `;
        codexListEl.appendChild(el);
      });
    } else if (currentCodexTab === 'enemies') {
      const kinds = Object.keys(ENEMY_INFO) as EnemyKind[];
      codexSummaryEl.textContent = `조우한 몬스터: ${d.seenEnemies.length} / ${kinds.length}`;
      kinds.forEach((kind) => {
        const info = ENEMY_INFO[kind];
        const unlocked = d.seenEnemies.includes(kind);
        const el = document.createElement('div');
        el.className = `codex-item${unlocked ? '' : ' locked'}`;
        el.innerHTML = `
          <div class="codex-icon"><img src="${sprites.enemyPortraits[kind]}" alt="" /></div>
          <div>
            <div class="codex-name">${unlocked ? info.name : '???'}</div>
            <div class="codex-desc">${info.desc}</div>
          </div>
        `;
        codexListEl.appendChild(el);
      });
    }
  }

  function renderAchievements(): void {
    const d = progress.data;
    achSummaryEl.textContent = `달성: ${d.unlockedAchievements.length} / ${ACHIEVEMENT_DEFS.length} · 누적 처치 ${d.totalKills.toLocaleString()} · 보스 처치 ${d.bossKills}`;
    achListEl.innerHTML = '';
    ACHIEVEMENT_DEFS.forEach((ach) => {
      const unlocked = d.unlockedAchievements.includes(ach.id);
      const el = document.createElement('div');
      el.className = `ach-item ${unlocked ? 'unlocked' : 'locked'}`;
      el.innerHTML = `
        <div class="ach-icon">${unlocked ? ach.icon : '🔒'}</div>
        <div>
          <div class="ach-title">${ach.title}${unlocked ? ' ✓' : ''}</div>
          <div class="ach-desc">${ach.desc}</div>
        </div>
      `;
      achListEl.appendChild(el);
    });
  }

  function renderInventory(snap: HudSnapshot): void {
    weaponSlotsEl.innerHTML = '';
    (Object.entries(snap.weapons) as [WeaponId, number][]).forEach(([id, lv]) => {
      const def = WEAPON_DEFS[id];
      const isEvo = Boolean(snap.evolved[id]);
      const slot = document.createElement('div');
      slot.className = `inv-slot${isEvo ? ' evolved' : ''}`;
      slot.title = isEvo ? `★ ${def.name} (초월 진화)` : `${def.name} Lv.${lv}`;
      slot.innerHTML = `${iconImg(id)}<span class="slot-lv">${isEvo ? '★' : lv}</span>`;
      weaponSlotsEl.appendChild(slot);
    });

    passiveSlotsEl.innerHTML = '';
    (Object.entries(snap.passives) as [PassiveId, number][]).forEach(([id, lv]) => {
      const def = PASSIVE_DEFS[id];
      const slot = document.createElement('div');
      slot.className = 'inv-slot passive';
      slot.title = `${def.name} Lv.${lv}`;
      slot.innerHTML = `${iconImg(id)}<span class="slot-lv">${lv}</span>`;
      passiveSlotsEl.appendChild(slot);
    });
  }

  function renderUpgradeCards(options: UpgradeOption[]): void {
    upgradeCardsEl.innerHTML = '';
    options.forEach((opt, idx) => {
      const card = document.createElement('button');
      const isEvo = opt.category === 'evolution';
      card.className = `upgrade-card${isEvo ? ' evo-card' : ''}`;
      const isNew = opt.currentLevel === 0 && opt.category !== 'consumable';
      let tagClass = 'card-tag';
      let tagText = `LV ${opt.currentLevel} → ${opt.nextLevel}`;

      if (isEvo) {
        tagClass = 'card-tag evo';
        tagText = '★ 초월 진화';
      } else if (opt.category === 'passive') {
        tagClass = 'card-tag passive';
        tagText = isNew ? 'NEW 성유물' : `LV ${opt.currentLevel} → ${opt.nextLevel}`;
      } else if (opt.category === 'consumable') {
        tagText = '회복';
      } else if (opt.exclusiveFor) {
        tagClass = 'card-tag exclusive';
        tagText = isNew ? '전용 NEW!' : `전용 LV ${opt.currentLevel}→${opt.nextLevel}`;
      } else if (isNew) {
        tagClass = 'card-tag new';
        tagText = 'NEW!';
      }

      const synergyHtml =
        opt.pairedPassive && !isEvo
          ? `<div class="card-synergy">✨ 조합 진화: + ${PASSIVE_DEFS[opt.pairedPassive].name}</div>`
          : '';

      card.innerHTML = `
        <span class="card-hotkey">[${idx + 1}]</span>
        <div class="card-top">
          <div class="card-icon">${iconImg(opt.id)}</div>
          <div>
            <div class="card-title">${opt.name}</div>
            <span class="${tagClass}">${tagText}</span>
          </div>
        </div>
        <div class="card-desc">${opt.description}</div>
        ${synergyHtml}
      `;
      card.addEventListener('click', () => {
        levelupScreen.classList.add('hidden');
        engine.chooseUpgrade(idx);
      });
      upgradeCardsEl.appendChild(card);
    });
  }

  const engine = new GameEngine(canvas, sprites, {
    onHudUpdate(snap) {
      const pct = Math.min(100, (snap.xp / snap.xpToNext) * 100);
      xpBarFill.style.width = `${pct}%`;
      levelBadge.textContent = `LV ${snap.level}`;
      timerDisplay.textContent = formatTime(snap.elapsed);
      waveLabel.textContent = `WAVE ${snap.wave}`;
      killCountEl.textContent = String(snap.kills);

      renderInventory(snap);

      if (snap.boss) {
        bossBarEl.classList.remove('hidden');
        bossNameEl.textContent = snap.boss.name;
        bossHpFillEl.style.width = `${Math.max(0, (snap.boss.hp / snap.boss.maxHp) * 100)}%`;
      } else {
        bossBarEl.classList.add('hidden');
      }

      if (snap.state === 'paused') {
        pauseScreen.classList.remove('hidden');
      } else {
        pauseScreen.classList.add('hidden');
      }
    },
    onLevelUp(options) {
      renderUpgradeCards(options);
      levelupScreen.classList.remove('hidden');
    },
    onGameEnd(victory, elapsed, kills, level) {
      gameoverTitle.textContent = victory ? 'DAWN SURVIVED!' : 'YOU DIED';
      gameoverTitle.style.color = victory ? '#fde047' : '#f87171';
      gameoverSubtitle.textContent = victory
        ? '새벽이 밝았습니다. 어둠의 군세를 버텨냈습니다!'
        : '어둠이 당신을 집어삼켰습니다.';
      finalTimeEl.textContent = formatTime(elapsed);
      finalKillsEl.textContent = String(kills);
      finalLevelEl.textContent = String(level);
      finalBestEl.textContent = formatTime(progress.data.bestTime);
      levelupScreen.classList.add('hidden');
      pauseScreen.classList.add('hidden');
      gameoverScreen.classList.remove('hidden');
    },
  });

  function renderHeroGrid(): void {
    heroGridEl.innerHTML = '';
    HERO_ORDER.forEach((heroId: HeroId) => {
      const def = HERO_DEFS[heroId];
      const wDef = WEAPON_DEFS[def.startWeapon];
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `hero-card${engine.selectedHero === heroId ? ' selected' : ''}`;
      card.innerHTML = `
        <div class="hero-portrait"><img src="${sprites.heroes[heroId].portrait}" alt="${def.name}" /></div>
        <div class="hero-name">${def.name}</div>
        <div class="hero-role">${def.role}</div>
        <div class="hero-weapon"><img src="${sprites.icons[def.startWeapon]}" alt="" />${wDef.name}</div>
        <div class="hero-trait">${def.trait}</div>
      `;
      card.addEventListener('click', () => {
        engine.setHero(heroId);
        renderHeroGrid();
      });
      heroGridEl.appendChild(card);
    });
  }

  function showTitleScreen(): void {
    hudEl.classList.add('hidden');
    gameoverScreen.classList.add('hidden');
    pauseScreen.classList.add('hidden');
    levelupScreen.classList.add('hidden');
    codexScreen.classList.add('hidden');
    achScreen.classList.add('hidden');
    titleScreen.classList.remove('hidden');
    refreshTitleMeta();
    engine.returnToTitle();
    renderHeroGrid();
  }

  function startGame(): void {
    titleScreen.classList.add('hidden');
    gameoverScreen.classList.add('hidden');
    pauseScreen.classList.add('hidden');
    levelupScreen.classList.add('hidden');
    codexScreen.classList.add('hidden');
    achScreen.classList.add('hidden');
    hudEl.classList.remove('hidden');
    engine.startNewGame();
  }

  openCodexBtn.addEventListener('click', () => {
    renderCodex();
    codexScreen.classList.remove('hidden');
  });
  closeCodexBtn.addEventListener('click', () => codexScreen.classList.add('hidden'));

  codexTabsEl.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      codexTabsEl.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      currentCodexTab = (btn as HTMLElement).dataset.tab || 'shared';
      renderCodex();
    });
  });

  openAchBtn.addEventListener('click', () => {
    renderAchievements();
    achScreen.classList.remove('hidden');
  });
  closeAchBtn.addEventListener('click', () => achScreen.classList.add('hidden'));

  startBtn.addEventListener('click', startGame);
  retryBtn.addEventListener('click', startGame);
  restartFromPauseBtn.addEventListener('click', startGame);
  titleFromPauseBtn.addEventListener('click', showTitleScreen);
  titleFromGameoverBtn.addEventListener('click', showTitleScreen);
  resumeBtn.addEventListener('click', () => engine.togglePause());
  pauseBtn.addEventListener('click', () => engine.togglePause());
  muteBtn.addEventListener('click', () => {
    const muted = audio.toggleMute();
    muteBtn.textContent = muted ? '🔇' : '🔊';
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyM') {
      const muted = audio.toggleMute();
      muteBtn.textContent = muted ? '🔇' : '🔊';
      return;
    }

    if (e.code === 'Escape') {
      if (!codexScreen.classList.contains('hidden')) {
        codexScreen.classList.add('hidden');
        return;
      }
      if (!achScreen.classList.contains('hidden')) {
        achScreen.classList.add('hidden');
        return;
      }
    }

    if (engine.state === 'title' && codexScreen.classList.contains('hidden') && achScreen.classList.contains('hidden')) {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        const idx = HERO_ORDER.indexOf(engine.selectedHero);
        engine.setHero(HERO_ORDER[(idx - 1 + HERO_ORDER.length) % HERO_ORDER.length]);
        renderHeroGrid();
        return;
      }
      if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        const idx = HERO_ORDER.indexOf(engine.selectedHero);
        engine.setHero(HERO_ORDER[(idx + 1) % HERO_ORDER.length]);
        renderHeroGrid();
        return;
      }
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (engine.state === 'playing' || engine.state === 'paused') {
        engine.togglePause();
      }
      return;
    }

    if (e.code === 'Enter' || e.code === 'Space') {
      if (
        (engine.state === 'title' && codexScreen.classList.contains('hidden') && achScreen.classList.contains('hidden')) ||
        engine.state === 'gameover' ||
        engine.state === 'victory'
      ) {
        startGame();
      }
      return;
    }

    if (engine.state === 'levelup') {
      if (e.code === 'Digit1') {
        levelupScreen.classList.add('hidden');
        engine.chooseUpgrade(0);
      } else if (e.code === 'Digit2') {
        levelupScreen.classList.add('hidden');
        engine.chooseUpgrade(1);
      } else if (e.code === 'Digit3') {
        levelupScreen.classList.add('hidden');
        engine.chooseUpgrade(2);
      }
    }
  });

  refreshTitleMeta();
  renderHeroGrid();
  engine.startLoop();
}

void bootstrap();
