import { HERO_DEFS } from './heroes';
import type {
  EvolutionRecipe,
  ExclusiveWeaponId,
  HeroId,
  PassiveId,
  Player,
  SharedWeaponId,
  UpgradeOption,
  WeaponId,
} from './types';

export const MAX_WEAPON_LEVEL = 5;
export const MAX_WEAPON_SLOTS = 6;
export const MAX_PASSIVE_SLOTS = 6;

export interface WeaponDef {
  id: WeaponId;
  name: string;
  icon: string;
  exclusiveFor?: HeroId;
  summary: string;
  levelDescriptions: string[];
}

export interface PassiveDef {
  id: PassiveId;
  name: string;
  icon: string;
  maxLevel: number;
  description: string;
}

export const SHARED_WEAPON_IDS: SharedWeaponId[] = [
  'whip',
  'orbit',
  'dagger',
  'fireball',
  'lightning',
  'aura',
  'axe',
  'boomerang',
  'frost',
  'holywater',
  'katana',
  'bow',
  'meteor',
  'chain',
  'chakram',
  'poison',
  'cross',
  'scythe',
  'laser',
  'nova',
];

export const EXCLUSIVE_WEAPON_IDS: ExclusiveWeaponId[] = [
  'sig_bloodlance',
  'sig_aegis',
  'sig_arcane',
  'sig_voidorb',
  'sig_windblade',
  'sig_trap',
  'sig_dragonbreath',
  'sig_quake',
  'sig_hammer',
  'sig_turret',
  'sig_smite',
  'sig_seraph',
];

