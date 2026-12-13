// Pixel art defined as text rows. Each character maps to a colour in `pal`; '.' is transparent.
// Kept free of DOM/Phaser imports so build scripts (icon generation) can reuse it.

export interface Sprite {
  rows: string[];
  pal: Record<string, string>;
}

export function size(s: Sprite): { w: number; h: number } {
  return { w: Math.max(...s.rows.map((r) => r.length)), h: s.rows.length };
}

export interface PixelTarget {
  fillStyle: string | CanvasGradient | CanvasPattern;
  fillRect(x: number, y: number, w: number, h: number): void;
}

export function paint(ctx: PixelTarget, s: Sprite, ox = 0, oy = 0, scale = 1): void {
  s.rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = s.pal[row[x]];
      if (!c) continue;
      ctx.fillStyle = c;
      ctx.fillRect(ox + x * scale, oy + y * scale, scale, scale);
    }
  });
}

// ---------- characters ----------
const HERO_PAL = { a: '#0a0a14', b: '#1c1c2c', c: '#f2c9a0', d: '#222233', e: '#e8eef5', f: '#4fd6e0', g: '#bcd0e0' };
const heroTop = [
  '....aa.......',
  '...abba......',
  '..abbbba.....',
  '..abbbbba....',
  '..accccca....',
  '..acdccda....',
  '..accccca....',
  '...aaccaa....',
  '..aeeeeeea...',
  '.aeegffgeea..',
  'aceeeffeeeca.',
  '.aeeeffeeea..',
  '.aeeeffeeea..',
  '.aeeeeeeeea..',
];
export const HERO: Sprite[] = [
  { rows: [...heroTop, '..ae....ea...', '..aa....aa...'], pal: HERO_PAL },
  { rows: [...heroTop, '...ae..ea....', '...aa..aa....'], pal: HERO_PAL },
];

const WOLF_PAL = { a: '#120e18', b: '#7a7890', c: '#a4a2b8', d: '#ff4d5e' };
const wolfTop = ['aa.......a...', 'aba.....aba..', '.abaaaaabbba.', '.abccbbbbdba.', '.abbbbbbbbaa.', '..abbbbbba...'];
const WOLF: Sprite[] = [
  { rows: [...wolfTop, '..ab.ab.ab...', '..a..a..a....'], pal: WOLF_PAL },
  { rows: [...wolfTop, '..ab..ab.ab..', '...a..a...a..'], pal: WOLF_PAL },
];

const BEE_PAL = { a: '#1a1208', b: '#f0c040', c: '#cfe8ff', d: '#ff4d5e', e: '#2a1a08' };
const BEE: Sprite[] = [
  { rows: ['.aa...aa.', 'acca.acca', '.aaabaaa.', '..abdba..', '.abebeba.', '..abeba..', '...aaa...'], pal: BEE_PAL },
  { rows: ['.........', '..a...a..', '.acaaaca.', '..abdba..', '.abebeba.', '..abeba..', '...aaa...'], pal: BEE_PAL },
];

const GHOST_PAL = { a: '#123a8a', b: '#3fa0ff', c: '#c8ecff', d: '#0a1a40' };
const GHOST: Sprite[] = [
  { rows: ['...a...', '..aba..', '.abba..', '.abcba.', 'abdcdba', 'abccca.', 'abcccba', '.abbba.', '..aaa..'], pal: GHOST_PAL },
  { rows: ['..a....', '..aba..', '..abba.', '.abcba.', 'abdcdba', '.accba.', 'abcccba', '.abbba.', '..aaa..'], pal: GHOST_PAL },
];

const GOLEM_PAL = { a: '#14110e', b: '#6b6258', c: '#8a8076', d: '#4fd6e0', e: '#3a332c' };
const golemTop = [
  '...aaaaaa...',
  '..abbbbbba..',
  '.abccbbccba.',
  '.abcdbbdcba.',
  '.abbbbbbbba.',
  'aabbbeebbbaa',
  'abaabbbbaaba',
  'ab.abbbba.ba',
  'aa.abbbba.aa',
  '...abaaba...',
];
const GOLEM: Sprite[] = [
  { rows: [...golemTop, '...ab..ba...', '...aa..aa...'], pal: GOLEM_PAL },
  { rows: [...golemTop, '..aba..aba..', '..aa....aa..'], pal: GOLEM_PAL },
];

