import { audio } from './audio';
import { HERO_DEFS } from './heroes';
import { progress } from './progress';
import type { SpriteBank } from './sprites';
import type {
  BeamEffect,
  Enemy,
  EnemyKind,
  ExplosionEffect,
  FloatingText,
  GameState,
  GroundPool,
  HeroId,
  KatanaSlash,
  LightningEffect,
  Particle,
  PassiveId,
  Pickup,
  PickupKind,
  Player,
  Projectile,
  RingEffect,
  SlashEffect,
  TorchProp,
  UpgradeOption,
  WeaponId,
} from './types';
import { applyUpgrade, generateUpgradeOptions } from './weapons';

export interface HudSnapshot {
  state: GameState;
  hp: number;
  maxHp: number;
  xp: number;
  xpToNext: number;
  level: number;
  elapsed: number;
  kills: number;
  wave: number;
  weapons: Player['weapons'];
  evolved: Player['evolved'];
  passives: Player['passives'];
  boss: { name: string; hp: number; maxHp: number } | null;
}

export interface EngineCallbacks {
  onHudUpdate: (snap: HudSnapshot) => void;
  onLevelUp: (options: UpgradeOption[]) => void;
  onGameEnd: (victory: boolean, elapsed: number, kills: number, level: number) => void;
}

