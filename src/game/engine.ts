import { audio } from './audio';
import { HERO_DEFS } from './heroes';
import type { SpriteBank } from './sprites';
import type {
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
  Pickup,
  PickupKind,
  Player,
  Projectile,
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
  passives: Player['passives'];
  boss: { name: string; hp: number; maxHp: number } | null;
}

export interface EngineCallbacks {
  onHudUpdate: (snap: HudSnapshot) => void;
  onLevelUp: (options: UpgradeOption[]) => void;
  onGameEnd: (victory: boolean, elapsed: number, kills: number, level: number) => void;
}

const VICTORY_TIME = 600; // 10 minutes to survive for dawn victory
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
  private screenShake = 0;
  private orbitAngle = 0;
  private orbitHitCooldowns = new Map<number, number>();
  private weaponTimers: Record<WeaponId, number> = {
    whip: 0,
    orbit: 0,
    dagger: 0,
    fireball: 0,
    lightning: 0,
    aura: 0,
    axe: 0,
    boomerang: 0,
    frost: 0,
    holywater: 0,
    katana: 0,
    bow: 0,
  };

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
      passives: {},
    };

    this.enemies = [];
    this.projectiles = [];
    this.slashes = [];
    this.katanaSlashes = [];
    this.groundPools = [];
    this.lightnings = [];
    this.explosions = [];
    this.pickups = [];
    this.torches = [];
    this.particles = [];
    this.texts = [];
    this.orbitHitCooldowns.clear();

    this.elapsed = 0;
    this.kills = 0;
    this.spawnTimer = 0.2;
    this.nextBossIdx = 0;
    this.torchSpawnTimer = 2;
    this.screenShake = 0;
    this.orbitAngle = 0;
    this.weaponTimers = {
      whip: 0.2,
      orbit: 0,
      dagger: 0.3,
      fireball: 0.5,
      lightning: 0.6,
      aura: 0.1,
      axe: 0.4,
      boomerang: 0.4,
      frost: 0.5,
      holywater: 0.7,
      katana: 0.45,
      bow: 0.35,
    };

    // Spawn initial torches around player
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

    // Spawn an immediate opening pack just outside the viewport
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

    // Mouse aiming
    window.addEventListener('mousemove', (e) => {
      this.mouseX = e.clientX;
      this.mouseY = e.clientY;
      this.hasMouseMoved = true;
    });

    // Touch / virtual joystick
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
    // Boss milestones
    if (this.nextBossIdx < this.bossMilestones.length && this.elapsed >= this.bossMilestones[this.nextBossIdx]) {
      this.nextBossIdx++;
      this.spawnBoss();
    }

    // Regular enemy waves
    this.spawnTimer -= dt;
    const wave = this.getWave();
    const maxEnemies = Math.min(180, 24 + wave * 16);

    if (this.spawnTimer <= 0 && this.enemies.length < maxEnemies) {
      const interval = Math.max(0.18, 0.95 - wave * 0.08);
      this.spawnTimer = interval;

      const batch = Math.min(5, 1 + Math.floor(wave / 2));
      for (let i = 0; i < batch; i++) {
        this.spawnEnemy(this.pickEnemyKind(wave));
      }
    }

    // Destructible torches
    this.torchSpawnTimer -= dt;
    if (this.torchSpawnTimer <= 0 && this.torches.length < 14) {
      this.torchSpawnTimer = 5.5;
      const ang = Math.random() * Math.PI * 2;
      const dist = Math.max(this.width, this.height) * 0.55 + 120;
      this.torches.push({
        x: this.player.x + Math.cos(ang) * dist,
        y: this.player.y + Math.sin(ang) * dist,
        hp: 1,
        hitFlash: 0,
      });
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
      // Top edge
      ox = (Math.random() * 2 - 1) * (halfW + margin);
      oy = -(halfH + margin);
    } else if (side === 1) {
      // Bottom edge
      ox = (Math.random() * 2 - 1) * (halfW + margin);
      oy = halfH + margin;
    } else if (side === 2) {
      // Left edge
      ox = -(halfW + margin);
      oy = (Math.random() * 2 - 1) * (halfH + margin);
    } else {
      // Right edge
      ox = halfW + margin;
      oy = (Math.random() * 2 - 1) * (halfH + margin);
    }

    return { x: this.player.x + ox, y: this.player.y + oy };
  }

  private spawnEnemy(kind: EnemyKind): void {
    const pos = this.getSpawnPoint(48);
    const scale = 1 + this.elapsed / 160;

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

  private updateWeapons(dt: number): void {
    const p = this.player;
    const cd = p.cooldownMult;

    // 1. Blood Whip
    const whipLv = p.weapons.whip ?? 0;
    if (whipLv > 0) {
      this.weaponTimers.whip -= dt;
      if (this.weaponTimers.whip <= 0) {
        const baseCd = whipLv >= 4 ? 0.95 : 1.25;
        this.weaponTimers.whip = baseCd * cd;
        this.fireWhip(whipLv);
      }
    }

    // 2. Sacred Orbit
    const orbitLv = p.weapons.orbit ?? 0;
    if (orbitLv > 0) {
      const speed = 2.6 + orbitLv * 0.55;
      this.orbitAngle += dt * speed;
      const count = (orbitLv === 1 ? 2 : orbitLv <= 3 ? 3 : orbitLv === 4 ? 4 : 5) + p.bonusAmount;
      const radius = 78 + orbitLv * 10;
      const dmg = 14 + orbitLv * 7;

      // Decay orbit cooldowns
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
          const dist = Math.hypot(e.x - ox, e.y - oy);
          if (dist < e.radius + 16) {
            this.orbitHitCooldowns.set(e.id, 0.35);
            const push = 160 + orbitLv * 25;
            const nx = (e.x - p.x) / (Math.hypot(e.x - p.x, e.y - p.y) || 1);
            const ny = (e.y - p.y) / (Math.hypot(e.x - p.x, e.y - p.y) || 1);
            this.damageEnemy(e, dmg, false, nx * push, ny * push);
          }
        }
        this.checkTorchHit(ox, oy, 18);
      }
    }

    // 3. Silver Daggers
    const daggerLv = p.weapons.dagger ?? 0;
    if (daggerLv > 0) {
      this.weaponTimers.dagger -= dt;
      if (this.weaponTimers.dagger <= 0) {
        const baseCd = Math.max(0.32, 0.72 - daggerLv * 0.08);
        this.weaponTimers.dagger = baseCd * cd;
        this.fireDaggers(daggerLv);
      }
    }

    // 4. Hellfire Wand
    const fireLv = p.weapons.fireball ?? 0;
    if (fireLv > 0) {
      this.weaponTimers.fireball -= dt;
      if (this.weaponTimers.fireball <= 0) {
        const baseCd = Math.max(1.15, 2.2 - fireLv * 0.2);
        this.weaponTimers.fireball = baseCd * cd;
        this.fireFireballs(fireLv);
      }
    }

    // 5. Judgment Lightning
    const lightLv = p.weapons.lightning ?? 0;
    if (lightLv > 0) {
      this.weaponTimers.lightning -= dt;
      if (this.weaponTimers.lightning <= 0) {
        const baseCd = Math.max(1.2, 2.5 - lightLv * 0.24);
        this.weaponTimers.lightning = baseCd * cd;
        this.fireLightning(lightLv);
      }
    }

    // 6. Hallowed Aura
    const auraLv = p.weapons.aura ?? 0;
    if (auraLv > 0) {
      this.weaponTimers.aura -= dt;
      if (this.weaponTimers.aura <= 0) {
        this.weaponTimers.aura = Math.max(0.24, 0.48 - auraLv * 0.05) * cd;
        const radius = 70 + auraLv * 18;
        const dmg = 6 + auraLv * 4;
        for (const e of this.enemies) {
          const dist = Math.hypot(e.x - p.x, e.y - p.y);
          if (dist <= radius + e.radius) {
            const nx = (e.x - p.x) / (dist || 1);
            const ny = (e.y - p.y) / (dist || 1);
            e.slowTimer = 0.6;
            this.damageEnemy(e, dmg, false, nx * (75 + auraLv * 16), ny * (75 + auraLv * 16));
          }
        }
        this.checkTorchHit(p.x, p.y, radius);
      }
    }

    // 7. Executioner's Axe
    const axeLv = p.weapons.axe ?? 0;
    if (axeLv > 0) {
      this.weaponTimers.axe -= dt;
      if (this.weaponTimers.axe <= 0) {
        const baseCd = Math.max(1.05, 1.9 - axeLv * 0.17);
        this.weaponTimers.axe = baseCd * cd;
        this.fireAxe(axeLv);
      }
    }

    // 8. Returning Cleaver (Boomerang)
    const boomLv = p.weapons.boomerang ?? 0;
    if (boomLv > 0) {
      this.weaponTimers.boomerang -= dt;
      if (this.weaponTimers.boomerang <= 0) {
        const baseCd = Math.max(1.1, 2.05 - boomLv * 0.19);
        this.weaponTimers.boomerang = baseCd * cd;
        this.fireBoomerang(boomLv);
      }
    }

    // 9. Frost Lance
    const frostLv = p.weapons.frost ?? 0;
    if (frostLv > 0) {
      this.weaponTimers.frost -= dt;
      if (this.weaponTimers.frost <= 0) {
        const baseCd = Math.max(0.85, 1.65 - frostLv * 0.16);
        this.weaponTimers.frost = baseCd * cd;
        this.fireFrost(frostLv);
      }
    }

    // 10. Consecrated Flask (Holy Water)
    const holyLv = p.weapons.holywater ?? 0;
    if (holyLv > 0) {
      this.weaponTimers.holywater -= dt;
      if (this.weaponTimers.holywater <= 0) {
        const baseCd = Math.max(1.8, 3.2 - holyLv * 0.28);
        this.weaponTimers.holywater = baseCd * cd;
        this.fireHolyWater(holyLv);
      }
    }

    // 11. Moonlight Katana
    const katanaLv = p.weapons.katana ?? 0;
    if (katanaLv > 0) {
      this.weaponTimers.katana -= dt;
      if (this.weaponTimers.katana <= 0) {
        const baseCd = Math.max(0.8, 1.55 - katanaLv * 0.15);
        this.weaponTimers.katana = baseCd * cd;
        this.fireKatana(katanaLv);
      }
    }

    // 12. Shadow Bow
    const bowLv = p.weapons.bow ?? 0;
    if (bowLv > 0) {
      this.weaponTimers.bow -= dt;
      if (this.weaponTimers.bow <= 0) {
        const baseCd = Math.max(0.55, 1.18 - bowLv * 0.12);
        this.weaponTimers.bow = baseCd * cd;
        this.fireBow(bowLv);
      }
    }
  }

  private fireWhip(lv: number): void {
    const p = this.player;
    const width = 120 + lv * 18;
    const height = 46 + lv * 6;
    const baseDmg = 20 + lv * 11;
    const critChance = lv >= 3 ? 0.35 : 0.12;
    const angles = lv >= 2 ? [this.aimAngle, this.aimAngle + Math.PI] : [this.aimAngle];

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
        life: 0.18,
        maxLife: 0.18,
      });

      for (const e of this.enemies) {
        // Transform enemy position into rotated slash box space
        const rx = e.x - cx;
        const ry = e.y - cy;
        const localX = rx * cos + ry * sin;
        const localY = -rx * sin + ry * cos;

        if (
          Math.abs(localX) <= width * 0.5 + e.radius &&
          Math.abs(localY) <= height * 0.5 + e.radius
        ) {
          const isCrit = Math.random() < critChance;
          const dmg = isCrit ? Math.round(baseDmg * 1.75) : baseDmg;
          const killed = this.damageEnemy(e, dmg, isCrit, cos * 130, sin * 130);
          if (killed && lv >= 5) {
            p.hp = Math.min(p.maxHp, p.hp + 2);
          }
        }
      }

      this.checkTorchHit(cx, cy, width * 0.5);
    }
  }

  private fireDaggers(lv: number): void {
    const p = this.player;
    const target = this.findNearestEnemy(p.x, p.y, 520);
    let baseAngle = p.facingX >= 0 ? 0 : Math.PI;
    if (target) {
      baseAngle = Math.atan2(target.y - p.y, target.x - p.x);
    }

    const count = (lv === 1 ? 1 : lv <= 3 ? 2 : lv === 4 ? 3 : 4) + p.bonusAmount;
    const pierce = lv === 1 ? 1 : lv <= 3 ? 2 : 3;
    const dmg = 16 + lv * 7;
    const speed = 560;

    audio.playDagger();
    for (let i = 0; i < count; i++) {
      const spread = (i - (count - 1) / 2) * 0.15;
      const ang = baseAngle + spread;
      this.projectiles.push({
        x: p.x,
        y: p.y,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        radius: 7,
        damage: dmg,
        pierce,
        life: 1.4,
        kind: 'dagger',
        hitIds: new Set(),
      });
    }
  }

  private fireFireballs(lv: number): void {
    const p = this.player;
    const count = (lv <= 2 ? 1 : lv <= 4 ? 2 : 3) + p.bonusAmount;
    const dmg = 34 + lv * 14;
    const splash = 58 + lv * 12;

    const candidates = this.enemies.filter((e) => Math.hypot(e.x - p.x, e.y - p.y) < 520);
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
        vx: Math.cos(ang) * 330,
        vy: Math.sin(ang) * 330,
        radius: 11,
        damage: dmg,
        pierce: 1,
        life: 1.8,
        kind: 'fireball',
        splashRadius: splash,
        hitIds: new Set(),
      });
    }
  }

  private fireLightning(lv: number): void {
    const p = this.player;
    const visible = this.enemies.filter(
      (e) => Math.abs(e.x - p.x) < this.width * 0.52 && Math.abs(e.y - p.y) < this.height * 0.52
    );
    if (visible.length === 0) return;

    const strikes = (lv === 1 ? 1 : lv <= 3 ? 2 : lv === 4 ? 3 : 5) + p.bonusAmount;
    const dmg = 38 + lv * 16;
    const radius = 50 + lv * 9;

    audio.playLightning();
    this.screenShake = Math.max(this.screenShake, 4);

    for (let i = 0; i < strikes; i++) {
      const target = visible[Math.floor(Math.random() * visible.length)];
      if (!target) continue;
      this.lightnings.push({
        x: target.x,
        y: target.y,
        life: 0.24,
        maxLife: 0.24,
        radius,
      });

      for (const e of this.enemies) {
        if (Math.hypot(e.x - target.x, e.y - target.y) <= radius + e.radius) {
          this.damageEnemy(e, dmg, true, 0, 0);
        }
      }
      this.spawnParticles(target.x, target.y, '#93c5fd', 10);
      this.checkTorchHit(target.x, target.y, radius);
    }
  }

  private fireAxe(lv: number): void {
    const p = this.player;
    const count = (lv === 1 ? 1 : lv <= 3 ? 2 : lv === 4 ? 3 : 4) + p.bonusAmount;
    const dmg = 32 + lv * 14;
    const radius = lv >= 3 ? 20 : 16;

    audio.playAxe();
    for (let i = 0; i < count; i++) {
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

  private fireBoomerang(lv: number): void {
    const p = this.player;
    const count = (lv === 1 ? 1 : lv <= 3 ? 2 : lv === 4 ? 3 : 4) + p.bonusAmount;
    const dmg = 26 + lv * 11;
    const speed = 440 + lv * 22;
    const target = this.findNearestEnemy(p.x, p.y, 560);
    const baseAng = target ? Math.atan2(target.y - p.y, target.x - p.x) : this.aimAngle;

    audio.playAxe();
    for (let i = 0; i < count; i++) {
      const ang = baseAng + (i - (count - 1) / 2) * 0.42;
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      this.projectiles.push({
        x: p.x,
        y: p.y,
        vx: dx * speed,
        vy: dy * speed,
        radius: lv >= 3 ? 18 : 14,
        damage: dmg,
        pierce: 999,
        life: 2.3,
        kind: 'boomerang',
        spin: 0,
        spinSpeed: 16,
        boomerangDirX: dx,
        boomerangDirY: dy,
        hitIds: new Set(),
      });
    }
  }

  private fireFrost(lv: number): void {
    const p = this.player;
    const count = (lv === 1 ? 1 : lv <= 3 ? 2 : lv === 4 ? 3 : 5) + p.bonusAmount;
    const dmg = 20 + lv * 10;
    const pierce = 3 + lv * 2;
    const target = this.findNearestEnemy(p.x, p.y, 580);
    const baseAng = target ? Math.atan2(target.y - p.y, target.x - p.x) : this.aimAngle;

    audio.playFrost();
    for (let i = 0; i < count; i++) {
      const ang = baseAng + (i - (count - 1) / 2) * 0.24;
      this.projectiles.push({
        x: p.x,
        y: p.y,
        vx: Math.cos(ang) * 460,
        vy: Math.sin(ang) * 460,
        radius: 10,
        damage: dmg,
        pierce,
        life: 1.7,
        kind: 'frost',
        freezeDuration: 1.6 + lv * 0.45,
        hitIds: new Set(),
      });
    }
  }

  private fireHolyWater(lv: number): void {
    const p = this.player;
    const count = (lv <= 2 ? 1 : lv <= 4 ? 2 : 3) + p.bonusAmount;
    const radius = 58 + lv * 13;
    const dmg = 10 + lv * 6;
    const duration = 3.2 + lv * 0.45;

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
      });
      this.spawnParticles(gx, gy, '#38bdf8', 10);
    }
  }

  private fireKatana(lv: number): void {
    const p = this.player;
    const nearby = this.enemies.filter((e) => Math.hypot(e.x - p.x, e.y - p.y) < 340);
    if (nearby.length === 0) return;

    const count = (lv === 1 ? 1 : lv <= 3 ? 2 : lv === 4 ? 3 : 5) + p.bonusAmount;
    const dmg = 26 + lv * 12;
    const size = 44 + lv * 8;
    const critChance = lv >= 5 ? 1 : lv >= 3 ? 0.65 : 0.4;

    audio.playKatana();
    for (let i = 0; i < count; i++) {
      const target = nearby[Math.floor(Math.random() * nearby.length)];
      if (!target) continue;
      this.katanaSlashes.push({
        x: target.x,
        y: target.y,
        size,
        life: 0.22,
        maxLife: 0.22,
      });

      for (const e of this.enemies) {
        if (Math.hypot(e.x - target.x, e.y - target.y) <= size + e.radius) {
          const isCrit = Math.random() < critChance;
          const finalDmg = isCrit ? Math.round(dmg * 1.9) : dmg;
          this.damageEnemy(e, finalDmg, isCrit, 0, 0);
        }
      }
      this.spawnParticles(target.x, target.y, '#fda4af', 8);
      this.checkTorchHit(target.x, target.y, size);
    }
  }

  private fireBow(lv: number): void {
    const p = this.player;
    const count = (lv === 1 ? 3 : lv === 2 ? 4 : lv <= 4 ? 5 : 7) + p.bonusAmount;
    const dmg = 14 + lv * 6;
    const pierce = lv >= 3 ? 2 : 1;
    const bounces = lv >= 5 ? 2 : lv >= 4 ? 1 : 0;
    const spreadStep = 0.14;

    audio.playBow();
    for (let i = 0; i < count; i++) {
      const ang = this.aimAngle + (i - (count - 1) / 2) * spreadStep;
      this.projectiles.push({
        x: p.x,
        y: p.y,
        vx: Math.cos(ang) * 580,
        vy: Math.sin(ang) * 580,
        radius: 7,
        damage: dmg,
        pierce,
        bounces,
        life: 1.35,
        kind: 'arrow',
        hitIds: new Set(),
      });
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      if (pr.gravity) {
        pr.vy += pr.gravity * dt;
      }
      if (pr.kind === 'boomerang' && pr.boomerangDirX !== undefined && pr.boomerangDirY !== undefined) {
        pr.vx -= pr.boomerangDirX * 760 * dt;
        pr.vy -= pr.boomerangDirY * 760 * dt;
      }
      if (pr.spin !== undefined && pr.spinSpeed !== undefined) {
        pr.spin += pr.spinSpeed * dt;
      }

      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;

      if (pr.kind === 'fireball' && Math.random() < 0.65) {
        this.particles.push({
          x: pr.x,
          y: pr.y,
          vx: (Math.random() - 0.5) * 40,
          vy: (Math.random() - 0.5) * 40,
          size: 4,
          color: Math.random() < 0.5 ? '#f97316' : '#fde047',
          life: 0.22,
          maxLife: 0.22,
        });
      } else if (pr.kind === 'frost' && Math.random() < 0.5) {
        this.particles.push({
          x: pr.x,
          y: pr.y,
          vx: (Math.random() - 0.5) * 30,
          vy: (Math.random() - 0.5) * 30,
          size: 3,
          color: '#7dd3fc',
          life: 0.2,
          maxLife: 0.2,
        });
      }

      let remove = pr.life <= 0;

      if (!remove) {
        for (const e of this.enemies) {
          if (pr.hitIds.has(e.id)) continue;
          const dist = Math.hypot(e.x - pr.x, e.y - pr.y);
          if (dist <= e.radius + pr.radius) {
            pr.hitIds.add(e.id);
            if (pr.kind === 'fireball' && pr.splashRadius) {
              this.explode(pr.x, pr.y, pr.splashRadius, pr.damage);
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
              this.damageEnemy(e, pr.damage, false, nx * 85, ny * 85);

              if (pr.bounces && pr.bounces > 0) {
                const nextTarget = this.enemies.find(
                  (cand) => cand.hp > 0 && !pr.hitIds.has(cand.id) && Math.hypot(cand.x - pr.x, cand.y - pr.y) < 320
                );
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
        if (pr.kind === 'fireball' && pr.splashRadius) {
          this.explode(pr.x, pr.y, pr.splashRadius, pr.damage);
          remove = true;
        }
      }

      if (remove) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  private explode(x: number, y: number, radius: number, damage: number): void {
    this.explosions.push({
      x,
      y,
      radius,
      life: 0.28,
      maxLife: 0.28,
      color: '#f97316',
    });
    this.screenShake = Math.max(this.screenShake, 5);
    this.spawnParticles(x, y, '#fb923c', 14);
    for (const e of this.enemies) {
      const dist = Math.hypot(e.x - x, e.y - y);
      if (dist <= radius + e.radius) {
        const nx = (e.x - x) / (dist || 1);
        const ny = (e.y - y) / (dist || 1);
        this.damageEnemy(e, damage, true, nx * 160, ny * 160);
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
    this.spawnParticles(e.x, e.y, e.isBoss ? '#ef4444' : '#b91c1c', e.isBoss ? 26 : 8);

    if (e.isBoss) {
      this.pickups.push({
        x: e.x,
        y: e.y,
        kind: 'chest',
        value: 0,
        magnetized: false,
        bobOffset: Math.random() * 6,
      });
      this.screenShake = 12;
      this.addText(e.x, e.y - 24, '보스 처치! 보물상자 드랍!', '#fde047', 1.25);
    } else {
      const gemKind: PickupKind =
        e.xpValue >= 10 ? 'xp_large' : e.xpValue >= 5 ? 'xp_medium' : 'xp_small';
      this.pickups.push({
        x: e.x,
        y: e.y,
        kind: gemKind,
        value: e.xpValue,
        magnetized: false,
        bobOffset: Math.random() * 6,
      });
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

    // Remove dead enemies first
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (this.enemies[i].hp <= 0) {
        this.enemies.splice(i, 1);
      }
    }

    const len = this.enemies.length;
    for (let i = 0; i < len; i++) {
      const e = this.enemies[i];
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;

      // Despawn far non-boss enemies and recycle closer
      const maxRecycleDist = Math.hypot(this.width * 0.5, this.height * 0.5) + 420;
      if (!e.isBoss && dist > maxRecycleDist) {
        const pos = this.getSpawnPoint(48);
        e.x = pos.x;
        e.y = pos.y;
        continue;
      }

      const slowFactor = e.slowTimer > 0 ? 0.58 : 1;
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

      e.vx = (dx / dist) * e.speed * slowFactor;
      e.vy = (dy / dist) * e.speed * slowFactor;

      // Light separation from neighboring enemies
      for (let j = i + 1; j < Math.min(len, i + 18); j++) {
        const other = this.enemies[j];
        const sx = e.x - other.x;
        const sy = e.y - other.y;
        const minD = e.radius + other.radius;
        const sq = sx * sx + sy * sy;
        if (sq > 0.01 && sq < minD * minD) {
          const d = Math.sqrt(sq);
          const overlap = (minD - d) * 0.35;
          const nx = sx / d;
          const ny = sy / d;
          e.x += nx * overlap;
          e.y += ny * overlap;
          other.x -= nx * overlap;
          other.y -= ny * overlap;
        }
      }

      e.x += (e.vx + e.knockVx) * dt;
      e.y += (e.vy + e.knockVy) * dt;
      e.knockVx *= Math.pow(0.05, dt);
      e.knockVy *= Math.pow(0.05, dt);

      // Player collision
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

      if (dist < p.pickupRadius && pk.kind !== 'chest') {
        pk.magnetized = true;
      }

      if (pk.magnetized) {
        const pullSpeed = 480;
        pk.x += (dx / (dist || 1)) * pullSpeed * dt;
        pk.y += (dy / (dist || 1)) * pullSpeed * dt;
      }

      if (dist < 22) {
        this.pickups.splice(i, 1);
        this.collectPickup(pk);
      }
    }
  }

  private collectPickup(pk: Pickup): void {
    const p = this.player;
    if (pk.kind === 'xp_small' || pk.kind === 'xp_medium' || pk.kind === 'xp_large') {
      audio.playGem();
      p.xp += pk.value;
      if (p.xp >= p.xpToNext) {
        p.xp -= p.xpToNext;
        p.level++;
        p.xpToNext = Math.round(10 + p.level * 8 + Math.pow(p.level, 1.45) * 2.2);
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
        if (other.kind.startsWith('xp_')) {
          other.magnetized = true;
        }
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
    this.currentUpgradeOptions = generateUpgradeOptions(this.player, 3);
    this.emitHud();
    this.callbacks.onLevelUp(this.currentUpgradeOptions);
  }

  private updateEffects(dt: number): void {
    for (let i = this.groundPools.length - 1; i >= 0; i--) {
      const pool = this.groundPools[i];
      pool.life -= dt;
      pool.tickTimer -= dt;
      if (pool.tickTimer <= 0) {
        pool.tickTimer = 0.28;
        for (const e of this.enemies) {
          if (Math.hypot(e.x - pool.x, e.y - pool.y) <= pool.radius + e.radius) {
            this.damageEnemy(e, pool.damage, false, 0, 0);
          }
        }
        this.checkTorchHit(pool.x, pool.y, pool.radius);
      }
      if (Math.random() < 0.35) {
        const ang = Math.random() * Math.PI * 2;
        const r = Math.random() * pool.radius * 0.85;
        this.particles.push({
          x: pool.x + Math.cos(ang) * r,
          y: pool.y + Math.sin(ang) * r,
          vx: 0,
          vy: -35 - Math.random() * 25,
          size: 3,
          color: Math.random() < 0.5 ? '#38bdf8' : '#e0f2fe',
          life: 0.35,
          maxLife: 0.35,
        });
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

  private findNearestEnemy(x: number, y: number, maxRange: number): Enemy | null {
    let best: Enemy | null = null;
    let bestDist = maxRange;
    for (const e of this.enemies) {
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
    this.texts.push({
      x,
      y,
      vy: -38,
      text,
      color,
      life: 0.65,
      maxLife: 0.65,
      scale,
    });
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
    this.drawSlashes(ctx);
    this.drawKatanaSlashes(ctx);
    this.drawExplosions(ctx);
    this.drawLightnings(ctx);
    this.drawParticles(ctx);
    this.drawFloatingTexts(ctx);

    ctx.restore();

    // Subtle gothic vignette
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

    // Virtual joystick feedback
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

        // Weighted pick from real 0x72 dungeon floor tiles (floor_1 most common)
        let tileIdx = 0;
        if (h > 0.92) tileIdx = 7;
        else if (h > 0.85) tileIdx = 6;
        else if (h > 0.78) tileIdx = 5;
        else if (h > 0.70) tileIdx = 4;
        else if (h > 0.60) tileIdx = 3;
        else if (h > 0.48) tileIdx = 2;
        else if (h > 0.34) tileIdx = 1;

        ctx.drawImage(this.sprites.floors[tileIdx], x, y);

        // Occasional weathered dungeon skull on floor
        if (h > 0.965) {
          ctx.drawImage(this.sprites.skull, x + 8, y + 10);
        }
      }
    }
  }

  private drawGroundPools(ctx: CanvasRenderingContext2D): void {
    for (const pool of this.groundPools) {
      const fade = Math.min(1, pool.life / 0.6);
      const pulse = 0.94 + Math.sin(this.elapsed * 9) * 0.06;
      ctx.save();
      ctx.globalAlpha = fade;
      const grad = ctx.createRadialGradient(pool.x, pool.y, 4, pool.x, pool.y, pool.radius * pulse);
      grad.addColorStop(0, 'rgba(56, 189, 248, 0.42)');
      grad.addColorStop(0.7, 'rgba(37, 99, 235, 0.25)');
      grad.addColorStop(1, 'rgba(30, 58, 138, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(pool.x, pool.y, pool.radius * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pool.x, pool.y, pool.radius * pulse * 0.92, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawAura(ctx: CanvasRenderingContext2D): void {
    const lv = this.player.weapons.aura ?? 0;
    if (lv <= 0) return;
    const radius = 70 + lv * 18;
    const pulse = 0.88 + Math.sin(this.elapsed * 6) * 0.08;
    ctx.save();
    ctx.fillStyle = 'rgba(253, 224, 71, 0.08)';
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.38)';
    ctx.lineWidth = 2;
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
      // Warm lantern glow around destructible dungeon crate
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
          ? facingRight
            ? set.flashRight[frame]
            : set.flashLeft[frame]
          : facingRight
            ? set.right[frame]
            : set.left[frame];

      // Shadow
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

    let spr: HTMLCanvasElement;
    if (p.invulnTimer > 0.28) {
      spr = p.facingX >= 0 ? heroSprites.hitRight : heroSprites.hitLeft;
    } else {
      spr = p.facingX >= 0 ? animSet.right[frame] : animSet.left[frame];
    }

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 16, 15, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Blink on invulnerability
    ctx.save();
    if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 20) % 2 === 0) {
      ctx.globalAlpha = 0.5;
    }
    ctx.drawImage(spr, Math.round(p.x - spr.width / 2), Math.round(p.y - spr.height * 0.72));
    ctx.restore();

    // Compact HP bar under hero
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

    // Subtle aim direction chevron (gold when locked with Shift)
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
    const count = (lv === 1 ? 2 : lv <= 3 ? 3 : lv === 4 ? 4 : 5) + this.player.bonusAmount;
    const radius = 78 + lv * 10;
    const sword = this.sprites.weapons.orbitSword;

    for (let i = 0; i < count; i++) {
      const ang = this.orbitAngle + (Math.PI * 2 * i) / count;
      const ox = this.player.x + Math.cos(ang) * radius;
      const oy = this.player.y + Math.sin(ang) * radius;

      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(ang + Math.PI / 2);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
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
      } else {
        ctx.rotate(Math.atan2(pr.vy, pr.vx) + Math.PI / 2);
        if (pr.kind === 'dagger') {
          ctx.fillStyle = 'rgba(226, 232, 240, 0.3)';
          ctx.fillRect(-2, 6, 4, 14);
          ctx.drawImage(wSpr.dagger, -wSpr.dagger.width / 2, -wSpr.dagger.height / 2);
        } else if (pr.kind === 'frost') {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.38)';
          ctx.fillRect(-4, -18, 8, 36);
          ctx.drawImage(wSpr.frost, -wSpr.frost.width / 2, -wSpr.frost.height / 2);
        } else if (pr.kind === 'arrow') {
          ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
          ctx.fillRect(-2, 4, 4, 16);
          ctx.drawImage(wSpr.arrow, -wSpr.arrow.width / 2, -wSpr.arrow.height / 2);
        } else {
          ctx.fillStyle = 'rgba(249, 115, 22, 0.45)';
          ctx.beginPath();
          ctx.arc(0, 0, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ea580c';
          ctx.beginPath();
          ctx.arc(0, 0, 9, 0, Math.PI * 2);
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

  private drawKatanaSlashes(ctx: CanvasRenderingContext2D): void {
    for (const k of this.katanaSlashes) {
      const alpha = k.life / k.maxLife;
      const r = k.size * 0.9;
      ctx.save();
      ctx.translate(k.x, k.y);
      ctx.globalAlpha = alpha;

      // Crimson outer glow X-slash
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(-r, -r);
      ctx.lineTo(r, r);
      ctx.moveTo(r, -r);
      ctx.lineTo(-r, r);
      ctx.stroke();

      // White core X-slash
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

  private drawSlashes(ctx: CanvasRenderingContext2D): void {
    for (const s of this.slashes) {
      const alpha = s.life / s.maxLife;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.globalAlpha = alpha;

      // Crimson whip crescent arc
      ctx.fillStyle = '#dc2626';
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

  private drawExplosions(ctx: CanvasRenderingContext2D): void {
    for (const ex of this.explosions) {
      const t = 1 - ex.life / ex.maxLife;
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.fillStyle = 'rgba(249, 115, 22, 0.38)';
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

      // Ground ring
      ctx.fillStyle = 'rgba(147, 197, 253, 0.3)';
      ctx.beginPath();
      ctx.arc(lt.x, lt.y, lt.radius, 0, Math.PI * 2);
      ctx.fill();

      // Jagged bolt from sky
      ctx.strokeStyle = '#eff6ff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(lt.x + 14, lt.y - 420);
      ctx.lineTo(lt.x - 16, lt.y - 280);
      ctx.lineTo(lt.x + 18, lt.y - 160);
      ctx.lineTo(lt.x - 10, lt.y - 60);
      ctx.lineTo(lt.x, lt.y);
      ctx.stroke();

      ctx.strokeStyle = '#60a5fa';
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
