import type { HeroDef, HeroId } from './types';

export const HERO_DEFS: Record<HeroId, HeroDef> = {
  knight: {
    id: 'knight',
    name: '진홍의 기사',
    role: '밸런스 / 탱커',
    startWeapon: 'whip',
    maxHp: 125,
    speed: 175,
    hpRegen: 0.5,
    cooldownMult: 1,
    pickupRadius: 74,
    trait: 'HP 125 · 초당 재생 +0.5',
  },
  mage: {
    id: 'mage',
    name: '심연의 마도사',
    role: '광역 폭딜',
    startWeapon: 'fireball',
    maxHp: 90,
    speed: 172,
    hpRegen: 0.2,
    cooldownMult: 0.88,
    pickupRadius: 80,
    trait: '모든 쿨타임 -12%',
  },
  ranger: {
    id: 'ranger',
    name: '숲의 추적자',
    role: '고속 카이팅',
    startWeapon: 'dagger',
    maxHp: 95,
    speed: 202,
    hpRegen: 0.25,
    cooldownMult: 0.96,
    pickupRadius: 96,
    trait: '이속 +15% · 흡수 +30%',
  },
  lizard: {
    id: 'lizard',
    name: '성역의 수호자',
    role: '근접 분쇄',
    startWeapon: 'orbit',
    maxHp: 115,
    speed: 184,
    hpRegen: 0.35,
    cooldownMult: 0.95,
    pickupRadius: 78,
    trait: 'HP 115 · 회전 대검 시작',
  },
};

export const HERO_ORDER: HeroId[] = ['knight', 'mage', 'ranger', 'lizard'];