const VICTORY_TIME = 600;
const TILE_SIZE = 48;

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sprites: SpriteBank;
  private callbacks: EngineCallbacks;

  public state: GameState = 'title';
  public selectedHero: HeroId = 'knight';
  private rafId = 0;
  private lastTimestamp = 0;

  private width = 1280;
  private height = 720;

  private player!: Player;
  private enemies: Enemy[] = [];
  private projectiles: Projectile[] = [];
  private slashes: SlashEffect[] = [];
  private katanaSlashes: KatanaSlash[] = [];
  private groundPools: GroundPool[] = [];
  private beams: BeamEffect[] = [];
  private rings: RingEffect[] = [];
  private lightnings: LightningEffect[] = [];
  private explosions: ExplosionEffect[] = [];
  private pickups: Pickup[] = [];
  private torches: TorchProp[] = [];
  private particles: Particle[] = [];
  private texts: FloatingText[] = [];

  private nextEnemyId = 1;
  private elapsed = 0;
  private kills = 0;
  private spawnTimer = 0;
  private bossMilestones = [60, 150, 240, 360, 480, 570];
  private nextBossIdx = 0;
  private torchSpawnTimer = 0;
  private hudTimer = 0;
  private progressTimer = 0;
  private screenShake = 0;
  private orbitAngle = 0;
  private orbitHitCooldowns = new Map<number, number>();
  private weaponTimers: Partial<Record<WeaponId, number>> = {};

  // Input state
  private keys = new Set<string>();
  private mouseX = 0;
  private mouseY = 0;
  private hasMouseMoved = false;
  private aimAngle = 0;
  private touchActive = false;
  private touchOriginX = 0;
  private touchOriginY = 0;
  private touchCurrX = 0;
  private touchCurrY = 0;

  private currentUpgradeOptions: UpgradeOption[] = [];

  constructor(canvas: HTMLCanvasElement, sprites: SpriteBank, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.sprites = sprites;
    this.callbacks = callbacks;

    this.resize();
    this.resetWorld();
    this.bindInputs();
  }

  public startLoop(): void {
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const dt = Math.max(0, Math.min(0.05, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;

      if (this.state === 'playing') {
        this.update(dt);
      } else if (this.state === 'title') {
        this.elapsed += dt * 0.4;
      }

      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
  }

  public resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
  }

  public setHero(heroId: HeroId): void {
    this.selectedHero = heroId;
    if (this.state === 'title') {
      this.resetWorld();
    }
  }

  public returnToTitle(): void {
    this.state = 'title';
    this.resetWorld();
    this.emitHud();
  }

  public startNewGame(): void {
    audio.unlock();
    this.resetWorld();
    const hero = HERO_DEFS[this.selectedHero];
    progress.recordHeroPlayed(this.selectedHero);
    progress.recordWeapon(hero.startWeapon);
    this.state = 'playing';
    this.emitHud();
  }

  public togglePause(): void {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.emitHud();
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.lastTimestamp = performance.now();
      this.emitHud();
    }
  }

  public chooseUpgrade(index: number): void {
    if (this.state !== 'levelup') return;
    const option = this.currentUpgradeOptions[index];
    if (!option) return;

    applyUpgrade(this.player, option);

    if (option.category === 'evolution') {
      progress.recordEvolution(option.id as WeaponId);
      audio.playChest();
      this.screenShake = 10;
      this.addText(this.player.x, this.player.y - 40, `★ ${option.name} 각성!`, '#fde047', 1.35);
    } else if (option.category === 'weapon') {
      progress.recordWeapon(option.id as WeaponId);
    } else if (option.category === 'passive') {
      progress.recordPassive(option.id as PassiveId);
    }

    this.currentUpgradeOptions = [];
    this.state = 'playing';
    this.lastTimestamp = performance.now();
    this.emitHud();
  }

  private resetWorld(): void {
    const hero = HERO_DEFS[this.selectedHero];
    this.player = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      facingX: 1,
      hp: hero.maxHp,
      maxHp: hero.maxHp,
      hpRegen: hero.hpRegen,
      speed: hero.speed,
      pickupRadius: hero.pickupRadius,
      cooldownMult: hero.cooldownMult,
      damageMult: 1,
      bonusAmount: 0,
      xp: 0,
      xpToNext: 10,
      level: 1,
      invulnTimer: 0,
      animTime: 0,
      weapons: { [hero.startWeapon]: 1 },
      evolved: {},
      passives: {},
    };

    this.enemies = [];
    this.projectiles = [];
    this.slashes = [];
    this.katanaSlashes = [];
    this.groundPools = [];
    this.beams = [];
    this.rings = [];
    this.lightnings = [];
    this.explosions = [];
    this.pickups = [];
    this.torches = [];
    this.particles = [];
    this.texts = [];
    this.orbitHitCooldowns.clear();
    this.weaponTimers = {};

    this.elapsed = 0;
    this.kills = 0;
    this.spawnTimer = 0.2;
    this.nextBossIdx = 0;
    this.torchSpawnTimer = 2;
    this.progressTimer = 3;
    this.screenShake = 0;
    this.orbitAngle = 0;

    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * 2 * i) / 8 + Math.random() * 0.4;
      const dist = 240 + Math.random() * 260;
      this.torches.push({
        x: Math.cos(ang) * dist,
        y: Math.sin(ang) * dist,
        hp: 1,
        hitFlash: 0,
      });
    }

    for (let i = 0; i < 6; i++) {
      this.spawnEnemy(i < 4 ? 'bat' : 'skeleton');
    }
  }

  private bindInputs(): void {
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.touchActive = false;
    });

    window.addEventListener('mousemove', (e) => {
      this.mouseX = e.clientX;
      this.mouseY = e.clientY;
      this.hasMouseMoved = true;
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.state !== 'playing') return;
      this.touchActive = true;
      this.touchOriginX = e.clientX;
      this.touchOriginY = e.clientY;
      this.touchCurrX = e.clientX;
      this.touchCurrY = e.clientY;
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.touchActive) return;
      this.touchCurrX = e.clientX;
      this.touchCurrY = e.clientY;
    });
    window.addEventListener('pointerup', () => {
      this.touchActive = false;
    });
  }

  private getWave(): number {
    return Math.floor(this.elapsed / 45) + 1;
  }

  private update(dt: number): void {
    this.elapsed += dt;
    if (this.elapsed >= VICTORY_TIME) {
      this.state = 'victory';
      audio.playChest();
      progress.recordRunProgress(this.elapsed, this.player.level, true);
      this.emitHud();
      this.callbacks.onGameEnd(true, this.elapsed, this.kills, this.player.level);
      return;
    }

    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - dt * 28);
    }

    this.updatePlayer(dt);
    this.updateSpawning(dt);
    this.updateWeapons(dt);
    this.updateProjectiles(dt);
    this.updateEnemies(dt);
    this.updatePickups(dt);
    this.updateEffects(dt);

    this.progressTimer -= dt;
    if (this.progressTimer <= 0) {
      this.progressTimer = 3;
      progress.recordRunProgress(this.elapsed, this.player.level, false);
    }

    this.hudTimer -= dt;
    if (this.hudTimer <= 0) {
      this.hudTimer = 0.08;
      this.emitHud();
    }
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    let dx = 0;
    let dy = 0;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dy += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;

    if (dx === 0 && dy === 0 && this.touchActive) {
      const tx = this.touchCurrX - this.touchOriginX;
      const ty = this.touchCurrY - this.touchOriginY;
      const len = Math.hypot(tx, ty);
      if (len > 10) {
        dx = tx / len;
        dy = ty / len;
      }
    }

    const mag = Math.hypot(dx, dy);
    const aimLocked = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    if (mag > 0) {
      dx /= mag;
      dy /= mag;
      p.vx = dx * p.speed;
      p.vy = dy * p.speed;
      if (!aimLocked && !this.hasMouseMoved) {
        this.aimAngle = Math.atan2(dy, dx);
      }
      p.animTime += dt * 7;
    } else {
      p.vx = 0;
      p.vy = 0;
    }

    if (!aimLocked && this.hasMouseMoved && !this.touchActive) {
      const mx = this.mouseX - this.width * 0.5;
      const my = this.mouseY - this.height * 0.5;
      if (Math.hypot(mx, my) > 6) {
        this.aimAngle = Math.atan2(my, mx);
      }
    }

    const aimCos = Math.cos(this.aimAngle);
    if (Math.abs(aimCos) > 0.1) {
      p.facingX = aimCos >= 0 ? 1 : -1;
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    if (p.invulnTimer > 0) {
      p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    }

    if (p.hp < p.maxHp && p.hpRegen > 0) {
      p.hp = Math.min(p.maxHp, p.hp + p.hpRegen * dt);
    }
  }

  private updateSpawning(dt: number): void {
    if (this.nextBossIdx < this.bossMilestones.length && this.elapsed >= this.bossMilestones[this.nextBossIdx]) {
      this.nextBossIdx++;
      this.spawnBoss();
    }

    this.spawnTimer -= dt;
    const wave = this.getWave();
    const maxEnemies = Math.min(180, 26 + wave * 16);

    if (this.spawnTimer <= 0 && this.enemies.length < maxEnemies) {
      const interval = Math.max(0.18, 0.92 - wave * 0.08);
      this.spawnTimer = interval;

      const batch = Math.min(5, 1 + Math.floor(wave / 2));
      for (let i = 0; i < batch; i++) {
        this.spawnEnemy(this.pickEnemyKind(wave));
      }
    }

    this.torchSpawnTimer -= dt;
    if (this.torchSpawnTimer <= 0 && this.torches.length < 14) {
      this.torchSpawnTimer = 5.5;
      const pos = this.getSpawnPoint(90);
      this.torches.push({ x: pos.x, y: pos.y, hp: 1, hitFlash: 0 });
    }
  }

  private pickEnemyKind(wave: number): EnemyKind {
    const r = Math.random();
    if (wave <= 1) return r < 0.7 ? 'bat' : 'skeleton';
    if (wave === 2) return r < 0.45 ? 'bat' : r < 0.85 ? 'skeleton' : 'ghoul';
    if (wave <= 4) return r < 0.28 ? 'bat' : r < 0.6 ? 'skeleton' : r < 0.88 ? 'ghoul' : 'knight';
    return r < 0.2 ? 'bat' : r < 0.45 ? 'skeleton' : r < 0.75 ? 'ghoul' : 'knight';
  }

  private getSpawnPoint(margin = 48): { x: number; y: number } {
    const halfW = this.width * 0.5;
    const halfH = this.height * 0.5;
    const side = Math.floor(Math.random() * 4);
    let ox = 0;
    let oy = 0;

    if (side === 0) {
      ox = (Math.random() * 2 - 1) * (halfW + margin);
      oy = -(halfH + margin);
    } else if (side === 1) {
      ox = (Math.random() * 2 - 1) * (halfW + margin);
      oy = halfH + margin;
    } else if (side === 2) {
      ox = -(halfW + margin);
      oy = (Math.random() * 2 - 1) * (halfH + margin);
    } else {
      ox = halfW + margin;
      oy = (Math.random() * 2 - 1) * (halfH + margin);
    }
    return { x: this.player.x + ox, y: this.player.y + oy };
  }

  private spawnEnemy(kind: EnemyKind): void {
    const pos = this.getSpawnPoint(48);
    const scale = 1 + this.elapsed / 160;
    progress.recordEnemy(kind);

    const baseStats: Record<EnemyKind, { hp: number; speed: number; damage: number; radius: number; xp: number }> = {
      bat: { hp: 16, speed: 105, damage: 7, radius: 13, xp: 2 },
      skeleton: { hp: 34, speed: 74, damage: 10, radius: 15, xp: 3 },
      ghoul: { hp: 52, speed: 94, damage: 13, radius: 15, xp: 5 },
      knight: { hp: 120, speed: 62, damage: 18, radius: 20, xp: 10 },
      reaper: { hp: 620, speed: 84, damage: 24, radius: 28, xp: 50 },
    };

    const st = baseStats[kind];
    this.enemies.push({
      id: this.nextEnemyId++,
      kind,
      x: pos.x,
      y: pos.y,
      vx: 0,
      vy: 0,
      hp: Math.round(st.hp * scale),
      maxHp: Math.round(st.hp * scale),
      speed: st.speed + Math.min(30, this.elapsed * 0.04),
      damage: Math.round(st.damage * (1 + this.elapsed / 360)),
      radius: st.radius,
      xpValue: st.xp,
      isBoss: kind === 'reaper',
      hitFlash: 0,
      knockVx: 0,
      knockVy: 0,
      animOffset: Math.random() * 10,
      slowTimer: 0,
    });
  }

  private spawnBoss(): void {
    this.spawnEnemy('reaper');
    audio.playBossSpawn();
    this.screenShake = 10;
    this.addText(this.player.x, this.player.y - 48, '☠ BLOOD REAPER 출현! ☠', '#f87171', 1.35);
  }

  private tickWeapon(id: WeaponId, dt: number, baseCd: number, fire: (lv: number, evo: boolean) => void): void {
    const lv = this.player.weapons[id] ?? 0;
    if (lv <= 0) return;
    const prev = this.weaponTimers[id] ?? 0.25;
    const next = prev - dt;
    if (next <= 0) {
      const evo = Boolean(this.player.evolved[id]);
      this.weaponTimers[id] = baseCd * this.player.cooldownMult * (evo ? 0.78 : 1);
      fire(lv, evo);
    } else {
      this.weaponTimers[id] = next;
    }
  }

  private updateWeapons(dt: number): void {
    const p = this.player;

    // Continuous Orbit weapon
    const orbitLv = p.weapons.orbit ?? 0;
    if (orbitLv > 0) {
      const evo = Boolean(p.evolved.orbit);
      const speed = (evo ? 5.6 : 2.6 + orbitLv * 0.55);
      this.orbitAngle += dt * speed;
      const count = (evo ? 7 : orbitLv === 1 ? 2 : orbitLv <= 3 ? 3 : orbitLv === 4 ? 4 : 5) + p.bonusAmount;
      const radius = (evo ? 128 : 78 + orbitLv * 10);
      const dmg = evo ? 56 : 14 + orbitLv * 7;

      for (const [id, t] of this.orbitHitCooldowns.entries()) {
        if (t - dt <= 0) this.orbitHitCooldowns.delete(id);
        else this.orbitHitCooldowns.set(id, t - dt);
      }

      for (let i = 0; i < count; i++) {
        const ang = this.orbitAngle + (Math.PI * 2 * i) / count;
        const ox = p.x + Math.cos(ang) * radius;
        const oy = p.y + Math.sin(ang) * radius;

        for (const e of this.enemies) {
          if (this.orbitHitCooldowns.has(e.id)) continue;
          if (Math.hypot(e.x - ox, e.y - oy) < e.radius + 17) {
            this.orbitHitCooldowns.set(e.id, evo ? 0.2 : 0.35);
            const dist = Math.hypot(e.x - p.x, e.y - p.y) || 1;
            const push = evo ? 260 : 160 + orbitLv * 25;
            this.damageEnemy(e, dmg, evo, ((e.x - p.x) / dist) * push, ((e.y - p.y) / dist) * push);
          }
        }
        this.checkTorchHit(ox, oy, 18);
      }
    }

    // 20 Shared Weapons
    this.tickWeapon('whip', dt, (p.weapons.whip ?? 1) >= 4 ? 0.92 : 1.2, (lv, evo) => this.fireWhip(lv, evo));
    this.tickWeapon('dagger', dt, p.evolved.dagger ? 0.16 : Math.max(0.3, 0.72 - (p.weapons.dagger ?? 1) * 0.08), (lv, evo) => this.fireDaggers(lv, evo));
    this.tickWeapon('fireball', dt, Math.max(1.1, 2.15 - (p.weapons.fireball ?? 1) * 0.2), (lv, evo) => this.fireFireballs(lv, evo));
    this.tickWeapon('lightning', dt, Math.max(1.1, 2.4 - (p.weapons.lightning ?? 1) * 0.23), (lv, evo) => this.fireLightning(lv, evo));
    this.tickWeapon('aura', dt, Math.max(0.22, 0.48 - (p.weapons.aura ?? 1) * 0.05), (lv, evo) => this.fireAura(lv, evo));
    this.tickWeapon('axe', dt, Math.max(1.0, 1.85 - (p.weapons.axe ?? 1) * 0.16), (lv, evo) => this.fireAxe(lv, evo));
    this.tickWeapon('boomerang', dt, Math.max(1.05, 2.0 - (p.weapons.boomerang ?? 1) * 0.18), (lv, evo) => this.fireBoomerang(lv, evo));
    this.tickWeapon('frost', dt, Math.max(0.82, 1.6 - (p.weapons.frost ?? 1) * 0.15), (lv, evo) => this.fireFrost(lv, evo));
    this.tickWeapon('holywater', dt, Math.max(1.75, 3.1 - (p.weapons.holywater ?? 1) * 0.26), (lv, evo) => this.fireHolyWater(lv, evo));
    this.tickWeapon('katana', dt, Math.max(0.75, 1.5 - (p.weapons.katana ?? 1) * 0.14), (lv, evo) => this.fireKatana(lv, evo));
    this.tickWeapon('bow', dt, Math.max(0.55, 1.15 - (p.weapons.bow ?? 1) * 0.12), (lv, evo) => this.fireBow(lv, evo));
    this.tickWeapon('meteor', dt, Math.max(1.8, 3.4 - (p.weapons.meteor ?? 1) * 0.3), (lv) => this.fireMeteor(lv));
    this.tickWeapon('chain', dt, Math.max(0.95, 1.85 - (p.weapons.chain ?? 1) * 0.17), (lv) => this.fireChain(lv));
    this.tickWeapon('chakram', dt, Math.max(1.2, 2.2 - (p.weapons.chakram ?? 1) * 0.18), (lv) => this.fireChakram(lv));
    this.tickWeapon('poison', dt, Math.max(1.7, 3.0 - (p.weapons.poison ?? 1) * 0.25), (lv) => this.firePoison(lv));
    this.tickWeapon('cross', dt, Math.max(1.1, 2.0 - (p.weapons.cross ?? 1) * 0.17), (lv) => this.fireCross(lv));
    this.tickWeapon('scythe', dt, Math.max(1.15, 2.1 - (p.weapons.scythe ?? 1) * 0.19), (lv) => this.fireScythe(lv));
    this.tickWeapon('laser', dt, Math.max(1.2, 2.25 - (p.weapons.laser ?? 1) * 0.2), (lv) => this.fireLaser(lv));
    this.tickWeapon('nova', dt, Math.max(1.6, 3.0 - (p.weapons.nova ?? 1) * 0.28), (lv) => this.fireNova(lv));

    // 12 Exclusive Signature Weapons
    this.tickWeapon('sig_bloodlance', dt, Math.max(0.45, 0.92 - (p.weapons.sig_bloodlance ?? 1) * 0.09), (lv) => this.fireBloodLance(lv));
    this.tickWeapon('sig_aegis', dt, Math.max(1.2, 2.2 - (p.weapons.sig_aegis ?? 1) * 0.2), (lv) => this.fireAegis(lv));
    this.tickWeapon('sig_arcane', dt, Math.max(0.55, 1.05 - (p.weapons.sig_arcane ?? 1) * 0.1), (lv) => this.fireArcane(lv));
    this.tickWeapon('sig_voidorb', dt, Math.max(2.4, 4.2 - (p.weapons.sig_voidorb ?? 1) * 0.35), (lv) => this.fireVoidOrb(lv));
    this.tickWeapon('sig_windblade', dt, Math.max(0.42, 0.88 - (p.weapons.sig_windblade ?? 1) * 0.09), (lv) => this.fireWindBlade(lv));
    this.tickWeapon('sig_trap', dt, Math.max(1.6, 2.9 - (p.weapons.sig_trap ?? 1) * 0.25), (lv) => this.fireTrap(lv));
    this.tickWeapon('sig_dragonbreath', dt, Math.max(0.7, 1.35 - (p.weapons.sig_dragonbreath ?? 1) * 0.13), (lv) => this.fireDragonBreath(lv));
    this.tickWeapon('sig_quake', dt, Math.max(1.3, 2.35 - (p.weapons.sig_quake ?? 1) * 0.22), (lv) => this.fireQuake(lv));
    this.tickWeapon('sig_hammer', dt, Math.max(0.85, 1.55 - (p.weapons.sig_hammer ?? 1) * 0.14), (lv) => this.fireHammer(lv));
    this.tickWeapon('sig_turret', dt, Math.max(3.2, 5.2 - (p.weapons.sig_turret ?? 1) * 0.35), (lv) => this.fireTurret(lv));
    this.tickWeapon('sig_smite', dt, Math.max(0.95, 1.85 - (p.weapons.sig_smite ?? 1) * 0.18), (lv) => this.fireSmite(lv));
    this.tickWeapon('sig_seraph', dt, Math.max(0.55, 1.08 - (p.weapons.sig_seraph ?? 1) * 0.1), (lv) => this.fireSeraph(lv));
  }

  // ===== SHARED WEAPON IMPLEMENTATIONS =====

  private fireWhip(lv: number, evo: boolean): void {
    const p = this.player;
    const width = evo ? 240 : 120 + lv * 18;
    const height = evo ? 86 : 46 + lv * 6;
    const baseDmg = evo ? 110 : 20 + lv * 11;
    const critChance = evo ? 0.65 : lv >= 3 ? 0.35 : 0.12;
    const angles = lv >= 2 || evo ? [this.aimAngle, this.aimAngle + Math.PI] : [this.aimAngle];

    audio.playWhip();
    for (const ang of angles) {
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      const offset = width * 0.5 + 12;
      const cx = p.x + cos * offset;
      const cy = p.y + sin * offset;

      this.slashes.push({
        x: cx,
        y: cy,
        angle: ang,
        width,
        height,
        life: 0.2,
        maxLife: 0.2,
        color: evo ? '#facc15' : '#dc2626',
      });

      for (const e of this.enemies) {
        const rx = e.x - cx;
        const ry = e.y - cy;
        const localX = rx * cos + ry * sin;
        const localY = -rx * sin + ry * cos;
        if (Math.abs(localX) <= width * 0.5 + e.radius && Math.abs(localY) <= height * 0.5 + e.radius) {
          const isCrit = Math.random() < critChance;
          const dmg = isCrit ? Math.round(baseDmg * 1.8) : baseDmg;
          const killed = this.damageEnemy(e, dmg, isCrit, cos * 140, sin * 140);
          if (evo || (killed && lv >= 5)) {
            p.hp = Math.min(p.maxHp, p.hp + (evo ? 3 : 2));
          }
        }
      }
      this.checkTorchHit(cx, cy, width * 0.5);
    }
  }

  private fireDaggers(lv: number, evo: boolean): void {
    const p = this.player;
    const target = this.findNearestEnemy(p.x, p.y, 560);
    const baseAngle = target ? Math.atan2(target.y - p.y, target.x - p.x) : this.aimAngle;
    const count = (evo ? 3 : lv === 1 ? 1 : lv <= 3 ? 2 : lv === 4 ? 3 : 4) + p.bonusAmount;
    const pierce = evo ? 5 : lv === 1 ? 1 : lv <= 3 ? 2 : 3;
    const dmg = evo ? 52 : 16 + lv * 7;

    audio.playDagger();
    for (let i = 0; i < count; i++) {
      const spread = (i - (count - 1) / 2) * (evo ? 0.1 : 0.15);
      const ang = baseAngle + spread;
      this.projectiles.push({
        x: p.x,
        y: p.y,
        vx: Math.cos(ang) * (evo ? 700 : 560),
        vy: Math.sin(ang) * (evo ? 700 : 560),
        radius: 7,
        damage: dmg,
        pierce,
        life: 1.4,
        kind: 'dagger',
        evolved: evo,
        hitIds: new Set(),
      });
    }
  }

  private fireFireballs(lv: number, evo: boolean): void {
    const p = this.player;
    const count = (evo ? 5 : lv <= 2 ? 1 : lv <= 4 ? 2 : 3) + p.bonusAmount;
    const dmg = evo ? 125 : 34 + lv * 14;
    const splash = evo ? 140 : 58 + lv * 12;
    const candidates = this.enemies.filter((e) => Math.hypot(e.x - p.x, e.y - p.y) < 540);

    audio.playFireball();
    for (let i = 0; i < count; i++) {
      let ang = Math.random() * Math.PI * 2;
      if (candidates.length > 0) {
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        ang = Math.atan2(pick.y - p.y, pick.x - p.x);
      }
      this.projectiles.push({
        x: p.x,
        y: p.y,
        vx: Math.cos(ang) * (evo ? 390 : 330),
        vy: Math.sin(ang) * (evo ? 390 : 330),
        radius: evo ? 15 : 11,
        damage: dmg,
        pierce: 1,
        life: 1.8,
        kind: 'fireball',
        splashRadius: splash,
        evolved: evo,
        hitIds: new Set(),
      });
    }
  }

  private fireLightning(lv: number, evo: boolean): void {
    const p = this.player;
    const visible = this.enemies.filter(
      (e) => Math.abs(e.x - p.x) < this.width * 0.52 && Math.abs(e.y - p.y) < this.height * 0.52
    );
    if (visible.length === 0) return;

    const strikes = (evo ? 8 : lv === 1 ? 1 : lv <= 3 ? 2 : lv === 4 ? 3 : 5) + p.bonusAmount;
    const dmg = evo ? 135 : 38 + lv * 16;
    const radius = evo ? 115 : 50 + lv * 9;

    audio.playLightning();
    this.screenShake = Math.max(this.screenShake, evo ? 7 : 4);

    for (let i = 0; i < strikes; i++) {
      const target = visible[Math.floor(Math.random() * visible.length)];
      if (!target) continue;
      this.lightnings.push({
        x: target.x,
        y: target.y,
        life: 0.25,
        maxLife: 0.25,
        radius,
        color: evo ? '#fde047' : '#60a5fa',
      });
      for (const e of this.enemies) {
        if (Math.hypot(e.x - target.x, e.y - target.y) <= radius + e.radius) {
          this.damageEnemy(e, dmg, true, 0, 0);
        }
      }
      this.spawnParticles(target.x, target.y, evo ? '#fde047' : '#93c5fd', 10);
      this.checkTorchHit(target.x, target.y, radius);
    }
  }

  private fireAura(lv: number, evo: boolean): void {
    const p = this.player;
    const radius = evo ? 190 : 70 + lv * 18;
    const dmg = evo ? 38 : 6 + lv * 4;
    let drained = false;
    for (const e of this.enemies) {
      const dist = Math.hypot(e.x - p.x, e.y - p.y);
      if (dist <= radius + e.radius) {
        const nx = (e.x - p.x) / (dist || 1);
        const ny = (e.y - p.y) / (dist || 1);
        e.slowTimer = Math.max(e.slowTimer, evo ? 1.2 : 0.6);
        this.damageEnemy(e, dmg, evo, nx * (75 + lv * 16), ny * (75 + lv * 16));
        drained = true;
      }
    }
    if (evo && drained) {
      p.hp = Math.min(p.maxHp, p.hp + 1.5);
    }
    this.checkTorchHit(p.x, p.y, radius);
  }

  private fireAxe(lv: number, evo: boolean): void {
    const p = this.player;
    const count = (evo ? 8 : lv === 1 ? 1 : lv <= 3 ? 2 : lv === 4 ? 3 : 4) + p.bonusAmount;
    const dmg = evo ? 120 : 32 + lv * 14;
    const radius = evo ? 26 : lv >= 3 ? 20 : 16;

    audio.playAxe();
    for (let i = 0; i < count; i++) {
      if (evo) {
        // Death Spiral: 360-degree ring of giant piercing axes!
        const ang = (Math.PI * 2 * i) / count;
        this.projectiles.push({
          x: p.x,
          y: p.y,
          vx: Math.cos(ang) * 340,
          vy: Math.sin(ang) * 340,
          radius,
          damage: dmg,
          pierce: 999,
          life: 2.2,
          kind: 'axe',
          spin: ang,
          spinSpeed: 15,
          evolved: true,
          hitIds: new Set(),
        });
      } else {
        const spread = count === 1 ? (Math.random() - 0.5) * 140 : ((i / (count - 1)) * 2 - 1) * 160;
        this.projectiles.push({
          x: p.x,
          y: p.y - 8,
          vx: spread + p.facingX * 45,
          vy: -470 - Math.random() * 60,
          radius,
          damage: dmg,
          pierce: 999,
          life: 2.1,
          kind: 'axe',
          gravity: 780,
          spin: Math.random() * Math.PI * 2,
          spinSpeed: 13 * (spread >= 0 ? 1 : -1),
          hitIds: new Set(),
        });
      }
    }
  }

  private fireBoomerang(lv: number, evo: boolean): void {
    const p = this.player;
    const count = (evo ? 6 : lv === 1 ? 1 : lv <= 3 ? 2 : lv === 4 ? 3 : 4) + p.bonusAmount;
    const dmg = evo ? 95 : 26 + lv * 11;
    const speed = evo ? 580 : 440 + lv * 22;
    const target = this.findNearestEnemy(p.x, p.y, 560);
    const baseAng = target ? Math.atan2(target.y - p.y, target.x - p.x) : this.aimAngle;

    audio.playAxe();
    for (let i = 0; i < count; i++) {
      const ang = evo ? (Math.PI * 2 * i) / count : baseAng + (i - (count - 1) / 2) * 0.42;
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      this.projectiles.push({
        x: p.x,
        y: p.y,
        vx: dx * speed,
        vy: dy * speed,
        radius: evo ? 24 : lv >= 3 ? 18 : 14,
        damage: dmg,
        pierce: 999,
        life: 2.5,
        kind: 'boomerang',
        spin: 0,
        spinSpeed: 18,
        boomerangDirX: dx,
        boomerangDirY: dy,
        evolved: evo,
        hitIds: new Set(),
      });
    }
  }

  private fireFrost(lv: number, evo: boolean): void {
    const p = this.player;
    const count = (evo ? 8 : lv === 1 ? 1 : lv <= 3 ? 2 : lv === 4 ? 3 : 5) + p.bonusAmount;
    const dmg = evo ? 85 : 20 + lv * 10;
    const pierce = evo ? 999 : 3 + lv * 2;
    const target = this.findNearestEnemy(p.x, p.y, 580);
    const baseAng = target ? Math.atan2(target.y - p.y, target.x - p.x) : this.aimAngle;

    audio.playFrost();
    for (let i = 0; i < count; i++) {
      const ang = evo ? (Math.PI * 2 * i) / count : baseAng + (i - (count - 1) / 2) * 0.24;
      this.projectiles.push({
        x: p.x,
        y: p.y,
        vx: Math.cos(ang) * (evo ? 540 : 460),
        vy: Math.sin(ang) * (evo ? 540 : 460),
        radius: evo ? 14 : 10,
        damage: dmg,
        pierce,
        life: 1.8,
        kind: 'frost',
        freezeDuration: evo ? 4.0 : 1.6 + lv * 0.45,
        evolved: evo,
        hitIds: new Set(),
      });
    }
  }

  private fireHolyWater(lv: number, evo: boolean): void {
    const p = this.player;
    const count = (evo ? 4 : lv <= 2 ? 1 : lv <= 4 ? 2 : 3) + p.bonusAmount;
    const radius = evo ? 130 : 58 + lv * 13;
    const dmg = evo ? 45 : 10 + lv * 6;
    const duration = evo ? 5.2 : 3.2 + lv * 0.45;

    audio.playHolyWater();
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 75 + Math.random() * 145;
      const gx = p.x + Math.cos(ang) * dist;
      const gy = p.y + Math.sin(ang) * dist;
      this.groundPools.push({
        x: gx,
        y: gy,
        radius,
        damage: dmg,
        tickTimer: 0.05,
        life: duration,
        maxLife: duration,
        style: 'holy',
        followPlayer: evo,
      });
      this.spawnParticles(gx, gy, '#38bdf8', 10);
    }
  }

  private fireKatana(lv: number, evo: boolean): void {
    const p = this.player;
    const nearby = this.enemies.filter((e) => Math.hypot(e.x - p.x, e.y - p.y) < (evo ? 520 : 340));
    if (nearby.length === 0) return;

    const count = (evo ? 8 : lv === 1 ? 1 : lv <= 3 ? 2 : lv === 4 ? 3 : 5) + p.bonusAmount;
    const dmg = evo ? 95 : 26 + lv * 12;
    const size = evo ? 95 : 44 + lv * 8;
    const critChance = evo || lv >= 5 ? 1 : lv >= 3 ? 0.65 : 0.4;

    audio.playKatana();
    for (let i = 0; i < count; i++) {
      const target = nearby[Math.floor(Math.random() * nearby.length)];
      if (!target) continue;
      this.katanaSlashes.push({
        x: target.x,
        y: target.y,
        size,
        life: 0.24,
        maxLife: 0.24,
        color: evo ? '#fde047' : '#f43f5e',
      });
      for (const e of this.enemies) {
        if (Math.hypot(e.x - target.x, e.y - target.y) <= size + e.radius) {
          const isCrit = Math.random() < critChance;
          this.damageEnemy(e, isCrit ? Math.round(dmg * 1.9) : dmg, isCrit, 0, 0);
        }
      }
      this.spawnParticles(target.x, target.y, evo ? '#fde047' : '#fda4af', 8);
      this.checkTorchHit(target.x, target.y, size);
    }
  }

  private fireBow(lv: number, evo: boolean): void {
    const p = this.player;
    const count = (evo ? 10 : lv === 1 ? 3 : lv === 2 ? 4 : lv <= 4 ? 5 : 7) + p.bonusAmount;
    const dmg = evo ? 52 : 14 + lv * 6;
    const pierce = evo ? 3 : lv >= 3 ? 2 : 1;
    const bounces = evo ? 3 : lv >= 5 ? 2 : lv >= 4 ? 1 : 0;
    const spreadStep = evo ? 0.11 : 0.14;

    audio.playBow();
    for (let i = 0; i < count; i++) {
      const ang = this.aimAngle + (i - (count - 1) / 2) * spreadStep;
      this.projectiles.push({
        x: p.x,
        y: p.y,
        vx: Math.cos(ang) * (evo ? 660 : 580),
        vy: Math.sin(ang) * (evo ? 660 : 580),
        radius: 7,
        damage: dmg,
        pierce,
        bounces,
        life: 1.45,
        kind: 'arrow',
        evolved: evo,
        hitIds: new Set(),
      });
    }
  }

  private fireMeteor(lv: number): void {
    const p = this.player;
    const count = (lv <= 2 ? 1 : lv <= 4 ? 2 : 4) + p.bonusAmount;
    const dmg = 55 + lv * 24;
    const radius = 85 + lv * 18;
    const visible = this.enemies.filter((e) => Math.hypot(e.x - p.x, e.y - p.y) < 460);

    audio.playFireball();
    this.screenShake = Math.max(this.screenShake, 8);
    for (let i = 0; i < count; i++) {
      let mx = p.x + (Math.random() - 0.5) * 400;
      let my = p.y + (Math.random() - 0.5) * 320;
      if (visible.length > 0) {
        const pick = visible[Math.floor(Math.random() * visible.length)];
        mx = pick.x;
        my = pick.y;
      }
      this.explode(mx, my, radius, dmg, '#ef4444');
    }
  }

  private fireChain(lv: number): void {
    const p = this.player;
    const count = (lv <= 2 ? 1 : lv <= 4 ? 2 : 3) + p.bonusAmount;
    const jumps = 3 + lv * 1.5;
    const dmg = 22 + lv * 10;
    const target = this.findNearestEnemy(p.x, p.y, 480);
    if (!target) return;

    audio.playLightning();
    for (let i = 0; i < count; i++) {
      const ang = Math.atan2(target.y - p.y, target.x - p.x) + (i - (count - 1) / 2) * 0.3;
      this.projectiles.push({
        x: p.x,
        y: p.y,
        vx: Math.cos(ang) * 520,
        vy: Math.sin(ang) * 520,
        radius: 10,
        damage: dmg,
        pierce: 1,
        bounces: Math.floor(jumps),
        life: 1.9,
        kind: 'arcane',
        hitIds: new Set(),
      });
    }
  }

  private fireChakram(lv: number): void {
    const p = this.player;
    const count = (lv === 1 ? 1 : lv <= 3 ? 2 : lv === 4 ? 3 : 5) + p.bonusAmount;
    const dmg = 24 + lv * 10;

    audio.playDagger();
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      this.projectiles.push({
        x: p.x,
        y: p.y,
        vx: Math.cos(ang) * 430,
        vy: Math.sin(ang) * 430,
        radius: 13,
        damage: dmg,
        pierce: 999,
        life: 2.8 + lv * 0.5,
        kind: 'chakram',
        spin: 0,
        spinSpeed: 20,
        wallBounce: true,
        hitIds: new Set(),
      });
    }
  }

  private firePoison(lv: number): void {
    const p = this.player;
    const count = (lv <= 2 ? 1 : lv <= 4 ? 2 : 3) + p.bonusAmount;
    const radius = 64 + lv * 14;
    const dmg = 9 + lv * 5;
    const duration = 3.8 + lv * 0.5;

    audio.playHolyWater();
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 70 + Math.random() * 140;
      const gx = p.x + Math.cos(ang) * dist;
      const gy = p.y + Math.sin(ang) * dist;
      this.groundPools.push({
        x: gx,
        y: gy,
        radius,
        damage: dmg,
        tickTimer: 0.05,
        life: duration,
        maxLife: duration,
        style: 'poison',
        slowDuration: 1.1,
      });
      this.spawnParticles(gx, gy, '#4ade80', 10);
    }
  }

  private fireCross(lv: number): void {
    const p = this.player;
    const count = (lv === 1 ? 1 : lv <= 3 ? 2 : lv === 4 ? 3 : 4) + p.bonusAmount;
    const dmg = 28 + lv * 12;

    audio.playAxe();
    for (let i = 0; i < count; i++) {
      const ang = this.aimAngle + (Math.PI * 2 * i) / count;
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      this.projectiles.push({
        x: p.x,
        y: p.y,
        vx: dx * 420,
        vy: dy * 420,
        radius: 15,
        damage: dmg,
        pierce: 999,
        life: 2.3,
        kind: 'cross',
        spin: 0,
        spinSpeed: 14,
        boomerangDirX: dx,
        boomerangDirY: dy,
        hitIds: new Set(),
      });
    }
  }

  private fireScythe(lv: number): void {
    const p = this.player;
    const radius = 115 + lv * 24;
    const dmg = 34 + lv * 15;
    const critChance = lv >= 3 ? 0.45 : 0.15;

    audio.playKatana();
    this.rings.push({ x: p.x, y: p.y, maxRadius: radius, color: '#c084fc', life: 0.25, maxLife: 0.25 });
    for (const e of this.enemies) {
      const dist = Math.hypot(e.x - p.x, e.y - p.y);
      if (dist <= radius + e.radius) {
        const isCrit = Math.random() < critChance;
        this.damageEnemy(e, isCrit ? Math.round(dmg * 1.75) : dmg, isCrit, ((e.x - p.x) / (dist || 1)) * 120, ((e.y - p.y) / (dist || 1)) * 120);
      }
    }
    this.checkTorchHit(p.x, p.y, radius);
  }

  private fireLaser(lv: number): void {
    const p = this.player;
    const angles =
      lv >= 5
        ? [this.aimAngle, this.aimAngle + Math.PI / 2, this.aimAngle + Math.PI, this.aimAngle + (Math.PI * 3) / 2]
        : lv >= 3
          ? [this.aimAngle, this.aimAngle + Math.PI]
          : [this.aimAngle];
    const length = 540;
    const width = 20 + lv * 6;
    const dmg = 36 + lv * 16;

    audio.playLightning();
    for (const ang of angles) {
      this.beams.push({ x: p.x, y: p.y, angle: ang, length, width, color: '#fde047', life: 0.22, maxLife: 0.22 });
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      for (const e of this.enemies) {
        const rx = e.x - p.x;
        const ry = e.y - p.y;
        const along = rx * cos + ry * sin;
        const perp = Math.abs(-rx * sin + ry * cos);
        if (along >= 0 && along <= length && perp <= width * 0.5 + e.radius) {
          this.damageEnemy(e, dmg, lv >= 4, cos * 80, sin * 80);
        }
      }
    }
  }

  private fireNova(lv: number): void {
    const p = this.player;
    const radius = 140 + lv * 34;
    const dmg = 24 + lv * 12;

    audio.playFrost();
    this.rings.push({ x: p.x, y: p.y, maxRadius: radius, color: '#38bdf8', life: 0.35, maxLife: 0.35 });
    for (const e of this.enemies) {
      const dist = Math.hypot(e.x - p.x, e.y - p.y);
      if (dist <= radius + e.radius) {
        e.slowTimer = Math.max(e.slowTimer, 2.2 + lv * 0.5);
        this.damageEnemy(e, dmg, false, ((e.x - p.x) / (dist || 1)) * 180, ((e.y - p.y) / (dist || 1)) * 180);
      }
    }
    this.checkTorchHit(p.x, p.y, radius);
  }

  // ===== 12 CHARACTER-EXCLUSIVE SIGNATURE WEAPONS =====

  private fireBloodLance(lv: number): void {
    const p = this.player;
    const count = (lv === 1 ? 1 : lv <= 3 ? 2 : lv === 4 ? 3 : 5) + p.bonusAmount;
    const dmg = 26 + lv * 11;

    audio.playWhip();
    for (let i = 0; i < count; i++) {
      const ang = this.aimAngle + (i - (count - 1) / 2) * 0.16;
      this.projectiles.push({
        x: p.x,
        y: p.y,
        vx: Math.cos(ang) * 620,
        vy: Math.sin(ang) * 620,
        radius: 10 + lv,
        damage: dmg,
        pierce: 4 + lv * 2,
        life: 1.1,
        kind: 'lance',
        hitIds: new Set(),
      });
    }
  }

  private fireAegis(lv: number): void {
    const p = this.player;
    const radius = 125 + lv * 24;
    const dmg = 30 + lv * 14;
    audio.playAxe();
    this.rings.push({ x: p.x, y: p.y, maxRadius: radius, color: '#facc15', life: 0.3, maxLife: 0.3 });
    for (const e of this.enemies) {
      const dist = Math.hypot(e.x - p.x, e.y - p.y);
      if (dist <= radius + e.radius) {
        this.damageEnemy(e, dmg, lv >= 4, ((e.x - p.x) / (dist || 1)) * 260, ((e.y - p.y) / (dist || 1)) * 260);
      }
    }
    if (lv >= 5) p.hp = Math.min(p.maxHp, p.hp + 4);
    this.checkTorchHit(p.x, p.y, radius);
  }

  private fireArcane(lv: number): void {
    const p = this.player;
    const count = (lv === 1 ? 2 : lv === 2 ? 3 : lv === 3 ? 4 : lv === 4 ? 5 : 7) + p.bonusAmount;
    const dmg = 18 + lv * 8;
    audio.playFrost();
    for (let i = 0; i < count; i++) {
      const ang = this.aimAngle + (Math.random() - 0.5) * 1.4;
      this.projectiles.push({
        x: p.x,
        y: p.y,
        vx: Math.cos(ang) * 420,
        vy: Math.sin(ang) * 420,
        radius: 8,
        damage: dmg,
        pierce: 1,
        life: 2.0,
        kind: 'arcane',
        homing: true,
        hitIds: new Set(),
      });
    }
  }

  private fireVoidOrb(lv: number): void {
    const p = this.player;
    const count = (lv >= 4 ? 2 : 1) + p.bonusAmount;
    const radius = 95 + lv * 18;
    const dmg = 14 + lv * 7;
    const duration = 3.4 + lv * 0.5;
    audio.playHolyWater();
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 110 + Math.random() * 140;
      this.groundPools.push({
        x: p.x + Math.cos(ang) * dist,
        y: p.y + Math.sin(ang) * dist,
        radius,
        damage: dmg,
        tickTimer: 0.1,
        life: duration,
        maxLife: duration,
        style: 'void',
        pullStrength: 150 + lv * 30,
      });
    }
  }

  private fireWindBlade(lv: number): void {
    const p = this.player;
    const count = (lv === 1 ? 1 : lv <= 3 ? 2 : lv === 4 ? 3 : 5) + p.bonusAmount;
    const dmg = 20 + lv * 9;
    audio.playDagger();
    for (let i = 0; i < count; i++) {
      const ang = this.aimAngle + (i - (count - 1) / 2) * 0.18;
      this.projectiles.push({
        x: p.x,
        y: p.y,
        vx: Math.cos(ang) * 660,
        vy: Math.sin(ang) * 660,
        radius: 12,
        damage: dmg,
        pierce: 3 + lv * 2,
        life: 1.25,
        kind: 'windblade',
        hitIds: new Set(),
      });
    }
  }

  private fireTrap(lv: number): void {
    const p = this.player;
    const count = (lv >= 4 ? 2 : 1) + p.bonusAmount;
    const radius = 64 + lv * 14;
    const dmg = 12 + lv * 6;
    audio.playBow();
    for (let i = 0; i < count; i++) {
      this.groundPools.push({
        x: p.x + (Math.random() - 0.5) * 70,
        y: p.y + (Math.random() - 0.5) * 70,
        radius,
        damage: dmg,
        tickTimer: 0.1,
        life: 5.5,
        maxLife: 5.5,
        style: 'trap',
        slowDuration: 1.6,
      });
    }
  }

  private fireDragonBreath(lv: number): void {
    const p = this.player;
    const length = 220 + lv * 42;
    const width = 62 + lv * 14;
    const dmg = 28 + lv * 13;
    audio.playFireball();
    this.beams.push({ x: p.x, y: p.y, angle: this.aimAngle, length, width, color: '#f97316', life: 0.28, maxLife: 0.28 });

    const cos = Math.cos(this.aimAngle);
    const sin = Math.sin(this.aimAngle);
    for (const e of this.enemies) {
      const rx = e.x - p.x;
      const ry = e.y - p.y;
      const along = rx * cos + ry * sin;
      const perp = Math.abs(-rx * sin + ry * cos);
      if (along >= 0 && along <= length && perp <= width * 0.55 + e.radius) {
        const isCrit = Math.random() < (lv >= 3 ? 0.45 : 0.18);
        this.damageEnemy(e, isCrit ? Math.round(dmg * 1.7) : dmg, isCrit, cos * 150, sin * 150);
      }
    }
    this.spawnParticles(p.x + cos * 60, p.y + sin * 60, '#fb923c', 10);
  }

  private fireQuake(lv: number): void {
    const p = this.player;
    const radius = 140 + lv * 28;
    const dmg = 34 + lv * 16;
    audio.playFireball();
    this.screenShake = Math.max(this.screenShake, 6);
    this.rings.push({ x: p.x, y: p.y, maxRadius: radius, color: '#ea580c', life: 0.34, maxLife: 0.34 });
    for (const e of this.enemies) {
      const dist = Math.hypot(e.x - p.x, e.y - p.y);
      if (dist <= radius + e.radius) {
        this.damageEnemy(e, dmg, lv >= 4, ((e.x - p.x) / (dist || 1)) * 210, ((e.y - p.y) / (dist || 1)) * 210);
      }
    }
    this.checkTorchHit(p.x, p.y, radius);
  }

  private fireHammer(lv: number): void {
    const p = this.player;
    const count = (lv === 1 ? 1 : lv <= 3 ? 2 : lv === 4 ? 3 : 4) + p.bonusAmount;
    const dmg = 36 + lv * 15;
    const target = this.findNearestEnemy(p.x, p.y, 460);
    const baseAng = target ? Math.atan2(target.y - p.y, target.x - p.x) : this.aimAngle;
    audio.playAxe();
    for (let i = 0; i < count; i++) {
      const ang = baseAng + (i - (count - 1) / 2) * 0.28;
      this.projectiles.push({
        x: p.x,
        y: p.y,
        vx: Math.cos(ang) * 380,
        vy: Math.sin(ang) * 380,
        radius: 13,
        damage: dmg,
        pierce: 1,
        splashRadius: 72 + lv * 14,
        life: 1.5,
        kind: 'hammer',
        spin: 0,
        spinSpeed: 14,
        hitIds: new Set(),
      });
    }
  }

  private fireTurret(lv: number): void {
    const p = this.player;
    const maxTurrets = (lv >= 4 ? 2 : 1) + p.bonusAmount;
    const currentTurrets = this.groundPools.filter((g) => g.style === 'turret').length;
    if (currentTurrets >= maxTurrets) return;
    audio.playBow();
    this.groundPools.push({
      x: p.x,
      y: p.y,
      radius: 26,
      damage: 20 + lv * 10,
      tickTimer: 0.2,
      life: 9 + lv * 2.5,
      maxLife: 9 + lv * 2.5,
      style: 'turret',
    });
  }

  private fireSmite(lv: number): void {
    const p = this.player;
    const visible = this.enemies.filter((e) => Math.hypot(e.x - p.x, e.y - p.y) < 420);
    if (visible.length === 0) return;
    const strikes = (lv === 1 ? 1 : lv <= 3 ? 2 : lv === 4 ? 3 : 5) + p.bonusAmount;
    const dmg = 34 + lv * 14;
    const radius = 58 + lv * 11;

    audio.playLightning();
    p.hp = Math.min(p.maxHp, p.hp + 2);
    for (let i = 0; i < strikes; i++) {
      const target = visible[Math.floor(Math.random() * visible.length)];
      if (!target) continue;
      this.lightnings.push({ x: target.x, y: target.y, life: 0.28, maxLife: 0.28, radius, color: '#fef08a' });
      for (const e of this.enemies) {
        if (Math.hypot(e.x - target.x, e.y - target.y) <= radius + e.radius) {
          this.damageEnemy(e, dmg, true, 0, 0);
        }
      }
    }
  }

  private fireSeraph(lv: number): void {
    const p = this.player;
    const count = (lv === 1 ? 2 : lv === 2 ? 3 : lv === 3 ? 4 : lv === 4 ? 5 : 7) + p.bonusAmount;
    const dmg = 18 + lv * 8;
    audio.playBow();
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count;
      this.projectiles.push({
        x: p.x,
        y: p.y,
        vx: Math.cos(ang) * 440,
        vy: Math.sin(ang) * 440,
        radius: 9,
        damage: dmg,
        pierce: lv >= 2 ? 2 : 1,
        life: 2.1,
        kind: 'seraph',
        homing: true,
        hitIds: new Set(),
      });
    }
  }

  // ===== SIMULATION UPDATES =====

  private updateProjectiles(dt: number): void {
    const p = this.player;
    const halfW = this.width * 0.5;
    const halfH = this.height * 0.5;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      if (pr.gravity) pr.vy += pr.gravity * dt;
      if ((pr.kind === 'boomerang' || pr.kind === 'cross') && pr.boomerangDirX !== undefined && pr.boomerangDirY !== undefined) {
        pr.vx -= pr.boomerangDirX * 760 * dt;
        pr.vy -= pr.boomerangDirY * 760 * dt;
      }
      if (pr.homing) {
        const target = this.findNearestEnemy(pr.x, pr.y, 460, pr.hitIds);
        if (target) {
          const spd = Math.hypot(pr.vx, pr.vy) || 420;
          const desiredAng = Math.atan2(target.y - pr.y, target.x - pr.x);
          const curAng = Math.atan2(pr.vy, pr.vx);
          let diff = desiredAng - curAng;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const nextAng = curAng + Math.max(-7 * dt, Math.min(7 * dt, diff));
          pr.vx = Math.cos(nextAng) * spd;
          pr.vy = Math.sin(nextAng) * spd;
        }
      }
      if (pr.spin !== undefined && pr.spinSpeed !== undefined) {
        pr.spin += pr.spinSpeed * dt;
      }

      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;

      if (pr.wallBounce) {
        if (pr.x < p.x - halfW + 16 && pr.vx < 0) { pr.vx = -pr.vx; pr.hitIds.clear(); }
        if (pr.x > p.x + halfW - 16 && pr.vx > 0) { pr.vx = -pr.vx; pr.hitIds.clear(); }
        if (pr.y < p.y - halfH + 16 && pr.vy < 0) { pr.vy = -pr.vy; pr.hitIds.clear(); }
        if (pr.y > p.y + halfH - 16 && pr.vy > 0) { pr.vy = -pr.vy; pr.hitIds.clear(); }
      }

      if (pr.kind === 'fireball' && Math.random() < 0.6) {
        this.particles.push({ x: pr.x, y: pr.y, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40, size: 4, color: Math.random() < 0.5 ? '#f97316' : '#fde047', life: 0.2, maxLife: 0.2 });
      } else if (pr.kind === 'frost' && Math.random() < 0.5) {
        this.particles.push({ x: pr.x, y: pr.y, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, size: 3, color: '#7dd3fc', life: 0.2, maxLife: 0.2 });
      }

      let remove = pr.life <= 0;

      if (!remove) {
        for (const e of this.enemies) {
          if (pr.hitIds.has(e.id)) continue;
          if (Math.hypot(e.x - pr.x, e.y - pr.y) <= e.radius + pr.radius) {
            pr.hitIds.add(e.id);
            if ((pr.kind === 'fireball' || pr.kind === 'hammer') && pr.splashRadius) {
              this.explode(pr.x, pr.y, pr.splashRadius, pr.damage, pr.kind === 'hammer' ? '#facc15' : '#f97316');
              remove = true;
              break;
            } else {
              const spd = Math.hypot(pr.vx, pr.vy) || 1;
              const nx = pr.vx / spd;
              const ny = pr.vy / spd;
              if (pr.freezeDuration) {
                e.slowTimer = Math.max(e.slowTimer, pr.freezeDuration);
                this.spawnParticles(e.x, e.y, '#bae6fd', 5);
              }
              const killed = this.damageEnemy(e, pr.damage, Boolean(pr.evolved), nx * 85, ny * 85);
              if (killed && pr.kind === 'lance' && (p.weapons.sig_bloodlance ?? 0) >= 5) {
                p.hp = Math.min(p.maxHp, p.hp + 2);
              }

              if (pr.bounces && pr.bounces > 0) {
                const nextTarget = this.findNearestEnemy(pr.x, pr.y, 340, pr.hitIds);
                if (nextTarget) {
                  const ang = Math.atan2(nextTarget.y - pr.y, nextTarget.x - pr.x);
                  pr.vx = Math.cos(ang) * spd;
                  pr.vy = Math.sin(ang) * spd;
                  pr.bounces--;
                  continue;
                }
              }

              pr.pierce--;
              if (pr.pierce <= 0) {
                remove = true;
                break;
              }
            }
          }
        }
      }

      if (!remove && this.checkTorchHit(pr.x, pr.y, pr.radius + 8)) {
        if ((pr.kind === 'fireball' || pr.kind === 'hammer') && pr.splashRadius) {
          this.explode(pr.x, pr.y, pr.splashRadius, pr.damage, pr.kind === 'hammer' ? '#facc15' : '#f97316');
          remove = true;
        }
      }

      if (remove) this.projectiles.splice(i, 1);
    }
  }

  private explode(x: number, y: number, radius: number, damage: number, color = '#f97316'): void {
    this.explosions.push({ x, y, radius, life: 0.28, maxLife: 0.28, color });
    this.screenShake = Math.max(this.screenShake, 5);
    this.spawnParticles(x, y, color, 14);
    for (const e of this.enemies) {
      const dist = Math.hypot(e.x - x, e.y - y);
      if (dist <= radius + e.radius) {
        const nx = (e.x - x) / (dist || 1);
        const ny = (e.y - y) / (dist || 1);
        this.damageEnemy(e, damage, true, nx * 165, ny * 165);
      }
    }
  }

  private damageEnemy(e: Enemy, amount: number, isCrit: boolean, knockX: number, knockY: number): boolean {
    if (e.hp <= 0) return false;
    const scaled = Math.max(1, Math.round(amount * this.player.damageMult));
    e.hp -= scaled;
    e.hitFlash = 0.12;
    const resist = e.isBoss ? 0.18 : 1;
    e.knockVx += knockX * resist;
    e.knockVy += knockY * resist;

    audio.playHit();
    this.addText(
      e.x + (Math.random() - 0.5) * 14,
      e.y - e.radius,
      String(scaled),
      isCrit ? '#fde047' : '#f8fafc',
      isCrit ? 1.15 : 0.9
    );

    if (e.hp <= 0) {
      this.onEnemyKilled(e);
      return true;
    }
    return false;
  }

  private onEnemyKilled(e: Enemy): void {
    this.kills++;
    progress.recordKill(e.isBoss, this.kills);
    this.spawnParticles(e.x, e.y, e.isBoss ? '#ef4444' : '#b91c1c', e.isBoss ? 26 : 8);

    if (e.isBoss) {
      this.pickups.push({ x: e.x, y: e.y, kind: 'chest', value: 0, magnetized: false, bobOffset: Math.random() * 6 });
      this.screenShake = 12;
      this.addText(e.x, e.y - 24, '보스 처치! 보물상자 드랍!', '#fde047', 1.25);
    } else {
      const gemKind: PickupKind = e.xpValue >= 10 ? 'xp_large' : e.xpValue >= 5 ? 'xp_medium' : 'xp_small';
      this.pickups.push({ x: e.x, y: e.y, kind: gemKind, value: e.xpValue, magnetized: false, bobOffset: Math.random() * 6 });
    }
  }

  private checkTorchHit(x: number, y: number, radius: number): boolean {
    let hit = false;
    for (let i = this.torches.length - 1; i >= 0; i--) {
      const t = this.torches[i];
      if (Math.hypot(t.x - x, t.y - y) <= radius + 16) {
        this.torches.splice(i, 1);
        this.spawnParticles(t.x, t.y, '#fb923c', 10);
        const r = Math.random();
        if (r < 0.36) {
          this.pickups.push({ x: t.x, y: t.y, kind: 'meat', value: 30, magnetized: false, bobOffset: 0 });
        } else if (r < 0.56) {
          this.pickups.push({ x: t.x, y: t.y, kind: 'magnet', value: 0, magnetized: false, bobOffset: 0 });
        } else {
          this.pickups.push({ x: t.x, y: t.y, kind: 'xp_medium', value: 6, magnetized: false, bobOffset: 0 });
        }
        hit = true;
      }
    }
    return hit;
  }

  private updateEnemies(dt: number): void {
    const p = this.player;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (this.enemies[i].hp <= 0) this.enemies.splice(i, 1);
    }

    const maxRecycleDist = Math.hypot(this.width * 0.5, this.height * 0.5) + 420;
    const len = this.enemies.length;
    for (let i = 0; i < len; i++) {
      const e = this.enemies[i];
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;

      if (!e.isBoss && dist > maxRecycleDist) {
        const pos = this.getSpawnPoint(48);
        e.x = pos.x;
        e.y = pos.y;
        continue;
      }

      const slowFactor = e.slowTimer > 0 ? 0.52 : 1;
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

      e.vx = (dx / dist) * e.speed * slowFactor;
      e.vy = (dy / dist) * e.speed * slowFactor;

      for (let j = i + 1; j < Math.min(len, i + 18); j++) {
        const other = this.enemies[j];
        const sx = e.x - other.x;
        const sy = e.y - other.y;
        const minD = e.radius + other.radius;
        const sq = sx * sx + sy * sy;
        if (sq > 0.01 && sq < minD * minD) {
          const d = Math.sqrt(sq);
          const overlap = (minD - d) * 0.35;
          e.x += (sx / d) * overlap;
          e.y += (sy / d) * overlap;
          other.x -= (sx / d) * overlap;
          other.y -= (sy / d) * overlap;
        }
      }

      e.x += (e.vx + e.knockVx) * dt;
      e.y += (e.vy + e.knockVy) * dt;
      e.knockVx *= Math.pow(0.05, dt);
      e.knockVy *= Math.pow(0.05, dt);

      if (dist < e.radius + 13 && p.invulnTimer <= 0) {
        p.hp -= e.damage;
        p.invulnTimer = 0.45;
        this.screenShake = 8;
        audio.playHurt();
        this.spawnParticles(p.x, p.y, '#ef4444', 10);
        this.addText(p.x, p.y - 24, `-${e.damage}`, '#f87171', 1.1);

        if (p.hp <= 0) {
          p.hp = 0;
          this.state = 'gameover';
          audio.playGameOver();
          progress.recordRunProgress(this.elapsed, p.level, false);
          this.emitHud();
          this.callbacks.onGameEnd(false, this.elapsed, this.kills, p.level);
          return;
        }
      }
    }
  }

  private updatePickups(dt: number): void {
    const p = this.player;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      const dx = p.x - pk.x;
      const dy = p.y - pk.y;
      const dist = Math.hypot(dx, dy);

      if (dist < p.pickupRadius && pk.kind !== 'chest') pk.magnetized = true;
      if (pk.magnetized) {
        pk.x += (dx / (dist || 1)) * 480 * dt;
        pk.y += (dy / (dist || 1)) * 480 * dt;
      }
      if (dist < 22) {
        this.pickups.splice(i, 1);
        this.collectPickup(pk);
      }
    }
  }

  private collectPickup(pk: Pickup): void {
    const p = this.player;
    if (pk.kind.startsWith('xp_')) {
      audio.playGem();
      p.xp += pk.value;
      if (p.xp >= p.xpToNext) {
        p.xp -= p.xpToNext;
        p.level++;
        p.xpToNext = Math.round(10 + p.level * 8 + Math.pow(p.level, 1.45) * 2.2);
        progress.recordRunProgress(this.elapsed, p.level, false);
        this.triggerLevelUp();
      }
    } else if (pk.kind === 'meat') {
      audio.playChest();
      p.hp = Math.min(p.maxHp, p.hp + pk.value);
      this.addText(p.x, p.y - 24, `+${pk.value} HP`, '#4ade80', 1.15);
    } else if (pk.kind === 'magnet') {
      audio.playChest();
      this.addText(p.x, p.y - 28, '자석 발동!', '#38bdf8', 1.2);
      for (const other of this.pickups) {
        if (other.kind.startsWith('xp_')) other.magnetized = true;
      }
    } else if (pk.kind === 'chest') {
      audio.playChest();
      p.hp = Math.min(p.maxHp, p.hp + 40);
      this.addText(p.x, p.y - 32, '보물상자 개봉!', '#fde047', 1.3);
      this.triggerLevelUp();
    }
  }

  private triggerLevelUp(): void {
    audio.playLevelUp();
    this.state = 'levelup';
    this.currentUpgradeOptions = generateUpgradeOptions(this.player, this.selectedHero, 3);
    this.emitHud();
    this.callbacks.onLevelUp(this.currentUpgradeOptions);
  }

  private updateEffects(dt: number): void {
    const p = this.player;
    for (let i = this.groundPools.length - 1; i >= 0; i--) {
      const pool = this.groundPools[i];
      pool.life -= dt;
      pool.tickTimer -= dt;

      if (pool.followPlayer) {
        const dx = p.x - pool.x;
        const dy = p.y - pool.y;
        const d = Math.hypot(dx, dy);
        if (d > 40) {
          pool.x += (dx / d) * 145 * dt;
          pool.y += (dy / d) * 145 * dt;
        }
      }

      if (pool.style === 'turret') {
        if (pool.tickTimer <= 0) {
          pool.tickTimer = Math.max(0.28, 0.65 - (p.weapons.sig_turret ?? 1) * 0.08);
          const target = this.findNearestEnemy(pool.x, pool.y, 440);
          if (target) {
            const ang = Math.atan2(target.y - pool.y, target.x - pool.x);
            this.projectiles.push({
              x: pool.x,
              y: pool.y,
              vx: Math.cos(ang) * 580,
              vy: Math.sin(ang) * 580,
              radius: 7,
              damage: pool.damage,
              pierce: (p.weapons.sig_turret ?? 1) >= 5 ? 3 : 1,
              life: 1.2,
              kind: 'arrow',
              hitIds: new Set(),
            });
          }
        }
      } else {
        if (pool.pullStrength) {
          for (const e of this.enemies) {
            const dx = pool.x - e.x;
            const dy = pool.y - e.y;
            const d = Math.hypot(dx, dy);
            if (d > 10 && d < pool.radius * 1.45) {
              const pull = pool.pullStrength * (e.isBoss ? 0.2 : 1) * dt;
              e.x += (dx / d) * pull;
              e.y += (dy / d) * pull;
            }
          }
        }
        if (pool.tickTimer <= 0) {
          pool.tickTimer = 0.28;
          for (const e of this.enemies) {
            if (Math.hypot(e.x - pool.x, e.y - pool.y) <= pool.radius + e.radius) {
              if (pool.slowDuration) e.slowTimer = Math.max(e.slowTimer, pool.slowDuration);
              this.damageEnemy(e, pool.damage, false, 0, 0);
            }
          }
          this.checkTorchHit(pool.x, pool.y, pool.radius);
        }
      }
      if (pool.life <= 0) this.groundPools.splice(i, 1);
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }
    for (let i = this.katanaSlashes.length - 1; i >= 0; i--) {
      this.katanaSlashes[i].life -= dt;
      if (this.katanaSlashes[i].life <= 0) this.katanaSlashes.splice(i, 1);
    }
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= dt;
      if (this.beams[i].life <= 0) this.beams.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      this.rings[i].life -= dt;
      if (this.rings[i].life <= 0) this.rings.splice(i, 1);
    }
    for (let i = this.lightnings.length - 1; i >= 0; i--) {
      this.lightnings[i].life -= dt;
      if (this.lightnings[i].life <= 0) this.lightnings.splice(i, 1);
    }
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      this.explosions[i].life -= dt;
      if (this.explosions[i].life <= 0) this.explosions.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const tx = this.texts[i];
      tx.y += tx.vy * dt;
      tx.life -= dt;
      if (tx.life <= 0) this.texts.splice(i, 1);
    }
  }

  private findNearestEnemy(x: number, y: number, maxRange: number, exclude?: Set<number>): Enemy | null {
    let best: Enemy | null = null;
    let bestDist = maxRange;
    for (const e of this.enemies) {
      if (e.hp <= 0 || exclude?.has(e.id)) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  private spawnParticles(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 140;
      const life = 0.25 + Math.random() * 0.3;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 3 + Math.floor(Math.random() * 3),
        color,
        life,
        maxLife: life,
      });
    }
  }

  private addText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.texts.push({ x, y, vy: -38, text, color, life: 0.65, maxLife: 0.65, scale });
  }

  private emitHud(): void {
    const boss = this.enemies.find((e) => e.isBoss);
    this.callbacks.onHudUpdate({
      state: this.state,
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      xp: this.player.xp,
      xpToNext: this.player.xpToNext,
      level: this.player.level,
      elapsed: this.elapsed,
      kills: this.kills,
      wave: this.getWave(),
      weapons: { ...this.player.weapons },
      evolved: { ...this.player.evolved },
      passives: { ...this.player.passives },
      boss: boss ? { name: 'BLOOD REAPER', hp: boss.hp, maxHp: boss.maxHp } : null,
    });
  }

  // ================= RENDER =================

  private render(): void {
    const ctx = this.ctx;
    const p = this.player;

    const shakeX = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    const shakeY = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    const camX = p.x - this.width * 0.5 + shakeX;
    const camY = p.y - this.height * 0.5 + shakeY;

    ctx.fillStyle = '#120d17';
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.save();
    ctx.translate(-Math.round(camX), -Math.round(camY));

    this.drawGround(ctx, camX, camY);
    this.drawGroundPools(ctx);
    this.drawAura(ctx);
    this.drawTorches(ctx);
    this.drawPickups(ctx);
    this.drawEnemies(ctx);
    this.drawPlayer(ctx);
    this.drawOrbitWeapons(ctx);
    this.drawProjectiles(ctx);
    this.drawBeams(ctx);
    this.drawRings(ctx);
    this.drawSlashes(ctx);
    this.drawKatanaSlashes(ctx);
    this.drawExplosions(ctx);
    this.drawLightnings(ctx);
    this.drawParticles(ctx);
    this.drawFloatingTexts(ctx);

    ctx.restore();

    const grad = ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.5,
      Math.min(this.width, this.height) * 0.32,
      this.width * 0.5,
      this.height * 0.5,
      Math.max(this.width, this.height) * 0.72
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(5,2,9,0.58)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    if (this.touchActive && this.state === 'playing') {
      ctx.save();
      ctx.strokeStyle = 'rgba(240, 196, 90, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.touchOriginX, this.touchOriginY, 44, 0, Math.PI * 2);
      ctx.stroke();

      const dx = this.touchCurrX - this.touchOriginX;
      const dy = this.touchCurrY - this.touchOriginY;
      const len = Math.min(36, Math.hypot(dx, dy));
      const ang = Math.atan2(dy, dx);
      ctx.fillStyle = 'rgba(240, 196, 90, 0.55)';
      ctx.beginPath();
      ctx.arc(this.touchOriginX + Math.cos(ang) * len, this.touchOriginY + Math.sin(ang) * len, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private tileHash(tx: number, ty: number): number {
    let n = tx * 374761393 + ty * 668265263;
    n = (n ^ (n >> 13)) * 1274126177;
    return ((n ^ (n >> 16)) >>> 0) / 4294967295;
  }

  private drawGround(ctx: CanvasRenderingContext2D, camX: number, camY: number): void {
    const startX = Math.floor(camX / TILE_SIZE) - 1;
    const endX = Math.ceil((camX + this.width) / TILE_SIZE) + 1;
    const startY = Math.floor(camY / TILE_SIZE) - 1;
    const endY = Math.ceil((camY + this.height) / TILE_SIZE) + 1;

    for (let ty = startY; ty <= endY; ty++) {
      for (let tx = startX; tx <= endX; tx++) {
        const x = tx * TILE_SIZE;
        const y = ty * TILE_SIZE;
        const h = this.tileHash(tx, ty);
        let tileIdx = 0;
        if (h > 0.92) tileIdx = 7;
        else if (h > 0.85) tileIdx = 6;
        else if (h > 0.78) tileIdx = 5;
        else if (h > 0.70) tileIdx = 4;
        else if (h > 0.60) tileIdx = 3;
        else if (h > 0.48) tileIdx = 2;
        else if (h > 0.34) tileIdx = 1;
        ctx.drawImage(this.sprites.floors[tileIdx], x, y);
        if (h > 0.965) ctx.drawImage(this.sprites.skull, x + 8, y + 10);
      }
    }
  }

  private drawGroundPools(ctx: CanvasRenderingContext2D): void {
    for (const pool of this.groundPools) {
      const fade = Math.min(1, pool.life / 0.6);
      const pulse = 0.94 + Math.sin(this.elapsed * 9) * 0.06;
      ctx.save();
      ctx.globalAlpha = fade;

      if (pool.style === 'turret') {
        ctx.fillStyle = '#334155';
        ctx.fillRect(pool.x - 14, pool.y - 10, 28, 20);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.strokeRect(pool.x - 14, pool.y - 10, 28, 20);
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(pool.x, pool.y, 5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const palette: Record<string, [string, string, string]> = {
          holy: ['rgba(56,189,248,0.42)', 'rgba(37,99,235,0.22)', 'rgba(125,211,252,0.55)'],
          poison: ['rgba(74,222,128,0.38)', 'rgba(22,163,74,0.2)', 'rgba(134,239,172,0.5)'],
          void: ['rgba(139,92,246,0.55)', 'rgba(30,27,75,0.45)', 'rgba(196,181,253,0.75)'],
          trap: ['rgba(34,197,94,0.32)', 'rgba(20,83,45,0.25)', 'rgba(74,222,128,0.6)'],
        };
        const [c1, c2, stroke] = palette[pool.style];
        const grad = ctx.createRadialGradient(pool.x, pool.y, 4, pool.x, pool.y, pool.radius * pulse);
        grad.addColorStop(0, c1);
        grad.addColorStop(0.7, c2);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(pool.x, pool.y, pool.radius * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pool.x, pool.y, pool.radius * pulse * 0.92, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawAura(ctx: CanvasRenderingContext2D): void {
    const lv = this.player.weapons.aura ?? 0;
    if (lv <= 0) return;
    const evo = Boolean(this.player.evolved.aura);
    const radius = evo ? 190 : 70 + lv * 18;
    const pulse = 0.88 + Math.sin(this.elapsed * 6) * 0.08;
    ctx.save();
    ctx.fillStyle = evo ? 'rgba(239, 68, 68, 0.12)' : 'rgba(253, 224, 71, 0.08)';
    ctx.strokeStyle = evo ? 'rgba(250, 204, 21, 0.6)' : 'rgba(253, 224, 71, 0.38)';
    ctx.lineWidth = evo ? 3 : 2;
    ctx.beginPath();
    ctx.arc(this.player.x, this.player.y, radius * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawTorches(ctx: CanvasRenderingContext2D): void {
    const spr = this.sprites.crate;
    const pulse = 0.88 + Math.sin(this.elapsed * 5) * 0.12;
    for (const t of this.torches) {
      const glow = ctx.createRadialGradient(t.x, t.y, 4, t.x, t.y, 46 * pulse);
      glow.addColorStop(0, 'rgba(251, 146, 60, 0.30)');
      glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 46 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(t.x, t.y + 18, 16, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(spr, Math.round(t.x - spr.width / 2), Math.round(t.y - spr.height / 2));
    }
  }

  private drawPickups(ctx: CanvasRenderingContext2D): void {
    for (const pk of this.pickups) {
      const spr = this.sprites.pickups[pk.kind];
      const bob = Math.sin(this.elapsed * 5 + pk.bobOffset) * 2.5;
      if (pk.kind === 'chest') {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
        ctx.beginPath();
        ctx.arc(pk.x, pk.y, 24, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.drawImage(spr, Math.round(pk.x - spr.width / 2), Math.round(pk.y - spr.height / 2 + bob));
    }
  }

  private drawEnemies(ctx: CanvasRenderingContext2D): void {
    for (const e of this.enemies) {
      const animSpeed = e.kind === 'bat' ? 10 : e.isBoss ? 6 : 8;
      const frame = ((Math.floor(this.elapsed * animSpeed + e.animOffset) % 4) + 4) % 4;
      const facingRight = this.player.x >= e.x;
      const set = this.sprites.enemies[e.kind];
      const spr =
        e.hitFlash > 0
          ? facingRight ? set.flashRight[frame] : set.flashLeft[frame]
          : facingRight ? set.right[frame] : set.left[frame];

      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + e.radius * 0.85, e.radius * 0.85, e.radius * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(spr, Math.round(e.x - spr.width / 2), Math.round(e.y - spr.height * 0.62));
    }
  }

  private drawPlayer(ctx: CanvasRenderingContext2D): void {
    const p = this.player;
    const heroSprites = this.sprites.heroes[this.selectedHero];
    const moving = Math.hypot(p.vx, p.vy) > 5;
    const animSet = moving ? heroSprites.run : heroSprites.idle;
    const rawFrame = Math.floor(moving ? p.animTime * 1.4 : this.elapsed * 5);
    const frame = ((rawFrame % 4) + 4) % 4;

    const spr =
      p.invulnTimer > 0.28
        ? p.facingX >= 0 ? heroSprites.hitRight : heroSprites.hitLeft
        : p.facingX >= 0 ? animSet.right[frame] : animSet.left[frame];

    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 16, 15, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 20) % 2 === 0) ctx.globalAlpha = 0.5;
    ctx.drawImage(spr, Math.round(p.x - spr.width / 2), Math.round(p.y - spr.height * 0.72));
    ctx.restore();

    const barW = 40;
    const barH = 5;
    const bx = Math.round(p.x - barW / 2);
    const by = Math.round(p.y + 23);
    ctx.fillStyle = '#140c18';
    ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
    ctx.fillStyle = '#3f0d12';
    ctx.fillRect(bx, by, barW, barH);
    ctx.fillStyle = p.hp / p.maxHp < 0.3 ? '#ef4444' : '#22c55e';
    ctx.fillRect(bx, by, Math.round(barW * Math.max(0, p.hp / p.maxHp)), barH);

    if (this.state === 'playing') {
      const aimLocked = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      const r = 34;
      ctx.save();
      ctx.translate(p.x + Math.cos(this.aimAngle) * r, p.y + Math.sin(this.aimAngle) * r);
      ctx.rotate(this.aimAngle);
      ctx.fillStyle = aimLocked ? '#facc15' : 'rgba(248, 113, 113, 0.8)';
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-4, -5);
      ctx.lineTo(-1, 0);
      ctx.lineTo(-4, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  private drawOrbitWeapons(ctx: CanvasRenderingContext2D): void {
    const lv = this.player.weapons.orbit ?? 0;
    if (lv <= 0) return;
    const evo = Boolean(this.player.evolved.orbit);
    const count = (evo ? 7 : lv === 1 ? 2 : lv <= 3 ? 3 : lv === 4 ? 4 : 5) + this.player.bonusAmount;
    const radius = evo ? 128 : 78 + lv * 10;
    const sword = this.sprites.weapons.orbitSword;

    for (let i = 0; i < count; i++) {
      const ang = this.orbitAngle + (Math.PI * 2 * i) / count;
      const ox = this.player.x + Math.cos(ang) * radius;
      const oy = this.player.y + Math.sin(ang) * radius;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(ang + Math.PI / 2);
      ctx.fillStyle = evo ? 'rgba(250, 204, 21, 0.45)' : 'rgba(250, 204, 21, 0.25)';
      ctx.beginPath();
      ctx.arc(0, 0, evo ? 22 : 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(sword, -sword.width / 2, -sword.height / 2);
      ctx.restore();
    }
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D): void {
    const wSpr = this.sprites.weapons;
    for (const pr of this.projectiles) {
      ctx.save();
      ctx.translate(pr.x, pr.y);
      if (pr.kind === 'axe') {
        ctx.rotate(pr.spin ?? 0);
        ctx.drawImage(wSpr.axe, -wSpr.axe.width / 2, -wSpr.axe.height / 2);
      } else if (pr.kind === 'boomerang') {
        ctx.rotate(pr.spin ?? 0);
        ctx.fillStyle = 'rgba(192, 132, 252, 0.25)';
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius + 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(wSpr.boomerang, -wSpr.boomerang.width / 2, -wSpr.boomerang.height / 2);
      } else if (pr.kind === 'cross') {
        ctx.rotate(pr.spin ?? 0);
        ctx.drawImage(wSpr.cross, -wSpr.cross.width / 2, -wSpr.cross.height / 2);
      } else if (pr.kind === 'hammer') {
        ctx.rotate(pr.spin ?? 0);
        ctx.drawImage(wSpr.hammer, -wSpr.hammer.width / 2, -wSpr.hammer.height / 2);
      } else if (pr.kind === 'chakram') {
        ctx.rotate(pr.spin ?? 0);
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#fecdd3';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius - 4, 0, Math.PI * 2);
        ctx.stroke();
      } else if (pr.kind === 'arcane') {
        ctx.fillStyle = 'rgba(168, 85, 247, 0.45)';
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e9d5ff';
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.rotate(Math.atan2(pr.vy, pr.vx) + Math.PI / 2);
        if (pr.kind === 'dagger') {
          ctx.drawImage(wSpr.dagger, -wSpr.dagger.width / 2, -wSpr.dagger.height / 2);
        } else if (pr.kind === 'frost') {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.38)';
          ctx.fillRect(-4, -18, 8, 36);
          ctx.drawImage(wSpr.frost, -wSpr.frost.width / 2, -wSpr.frost.height / 2);
        } else if (pr.kind === 'arrow' || pr.kind === 'seraph') {
          ctx.fillStyle = pr.kind === 'seraph' ? 'rgba(254, 240, 138, 0.45)' : 'rgba(250, 204, 21, 0.28)';
          ctx.fillRect(-3, -10, 6, 22);
          ctx.drawImage(wSpr.arrow, -wSpr.arrow.width / 2, -wSpr.arrow.height / 2);
        } else if (pr.kind === 'lance') {
          ctx.fillStyle = 'rgba(239, 68, 68, 0.38)';
          ctx.fillRect(-5, -20, 10, 40);
          ctx.drawImage(wSpr.lance, -wSpr.lance.width / 2, -wSpr.lance.height / 2);
        } else if (pr.kind === 'windblade') {
          ctx.strokeStyle = '#4ade80';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 6, 14, -Math.PI * 0.85, -Math.PI * 0.15);
          ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(249, 115, 22, 0.45)';
          ctx.beginPath();
          ctx.arc(0, 0, pr.radius + 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ea580c';
          ctx.beginPath();
          ctx.arc(0, 0, pr.radius - 1, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(0, -2, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  private drawBeams(ctx: CanvasRenderingContext2D): void {
    for (const b of this.beams) {
      const alpha = b.life / b.maxLife;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = b.color;
      ctx.fillRect(0, -b.width / 2, b.length, b.width);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, -b.width / 5, b.length, (b.width * 2) / 5);
      ctx.restore();
    }
  }

  private drawRings(ctx: CanvasRenderingContext2D): void {
    for (const r of this.rings) {
      const t = 1 - r.life / r.maxLife;
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 6 * (1 - t) + 2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.maxRadius * (0.25 + t * 0.75), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawSlashes(ctx: CanvasRenderingContext2D): void {
    for (const s of this.slashes) {
      const alpha = s.life / s.maxLife;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.color ?? '#dc2626';
      ctx.beginPath();
      ctx.ellipse(0, 0, s.width * 0.5, s.height * 0.34, 0, -0.4, Math.PI * 0.65);
      ctx.fill();
      ctx.strokeStyle = '#fecaca';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-s.width * 0.48, 4);
      ctx.quadraticCurveTo(0, -s.height * 0.48, s.width * 0.48, 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawKatanaSlashes(ctx: CanvasRenderingContext2D): void {
    for (const k of this.katanaSlashes) {
      const alpha = k.life / k.maxLife;
      const r = k.size * 0.9;
      ctx.save();
      ctx.translate(k.x, k.y);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = k.color ?? '#f43f5e';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(-r, -r);
      ctx.lineTo(r, r);
      ctx.moveTo(r, -r);
      ctx.lineTo(-r, r);
      ctx.stroke();
      ctx.strokeStyle = '#fff1f2';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-r, -r);
      ctx.lineTo(r, r);
      ctx.moveTo(r, -r);
      ctx.lineTo(-r, r);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawExplosions(ctx: CanvasRenderingContext2D): void {
    for (const ex of this.explosions) {
      const t = 1 - ex.life / ex.maxLife;
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.fillStyle = ex.color;
      ctx.beginPath();
      ctx.arc(ex.x, ex.y, ex.radius * (0.4 + t * 0.65), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawLightnings(ctx: CanvasRenderingContext2D): void {
    for (const lt of this.lightnings) {
      const alpha = lt.life / lt.maxLife;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(147, 197, 253, 0.28)';
      ctx.beginPath();
      ctx.arc(lt.x, lt.y, lt.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#eff6ff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(lt.x + 14, lt.y - 420);
      ctx.lineTo(lt.x - 16, lt.y - 280);
      ctx.lineTo(lt.x + 18, lt.y - 160);
      ctx.lineTo(lt.x - 10, lt.y - 60);
      ctx.lineTo(lt.x, lt.y);
      ctx.stroke();
      ctx.strokeStyle = lt.color ?? '#60a5fa';
      ctx.lineWidth = 8;
      ctx.globalAlpha = alpha * 0.45;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const pt of this.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D): void {
    ctx.textAlign = 'center';
    for (const tx of this.texts) {
      ctx.globalAlpha = Math.max(0, tx.life / tx.maxLife);
      ctx.font = `bold ${Math.round(13 * tx.scale)}px "Press Start 2P", monospace`;
      ctx.fillStyle = '#000';
      ctx.fillText(tx.text, Math.round(tx.x) + 1, Math.round(tx.y) + 1);
      ctx.fillStyle = tx.color;
      ctx.fillText(tx.text, Math.round(tx.x), Math.round(tx.y));
    }
    ctx.globalAlpha = 1;
  }
}
