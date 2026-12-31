import type { EnemyKind, PickupKind } from './types';

function makeSprite(
  grid: string[],
  palette: Record<string, string>,
  scale = 2,
  flipX = false
): HTMLCanvasElement {
  const h = grid.length;
  const w = grid[0].length;
  const canvas = document.createElement('canvas');
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  for (let y = 0; y < h; y++) {
    const row = grid[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      const drawX = flipX ? w - 1 - x : x;
      ctx.fillRect(drawX * scale, y * scale, scale, scale);
    }
  }
  return canvas;
}

const HERO_PALETTE: Record<string, string> = {
  K: '#140c18',
  R: '#a81c28',
  r: '#e03c48',
  S: '#f2cfa8',
  C: '#2b2238',
  c: '#463759',
  G: '#e8b954',
  W: '#e5e7eb',
};

const HERO_FRAME_1 = [
  '.....KKKKKK.....',
  '....KRRRRRRK....',
  '...KRrRRRRrRK...',
  '...KCCCCCCCCK...',
  '...KCSSSSSCCK...',
  '...KCSKSSKSCK...',
  '....KSSSSSSK....',
  '...KKRRRRRRKK...',
  '..KRrRRGGRRrRK..',
  '..KRRRCCCCRRRK..',
  '..KRKCCCCCCKRK..',
  '...KCCCCCCCCK...',
  '...KCCK..KCCK...',
  '...KCCK..KCCK...',
  '..KKK......KKK..',
  '................',
];

const HERO_FRAME_2 = [
  '.....KKKKKK.....',
  '....KRRRRRRK....',
  '...KRrRRRRrRK...',
  '...KCCCCCCCCK...',
  '...KCSSSSSCCK...',
  '...KCSKSSKSCK...',
  '....KSSSSSSK....',
  '...KKRRRRRRKK...',
  '..KRrRRGGRRrRK..',
  '..KRRRCCCCRRRK..',
  '..KRKCCCCCCKRK..',
  '...KCCCCCCCCK...',
  '....KCCKKCCK....',
  '...KCCK..KCCK...',
  '...KKK....KKK...',
  '................',
];

const BAT_PALETTE: Record<string, string> = {
  K: '#0d0812',
  P: '#4c1d57',
  p: '#7e308f',
  E: '#ff3b3b',
  W: '#f3f4f6',
};

const BAT_1 = [
  '................',
  '................',
  '.KK..........KK.',
  'KPPK..KKKK..KPPK',
  'KPpPKKPPPPKKPpPK',
  '.KPPpPPPPPPpPPK.',
  '..KPPPEPPPEPPK..',
  '...KPPPWWPPPK...',
  '....KPPPPPPK....',
  '.....KK..KK.....',
  '................',
  '................',
];

const BAT_2 = [
  '................',
  '................',
  '......KKKK......',
  '.....KPPPPK.....',
  '...KKPPPEPPKK...',
  '..KPPpPWWPpPPK..',
  '.KPpPPPPPpPPpPK.',
  'KPPK.KPPPPK.KPPK',
  'KK....KK.KK...KK',
  '................',
  '................',
  '................',
];

const SKELETON_PALETTE: Record<string, string> = {
  K: '#120c14',
  B: '#dcd6c8',
  b: '#9c9488',
  E: '#ef4444',
};

const SKELETON_1 = [
  '.....KKKKKK.....',
  '....KBBBBBBK....',
  '...KBBBBBBBBK...',
  '...KBBEBBBEBK...',
  '...KBBBBBBBBK...',
  '....KBBKKBBK....',
  '.....KBBBBK.....',
  '...KKbBBBBbKK...',
  '..KBBKBBBBKBBK..',
  '..KBK.KbbK.KBK..',
  '......KBBK......',
  '....KKbKKbKK....',
  '....KBK..KBK....',
  '...KBK....KBK...',
  '...KK......KK...',
  '................',
];

const SKELETON_2 = [
  '.....KKKKKK.....',
  '....KBBBBBBK....',
  '...KBBBBBBBBK...',
  '...KBBEBBBEBK...',
  '...KBBBBBBBBK...',
  '....KBBKKBBK....',
  '.....KBBBBK.....',
  '...KKbBBBBbKK...',
  '..KBBKBBBBKBBK..',
  '...KK.KbbK.KK...',
  '......KBBK......',
  '.....KbKKbK.....',
  '....KBK..KBK....',
  '....KBK..KBK....',
  '....KK....KK....',
  '................',
];

const GHOUL_PALETTE: Record<string, string> = {
  K: '#0c120d',
  G: '#4d7c47',
  g: '#76a868',
  R: '#3b2c2a',
  E: '#facc15',
};

const GHOUL_1 = [
  '....KKKKKK......',
  '...KGGggGGK.....',
  '..KGGGGGGGGK....',
  '..KGEGGEGGGK....',
  '...KGGGGGGK.....',
  '..KKRRRRRRKK....',
  '.KGGKRRRRKGGK...',
  '.KGK.KRRK..KGK..',
  '....KRRRRK......',
  '...KRRKKRRK.....',
  '...KRK..KRK.....',
  '..KGGK..KGGK....',
  '..KK......KK....',
  '................',
];

