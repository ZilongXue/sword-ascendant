// Every sprite in the game, by texture name. Creatures, props and pickups are drawn with the shape
// kit in pix.ts; small icons are text rows, one character per cell ('.' is transparent).
// Kept free of DOM/Phaser imports so build scripts (icon generation) can reuse it.
import { DENSITY, render, refine, type Bitmap, type Sprite } from './pix.ts';
import { CREATURES } from './monsters.ts';
import { PROPS } from './props.ts';

export type { Sprite } from './pix.ts';
export const HERO = CREATURES.hero;

/** size in world units */
export function size(s: Sprite): { w: number; h: number } {
  if (s.hd) return { w: s.hd.w / DENSITY, h: s.hd.h / DENSITY };
  return { w: Math.max(...s.rows.map((r) => r.length)), h: s.rows.length };
}

export interface PixelTarget {
  fillStyle: string | CanvasGradient | CanvasPattern;
  fillRect(x: number, y: number, w: number, h: number): void;
}

const hex2 = (n: number) => n.toString(16).padStart(2, '0');
function blit(ctx: PixelTarget, b: Bitmap, ox: number, oy: number, cell: number): void {
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      const o = (y * b.w + x) * 4, a = b.data[o + 3];
      if (!a) continue;
      ctx.fillStyle = '#' + hex2(b.data[o]) + hex2(b.data[o + 1]) + hex2(b.data[o + 2]) + (a < 255 ? hex2(a) : '');
      ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
    }
}
/** draw a sprite; `scale` = canvas pixels per world unit */
export function paint(ctx: PixelTarget, s: Sprite, ox = 0, oy = 0, scale = 1): void {
  blit(ctx, render(s), ox, oy, scale / DENSITY);
}
/** draw an icon with extra smoothing, for the skill cards; `scale` = canvas pixels per cell, a multiple of 4 */
export function paintIcon(ctx: PixelTarget, s: Sprite, scale: number): void {
  blit(ctx, refine(s, 2), 0, 0, scale / 4);
}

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
  formationFlag: ic(['.a......', '.abbbb..', '.abccbb.', '.abbbb..', '.a......', '.a......', '.a......', 'aaa.....'], '#6a4a2a', AR[1], AR[2]),
  vajraFist: ic(['........', '.aaaaa..', 'abbbbba.', 'abababa.', 'abbbbbba', 'abbbbbba', '.abbbba.', '..aaaa..'], BO[0], BO[1]),
  swordRain: ic(['.a..a..a', '.b..b..b', '.b..b..b', '.b..b..b', 'ccc.....', '.d.ccc..', '....d.cc', '.......d'], SW[0], SW[1], SW[2]),
  thunderOrb: ic(['..a.a...', '.abbba..', 'abcccba.', '.bcccb..', 'abcccba.', '.abbba..', '..a.a...', '........'], TH[0], TH[1], '#ffffff'),
  shadowStep: ic(['......aa', '.....abb', '..c..abb', '.ccc..a.', '..c..aa.', '.c.c.a.a', 'c...ca.a', '..d.d...'], BO[0], BO[1], '#c8a8ff', '#c8a8ff'),
  heavenEye: ic(['........', '..aaaa..', '.abbbba.', 'abbccbba', 'abcddcba', 'abbccbba', '.abbbba.', '..aaaa..'], TH[0], TH[1], TH[2], '#ffffff'),
  phoenixBlood: ic(['a..a..a.', '.a.a.a..', '..aba...', '.abcba..', 'abcccba.', 'abcccba.', '.abcba..', '..aaa...'], FI[0], FI[1], FI[2]),
  mirageStep: ic(['..a..c..', '.aba.cc.', '.aba.cc.', '..a..c..', '.aaa.ccc', 'a.a.c.c.', '..a..c..', '.a.a.c.c'], BO[0], BO[1], '#c8a8ff'),
  swordHeart: ic(['...aa...', '..abba..', '.abccba.', 'abccccba', '.abccba.', '..abba..', '...aa...', '........'], SW[0], SW[1], '#ffffff'),
  thunderRoot: ic(['........', '..aaaa..', '.abbbba.', 'abbccbba', 'abbccbba', '.abbbba.', '..aaaa..', '........'], TH[0], TH[1], TH[2]),
  fireHeart: ic(['.aa..aa.', 'abbaabba', 'abcbbbba', 'abbbbbba', '.abbbba.', '..abba..', '...aa...', '........'], FI[0], FI[1], FI[2]),
  immortalBody: ic(['aaaaaaaa', 'abbbbbba', 'abbccbba', 'abcccbba', 'abbccbba', '.abbbba.', '..abba..', '...aa...'], BO[0], BO[1], '#ffffff'),
  windStep: ic(['........', '.aaa....', '.aba....', '.aba..c.', '.abaa.c.', '.abbba..', '.aaaaa..', '........'], BO[0], BO[1], '#cfe8ff'),
  gatherQi: ic(['..aaaa..', '.a....a.', 'a..bb..a', 'a.b..b.a', 'a.b.bb.a', 'a..b...a', '.a....a.', '..aaaa..'], AR[0], AR[1]),
  cycle: ic(['..aaaa..', '.abbbba.', 'abb.cbba', 'ab..c.ba', 'ab..ccba', 'abb...ba', '.abbbba.', '..aaaa..'], AR[0], AR[1], AR[2]),
  splitLight: ic(['a..a..a.', 'b..b..b.', 'b..b..b.', 'b..b..b.', 'b..b..b.', 'c..c..c.', '........', '........'], SW[0], SW[1], SW[2]),
  bloodRiver: ic(['...a....', '..aba...', '..abba..', '.abbcba.', '.abbbba.', 'aabbbbaa', '.a.aa.a.', 'a......a'], '#8a1020', '#ff4050', '#ffd0d0'),
  gangQi: ic(['..aaaa..', '.abbbba.', 'ab.cc.ba', 'abcccc.a', 'ab.cc.ba', '.ab..ba.', '..abba..', '...aa...'], '#2a6ad0', '#8ad8ff', '#ffffff'),
  turtle: ic(['........', '..aaaa..', '.abcbca.', 'abcbcbca', 'abbcbcba', '.aaaaaa.', 'a.a..a.a', '........'], '#2a6040', '#6ac080', '#a0f0b0'),
  pill: ic(['........', '..aaaa..', '.abbbca.', 'abbbbbca', 'abbbbbba', '.abbbba.', '..aaaa..', '........'], '#6a1a10', '#e04a2a', '#ffd0a0'),
  stone: ic(['...a....', '..aba...', '.abbba..', 'abbcbba.', '.abbba..', '..aba...', '...a....', '........'], '#2aa080', '#7ff0c8', '#ffffff'),
  revive: ic(['........', '.aa..aa.', 'abbaabba', 'abbbbcba', '.abbbba.', '..abba..', '...aa...', '........'], '#a01830', '#ff5a6a', '#ffffff'),
  reroll: ic(['.aaaaaa.', 'abbbbbba', 'abcbbcba', 'abbbbbba', 'abbbbbba', 'abcbbcba', 'abbbbbba', '.aaaaaa.'], '#8a6a2a', '#f3e08a', '#3a2a10'),
  armor: ic(['.aaaaaa.', 'abbbbbba', 'abbccbba', 'abccccba', 'abbccbba', '.abbbba.', '..abba..', '...aa...'], '#5a6a80', '#c0d0e0', '#ffffff'),
  luck: ic(['...aa...', '..abba..', '.abccba.', '.abccba.', '..abba..', '.a.aa.a.', 'aba..aba', '.a....a.'], '#c08020', '#ffe080', '#ffffff'),
  insight: ic(['...a....', '..aba...', '.abcba..', 'abcccba.', '.abcba..', '..aba...', '...a....', '........'], '#c0a0ff', '#f0e8ff', '#ffffff'),
};

export const SPRITES: Record<string, Sprite[]> = { ...CREATURES, ...PROPS };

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
