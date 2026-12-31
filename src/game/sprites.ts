import type { EnemyKind, HeroId, PassiveId, PickupKind, WeaponId } from './types';

interface SpriteRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface AnimatedSprite {
  right: HTMLCanvasElement[];
  left: HTMLCanvasElement[];
  flashRight: HTMLCanvasElement[];
  flashLeft: HTMLCanvasElement[];
}

export interface HeroSpriteSet {
  idle: AnimatedSprite;
  run: AnimatedSprite;
  hitRight: HTMLCanvasElement;
  hitLeft: HTMLCanvasElement;
  portrait: string;
}

export interface SpriteBank {
  ready: boolean;
  heroes: Record<HeroId, HeroSpriteSet>;
  enemies: Record<EnemyKind, AnimatedSprite>;
  floors: HTMLCanvasElement[];
  skull: HTMLCanvasElement;
  crate: HTMLCanvasElement;
  pickups: Record<PickupKind, HTMLCanvasElement>;
  weapons: {
    dagger: HTMLCanvasElement;
    orbitSword: HTMLCanvasElement;
    axe: HTMLCanvasElement;
    boomerang: HTMLCanvasElement;
    frost: HTMLCanvasElement;
    arrow: HTMLCanvasElement;
  };
  icons: Record<WeaponId | PassiveId | 'heal_gold' | 'skull' | 'heart', string>;
}

function sliceCanvas(
  img: HTMLImageElement,
  rect: SpriteRect,
  scale: number,
  flipX = false,
  whiteFlash = false
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.round(rect.w * scale);
  c.height = Math.round(rect.h * scale);
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  ctx.save();
  if (flipX) {
    ctx.translate(c.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(img, rect.x, rect.y, rect.w, rect.h, 0, 0, c.width, c.height);
  ctx.restore();

  if (whiteFlash) {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(0, 0, c.width, c.height);
  }
  return c;
}

function sliceAnim(
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  frames: number,
  scale: number
): AnimatedSprite {
  const right: HTMLCanvasElement[] = [];
  const left: HTMLCanvasElement[] = [];
  const flashRight: HTMLCanvasElement[] = [];
  const flashLeft: HTMLCanvasElement[] = [];

  for (let i = 0; i < frames; i++) {
    const rect = { x: x + i * w, y, w, h };
    right.push(sliceCanvas(img, rect, scale, false, false));
    left.push(sliceCanvas(img, rect, scale, true, false));
    flashRight.push(sliceCanvas(img, rect, scale, false, true));
    flashLeft.push(sliceCanvas(img, rect, scale, true, true));
  }
  return { right, left, flashRight, flashLeft };
}

function makeGemSprite(
  outline: string,
  dark: string,
  mid: string,
  light: string,
  scale: number
): HTMLCanvasElement {
  const grid = [
    '...OO...',
    '..ODDO..',
    '.ODMMDO.',
    'ODMLWMDO',
    'ODMMMMDO',
    '.ODDDDO.',
    '..ODDO..',
    '...OO...',
  ];
  const palette: Record<string, string> = {
    O: outline,
    D: dark,
    M: mid,
    L: light,
    W: '#ffffff',
  };
  const c = document.createElement('canvas');
  c.width = 8 * scale;
  c.height = 8 * scale;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const col = palette[grid[y][x]];
      if (col) {
        ctx.fillStyle = col;
        ctx.fillRect(x * scale, y * scale, scale, scale);
      }
    }
  }
  return c;
}

function toIconDataUrl(img: HTMLImageElement, rect: SpriteRect): string {
  const size = 32;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const scale = Math.max(1, Math.floor(Math.min((size - 4) / rect.w, (size - 4) / rect.h)));
  const dw = rect.w * scale;
  const dh = rect.h * scale;
  const dx = Math.floor((size - dw) / 2);
  const dy = Math.floor((size - dh) / 2);
  ctx.drawImage(img, rect.x, rect.y, rect.w, rect.h, dx, dy, dw, dh);
  return c.toDataURL();
}

let cachedBank: SpriteBank | null = null;