const GHOUL_2 = [
  '....KKKKKK......',
  '...KGGggGGK.....',
  '..KGGGGGGGGK....',
  '..KGEGGEGGGK....',
  '...KGGGGGGK.....',
  '..KKRRRRRRKK....',
  '.KGGKRRRRKGGK...',
  '..KK.KRRK.KK....',
  '....KRRRRK......',
  '....KRKKRK......',
  '...KRK..KRK.....',
  '...KGGKKGGK.....',
  '...KK....KK.....',
  '................',
];

const KNIGHT_PALETTE: Record<string, string> = {
  K: '#0b0910',
  M: '#5c586b',
  m: '#908ca3',
  R: '#991b1b',
  E: '#f87171',
  G: '#d4a24c',
};

const KNIGHT_1 = [
  '.....KKRRKK.....',
  '....KRRRRRRK....',
  '...KMMMMMMMMK...',
  '...KMmMMMMmMK...',
  '...KMKEKKEMMK...',
  '...KMMMMMMMMK...',
  '..KKmMMGGMMmKK..',
  '.KMMKMMMMMMKMMK.',
  '.KMKMMMMMMMMKMK.',
  '.KMKMRRRRRRMKMK.',
  '..KKMMMMMMMMKK..',
  '...KMMK..KMMK...',
  '...KMMK..KMMK...',
  '..KMMK....KMMK..',
  '..KKK......KKK..',
  '................',
];

const KNIGHT_2 = [
  '.....KKRRKK.....',
  '....KRRRRRRK....',
  '...KMMMMMMMMK...',
  '...KMmMMMMmMK...',
  '...KMKEKKEMMK...',
  '...KMMMMMMMMK...',
  '..KKmMMGGMMmKK..',
  '.KMMKMMMMMMKMMK.',
  '.KMKMMMMMMMMKMK.',
  '.KMKMRRRRRRMKMK.',
  '..KKMMMMMMMMKK..',
  '....KMMKKMMK....',
  '...KMMK..KMMK...',
  '...KMMK..KMMK...',
  '...KKK....KKK...',
  '................',
];

const REAPER_PALETTE: Record<string, string> = {
  K: '#08050b',
  R: '#7f1d1d',
  r: '#dc2626',
  C: '#1f1729',
  E: '#fde047',
  S: '#d1d5db',
  W: '#f9fafb',
};

const REAPER_1 = [
  '......KKKKKK......',
  '.....KRRRRRRK.....',
  '....KRrCCCCrRK....',
  '....KRCCCCCCRK....',
  '....KRCECCECKK..SW',
  '....KRCCCCCCK..SWW',
  '...KKRRRRRRRRKSWW.',
  '..KRrCCCCCCCCKSW..',
  '..KRCCCCCCCCCKS...',
  '.KRRCCCCCCCCCKS...',
  '.KRCCCCCCCCCCKS...',
  '..KRCCCCCCCCCKS...',
  '..KRRCCCCCCRRKS...',
  '...KRCCCCCCRK.S...',
  '...KRCKCCKCRK.....',
  '....KK.KK.KK......',
];

const REAPER_2 = [
  '......KKKKKK......',
  '.....KRRRRRRK.....',
  '....KRrCCCCrRK....',
  '....KRCCCCCCRK....',
  '....KRCECCECKK.SWW',
  '....KRCCCCCCK.SWW.',
  '...KKRRRRRRRRKSW..',
  '..KRrCCCCCCCCKS...',
  '..KRCCCCCCCCCKS...',
  '.KRRCCCCCCCCCKS...',
  '.KRCCCCCCCCCCKS...',
  '..KRCCCCCCCCCKS...',
  '..KRRCCCCCCRRKS...',
  '...KRCCCCCCRK.S...',
  '....KK.KK.KK......',
  '..................',
];

const GEM_BLUE = [
  '...KK...',
  '..KBBK..',
  '.KBLLBK.',
  'KBLWWLBK',
  'KBLLLLBK',
  '.KBBBBK.',
  '..KBBK..',
  '...KK...',
];

const MEAT_GRID = [
  '....KKKK....',
  '..KKRRRRKK..',
  '.KRRrRRrRRK.',
  'KRRrRRRRRRRK',
  'KRRRRRRRRWWK',
  '.KRRRRRRWWK.',
  '..KKKKKKWWK.',
  '........KK..',
];

const MAGNET_GRID = [
  '.KK....KK.',
  'KRRK..KBBK',
  'KRRK..KBBK',
  'KSSK..KSSK',
  'KSSK..KSSK',
  'KSSKKKKSSK',
  '.KSSSSSSK.',
  '..KKKKKK..',
];

const CHEST_GRID = [
  '.KKKKKKKKKK.',
  'KGGGGGGGGGGK',
  'KGBBBBBBBBGK',
  'KGGGGGYYGGGK',
  'KBBBBKYYKBBK',
  'KBBBBKKKKBBK',
  'KGBBBBBBBBGK',
  'KGGGGGGGGGGK',
  '.KKKKKKKKKK.',
];

