import type { EnemyKind, HeroId, PassiveId, WeaponId } from './types';

const STORAGE_KEY = 'crimson_vigil_progress_v2';

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  icon: string;
}

export const ACHIEVEMENT_DEFS: AchievementDef[] = [
  { id: 'first_blood', title: '첫 번째 사냥', desc: '적 10마리를 처치하세요.', icon: '⚔️' },
  { id: 'slayer_100', title: '피의 세례', desc: '누적 100마리의 적을 처치하세요.', icon: '💀' },
  { id: 'slayer_500', title: '어둠의 학살자', desc: '누적 500마리의 적을 처치하세요.', icon: '🔥' },
  { id: 'slayer_2000', title: '군세의 파멸자', desc: '누적 2,000마리의 적을 처치하세요.', icon: '👑' },
  { id: 'survive_2m', title: '밤의 생존자', desc: '한 판에서 2분 이상 생존하세요.', icon: '🌙' },
  { id: 'survive_5m', title: '깊은 밤을 넘어', desc: '한 판에서 5분 이상 생존하세요.', icon: '🕯️' },
  { id: 'survive_10m', title: '새벽의 승리자', desc: '10분 생존에 성공해 새벽을 맞이하세요.', icon: '☀️' },
  { id: 'level_10', title: '각성의 시작', desc: '한 판에서 레벨 10에 도달하세요.', icon: '⭐' },
  { id: 'level_20', title: '초월적 성장', desc: '한 판에서 레벨 20에 도달하세요.', icon: '🌟' },
  { id: 'boss_killer', title: '사신 처단자', desc: '보스 Blood Reaper를 처치하세요.', icon: '☠️' },
  { id: 'first_evo', title: '금단의 조합', desc: '무기 조합 진화(초월 무기)를 처음 달성하세요.', icon: '✨' },
  { id: 'evo_3', title: '초월 무기 수집가', desc: '서로 다른 조합 진화 무기 3종을 해금하세요.', icon: '💎' },
  { id: 'codex_10', title: '무기고 견습생', desc: '도감에 서로 다른 무기 10종을 등록하세요.', icon: '📖' },
  { id: 'codex_20', title: '전설의 무기고', desc: '도감에 서로 다른 무기 20종을 등록하세요.', icon: '🏛️' },
  { id: 'hero_3', title: '다양한 영웅들', desc: '서로 다른 영웅 3명으로 출격하세요.', icon: '🛡️' },
  { id: 'hero_6', title: '여섯 영웅의 서사', desc: '6명의 영웅 모두로 출격하세요.', icon: '🎖️' },
];

export interface ProgressData {
  bestTime: number;
  bestKills: number;
  bestLevel: number;
  totalKills: number;
  bossKills: number;
  seenWeapons: WeaponId[];
  seenEvolutions: WeaponId[];
  seenPassives: PassiveId[];
  seenEnemies: EnemyKind[];
  playedHeroes: HeroId[];
  unlockedAchievements: string[];
}

function defaultProgress(): ProgressData {
  return {
    bestTime: 0,
    bestKills: 0,
    bestLevel: 1,
    totalKills: 0,
    bossKills: 0,
    seenWeapons: [],
    seenEvolutions: [],
    seenPassives: [],
    seenEnemies: [],
    playedHeroes: [],
    unlockedAchievements: [],
  };
}

class ProgressStore {
  public data: ProgressData;
  private onUnlockCb: ((ach: AchievementDef) => void) | null = null;

  constructor() {
    this.data = this.load();
  }

  public setOnAchievementUnlock(cb: (ach: AchievementDef) => void): void {
    this.onUnlockCb = cb;
  }

  private load(): ProgressData {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultProgress();
      const parsed = JSON.parse(raw) as Partial<ProgressData>;
      return { ...defaultProgress(), ...parsed };
    } catch {
      return defaultProgress();
    }
  }

  public save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage quota errors
    }
  }

  private unlock(id: string): void {
    if (this.data.unlockedAchievements.includes(id)) return;
    const def = ACHIEVEMENT_DEFS.find((a) => a.id === id);
    if (!def) return;
    this.data.unlockedAchievements.push(id);
    this.save();
    this.onUnlockCb?.(def);
  }

  public recordHeroPlayed(hero: HeroId): void {
    if (!this.data.playedHeroes.includes(hero)) {
      this.data.playedHeroes.push(hero);
      this.save();
    }
    if (this.data.playedHeroes.length >= 3) this.unlock('hero_3');
    if (this.data.playedHeroes.length >= 6) this.unlock('hero_6');
  }

  public recordWeapon(id: WeaponId): void {
    if (!this.data.seenWeapons.includes(id)) {
      this.data.seenWeapons.push(id);
      this.save();
    }
    if (this.data.seenWeapons.length >= 10) this.unlock('codex_10');
    if (this.data.seenWeapons.length >= 20) this.unlock('codex_20');
  }

  public recordEvolution(id: WeaponId): void {
    if (!this.data.seenEvolutions.includes(id)) {
      this.data.seenEvolutions.push(id);
      this.save();
    }
    this.unlock('first_evo');
    if (this.data.seenEvolutions.length >= 3) this.unlock('evo_3');
  }

  public recordPassive(id: PassiveId): void {
    if (!this.data.seenPassives.includes(id)) {
      this.data.seenPassives.push(id);
      this.save();
    }
  }

  public recordEnemy(kind: EnemyKind): void {
    if (!this.data.seenEnemies.includes(kind)) {
      this.data.seenEnemies.push(kind);
      this.save();
    }
  }

  public recordKill(isBoss: boolean, runKills: number): void {
    this.data.totalKills += 1;
    if (runKills > this.data.bestKills) this.data.bestKills = runKills;
    if (isBoss) {
      this.data.bossKills += 1;
      this.unlock('boss_killer');
    }
    if (this.data.totalKills >= 10) this.unlock('first_blood');
    if (this.data.totalKills >= 100) this.unlock('slayer_100');
    if (this.data.totalKills >= 500) this.unlock('slayer_500');
    if (this.data.totalKills >= 2000) this.unlock('slayer_2000');
    if (this.data.totalKills % 10 === 0 || isBoss) this.save();
  }

  public recordRunProgress(elapsed: number, level: number, victory: boolean): void {
    if (Math.floor(elapsed) > this.data.bestTime) {
      this.data.bestTime = Math.floor(elapsed);
    }
    if (level > this.data.bestLevel) {
      this.data.bestLevel = level;
    }
    if (elapsed >= 120) this.unlock('survive_2m');
    if (elapsed >= 300) this.unlock('survive_5m');
    if (victory || elapsed >= 600) this.unlock('survive_10m');
    if (level >= 10) this.unlock('level_10');
    if (level >= 20) this.unlock('level_20');
    this.save();
  }
}

export const progress = new ProgressStore();
