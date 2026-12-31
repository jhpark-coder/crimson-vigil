import type { PassiveId, Player, UpgradeOption, WeaponId } from './types';

export const MAX_WEAPON_LEVEL = 5;
export const MAX_WEAPON_SLOTS = 6;
export const MAX_PASSIVE_SLOTS = 6;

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
  maxLevel: number;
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
      '성스러운 대검 2자루가 주위를 회전하며 적을 밀쳐냅니다.',
      '회전 대검이 3자루로 늘어나고 회전 속도가 빨라집니다.',
      '피해량과 회전 반경이 증가합니다.',
      '회전 대검이 4자루로 늘어나고 넉백이 강화됩니다.',
      '[각성] 5자루의 성검이 초고속 회전하며 적을 분쇄합니다.',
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
  axe: {
    id: 'axe',
    name: '처형자의 도끼',
    icon: '🪓',
    levelDescriptions: [
      '높은 포물선을 그리며 떨어지는 회전 도끼를 던져 적을 관통합니다.',
      '도끼를 2자루씩 투척하고 피해량이 증가합니다.',
      '도끼 크기가 커지고 재사용 대기시간이 감소합니다.',
      '도끼 3자루를 부채꼴로 높게 던져 광역을 초토화합니다.',
      '[각성] 4자루의 거대 처형 도끼가 무한 관통으로 전장을 가릅니다.',
    ],
  },
  boomerang: {
    id: 'boomerang',
    name: '회귀의 톱날',
    icon: '🪃',
    levelDescriptions: [
      '가장 가까운 적을 향해 회전 톱날을 던졌다가 다시 되돌아옵니다.',
      '톱날이 2개로 늘어나고 비행 속도와 피해량이 상승합니다.',
      '톱날 크기와 타격 범위가 넓어지고 쿨타임이 줄어듭니다.',
      '톱날 3개가 사방을 베고 돌아옵니다.',
      '[각성] 4개의 거대 회전 톱날이 왕복하며 적 무리를 갈아버립니다.',
    ],
  },
  frost: {
    id: 'frost',
    name: '서리 창',
    icon: '❄️',
    levelDescriptions: [
      '적을 관통하며 강하게 둔화(빙결)시키는 서리 창을 발사합니다.',
      '서리 창을 2발씩 발사하고 빙결 지속 시간이 늘어납니다.',
      '관통 횟수와 피해량이 대폭 증가합니다.',
      '서리 창 3발을 방사형으로 발사해 추격을 봉쇄합니다.',
      '[각성] 5발의 절대영도 서리 창이 화면을 가로지르며 적을 얼립니다.',
    ],
  },
  holywater: {
    id: 'holywater',
    name: '성수 폭탄',
    icon: '🧪',
    levelDescriptions: [
      '주변 바닥에 성수 폭탄을 던져 불타는 신성 장판(지속 피해)을 만듭니다.',
      '장판 범위와 지속 시간이 늘어나고 피해량이 상승합니다.',
      '성수 폭탄을 2개씩 동시에 투척합니다.',
      '장판 틱 피해가 대폭 증가하고 쿨타임이 줄어듭니다.',
      '[각성] 3개의 거대 신성 화염 장판이 지면을 뒤덮습니다.',
    ],
  },
  katana: {
    id: 'katana',
    name: '월광 카타나',
    icon: '⚔️',
    levelDescriptions: [
      '주변 적의 위치에 번쩍이는 X자 고속 참격을 날립니다. (높은 치명타)',
      '참격 횟수가 2연격으로 증가하고 피해량이 상승합니다.',
      '참격 범위가 넓어지고 치명타 확률이 65%로 증가합니다.',
      '3연속 월광 참격을 빠르게 베어냅니다.',
      '[각성] 5연속 100% 치명타 월광 발도술로 주변 적을 섬멸합니다.',
    ],
  },
  bow: {
    id: 'bow',
    name: '그림자 활',
    icon: '🏹',
    levelDescriptions: [
      '조준 방향(마우스/이동 방향)으로 화살 3발을 부채꼴 사격합니다.',
      '화살이 4발로 늘어나고 피해량이 증가합니다.',
      '발사 속도가 빨라지고 관통력이 +1 증가합니다.',
      '화살 5발을 발사하며 적에게 맞으면 주변으로 1회 도탄됩니다.',
      '[각성] 7발의 그림자 화살 폭풍이 도탄되며 전장을 휩씁니다.',
    ],
  },
};

export const PASSIVE_DEFS: Record<PassiveId, PassiveDef> = {
  boots: {
    id: 'boots',
    name: '신속의 장화',
    icon: '👢',
    maxLevel: 5,
    description: '이동 속도가 +14% 증가합니다.',
  },
  ring: {
    id: 'ring',
    name: '혈석 반지',
    icon: '💍',
    maxLevel: 5,
    description: '최대 체력 +25, 즉시 체력 25 회복, 초당 체력 재생 +0.6.',
  },
  magnet: {
    id: 'magnet',
    name: '자석 성유물',
    icon: '🧲',
    maxLevel: 5,
    description: '경험치 보석 흡수 반경이 +45% 넓어집니다.',
  },
  tome: {
    id: 'tome',
    name: '고대의 서',
    icon: '📜',
    maxLevel: 5,
    description: '모든 무기의 공격 쿨타임이 11% 감소합니다.',
  },
  spinach: {
    id: 'spinach',
    name: '광전사의 물약',
    icon: '🧪',
    maxLevel: 5,
    description: '모든 무기의 피해량이 +15% 증가합니다.',
  },
  duplicator: {
    id: 'duplicator',
    name: '복제의 성배',
    icon: '🏆',
    maxLevel: 2,
    description: '[희귀] 모든 무기의 투사체/타격 횟수가 +1 증가합니다.',
  },
};

export function generateUpgradeOptions(player: Player, count = 3): UpgradeOption[] {
  const pool: UpgradeOption[] = [];
  const ownedWeapons = Object.keys(player.weapons).length;
  const ownedPassives = Object.keys(player.passives).length;

  (Object.keys(WEAPON_DEFS) as WeaponId[]).forEach((id) => {
    const cur = player.weapons[id] ?? 0;
    if (cur === 0 && ownedWeapons >= MAX_WEAPON_SLOTS) return;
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
    if (cur === 0 && ownedPassives >= MAX_PASSIVE_SLOTS) return;
    const def = PASSIVE_DEFS[id];
    if (cur < def.maxLevel) {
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
    } else if (id === 'spinach') {
      player.damageMult *= 1.15;
    } else if (id === 'duplicator') {
      player.bonusAmount += 1;
    }
  } else {
    player.maxHp += 10;
    player.hp = Math.min(player.maxHp, player.hp + 50);
  }
}