const TORCH_1 = [
  '....YY....',
  '...YOOY...',
  '..YOOYYO..',
  '...OORO...',
  '...KKKK...',
  '..KGGGGK..',
  '...KGGK...',
  '...KGGK...',
  '...KGGK...',
  '..KGGGGK..',
  '..KKKKKK..',
];

const TORCH_2 = [
  '...YY.....',
  '..YOOY....',
  '...OOYY...',
  '..YOORO...',
  '...KKKK...',
  '..KGGGGK..',
  '...KGGK...',
  '...KGGK...',
  '...KGGK...',
  '..KGGGGK..',
  '..KKKKKK..',
];

export interface SpriteBank {
  heroRight: [HTMLCanvasElement, HTMLCanvasElement];
  heroLeft: [HTMLCanvasElement, HTMLCanvasElement];
  enemies: Record<EnemyKind, { right: [HTMLCanvasElement, HTMLCanvasElement]; left: [HTMLCanvasElement, HTMLCanvasElement] }>;
  pickups: Record<PickupKind, HTMLCanvasElement>;
  torch: [HTMLCanvasElement, HTMLCanvasElement];
}

let cachedBank: SpriteBank | null = null;

export function getSprites(): SpriteBank {
  if (cachedBank) return cachedBank;

  cachedBank = {
    heroRight: [makeSprite(HERO_FRAME_1, HERO_PALETTE, 2, false), makeSprite(HERO_FRAME_2, HERO_PALETTE, 2, false)],
    heroLeft: [makeSprite(HERO_FRAME_1, HERO_PALETTE, 2, true), makeSprite(HERO_FRAME_2, HERO_PALETTE, 2, true)],
    enemies: {
      bat: {
        right: [makeSprite(BAT_1, BAT_PALETTE, 2, false), makeSprite(BAT_2, BAT_PALETTE, 2, false)],
        left: [makeSprite(BAT_1, BAT_PALETTE, 2, true), makeSprite(BAT_2, BAT_PALETTE, 2, true)],
      },
      skeleton: {
        right: [makeSprite(SKELETON_1, SKELETON_PALETTE, 2, false), makeSprite(SKELETON_2, SKELETON_PALETTE, 2, false)],
        left: [makeSprite(SKELETON_1, SKELETON_PALETTE, 2, true), makeSprite(SKELETON_2, SKELETON_PALETTE, 2, true)],
      },
      ghoul: {
        right: [makeSprite(GHOUL_1, GHOUL_PALETTE, 2, false), makeSprite(GHOUL_2, GHOUL_PALETTE, 2, false)],
        left: [makeSprite(GHOUL_1, GHOUL_PALETTE, 2, true), makeSprite(GHOUL_2, GHOUL_PALETTE, 2, true)],
      },
      knight: {
        right: [makeSprite(KNIGHT_1, KNIGHT_PALETTE, 3, false), makeSprite(KNIGHT_2, KNIGHT_PALETTE, 3, false)],
        left: [makeSprite(KNIGHT_1, KNIGHT_PALETTE, 3, true), makeSprite(KNIGHT_2, KNIGHT_PALETTE, 3, true)],
      },
      reaper: {
        right: [makeSprite(REAPER_1, REAPER_PALETTE, 4, false), makeSprite(REAPER_2, REAPER_PALETTE, 4, false)],
        left: [makeSprite(REAPER_1, REAPER_PALETTE, 4, true), makeSprite(REAPER_2, REAPER_PALETTE, 4, true)],
      },
    },
    pickups: {
      xp_small: makeSprite(GEM_BLUE, { K: '#081828', B: '#1d4ed8', L: '#38bdf8', W: '#e0f2fe' }, 2),
      xp_medium: makeSprite(GEM_BLUE, { K: '#062016', B: '#15803d', L: '#4ade80', W: '#dcfce7' }, 2),
      xp_large: makeSprite(GEM_BLUE, { K: '#26080c', B: '#b91c1c', L: '#f87171', W: '#fee2e2' }, 3),
      meat: makeSprite(MEAT_GRID, { K: '#180c0c', R: '#b45309', r: '#ea580c', W: '#f3f4f6' }, 2),
      magnet: makeSprite(MAGNET_GRID, { K: '#0f172a', R: '#ef4444', B: '#3b82f6', S: '#cbd5e1' }, 2),
      chest: makeSprite(CHEST_GRID, { K: '#140c08', G: '#eab308', B: '#78350f', Y: '#fef08a' }, 3),
    },
    torch: [
      makeSprite(TORCH_1, { K: '#120c14', G: '#6b7280', O: '#f97316', R: '#ef4444', Y: '#fde047' }, 2),
      makeSprite(TORCH_2, { K: '#120c14', G: '#6b7280', O: '#f97316', R: '#ef4444', Y: '#fde047' }, 2),
    ],
  };

  return cachedBank;
}