const DEMON_PAL = { a: '#0a0612', b: '#4a2a6a', c: '#ff3f5a', d: '#8a4ac0' };
const demonTop = ['...aaaa...', '..abbbba..', '.abbbbbba.', '.abcbbcba.', '.abbbbbba.', 'aabbbbbbaa', 'abbbddbbba', 'abbbbbbbba', '.abbbbbba.'];
const DEMON: Sprite[] = [
  { rows: [...demonTop, '..ab..ba..', '..aa..aa..'], pal: DEMON_PAL },
  { rows: [...demonTop, '.ab....ba.', '.aa....aa.'], pal: DEMON_PAL },
];

const BOSS_PAL = { a: '#12060a', b: '#8a1e2e', c: '#ffd24a', d: '#ff2020', e: '#2a0810', f: '#f3ead7' };
const bossTop = [
  '..a..............a..',
  '.aba............aba.',
  '.abba..aaaaaa..abba.',
  '..abbaabbbbbbaabba..',
  '...abbbbbbbbbbbba...',
  '..abbbbbbbbbbbbbba..',
  '.abbbccbbbbbbccbbba.',
  '.abbbcdcbbbbcdcbbba.',
  '.abbbbccbbbbccbbbba.',
  'abbbbbbbbbbbbbbbbbba',
  'abbbbbeeeeeeeebbbbba',
  'abbbbbefefefefebbbba',
  '.abbbbbeeeeeeeebbba.',
  '..abbbbbbbbbbbbbba..',
  '...abbbbbbbbbbbba...',
];
const BOSS: Sprite[] = [
  { rows: [...bossTop, '..abba.abbbba.abba..', '.abba...abba...abba.', '.aaa....aaaa....aaa.'], pal: BOSS_PAL },
  { rows: [...bossTop, '..abba.abbbba.abba..', '..abba..abba..abba..', '..aaa...aaaa...aaa..'], pal: BOSS_PAL },
];

// ---------- projectiles & pickups ----------
const SWORD: Sprite = {
  rows: ['.a.', 'aba', 'aba', 'aba', 'aba', 'aba', 'aba', 'aba', 'ccc', '.d.', '.d.'],
  pal: { a: '#4fd6e0', b: '#f0fbff', c: '#f0c060', d: '#8a5a2a' },
};
const QI: Sprite = { rows: ['aa...', '.ab..', '..ab.', '..abb', '..abb', '..abb', '..ab.', '.ab..', 'aa...'], pal: { a: '#4fd6e0', b: '#e8ffff' } };
const FIREBALL: Sprite = { rows: ['.aaaa.', 'abbbba', 'abccba', 'abccba', 'abbbba', '.aaaa.'], pal: { a: '#c83a1a', b: '#ff8a3d', c: '#fff0a0' } };
const gemRows = ['..a..', '.aba.', 'abcba', 'abbba', '.aba.', '..a..'];
const GEMS: Sprite[] = [
  { rows: gemRows, pal: { a: '#1a6a8a', b: '#5ad8ff', c: '#e8ffff' } },
  { rows: gemRows, pal: { a: '#8a6a1a', b: '#ffd24a', c: '#fff6c4' } },
  { rows: gemRows, pal: { a: '#5a1a8a', b: '#c07aff', c: '#f4e6ff' } },
  { rows: gemRows, pal: { a: '#8a1a2a', b: '#ff5d73', c: '#ffe0e6' } },
];
const CHEST: Sprite = {
  rows: ['.aaaaaaa.', 'abbbbbbba', 'abcccccba', 'aaaadaaaa', 'abbbebbba', 'abbbbbbba', 'aaaaaaaaa'],
  pal: { a: '#2a1408', b: '#a0582a', c: '#c87a3a', d: '#ffd24a', e: '#fff6c4' },
};
const PILL: Sprite = { rows: ['.aaa.', 'abbca', 'abbba', 'abbba', '.aaa.'], pal: { a: '#6a1a10', b: '#e04a2a', c: '#ffd0a0' } };
const ORB: Sprite = { rows: ['.aaa.', 'abbca', 'abbba', 'abbba', '.aaa.'], pal: { a: '#2a4a8a', b: '#9ad8ff', c: '#ffffff' } };
const SHADOW: Sprite = { rows: ['.aaaaaa.', 'aaaaaaaa', '.aaaaaa.'], pal: { a: 'rgba(0,0,0,0.35)' } };

