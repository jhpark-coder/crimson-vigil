export type WeaponId =
  | 'whip'
  | 'orbit'
  | 'dagger'
  | 'fireball'
  | 'lightning'
  | 'aura'
  | 'axe'
  | 'boomerang'
  | 'frost'
  | 'holywater'
  | 'katana'
  | 'bow';

export type PassiveId = 'boots' | 'ring' | 'magnet' | 'tome' | 'spinach' | 'duplicator';

export type HeroId = 'knight' | 'mage' | 'ranger' | 'lizard';

export interface HeroDef {
  id: HeroId;
  name: string;
  role: string;
  startWeapon: WeaponId;
  maxHp: number;
  speed: number;
  hpRegen: number;
  cooldownMult: number;
  pickupRadius: number;
  trait: string;
}

export type EnemyKind = 'bat' | 'skeleton' | 'ghoul' | 'knight' | 'reaper';

export type PickupKind = 'xp_small' | 'xp_medium' | 'xp_large' | 'meat' | 'magnet' | 'chest';

export type GameState = 'title' | 'playing' | 'levelup' | 'paused' | 'gameover' | 'victory';

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  hp: number;
  maxHp: number;
  hpRegen: number;
  speed: number;
  pickupRadius: number;
  cooldownMult: number;
  damageMult: number;
  bonusAmount: number;
  xp: number;
  xpToNext: number;
  level: number;
  invulnTimer: number;
  animTime: number;
  weapons: Partial<Record<WeaponId, number>>;
  passives: Partial<Record<PassiveId, number>>;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  radius: number;
  xpValue: number;
  isBoss: boolean;
  hitFlash: number;
  knockVx: number;
  knockVy: number;
  animOffset: number;
  slowTimer: number;
}

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  pierce: number;
  life: number;
  kind: 'dagger' | 'fireball' | 'axe' | 'boomerang' | 'frost' | 'arrow';
  splashRadius?: number;
  gravity?: number;
  spin?: number;
  spinSpeed?: number;
  boomerangDirX?: number;
  boomerangDirY?: number;
  bounces?: number;
  freezeDuration?: number;
  hitIds: Set<number>;
}

export interface GroundPool {
  x: number;
  y: number;
  radius: number;
  damage: number;
  tickTimer: number;
  life: number;
  maxLife: number;
}

export interface KatanaSlash {
  x: number;
  y: number;
  size: number;
  life: number;
  maxLife: number;
}

export interface SlashEffect {
  x: number;
  y: number;
  angle: number;
  width: number;
  height: number;
  life: number;
  maxLife: number;
}

export interface LightningEffect {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  radius: number;
}

export interface ExplosionEffect {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface Pickup {
  x: number;
  y: number;
  kind: PickupKind;
  value: number;
  magnetized: boolean;
  bobOffset: number;
}

export interface TorchProp {
  x: number;
  y: number;
  hp: number;
  hitFlash: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface UpgradeOption {
  id: WeaponId | PassiveId | 'heal_gold';
  category: 'weapon' | 'passive' | 'consumable';
  name: string;
  icon: string;
  currentLevel: number;
  nextLevel: number;
  description: string;
}