export const WEAPON_DEFS: Record<WeaponId, WeaponDef> = {
  // ===== 20 SHARED WEAPONS =====
  whip: {
    id: 'whip',
    name: '피의 채찍',
    icon: '🩸',
    summary: '조준 방향으로 넓은 참격을 휘두르는 근접 채찍',
    levelDescriptions: [
      '조준 방향으로 넓은 수평 참격을 휘두릅니다. (Shift: 방향 고정)',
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
    summary: '주변을 회전하며 적을 밀쳐내는 성검 방어막',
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
    summary: '가장 가까운 적에게 고속 관통 단검 연사',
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
    summary: '폭발하는 화염구로 광역 피해',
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
    summary: '화면 내 무작위 적에게 강력한 낙뢰',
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
    summary: '주변에 지속 피해와 둔화를 거는 신성 결계',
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
    summary: '포물선으로 날아가 적을 무한 관통하는 회전 도끼',
    levelDescriptions: [
      '높은 포물선을 그리며 떨어지는 회전 도끼를 던져 적을 관통합니다.',
      '도끼를 2자루씩 투척하고 피해량이 증가합니다.',
      '도끼 크기가 커지고 재사용 대기시간이 감소합니다.',
      '도끼 3자루를 부채꼴로 높게 던져 광역을 초토화합니다.',
      '[각성] 4자루의 거대 처형 도끼가 전장을 가릅니다.',
    ],
  },
  boomerang: {
    id: 'boomerang',
    name: '회귀의 톱날',
    icon: '🪃',
    summary: '적을 향해 날아갔다 되돌아오는 부메랑 톱날',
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
    summary: '적을 관통하며 강하게 둔화(빙결)시키는 얼음 창',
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
    summary: '바닥에 불타는 신성 화염 장판 생성',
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
    summary: '주변 적에게 초고속 X자 치명타 참격',
    levelDescriptions: [
      '주변 적의 위치에 번쩍이는 X자 고속 참격을 날립니다.',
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
    summary: '조준 방향으로 다연발 화살 사격 (고레벨 도탄)',
    levelDescriptions: [
      '조준 방향으로 화살 3발을 부채꼴 사격합니다.',
      '화살이 4발로 늘어나고 피해량이 증가합니다.',
      '발사 속도가 빨라지고 관통력이 +1 증가합니다.',
      '화살 5발을 발사하며 적에게 맞으면 주변으로 1회 도탄됩니다.',
      '[각성] 7발의 그림자 화살 폭풍이 도탄되며 전장을 휩씁니다.',
    ],
  },
  meteor: {
    id: 'meteor',
    name: '유성 낙하',
    icon: '☄️',
    summary: '하늘에서 거대 유성을 떨어뜨려 초대형 폭발',
    levelDescriptions: [
      '적 밀집 지점에 유성을 떨어뜨려 강력한 폭발 피해를 줍니다.',
      '폭발 반경과 피해량이 크게 증가합니다.',
      '유성이 2발 연속으로 낙하합니다.',
      '쿨타임이 감소하고 화면을 뒤흔드는 대폭발을 일으킵니다.',
      '[각성] 4발의 종말 유성우가 전장을 초토화합니다.',
    ],
  },
  chain: {
    id: 'chain',
    name: '연쇄 번개 구슬',
    icon: '🔮',
    summary: '적들 사이를 튕기며 연쇄 감전시키는 전격 구체',
    levelDescriptions: [
      '가까운 적에게 3회 연쇄 도탄되는 번개 구슬을 발사합니다.',
      '연쇄 도탄 횟수가 5회로 늘어나고 피해량이 증가합니다.',
      '구슬 2개를 동시에 발사합니다.',
      '연쇄 도탄이 7회로 증가하고 쿨타임이 줄어듭니다.',
      '[각성] 3개의 뇌전 구슬이 9회씩 연쇄 도탄되며 무리를 지집니다.',
    ],
  },
  chakram: {
    id: 'chakram',
    name: '혈월 차크람',
    icon: '💿',
    summary: '화면 벽에 튕기며 날아다니는 무한 관통 원반',
    levelDescriptions: [
      '화면 가장자리에 반사되며 적을 관통하는 혈월 차크람을 던집니다.',
      '차크람 2개가 동시에 화면을 튕겨 다닙니다.',
      '비행 지속 시간과 피해량이 크게 증가합니다.',
      '차크람 3개가 고속으로 전장을 휩씁니다.',
      '[각성] 5개의 혈월 차크람이 화면 전체를 난도질합니다.',
    ],
  },
  poison: {
    id: 'poison',
    name: '역병 독병',
    icon: '☠️',
    summary: '맹독 안개 장판을 퍼뜨려 지속 피해 및 둔화',
    levelDescriptions: [
      '주변에 맹독 병을 던져 적을 둔화시키고 녹이는 독구름을 만듭니다.',
      '독구름 범위와 지속 피해가 증가합니다.',
      '맹독 병을 2개씩 동시에 투척합니다.',
      '독구름이 더욱 넓어지고 강한 둔화 효과를 부여합니다.',
      '[각성] 3개의 거대 역병 지대가 적 무리를 녹여버립니다.',
    ],
  },
  cross: {
    id: 'cross',
    name: '심판의 십자가',
    icon: '✝️',
    summary: '성스러운 십자가를 던져 적을 관통 후 회수',
    levelDescriptions: [
      '조준 방향으로 성스러운 십자가를 던졌다가 되돌아옵니다.',
      '십자가 2개를 앞뒤로 동시 투척합니다.',
      '피해량과 회전 타격 반경이 크게 증가합니다.',
      '십자가 3개를 방사형으로 날려 보냅니다.',
      '[각성] 4개의 황금 대십자가가 왕복하며 악마를 정화합니다.',
    ],
  },
  scythe: {
    id: 'scythe',
    name: '사신의 낫',
    icon: '🌙',
    summary: '주변 360°를 한 번에 쓸어버리는 거대 회전 낫',
    levelDescriptions: [
      '주기적으로 주변 360°를 휩쓰는 사신의 낫을 크게 휘두릅니다.',
      '회전 반경이 넓어지고 피해량이 상승합니다.',
      '쿨타임이 줄어들고 치명타 확률이 크게 증가합니다.',
      '거대 낫이 2연속으로 360°를 휩씁니다.',
      '[각성] 화면을 덮는 거대 사신의 낫이 적들을 단숨에 베어냅니다.',
    ],
  },
  laser: {
    id: 'laser',
    name: '성광 빔',
    icon: '🔆',
    summary: '조준 방향으로 일직선 초장거리 관통 광선',
    levelDescriptions: [
      '조준 방향으로 일직선의 적을 모두 꿰뚫는 성광 빔을 발사합니다.',
      '빔의 굵기와 피해량이 크게 증가합니다.',
      '조준 방향과 반대 방향으로 양방향 광선을 발사합니다.',
      '쿨타임이 감소하고 치명타 피해가 적용됩니다.',
      '[각성] 4방향 십자 성광 빔이 화면 끝까지 적을 증발시킵니다.',
    ],
  },
  nova: {
    id: 'nova',
    name: '서리 폭발',
    icon: '💠',
    summary: '주기적으로 퍼져나가 주변 적을 빙결시키는 충격파',
    levelDescriptions: [
      '캐릭터 중심으로 빙결 충격파를 방출해 주변 적을 얼리고 밀쳐냅니다.',
      '충격파 반경과 빙결 시간이 증가합니다.',
      '피해량이 대폭 상승하고 쿨타임이 줄어듭니다.',
      '2중 빙결 충격파가 연속으로 퍼져나갑니다.',
      '[각성] 화면을 뒤덮는 절대영도 노바가 모든 적을 얼려버립니다.',
    ],
  },

  // ===== 12 CHARACTER-EXCLUSIVE SIGNATURE WEAPONS =====
  sig_bloodlance: {
    id: 'sig_bloodlance',
    name: '진홍의 돌격창',
    icon: '🔱',
    exclusiveFor: 'knight',
    summary: '[기사 전용] 조준 방향으로 초고속 관통하는 진홍의 창',
    levelDescriptions: [
      '[기사 전용] 조준 방향으로 적을 꿰뚫는 진홍의 돌격창을 찌릅니다.',
      '돌격창 2개를 연사하고 관통력이 증가합니다.',
      '창의 크기와 피해량이 대폭 증가합니다.',
      '3개의 진홍 창을 부채꼴로 찔러 전방을 초토화합니다.',
      '[각성] 5개의 거대 진홍 창이 적을 꿰뚫고 체력을 흡수합니다.',
    ],
  },
  sig_aegis: {
    id: 'sig_aegis',
    name: '혈기사의 방패파동',
    icon: '🛡️',
    exclusiveFor: 'knight',
    summary: '[기사 전용] 강력한 넉백과 피해를 주는 황금 충격파',
    levelDescriptions: [
      '[기사 전용] 방패를 내리쳐 주변 적을 강하게 밀쳐내는 충격파를 방출합니다.',
      '충격파 범위와 피해량이 크게 상승합니다.',
      '쿨타임이 줄어들고 넉백 위력이 강화됩니다.',
      '2연속 황금 방패 파동이 주변을 휩씁니다.',
      '[각성] 거대 성채 파동이 적을 날려버리며 체력을 회복합니다.',
    ],
  },
  sig_arcane: {
    id: 'sig_arcane',
    name: '비전 유도탄',
    icon: '✨',
    exclusiveFor: 'mage',
    summary: '[마도사 전용] 적을 끝까지 추적하는 유도 마법 미사일',
    levelDescriptions: [
      '[마도사 전용] 적을 자동 추적하는 비전 미사일 2발을 발사합니다.',
      '미사일이 3발로 늘어나고 피해량이 증가합니다.',
      '발사 속도와 추적 성능이 대폭 향상됩니다.',
      '5발의 비전 미사일이 사방의 적을 추적합니다.',
      '[각성] 7발의 초고속 비전 폭격이 화면의 적을 섬멸합니다.',
    ],
  },
  sig_voidorb: {
    id: 'sig_voidorb',
    name: '심연의 블랙홀',
    icon: '🕳️',
    exclusiveFor: 'mage',
    summary: '[마도사 전용] 적들을 중앙으로 끌어당기며 분쇄하는 중력장',
    levelDescriptions: [
      '[마도사 전용] 적을 중앙으로 끌어당기며 지속 피해를 주는 블랙홀을 소환합니다.',
      '블랙홀 범위와 흡인력이 강화됩니다.',
      '지속 시간과 틱 피해량이 크게 증가합니다.',
      '블랙홀 2개를 동시에 소환합니다.',
      '[각성] 거대 심연의 특이점이 적 무리를 한곳에 모아 분쇄합니다.',
    ],
  },
  sig_windblade: {
    id: 'sig_windblade',
    name: '질풍의 칼날',
    icon: '🌪️',
    exclusiveFor: 'ranger',
    summary: '[추적자 전용] 조준 방향으로 날아가는 초고속 관통 바람칼날',
    levelDescriptions: [
      '[추적자 전용] 조준 방향으로 적을 관통하는 질풍의 칼날을 날립니다.',
      '칼날 2개를 연사하고 속도와 피해량이 상승합니다.',
      '관통 횟수가 대폭 늘어나고 쿨타임이 줄어듭니다.',
      '3개의 거대 질풍 칼날을 부채꼴로 방출합니다.',
      '[각성] 5연발 폭풍 칼날이 화면 끝까지 적진을 가릅니다.',
    ],
  },
  sig_trap: {
    id: 'sig_trap',
    name: '가시 덩굴 덫',
    icon: '🌿',
    exclusiveFor: 'ranger',
    summary: '[추적자 전용] 이동 경로에 설치되어 적을 묶고 찢는 덩굴 지대',
    levelDescriptions: [
      '[추적자 전용] 발밑에 가시 덩굴 덫을 설치해 밟은 적을 둔화시키고 피해를 줍니다.',
      '덩굴 범위와 지속 피해가 증가합니다.',
      '설치 주기가 빨라지고 둔화가 강화됩니다.',
      '한 번에 2개의 가시 덩굴 지대를 펼칩니다.',
      '[각성] 거대 숲의 가시 덩굴이 추격하는 적들을 완전히 묶어 분쇄합니다.',
    ],
  },
  sig_dragonbreath: {
    id: 'sig_dragonbreath',
    name: '용의 화염 숨결',
    icon: '🐉',
    exclusiveFor: 'lizard',
    summary: '[수호자 전용] 조준 방향으로 뿜어내는 부채꼴 용염 브레스',
    levelDescriptions: [
      '[수호자 전용] 조준 방향으로 뜨거운 용의 화염을 넓게 뿜어냅니다.',
      '화염 사거리와 폭, 피해량이 크게 상승합니다.',
      '쿨타임이 줄어들고 치명타 확률이 증가합니다.',
      '더 거대한 용염이 적들을 강하게 밀쳐내며 태웁니다.',
      '[각성] 화면을 뒤덮는 진홍 용왕의 브레스가 모든 것을 불태웁니다.',
    ],
  },
  sig_quake: {
    id: 'sig_quake',
    name: '대지 분쇄',
    icon: '🌋',
    exclusiveFor: 'lizard',
    summary: '[수호자 전용] 대지를 울리는 화염 지진 충격파',
    levelDescriptions: [
      '[수호자 전용] 지면을 내리찍어 주변 적에게 화염 지진 피해를 줍니다.',
      '지진 반경과 피해량이 대폭 증가합니다.',
      '2연속 대지 충격파를 발생시킵니다.',
      '쿨타임이 감소하고 적을 강하게 밀쳐냅니다.',
      '[각성] 3연속 화산 대지진이 주변의 모든 적을 분쇄합니다.',
    ],
  },
  sig_hammer: {
    id: 'sig_hammer',
    name: '룬 대망치',
    icon: '🔨',
    exclusiveFor: 'dwarf',
    summary: '[드워프 전용] 묵직하게 날아가 착탄 시 충격파를 일으키는 룬 망치',
    levelDescriptions: [
      '[드워프 전용] 가장 가까운 적에게 묵직한 룬 망치를 던져 범위 폭발을 일으킵니다.',
      '망치 2자루를 투척하고 충격파 범위가 넓어집니다.',
      '피해량과 넉백이 대폭 상승합니다.',
      '3자루의 룬 대망치가 전장을 두드립니다.',
      '[각성] 4자루의 거대 룬 망치가 엄청난 충격파로 적을 분쇄합니다.',
    ],
  },
  sig_turret: {
    id: 'sig_turret',
    name: '자동 석궁 포탑',
    icon: '⚙️',
    exclusiveFor: 'dwarf',
    summary: '[드워프 전용] 주변 적을 자동으로 저격하는 드워프 석궁 포탑 설치',
    levelDescriptions: [
      '[드워프 전용] 주변 적에게 화살을 자동 발사하는 석궁 포탑을 설치합니다.',
      '포탑의 사격 속도와 피해량이 상승합니다.',
      '포탑 지속 시간이 크게 늘어납니다.',
      '포탑 2대를 동시에 가동할 수 있습니다.',
      '[각성] 강화 관통 석궁 포탑이 화살 비를 퍼붓습니다.',
    ],
  },
  sig_smite: {
    id: 'sig_smite',
    name: '천벌의 빛기둥',
    icon: '🌟',
    exclusiveFor: 'paladin',
    summary: '[성녀 전용] 적에게 빛기둥을 내리고 성녀의 체력을 회복',
    levelDescriptions: [
      '[성녀 전용] 적에게 신성한 빛기둥을 내려 광역 피해를 주고 체력을 2 회복합니다.',
      '빛기둥이 2회 떨어지고 피해량이 증가합니다.',
      '빛기둥 범위가 넓어지고 쿨타임이 감소합니다.',
      '3개의 빛기둥이 연속으로 내려옵니다.',
      '[각성] 5연속 대천벌의 빛이 적을 소멸시키고 체력을 회복합니다.',
    ],
  },
  sig_seraph: {
    id: 'sig_seraph',
    name: '치천사의 깃털',
    icon: '🪽',
    exclusiveFor: 'paladin',
    summary: '[성녀 전용] 적을 추적하며 관통하는 신성한 황금 깃털',
    levelDescriptions: [
      '[성녀 전용] 적을 추적해 날아가는 황금 깃털 2개를 방출합니다.',
      '깃털이 3개로 늘어나고 관통력이 +1 됩니다.',
      '피해량과 비행 속도가 크게 상승합니다.',
      '5개의 황금 깃털이 적 무리를 꿰뚫습니다.',
      '[각성] 7개의 치천사 깃털 폭풍이 성녀를 수호합니다.',
    ],
  },
};

export const EVOLUTION_RECIPES: EvolutionRecipe[] = [
  {
    baseWeapon: 'whip',
    passive: 'ring',
    evolvedName: '혈월의 심판',
    evolvedDesc: '[초월 진화] 거대한 황금-진홍 양방향 참격 + 적중 시 강력한 흡혈!',
  },
  {
    baseWeapon: 'orbit',
    passive: 'tome',
    evolvedName: '영원의 성검진',
    evolvedDesc: '[초월 진화] 7자루의 초고속 황금 성검이 절대 방어막을 형성!',
  },
  {
    baseWeapon: 'dagger',
    passive: 'boots',
    evolvedName: '천의 은빛 폭풍',
    evolvedDesc: '[초월 진화] 기관총처럼 쏟아지는 초고속 관통 은빛 단검 폭풍!',
  },
  {
    baseWeapon: 'fireball',
    passive: 'spinach',
    evolvedName: '지옥불 대재앙',
    evolvedDesc: '[초월 진화] 초대형 폭발을 일으키는 지옥 화염구 5연발!',
  },
  {
    baseWeapon: 'lightning',
    passive: 'duplicator',
    evolvedName: '뇌제의 분노',
    evolvedDesc: '[초월 진화] 8연속 초대형 뇌전 낙뢰가 화면 전체를 초토화!',
  },
  {
    baseWeapon: 'aura',
    passive: 'ring',
    evolvedName: '절대 성역',
    evolvedDesc: '[초월 진화] 초대형 황금-진홍 결계가 적의 생명력을 흡수!',
  },
  {
    baseWeapon: 'axe',
    passive: 'spinach',
    evolvedName: '데스 스파이럴',
    evolvedDesc: '[초월 진화] 8자루의 거대 처형 도끼를 360° 전방위로 투척!',
  },
  {
    baseWeapon: 'boomerang',
    passive: 'magnet',
    evolvedName: '차원 절단기',
    evolvedDesc: '[초월 진화] 6개의 거대 차원 톱날이 왕복하며 모든 적을 분쇄!',
  },
  {
    baseWeapon: 'frost',
    passive: 'tome',
    evolvedName: '절대영도 빙창',
    evolvedDesc: '[초월 진화] 8방향 절대영도 빙창 폭풍으로 화면 전체를 동결!',
  },
  {
    baseWeapon: 'holywater',
    passive: 'magnet',
    evolvedName: '정화의 성화',
    evolvedDesc: '[초월 진화] 플레이어를 따라다니며 적을 태우는 거대 신성 화염 지대!',
  },
  {
    baseWeapon: 'katana',
    passive: 'duplicator',
    evolvedName: '무한 월광 발도',
    evolvedDesc: '[초월 진화] 8연속 100% 치명타 초대형 월광 X자 참격!',
  },
  {
    baseWeapon: 'bow',
    passive: 'boots',
    evolvedName: '유성 화살 폭풍',
    evolvedDesc: '[초월 진화] 10발의 도탄 유성 화살이 전장을 뒤덮습니다!',
  },
];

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

export function getEvolutionForWeapon(id: WeaponId): EvolutionRecipe | undefined {
  return EVOLUTION_RECIPES.find((r) => r.baseWeapon === id);
}

export function generateUpgradeOptions(player: Player, heroId: HeroId, count = 3): UpgradeOption[] {
  const evoPool: UpgradeOption[] = [];
  const pool: UpgradeOption[] = [];
  const ownedWeapons = Object.keys(player.weapons).length;
  const ownedPassives = Object.keys(player.passives).length;
  const heroExclusives = HERO_DEFS[heroId].exclusiveWeapons;

  // 1. Check available Weapon Evolutions (highest priority!)
  for (const recipe of EVOLUTION_RECIPES) {
    const wLv = player.weapons[recipe.baseWeapon] ?? 0;
    const pLv = player.passives[recipe.passive] ?? 0;
    if (wLv >= MAX_WEAPON_LEVEL && pLv >= 1 && !player.evolved[recipe.baseWeapon]) {
      const def = WEAPON_DEFS[recipe.baseWeapon];
      evoPool.push({
        id: recipe.baseWeapon,
        category: 'evolution',
        name: `★ ${recipe.evolvedName}`,
        icon: def.icon,
        currentLevel: MAX_WEAPON_LEVEL,
        nextLevel: MAX_WEAPON_LEVEL + 1,
        description: recipe.evolvedDesc,
        pairedPassive: recipe.passive,
      });
    }
  }

  // 2. Regular Weapons (20 shared + current hero's 2 exclusive weapons)
  (Object.keys(WEAPON_DEFS) as WeaponId[]).forEach((id) => {
    const def = WEAPON_DEFS[id];
    if (def.exclusiveFor && !heroExclusives.includes(id as ExclusiveWeaponId)) return;

    const cur = player.weapons[id] ?? 0;
    if (cur === 0 && ownedWeapons >= MAX_WEAPON_SLOTS) return;
    if (cur < MAX_WEAPON_LEVEL) {
      const recipe = getEvolutionForWeapon(id);
      pool.push({
        id,
        category: 'weapon',
        name: def.name,
        icon: def.icon,
        currentLevel: cur,
        nextLevel: cur + 1,
        description: def.levelDescriptions[cur],
        exclusiveFor: def.exclusiveFor,
        pairedPassive: recipe?.passive,
      });
    }
  });

  // 3. Passives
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

  // Shuffle regular pool
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const chosen: UpgradeOption[] = [];
  // Always surface at least 1 evolution if ready!
  if (evoPool.length > 0) {
    chosen.push(evoPool[Math.floor(Math.random() * evoPool.length)]);
  }
  for (const item of pool) {
    if (chosen.length >= count) break;
    chosen.push(item);
  }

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
  if (option.category === 'evolution') {
    const id = option.id as WeaponId;
    player.evolved[id] = true;
    player.weapons[id] = MAX_WEAPON_LEVEL + 1;
  } else if (option.category === 'weapon') {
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