// ---------- icons (8x8) ----------
const ic = (rows: string[], a: string, b: string, c = '#ffffff', d = '#8a5a2a'): Sprite => ({ rows, pal: { a, b, c, d } });
const SW = ['#4fd6e0', '#e8ffff', '#f0c060'];
const TH = ['#8a5cff', '#e0d0ff', '#ffe14a'];
const FI = ['#e0502a', '#ffb050', '#fff0a0'];
const BO = ['#b08020', '#f0d080', '#ffffff'];
const AR = ['#2aa080', '#a0f0d8', '#ffe14a'];
export const ICONS: Record<string, Sprite> = {
  flyingSword: ic(['...ab...', '...ab...', '...ab...', '...ab...', '...ab...', '..cccc..', '...dd...', '...dd...'], SW[0], SW[1], SW[2]),
  swordQi: ic(['.aa.....', '..ab....', '...ab...', '...abb..', '...abb..', '...ab...', '..ab....', '.aa.....'], SW[0], SW[1]),
  palmThunder: ic(['....aa..', '...ab...', '..ab....', '.abbbba.', '....ba..', '...ba...', '..ba....', '.a......'], TH[0], TH[1]),
  thunderTalisman: ic(['.aaaaaa.', '.abbbba.', '.abccba.', '.abcbba.', '.abbcba.', '.abcbba.', '.abbbba.', '.aaaaaa.'], '#a07a20', '#f3e08a', TH[0]),
  samadhiFire: ic(['...a....', '...aa...', '..aba...', '..abba..', '.abcba..', '.abccba.', '.abccba.', '..aaaa..'], FI[0], FI[1], FI[2]),
  fireLotus: ic(['...aa...', '..abba..', 'a.abba.a', 'aaabbaaa', '.abbbba.', '..aaaa..', '...cc...', '........'], FI[0], FI[1], AR[0]),
  vajraFist: ic(['........', '.aaaaa..', 'abbbbba.', 'abababa.', 'abbbbbba', 'abbbbbba', '.abbbba.', '..aaaa..'], BO[0], BO[1]),
  swordHeart: ic(['...aa...', '..abba..', '.abccba.', 'abccccba', '.abccba.', '..abba..', '...aa...', '........'], SW[0], SW[1], '#ffffff'),
  thunderRoot: ic(['........', '..aaaa..', '.abbbba.', 'abbccbba', 'abbccbba', '.abbbba.', '..aaaa..', '........'], TH[0], TH[1], TH[2]),
  fireHeart: ic(['.aa..aa.', 'abbaabba', 'abcbbbba', 'abbbbbba', '.abbbba.', '..abba..', '...aa...', '........'], FI[0], FI[1], FI[2]),
  immortalBody: ic(['aaaaaaaa', 'abbbbbba', 'abbccbba', 'abcccbba', 'abbccbba', '.abbbba.', '..abba..', '...aa...'], BO[0], BO[1], '#ffffff'),
  windStep: ic(['........', '.aaa....', '.aba....', '.aba..c.', '.abaa.c.', '.abbba..', '.aaaaa..', '........'], BO[0], BO[1], '#cfe8ff'),
  gatherQi: ic(['..aaaa..', '.a....a.', 'a..bb..a', 'a.b..b.a', 'a.b.bb.a', 'a..b...a', '.a....a.', '..aaaa..'], AR[0], AR[1]),
  cycle: ic(['..aaaa..', '.abbbba.', 'abb.cbba', 'ab..c.ba', 'ab..ccba', 'abb...ba', '.abbbba.', '..aaaa..'], AR[0], AR[1], AR[2]),
  splitLight: ic(['a..a..a.', 'b..b..b.', 'b..b..b.', 'b..b..b.', 'b..b..b.', 'c..c..c.', '........', '........'], SW[0], SW[1], SW[2]),
  insight: ic(['...a....', '..aba...', '.abcba..', 'abcccba.', '.abcba..', '..aba...', '...a....', '........'], '#c0a0ff', '#f0e8ff', '#ffffff'),
};

export const SPRITES: Record<string, Sprite[]> = {
  hero: HERO,
  wolf: WOLF,
  bee: BEE,
  ghost: GHOST,
  golem: GOLEM,
  demon: DEMON,
  boss: BOSS,
  sword: [SWORD],
  qi: [QI],
  fireball: [FIREBALL],
  gem0: [GEMS[0]],
  gem1: [GEMS[1]],
  gem2: [GEMS[2]],
  gem3: [GEMS[3]],
  chest: [CHEST],
  pill: [PILL],
  orb: [ORB],
  shadow: [SHADOW],
};

// 3x5 digit glyphs for damage numbers
export const GLYPHS: Record<string, string> = {
  '0': '111101101101111',
  '1': '010110010010111',
  '2': '111001111100111',
  '3': '111001111001111',
  '4': '101101111001001',
  '5': '111100111001111',
  '6': '111100111101111',
  '7': '111001001001001',
  '8': '111101111101111',
  '9': '111101111001111',
  K: '101101110101101',
  M: '101111111101101',
  '.': '000000000000010',
  '!': '010010010000010',
  '+': '000010111010000',
};
export const GLYPH_CHARS = Object.keys(GLYPHS).join('');
