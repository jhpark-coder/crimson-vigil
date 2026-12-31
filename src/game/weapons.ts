import type { PassiveId, Player, UpgradeOption, WeaponId } from './types';

export const MAX_WEAPON_LEVEL = 5;
export const MAX_PASSIVE_LEVEL = 5;

export interface WeaponDef {
  id: WeaponId;
  name: string;
  icon: string;
  levelDescriptions: string[];
}

export interface PassiveDef {
  id: PassiveId;
  name: string;
  icon: string;
  description: string;
}

export const WEAPON_DEFS: Record<WeaponId, WeaponDef> = {
  whip: {
    id: 'whip',
    name: '피의 채찍',
    icon: '🩸',
    levelDescriptions: [
      '조준 방향(마우스/이동 방향)으로 넓은 참격을 휘두릅니다. (Shift: 방향 고정)',
      '조준 방향의 앞·뒤 양방향을 동시에 베고 피해량이 증가합니다.',
      '참격 범위가 넓어지고 치명타 확률이 크게 증가합니다.',
      '공격 속도가 빨라지고 피해량이 대폭 증가합니다.',
      '[각성] 흡혈 효과가 추가되어 적 처치 시 체력을 회복합니다.',
    ],
  },
  orbit: {
    id: 'orbit',
    name: '성수의 고리',
    icon: '📖',
    levelDescriptions: [
      '성스러운 마도서 2권이 주위를 회전하며 적을 밀쳐냅니다.',
      '마도서가 3권으로 늘어나고 회전 속도가 빨라집니다.',
      '피해량과 회전 반경이 증가합니다.',
      '마도서가 4권으로 늘어나고 넉백이 강화됩니다.',
      '[각성] 마도서 5권이 초고속 회전하며 적을 분쇄합니다.',
    ],
  },
  dagger: {
    id: 'dagger',
    name: '은빛 단검',
    icon: '🗡️',
    levelDescriptions: [
      '가장 가까운 적을 향해 은빛 단검을 빠르게 투척합니다.',
      '단검 2개를 연속 투척하고 관통력이 +1 증가합니다.',
      '단검 피해량과 발사 속도가 크게 상승합니다.',
      '단검 3개를 부채꼴로 투척하며 관통력이 +2 됩니다.',
      '[각성] 4개의 고속 은빛 단검이 적진을 꿰뚫습니다.',
    ],
  },
  fireball: {
    id: 'fireball',
    name: '지옥불 지팡이',
    icon: '🔥',
    levelDescriptions: [
      '주변 적에게 폭발하는 화염구를 발사해 범위 피해를 줍니다.',
      '폭발 반경과 피해량이 증가합니다.',
      '화염구를 2발씩 동시에 발사합니다.',
      '재사용 대기시간이 줄어들고 폭발 위력이 대폭 상승합니다.',
      '[각성] 3발의 대폭발 화염구가 전장을 불태웁니다.',
    ],
  },
  lightning: {
    id: 'lightning',
    name: '심판의 번개',
    icon: '⚡',
    levelDescriptions: [
      '화면 내 무작위 적에게 강력한 낙뢰를 떨어뜨립니다.',
      '낙뢰 횟수가 2회로 늘어나고 범위가 넓어집니다.',
      '낙뢰 피해량이 대폭 증가하고 쿨타임이 감소합니다.',
      '낙뢰가 3회 연속으로 떨어집니다.',
      '[각성] 5연속 대심판의 번개가 주변 적까지 감전시킵니다.',
    ],
  },
  aura: {
    id: 'aura',
    name: '성역의 마늘',
    icon: '🧄',
    levelDescriptions: [
      '주변에 신성한 결계를 펼쳐 접근하는 적에게 지속 피해와 둔화를 겁니다.',
      '결계 범위가 넓어지고 피해량이 상승합니다.',
      '적이 더 강하게 밀려나고 둔화 효과가 강화됩니다.',
      '결계 타격 주기가 빨라지고 피해량이 크게 증가합니다.',
      '[각성] 거대한 성역 결계가 소형 적들의 접근을 원천 봉쇄합니다.',
    ],
  },
};

export const PASSIVE_DEFS: Record<PassiveId, PassiveDef> = {
  boots: {
    id: 'boots',
    name: '신속의 장화',
    icon: '👢',
    description: '이동 속도가 +14% 증가합니다.',
  },
  ring: {
    id: 'ring',
    name: '혈석 반지',
    icon: '💍',
    description: '최대 체력 +25, 즉시 체력 25 회복, 초당 체력 재생 +0.6.',
  },
  magnet: {
    id: 'magnet',
    name: '자석 성유물',
    icon: '🧲',
    description: '경험치 보석 흡수 반경이 +45% 넓어집니다.',
  },
  tome: {
    id: 'tome',
    name: '고대의 서',
    icon: '📜',
    description: '모든 무기의 공격 쿨타임이 11% 감소합니다.',
  },
};

export function generateUpgradeOptions(player: Player, count = 3): UpgradeOption[] {
  const pool: UpgradeOption[] = [];

  (Object.keys(WEAPON_DEFS) as WeaponId[]).forEach((id) => {
    const cur = player.weapons[id] ?? 0;
    if (cur < MAX_WEAPON_LEVEL) {
      const def = WEAPON_DEFS[id];
      pool.push({
        id,
        category: 'weapon',
        name: def.name,
        icon: def.icon,
        currentLevel: cur,
        nextLevel: cur + 1,
        description: def.levelDescriptions[cur],
      });
    }
  });

  (Object.keys(PASSIVE_DEFS) as PassiveId[]).forEach((id) => {
    const cur = player.passives[id] ?? 0;
    if (cur < MAX_PASSIVE_LEVEL) {
      const def = PASSIVE_DEFS[id];
      pool.push({
        id,
        category: 'passive',
        name: def.name,
        icon: def.icon,
        currentLevel: cur,
        nextLevel: cur + 1,
        description: def.description,
      });
    }
  });

  // Shuffle Fisher-Yates
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const chosen = pool.slice(0, count);

  // Fallback if everything is maxed out
  while (chosen.length < count) {
    chosen.push({
      id: 'heal_gold',
      category: 'consumable',
      name: '성배의 축복',
      icon: '🍷',
      currentLevel: 0,
      nextLevel: 1,
      description: '체력을 50 회복하고 최대 체력이 +10 증가합니다.',
    });
  }

  return chosen;
}

export function applyUpgrade(player: Player, option: UpgradeOption): void {
  if (option.category === 'weapon') {
    const id = option.id as WeaponId;
    player.weapons[id] = (player.weapons[id] ?? 0) + 1;
  } else if (option.category === 'passive') {
    const id = option.id as PassiveId;
    player.passives[id] = (player.passives[id] ?? 0) + 1;
    if (id === 'boots') {
      player.speed *= 1.14;
    } else if (id === 'ring') {
      player.maxHp += 25;
      player.hp = Math.min(player.maxHp, player.hp + 25);
      player.hpRegen += 0.6;
    } else if (id === 'magnet') {
      player.pickupRadius *= 1.45;
    } else if (id === 'tome') {
      player.cooldownMult *= 0.89;
    }
  } else {
    player.maxHp += 10;
    player.hp = Math.min(player.maxHp, player.hp + 50);
  }
}