export async function loadSprites(): Promise<SpriteBank> {
  if (cachedBank) return cachedBank;

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = (err) => reject(err);
    el.src = './assets/dungeon_tileset.png';
  });

  // Floor tiles (16x16 scaled 3x = 48x48) with slight gothic darkening
  const floorCoords: SpriteRect[] = [
    { x: 16, y: 64, w: 16, h: 16 },
    { x: 32, y: 64, w: 16, h: 16 },
    { x: 48, y: 64, w: 16, h: 16 },
    { x: 16, y: 80, w: 16, h: 16 },
    { x: 32, y: 80, w: 16, h: 16 },
    { x: 48, y: 80, w: 16, h: 16 },
    { x: 16, y: 96, w: 16, h: 16 },
    { x: 32, y: 96, w: 16, h: 16 },
  ];

  const floors = floorCoords.map((rect) => {
    const tile = sliceCanvas(img, rect, 3, false, false);
    const ctx = tile.getContext('2d')!;
    // Subtle dark-fantasy atmospheric tint so characters & combat VFX pop
    ctx.fillStyle = 'rgba(12, 8, 18, 0.42)';
    ctx.fillRect(0, 0, tile.width, tile.height);
    return tile;
  });

  function sliceHero(y: number): HeroSpriteSet {
    return {
      idle: sliceAnim(img, 128, y, 16, 28, 4, 2.5),
      run: sliceAnim(img, 192, y, 16, 28, 4, 2.5),
      hitRight: sliceCanvas(img, { x: 256, y, w: 16, h: 28 }, 2.5, false, false),
      hitLeft: sliceCanvas(img, { x: 256, y, w: 16, h: 28 }, 2.5, true, false),
      portrait: toIconDataUrl(img, { x: 128, y, w: 16, h: 28 }),
    };
  }

  cachedBank = {
    ready: true,
    heroes: {
      knight: sliceHero(100),
      mage: sliceHero(164),
      ranger: sliceHero(36),
      lizard: sliceHero(228),
    },
    enemies: {
      // Imp (fast crimson demon)
      bat: sliceAnim(img, 432, 64, 16, 16, 4, 2.5),
      // Classic Dungeon Skeleton
      skeleton: sliceAnim(img, 432, 88, 16, 16, 4, 2.5),
      // Masked Orc / Undead Raider
      ghoul: sliceAnim(img, 432, 156, 16, 20, 4, 2.5),
      // Chort (horned dark warrior)
      knight: sliceAnim(img, 432, 272, 16, 24, 4, 2.75),
      // Big Demon Boss (32x36 scaled 3x = 96x108!)
      reaper: sliceAnim(img, 144, 428, 32, 36, 4, 3),
    },
    floors,
    skull: sliceCanvas(img, { x: 288, y: 432, w: 16, h: 16 }, 2, false, false),
    crate: sliceCanvas(img, { x: 288, y: 410, w: 16, h: 22 }, 2.2, false, false),
    pickups: {
      xp_small: makeGemSprite('#081828', '#1d4ed8', '#38bdf8', '#bae6fd', 2),
      xp_medium: makeGemSprite('#062016', '#15803d', '#4ade80', '#bbf7d0', 2),
      xp_large: makeGemSprite('#26080c', '#b91c1c', '#f87171', '#fecaca', 3),
      meat: sliceCanvas(img, { x: 288, y: 336, w: 16, h: 16 }, 2.2, false, false),
      magnet: sliceCanvas(img, { x: 304, y: 336, w: 16, h: 16 }, 2.2, false, false),
      chest: sliceCanvas(img, { x: 304, y: 416, w: 16, h: 16 }, 2.8, false, false),
    },
    weapons: {
      dagger: sliceCanvas(img, { x: 293, y: 10, w: 6, h: 14 }, 2.2, false, false),
      orbitSword: sliceCanvas(img, { x: 307, y: 129, w: 10, h: 30 }, 1.6, false, false),
      axe: sliceCanvas(img, { x: 288, y: 167, w: 16, h: 24 }, 2, false, false),
      boomerang: sliceCanvas(img, { x: 307, y: 70, w: 10, h: 25 }, 1.9, false, false),
      frost: sliceCanvas(img, { x: 309, y: 161, w: 6, h: 30 }, 1.9, false, false),
      arrow: sliceCanvas(img, { x: 324, y: 202, w: 7, h: 21 }, 1.7, false, false),
    },
    icons: {
      whip: toIconDataUrl(img, { x: 339, y: 10, w: 10, h: 21 }),
      orbit: toIconDataUrl(img, { x: 307, y: 129, w: 10, h: 30 }),
      dagger: toIconDataUrl(img, { x: 293, y: 10, w: 6, h: 14 }),
      fireball: toIconDataUrl(img, { x: 324, y: 129, w: 8, h: 30 }),
      lightning: toIconDataUrl(img, { x: 291, y: 136, w: 10, h: 23 }),
      aura: toIconDataUrl(img, { x: 340, y: 129, w: 8, h: 30 }),
      axe: toIconDataUrl(img, { x: 288, y: 167, w: 16, h: 24 }),
      boomerang: toIconDataUrl(img, { x: 307, y: 70, w: 10, h: 25 }),
      frost: toIconDataUrl(img, { x: 309, y: 161, w: 6, h: 30 }),
      holywater: toIconDataUrl(img, { x: 288, y: 320, w: 16, h: 16 }),
      katana: toIconDataUrl(img, { x: 293, y: 66, w: 6, h: 29 }),
      bow: toIconDataUrl(img, { x: 305, y: 195, w: 14, h: 26 }),
      boots: toIconDataUrl(img, { x: 336, y: 336, w: 16, h: 16 }),
      ring: toIconDataUrl(img, { x: 288, y: 336, w: 16, h: 16 }),
      magnet: toIconDataUrl(img, { x: 304, y: 336, w: 16, h: 16 }),
      tome: toIconDataUrl(img, { x: 320, y: 336, w: 16, h: 16 }),
      spinach: toIconDataUrl(img, { x: 288, y: 352, w: 16, h: 16 }),
      duplicator: toIconDataUrl(img, { x: 336, y: 352, w: 16, h: 16 }),
      heal_gold: toIconDataUrl(img, { x: 288, y: 368, w: 16, h: 16 }),
      skull: toIconDataUrl(img, { x: 288, y: 432, w: 16, h: 16 }),
      heart: toIconDataUrl(img, { x: 288, y: 368, w: 16, h: 16 }),
    },
  };

  return cachedBank;
}
