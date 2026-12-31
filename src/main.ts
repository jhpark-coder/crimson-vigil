import './style.css';
import { audio } from './game/audio';
import { GameEngine, type HudSnapshot } from './game/engine';
import { HERO_DEFS, HERO_ORDER } from './game/heroes';
import { loadSprites, type SpriteBank } from './game/sprites';
import type { HeroId, PassiveId, UpgradeOption, WeaponId } from './game/types';
import { PASSIVE_DEFS, WEAPON_DEFS } from './game/weapons';

const BEST_TIME_KEY = 'crimson_vigil_best_time';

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

const startBtn = document.getElementById('start-btn')!;
const resumeBtn = document.getElementById('resume-btn')!;
const restartFromPauseBtn = document.getElementById('restart-from-pause-btn')!;
const titleFromPauseBtn = document.getElementById('title-from-pause-btn')!;
const retryBtn = document.getElementById('retry-btn')!;
const titleFromGameoverBtn = document.getElementById('title-from-gameover-btn')!;
const muteBtn = document.getElementById('mute-btn')!;
const pauseBtn = document.getElementById('pause-btn')!;

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function getBestTime(): number {
  const raw = localStorage.getItem(BEST_TIME_KEY);
  const parsed = raw ? Number(raw) : 0;
  return Number.isFinite(parsed) ? parsed : 0;
}

function saveBestTime(sec: number): number {
  const prev = getBestTime();
  const next = Math.max(prev, Math.floor(sec));
  localStorage.setItem(BEST_TIME_KEY, String(next));
  return next;
}

function refreshTitleRecord(): void {
  const best = getBestTime();
  bestRecordEl.textContent = best > 0 ? `🏆 최고 생존 기록: ${formatTime(best)}` : '';
}

async function bootstrap(): Promise<void> {
  const sprites: SpriteBank = await loadSprites();

  function iconImg(id: WeaponId | PassiveId | 'heal_gold'): string {
    return `<img class="pixel-icon" src="${sprites.icons[id]}" alt="" />`;
  }

  function renderInventory(snap: HudSnapshot): void {
    weaponSlotsEl.innerHTML = '';
    (Object.entries(snap.weapons) as [WeaponId, number][]).forEach(([id, lv]) => {
      const def = WEAPON_DEFS[id];
      const slot = document.createElement('div');
      slot.className = 'inv-slot';
      slot.title = `${def.name} Lv.${lv}`;
      slot.innerHTML = `${iconImg(id)}<span class="slot-lv">${lv}</span>`;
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
      card.className = 'upgrade-card';
      const isNew = opt.currentLevel === 0 && opt.category !== 'consumable';
      const tagClass =
        opt.category === 'passive' ? 'card-tag passive' : isNew ? 'card-tag new' : 'card-tag';
      const tagText =
        opt.category === 'consumable'
          ? '회복'
          : isNew
            ? 'NEW!'
            : `LV ${opt.currentLevel} → ${opt.nextLevel}`;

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
      const best = saveBestTime(elapsed);
      gameoverTitle.textContent = victory ? 'DAWN SURVIVED!' : 'YOU DIED';
      gameoverTitle.style.color = victory ? '#fde047' : '#f87171';
      gameoverSubtitle.textContent = victory
        ? '새벽이 밝았습니다. 어둠의 군세를 버텨냈습니다!'
        : '어둠이 당신을 집어삼켰습니다.';
      finalTimeEl.textContent = formatTime(elapsed);
      finalKillsEl.textContent = String(kills);
      finalLevelEl.textContent = String(level);
      finalBestEl.textContent = formatTime(best);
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
    titleScreen.classList.remove('hidden');
    refreshTitleRecord();
    engine.returnToTitle();
    renderHeroGrid();
  }

  function startGame(): void {
    titleScreen.classList.add('hidden');
    gameoverScreen.classList.add('hidden');
    pauseScreen.classList.add('hidden');
    levelupScreen.classList.add('hidden');
    hudEl.classList.remove('hidden');
    engine.startNewGame();
  }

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

    if (engine.state === 'title') {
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
      if (engine.state === 'title' || engine.state === 'gameover' || engine.state === 'victory') {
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

  refreshTitleRecord();
  renderHeroGrid();
  engine.startLoop();
}

void bootstrap();
