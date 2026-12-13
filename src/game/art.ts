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
// 盘膝打坐：上身不变，双腿盘起
export const HERO_SIT: Sprite = {
  rows: ['.............', '.............', ...heroTop.slice(0, 11), '.aeeeeeeeeea.', 'aceeeeeeeeeca', '.aaaaaaaaaaa.'],
  pal: HERO_PAL,
};
export const HERO: Sprite[] = [
  { rows: [...heroTop, '..ae....ea...', '..aa....aa...'], pal: HERO_PAL },
  { rows: [...heroTop, '...ae..ea....', '...aa..aa....'], pal: HERO_PAL },
];

const WOLF_PAL = { a: '#24202c', b: '#5f5a70', c: '#8a86a0', d: '#c4c0d4', e: '#ff3048', f: '#f0eef6' };
const wolfTop = [
  '...........a.a..',
  '..........acaca.',
  'a........acccca.',
  'ca......acccecca',
  '.ca.aaaacccccdda',
  '.abcccccccccfaa.',
  '.abbccdcccccca..',
  '..abbbbbbbbbba..',
];
const WOLF: Sprite[] = [
  { rows: [...wolfTop, '..ab.ab..ab.ab..', '..aa.aa..aa.aa..'], pal: WOLF_PAL },
  { rows: [...wolfTop, '...ab.ab.ab..ab.', '...aa.aa.aa..aa.'], pal: WOLF_PAL },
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

const GOLEM_PAL = { a: '#26262e', b: '#6e7280', c: '#9aa0ae', d: '#c8ccd6', e: '#4fd6e0', f: '#6aa860' };
const golemTop = [
  '....aaaaaa....',
  '...affcccda...',
  '...acecceca...',
  '...abccccba...',
  '.aaaabbbbaaaa.',
  'abddabcccbaddba',
  'abcca.aeea.accba',
  'abcba.acca.abcba',
  '.aaa.abccba.aaa.',
  '.....abbbba.....',
];
const GOLEM: Sprite[] = [
  { rows: [...golemTop, '....abba.abba...', '....aaaa.aaaa...'], pal: GOLEM_PAL },
  { rows: [...golemTop, '...abba...abba..', '...aaaa...aaaa..'], pal: GOLEM_PAL },
];

const DEMON_PAL = { a: '#1a0a20', b: '#3a1a50', c: '#6a2a8a', d: '#c070e0', e: '#ff3050', f: '#140818' };
const demonTop = [
  '....aaaa....',
  '...abbbba...',
  '..abccccba..',
  '..abffffba..',
  '..afefefea..',
  '..abffffba..',
  '.abccddccba.',
  'abcccddcccba',
  'adccdddccdda',
  '.abcccdcccba',
  '.abcccdcccba',
  '.abbcccccbba',
  '..abbbbbbba.',
];
const DEMON: Sprite[] = [
  { rows: [...demonTop, '..ab.aa.ba..', '..aa....aa..'], pal: DEMON_PAL },
  { rows: [...demonTop, '...ab..ab...', '...aa..aa...'], pal: DEMON_PAL },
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
const SHADOW: Sprite = { rows: ['.aaaaaa.', 'aaaaaaaa', '.aaaaaa.'], pal: { a: 'rgba(20,40,30,0.28)' } };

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


// ---------- 荒村鬼市 / 赤焰火山 enemies ----------
const JS_PAL = { a: '#1a1a24', b: '#3a2a6a', c: '#5a48a0', d: '#a8d0a0', e: '#20202a', f: '#f3e08a', g: '#d02030', h: '#c09030' };
const jsRows = [
  '...aaaaa....',
  '..aeeeeea...',
  '.aeeheeeea..',
  '..afffffa...',
  '..afgfgfa...',
  '..adffdda...',
  '..adddda....',
  '.aabbbbaaaaa',
  'abcccccdddda',
  'abccccbaaaa.',
  'abchhcba....',
  'abccccba....',
  'abcbbcba....',
  'abccccba....',
  '.abccba.....',
  '.abaaba.....',
  '.aa..aa.....',
];
const JIANGSHI: Sprite[] = [
  { rows: ['............', ...jsRows], pal: JS_PAL },
  { rows: [...jsRows, '............'], pal: JS_PAL },
];
const PAPER_PAL = { a: '#3a3a3a', b: '#f4f0e6', c: '#d8d0c0', d: '#e04050', e: '#20202a' };
const paperTop = ['..aaaaa..', '.aeeeeea.', '.abbbbba.', '.abebeba.', '.adbbbda.', '..abbba..'];
const PAPER: Sprite[] = [
  { rows: [...paperTop, 'aabdddbaa', 'abbdbdbba', '.abbbbba.', '.abcbcba.', '..abbba..', '..ab.ba..', '..aa.aa..'], pal: PAPER_PAL },
  { rows: [...paperTop, 'a.bdddb.a', 'aabdbdbaa', '.abbbbba.', '.abcbcba.', '..abbba..', '.ab...ba.', '.aa...aa.'], pal: PAPER_PAL },
];
const IMP_PAL = { a: '#2a0a08', b: '#a02010', c: '#e04a20', d: '#ffb050', e: '#fff0a0' };
const impTop = ['.a......a.', '.da....ad.', '..abbbba..', '.abccccba.', '.acecceca.', '.abccccba.', '..abddba..', '.abcddcba.', 'abccddccba', '.abccccba.'];
const IMP: Sprite[] = [
  { rows: [...impTop, '..ab..ba..', '..aa..aa..'], pal: IMP_PAL },
  { rows: [...impTop, '.ab....ba.', '.aa....aa.'], pal: IMP_PAL },
];
const MAGMA_PAL = { a: '#1a0c0a', b: '#3a2420', c: '#5a3a30', d: '#ff6a2a', e: '#ffd060', f: '#fff0a0' };
const magmaTop = [
  '.....aaaaaa.....',
  '...aabcbcbbaa...',
  '..abccdbccbcba..',
  '.abcbdecbbdcbba.',
  '.abbdccbcdecbba.',
  'abcbcbdbbcbcbcba',
  'abdecbbcbbdbcbfa',
  'abbbbbbbbbbbbbba',
  '.aaaaaaaaaaaaaa.',
];
const MAGMA: Sprite[] = [
  { rows: [...magmaTop, '..ad.ad..ad.ad..'], pal: MAGMA_PAL },
  { rows: [...magmaTop, '...ad.ad.ad..ad.'], pal: MAGMA_PAL },
];

// ---------- 荒村鬼市 scenery ----------
const DEADTREE: Sprite = {
  rows: [
    '..a.....a.....', '..ba...ab..a..', '...ba.ab..ab..', 'a...bab..ab...', 'ba...bb.ab....', '.bba.bbab.....',
    '...bbbbb......', '.....bcb...a..', '.....bcb..ab..', '.....bcbbbb...', '.....bcb......', '....abcb......',
    '....bccb......', '....bccba.....', '....bccbb.....', '...abccbb.....', '..abbccbba....', '.aabbbbbbaa...',
  ],
  pal: { a: '#2a2020', b: '#4a3a34', c: '#6a5a50' },
};
const GRAVE: Sprite = {
  rows: ['...aaaa...', '..abccba..', '.abccccba.', '.abcaacba.', '.abcccbba.', '.abcaacba.', '.abceecba.', '.abceecba.', '.abbccbba.', 'aaaaaaaaaa', 'addaadddda'],
  pal: { a: '#3a3a44', b: '#8a8a96', c: '#b0b0bc', d: '#4a6a3a', e: '#c8a040' },
};
const HUT: Sprite = {
  rows: [
    '........aaaaaaaa..........',
    '......aaeeeeeeeeaa........',
    '....aaeeddeeddeeeeaa......',
    '..aaeeddeeeeeeddeeeeaa..a.',
    'aaeeeeeeeeaa..aaeeeeeeaa..',
    'aaaaaaaaaa......aaaaaaaaa.',
    '..abcbcbca.......acbcba...',
    '..abcbcbcabbbbbbbacbcba...',
    '..abcaaaacbcbcbcbacbcba...',
    '..abcaffacbcbcbcbaccbba...',
    '..abcaffacbcbc.cbacbcba...',
    '..abcaffacbcb...bacbcba...',
    '..abcaffacbcbc..bacbcba...',
    '..abcaffacbcbcbcbacbcba...',
    '.aaaaaaaaaaaaaaaaaaaaaaa..',
  ],
  pal: { a: '#2a2020', b: '#5a4030', c: '#7a5a40', d: '#3a3438', e: '#5a5460', f: '#100c10' },
};
const REDLANTERN: Sprite = {
  rows: ['eeeeee.', 'e....a.', 'e...aba', 'e...bcb', 'e...bdb', 'e...bcb', 'e...aba', 'e....d.', 'e......', 'e......', 'e......', 'e......', 'ee.....'],
  pal: { a: '#2a2020', b: '#c02020', c: '#ff6a50', d: '#ffd070', e: '#4a3a34' },
};
const WEEDS: Sprite = { rows: ['.a...b..', '.ab.ab.c', 'c.bab.b.', '.bbabbc.', 'aabbbbaa'], pal: { a: '#4a5a3a', b: '#6a7a50', c: '#8a8a60' } };

// ---------- 赤焰火山 scenery ----------
const SPIRE: Sprite = {
  rows: ['....a.....', '...aba....', '...abc....', '..abbca...', '..abcca...', '..abdbca..', '.abbbcca..', '.abbdbcca.', '.abbbbcca.', 'abbbbbbcca', 'abdbbbbcca', 'abbbbdbbca', 'aaaaaaaaaa'],
  pal: { a: '#0a0810', b: '#2a2030', c: '#4a3a58', d: '#ff6a2a' },
};
const BASALT: Sprite = {
  rows: ['....aaaaa.....', '..aaccddcaa...', '.acccddccbba..', 'abccccccbbbba.', 'abbcccbbbbbbaa', 'abbbbbbbbbffba', 'aabbbbbbbffbba', '.aaaaaaaaaaaa.'],
  pal: { a: '#120a0a', b: '#3a2a28', c: '#5a4038', d: '#7a5a48', f: '#ff6a2a' },
};
const BONES: Sprite = { rows: ['.b......b.', 'bab....bab', '.abbbbbba.', 'bab....bab', '.b......b.'], pal: { a: '#6a6058', b: '#e8e0d0' } };

// ---------- scenery (bright xianxia mountains) ----------
const PINE: Sprite = {
  rows: [
    '........a.........',
    '.......aca........',
    '......acdca.......',
    '.....abccdca......',
    '....abbcccdca.....',
    '......abccca......',
    '.....abbccdca.....',
    '....abbccccdca....',
    '...abbbcccccdca...',
    '.....abbcccca.....',
    '....abbbcccdca....',
    '...abbbccccccdca..',
    '..abbbbcccccccdca.',
    '....abbbbccccca...',
    '...abbbbbcccccca..',
    '..abbbbbbccccccda.',
    '.abbbbbbbbccccccda',
    '.aaaaaaabbbbaaaaa.',
    '........afea......',
    '........afea......',
    '........afea......',
    '.......affeea.....',
  ],
  pal: { a: '#1e3a2e', b: '#2f6a48', c: '#3f8a5a', d: '#62b070', e: '#7a5236', f: '#4a3222' },
};
const PEACH: Sprite = {
  rows: [
    '.......aaaaa..........',
    '.....aacccbbaa........',
    '....acccbbbbbbaa......',
    '...accbbbbcbbbbba.aa..',
    '..acbbbbccbbbbbbaacca.',
    '.acbbbbbbbbbbcbbbbbba.',
    '.abbbcbbbbbbbbbbbcbbba',
    'abbbbbbbbbcbbbbbbbbba.',
    '.abbbbbbbbbbbbbcbbbba.',
    '..aabbbbcbbbbbbbbbaa..',
    '....aabbbbbbbbbbaa....',
    '......aaaaeeaaaa......',
    '..........ef..........',
    '.........aeea.........',
    '........aefea.........',
    '........aefe..........',
    '.......aeefea.........',
    '......aeeeeeea........',
  ],
  pal: { a: '#a04a6a', b: '#f2a6c0', c: '#ffe0ec', e: '#7a5236', f: '#5a3a26' },
};
const ROCK: Sprite = {
  rows: ['....aaaaa.....', '..aaccddcaa...', '.acccddccbba..', 'abccccccbbbba.', 'abbcccbbbbbbaa', 'abbbbbbbbbffba', 'aabbbbbbbffbba', '.aaaaaaaaaaaa.'],
  pal: { a: '#3a4050', b: '#7c8496', c: '#a8b0c0', d: '#d6dce6', f: '#6aa860' },
};
const LANTERN: Sprite = {
  rows: ['...aa...', '..abba..', '.aaaaaa.', 'abbbbbba', '.acddca.', '.acddca.', '.abbbba.', 'aaaaaaaa', '..abba..', '..acba..', '..acba..', '..acba..', '.abbbba.', 'aaaaaaaa'],
  pal: { a: '#3a4050', b: '#9aa2b2', c: '#c8ced8', d: '#ffd070' },
};
const pavRows = [
  '..............gg..............',
  '.............gccg.............',
  '..........aaabccbaaa..........',
  '.......aaabbbbccbbbbaaa.......',
  '....aaabbbbbbbccbbbbbbbaaa....',
  'g.aabbbbbbbbbbccbbbbbbbbbbaa.g',
  '.gabbbbbbbbbbbccbbbbbbbbbbbag.',
  '..gggggggggggggggggggggggggg..',
  '...ssssssssssssssssssssssss...',
];
for (let i = 0; i < 6; i++) pavRows.push('...rs....................sr...');
pavRows.push('...rsyhyhyhyhyhyhyhyhyhyhysr...', '...rs....................sr...', '..pppppppppppppppppppppppppp..', '.pqqqqqqqqqqqqqqqqqqqqqqqqqqp.', 'pppppppppppppppppppppppppppppp');
const PAVILION: Sprite = {
  rows: pavRows,
  pal: { a: '#1e4a4a', b: '#2f7a7a', c: '#5ab0a8', g: '#f0c060', s: '#7a1a12', r: '#c0392b', y: '#c0392b', h: '#e8b070', p: '#7c8496', q: '#b8c0cc' },
};

function bambooRows(): string[] {
  const W = 12, H = 28, rows = Array.from({ length: H }, () => Array(W).fill('.'));
  const stalks: [number, number][] = [[2, 24], [5, 28], [9, 21]];
  for (const [x, h] of stalks) {
    for (let y = H - h; y < H; y++) {
      const node = (H - y) % 6 === 0;
      rows[y][x] = node ? 'a' : 'b';
      rows[y][x + 1] = node ? 'a' : 'c';
    }
    for (let y = H - h + 2; y < H - 4; y += 6) {
      rows[y][x - 1] = 'l'; rows[y - 1][x - 2 < 0 ? 0 : x - 2] = 'l';
      if (x + 3 < W) { rows[y + 1][x + 2] = 'l'; rows[y][x + 3] = 'l'; }
    }
  }
  return rows.map((r) => r.join(''));
}
const BAMBOO: Sprite = { rows: bambooRows(), pal: { a: '#2f6a30', b: '#5aa050', c: '#8ad070', l: '#4a9a48' } };

function ellipseRows(w: number, h: number, pick: (dx: number, dy: number, d: number) => string): string[] {
  const rows: string[] = [];
  for (let y = 0; y < h; y++) {
    let r = '';
    for (let x = 0; x < w; x++) {
      const dx = (x + 0.5 - w / 2) / (w / 2), dy = (y + 0.5 - h / 2) / (h / 2), d = Math.hypot(dx, dy);
      r += d > 1 ? '.' : pick(dx, dy, d);
    }
    rows.push(r);
  }
  return rows;
}
const POND: Sprite = {
  rows: ellipseRows(44, 20, (dx, dy, d) => {
    if (d > 0.9) return 'a';
    if (d > 0.8) return 'b';
    const lily = [[-0.4, 0.1], [0.3, -0.25], [0.45, 0.35], [-0.1, -0.45]].some(([x, y]) => Math.hypot(dx - x, (dy - y) * 0.5) < 0.09);
    if (lily) return Math.abs(dx - 0.3) < 0.03 && Math.abs(dy + 0.25) < 0.1 ? 'f' : 'e';
    return dy < -0.2 && Math.abs(dx + 0.2) < 0.3 && Math.abs(dy + 0.5) < 0.06 ? 'd' : 'c';
  }),
  pal: { a: '#8a92a4', b: '#b8c0cc', c: '#5ab0d8', d: '#bfe8f8', e: '#5aa050', f: '#f2a6c0' },
};
const LAVA: Sprite = {
  rows: ellipseRows(40, 18, (dx, dy, d) => {
    if (d > 0.88) return 'a';
    if (d > 0.74) return 'b';
    const bub = [[-0.35, 0.1], [0.3, -0.2], [0.1, 0.4], [-0.1, -0.4]].some(([x, y]) => Math.hypot(dx - x, (dy - y) * 0.6) < 0.08);
    return bub ? 'd' : d < 0.35 ? 'e' : 'c';
  }),
  pal: { a: '#2a0a08', b: '#a02010', c: '#ff6a2a', d: '#ffd060', e: '#ff8a3a' },
};
const CLOUD: Sprite = {
  rows: (() => {
    const W = 56, H = 18, blobs = [[14, 11, 9], [26, 8, 10], [38, 10, 9], [47, 12, 6], [8, 13, 5]];
    const rows: string[] = [];
    for (let y = 0; y < H; y++) {
      let r = '';
      for (let x = 0; x < W; x++) {
        const inside = blobs.some(([cx, cy, rr]) => (x - cx) ** 2 + ((y - cy) * 1.3) ** 2 < rr * rr);
        r += !inside ? '.' : y > 13 ? 'b' : 'a';
      }
      rows.push(r);
    }
    return rows;
  })(),
  pal: { a: '#ffffff', b: '#dfe9f6' },
};
const FLOWERS: Sprite = {
  rows: ['.a...b..', 'aca.bdb.', '.a.e.b..', '..e.e.a.', '.ee.eaca', '..e.e.a.'],
  pal: { a: '#ffffff', b: '#f2a6c0', c: '#ffd24a', d: '#ffe0ec', e: '#4a9a48' },
};


// ---------- bosses ----------
const FOX_PAL = { a: '#5a2a10', b: '#f0a040', c: '#ffe0a0', d: '#fff6e8', e: '#ff2050', f: '#8ad8ff' };
const foxTop = [
  'f..f..f..........a..a..',
  'ba.ba.ba........aba.aba',
  'bba.bba.ba......abbbbba',
  '.bba.bbabba....abbbebba',
  '..bbbbbbbba...abbbbbbdda',
  '...abbbbbbbaaabbbbbbbaa.',
  '....abbbbbbbbbbbbcbba...',
  '.....abbbbbbbbbbccba....',
  '.....abbbbbbbbbcccba....',
  '......abbbbbbbbbcba.....',
];
const FOX: Sprite[] = [
  { rows: [...foxTop, '......abba.abba.aba.....', '......aba...aba..ba.....', '......aa....aa...aa.....'], pal: FOX_PAL },
  { rows: [...foxTop, '.......abba.abba.aba....', '.......aba..aba..ba.....', '.......aa...aa...aa.....'], pal: FOX_PAL },
];
const ROC_PAL = { a: '#1a2a4a', b: '#3a6ab0', c: '#6aa0e0', d: '#ffd24a', e: '#ffffff', f: '#b0e0ff' };
const ROC: Sprite[] = [
  {
    rows: [
      'f..........aa..........f',
      'ba........abba........ab',
      'cba......abeeba......abc',
      'ccba....abbddbba....abcc',
      'cccba..abbbddbbba..abccc',
      '.cccbaabbbbbbbbbbaabccc.',
      '..cccbbbbbccccbbbbbccc..',
      '...ccbbbbccccccbbbbcc...',
      '....aabbbbccccbbbbaa....',
      '......abbbbccbbbba......',
      '.......abbabbabba.......',
      '.......ad.ad.ad.a.......',
    ],
    pal: ROC_PAL,
  },
  {
    rows: [
      '...........aa...........',
      '..........abba..........',
      '.........abeeba.........',
      '........abbddbba........',
      'aa.....abbbddbbba.....aa',
      'cbaaaaabbbbbbbbbbaaaaabc',
      'fccccbbbbbccccbbbbbccccf',
      '.ccccbbbbccccccbbbbcccc.',
      '..ccaabbbbccccbbbbaacc..',
      '......abbbbccbbbba......',
      '.......abbabbabba.......',
      '.......ad.ad.ad.a.......',
    ],
    pal: ROC_PAL,
  },
];
const GEN_PAL = { a: '#22242c', b: '#5c6270', c: '#8a92a2', d: '#c0c8d6', e: '#ff7030', f: '#c0392b', g: '#f0c060' };
const genTop = [
  '.......ff.........',
  '......ffg.........',
  '.....aaaaaa.......',
  '....abddddba......',
  '....abaeeaba......',
  '....abccccba......',
  '..aaaagggaaaa.....',
  '.abddbcccbbddba.aa',
  'abcccbcgcbbcccbaga',
  'abcbbbcgcbbbcbbaga',
  'abca.bcgcbb.acbaga',
  '.aa..bcccbb..aa.ga',
  '.....abbbba.....ga',
  '.....abaaba.....a.',
];
const GENERAL: Sprite[] = [
  { rows: [...genTop, '....abba.abba.....', '....aaaa.aaaa.....'], pal: GEN_PAL },
  { rows: [...genTop, '...abba...abba....', '...aaaa...aaaa....'], pal: GEN_PAL },
];
// 阵旗：插在地上，杆底就是插旗点（图的原点在中心，所以往上画一半）
const FLAG: Sprite = {
  rows: [
    '.a.......', '.abbbbb..', '.abcccbb.', '.abcdcbbb', '.abcccbb.', '.abbbbb..', '.a.......',
    '.a.......', '.a.......', '.a.......', '.a.......', '.a.......', 'aaa......', '.........',
  ],
  pal: { a: '#5a3a1a', b: '#2aa080', c: '#a0f0d8', d: '#ffe14a' },
};
// 饕餮：巨口獠牙，铜角紫身
const TAOTIE_PAL = { a: '#1e1430', b: '#7a5ab0', c: '#a888d8', d: '#e0c890', e: '#ffe14a', f: '#ffffff', g: '#5a1020' };
const taotieTop = [
  '..dd..............dd..',
  '..dda............add..',
  '...dda..aaaaaa..add...',
  '....dabbbbbbbbbbad....',
  '....abbbbbbbbbbbba....',
  '...abbeebbbbbbeebba...',
  '...abbeeabbbbaeebba...',
  '..abbbbbbbbbbbbbbbba..',
  '.abccbbbbbbbbbbbbccba.',
  '.abcbaaaaaaaaaaaabcba.',
  'abcbagfgfgfgfgfgfabcba',
  'abbbaggggggggggggabbba',
  'abbbagfgfgfgfgfgfabbba',
  '.abbbaaaaaaaaaaaabbba.',
  '..abbbbbbbbbbbbbbbba..',
  '...abbbbbbbbbbbbbba...',
];
const TAOTIE: Sprite[] = [
  { rows: [...taotieTop, '..abba.abba.abba.abba.', '..aaaa.aaaa.aaaa.aaaa.'], pal: TAOTIE_PAL },
  { rows: [...taotieTop, '.abba.abba..abba.abba..', '.aaaa.aaaa..aaaa.aaaa..'], pal: TAOTIE_PAL },
];
// 烛龙：人面蛇身，额上一盏烛火
const ZHULONG_PAL = { a: '#3a0e08', b: '#d0402a', c: '#ff8a50', d: '#ffd060', e: '#ffffff', f: '#7a1a10', g: '#fff4c0' };
const zlHead = [
  '..........d.............',
  '.........dgd............',
  '.........dgd............',
  '......f.aadaa.f.........',
  '......fabbbbbaf.........',
  '......abbeebbba.........',
  '......abbeabbba.........',
  '......abbbbbbbaa........',
  '.......abccbbbba........',
  '........aabbbbbba.......',
  '..........abfbfbba......',
];
const ZHULONG: Sprite[] = [
  { rows: [...zlHead, '...aaa.....abbbbba......', '..abbba....abfbfba......', '.abbcbba..abbbbba.......', '.abcccbbaabfbfba........', '..abccbbbbbbbba.........', '...abbbbbbbbaa..........', '....aaaaaaaa............'], pal: ZHULONG_PAL },
  { rows: [...zlHead.map((r, i) => (i < 3 ? r.replace(/g/g, 'e') : r)), '...........abbbbba......', '.aaa.......abfbfba......', 'abcba.....abbbbba.......', 'abccbaaa.abfbfba........', '.abccbbbbbbbbba.........', '..abbbbbbbbbaa..........', '...aaaaaaaaa............'], pal: ZHULONG_PAL },
];
// 画中仙：白衣执巨笔
const PAINTER_PAL = { a: '#1a1a28', b: '#f4f0e6', c: '#c8c0b0', d: '#f2c9a0', e: '#2a2a3a', f: '#c8a070', g: '#d04040' };
const painterTop = [
  '.....aaaa......aa.',
  '....aeeeea....aaf.',
  '...aeeeeeea...ff..',
  '...aeddddea..ff...',
  '...adaddada.ff....',
  '...addddda.ff.....',
  '....aadaa.ff......',
  '..aabbbbbaf.......',
  '.abbbbbbbbfa......',
  'abbcbbbbbdda......',
  'abcbbbgbbba.......',
  '.abbbbbbbba.......',
  '.abcbbbbcba.......',
  '.abbbbbbbba.......',
  'abbcbbbbcbba......',
];
const PAINTER: Sprite[] = [
  { rows: [...painterTop, 'abbbbbbbbbba......', '.aaaaaaaaaa.......'], pal: PAINTER_PAL },
  { rows: [...painterTop, '.abbbbbbbbbba.....', '..aaaaaaaaaa......'], pal: PAINTER_PAL },
];
// 紫霄雷珠
const TORB: Sprite[] = [
  { rows: ['..a.a..', '.abbba.', 'abcccba', '.bcdcb.', 'abcccba', '.abbba.', '..a.a..'], pal: { a: '#8a5cff', b: '#b48cff', c: '#e0d0ff', d: '#ffffff' } },
  { rows: ['.a...a.', '..bbb..', '.bcccb.', 'abcdcba', '.bcccb.', '..bbb..', '.a...a.'], pal: { a: '#8a5cff', b: '#b48cff', c: '#e0d0ff', d: '#ffffff' } },
];
const EBOLT: Sprite = { rows: ['.aaa.', 'abbba', 'abcba', 'abbba', '.aaa.'], pal: { a: '#5a1a7a', b: '#c050f0', c: '#ffffff' } };
const FOXFIRE: Sprite = { rows: ['..a..', '.aba.', 'abcba', 'abcba', '.aaa.'], pal: { a: '#2a6ad0', b: '#8ad8ff', c: '#ffffff' } };


// ---------- 后期特殊妖怪 ----------
const SHAMAN_PAL = { a: '#1a1408', b: '#5a3a20', c: '#8a6030', d: '#f2c9a0', e: '#f0d040', f: '#d02030' };
const shamanTop = [
  '....aaa....',
  '...aeeea...',
  '...aefea...',
  '..aaaaaaa..',
  '...adada...',
  '...addda...',
  '..abbbbba..',
  '.abcbbbcba.',
  'aebcbbbcbea',
  'afabbcbbafa',
  '.abbbcbbba.',
  '..abbbbba..',
];
const SHAMAN: Sprite[] = [
  { rows: [...shamanTop, '..ab...ba..', '..aa...aa..'], pal: SHAMAN_PAL },
  { rows: [...shamanTop, '...ab.ba...', '...aa.aa...'], pal: SHAMAN_PAL },
];
const GU_PAL = { a: '#2a0810', b: '#a01830', c: '#e02040', d: '#ff8090', e: '#ffe0a0' };
const guTop = ['..a...a..', '...a.a...', '..abbba..', '.abcccba.', 'abcedecba', '.abcdcba.', '..abbba..'];
const GU: Sprite[] = [
  { rows: [...guTop, '..a.a.a..'], pal: GU_PAL },
  { rows: [...guTop, '.a.a.a.a.'], pal: GU_PAL },
];
const RIDER_PAL = { a: '#1a1c24', b: '#4a5060', c: '#7a8296', d: '#b8c0d0', e: '#ff3030', f: '#c0392b' };
const riderTop = [
  '......aa........',
  '.....adda.......',
  '.....abfa.......',
  '....abccba......',
  '..aaabccbaaaaa..',
  '.adcbbbbbbbbbca.',
  'aeabccccccccbba.',
  'adbbccccccccbbba',
  '.aabbbbbbbbbba..',
].map((r) => [...r].reverse().join(''));
const RIDER: Sprite[] = [
  { rows: [...riderTop, '..ba.ba..ba.ba..', '..aa.aa..aa.aa..'], pal: RIDER_PAL },
  { rows: [...riderTop, '.ba..ab.ab.ab...', '.aa..aa.aa.aa...'], pal: RIDER_PAL },
];

// 阵眼：悬空的符晶，两帧明暗交替
const EYE_PAL = { a: '#2a0a2a', b: '#8a2a8a', c: '#d060d0', d: '#ffd0ff', e: '#ffe14a' };
const eyeRows = (c: string) => ['....a....', '...aba...', '..ab' + c + 'ba..', '.ab' + c + 'd' + c + 'ba.', 'ab' + c + 'ded' + c + 'ba', '.ab' + c + 'd' + c + 'ba.', '..ab' + c + 'ba..', '...aba...', '....a....', '.........', '..aaaaa..'];
const EYE: Sprite[] = [{ rows: eyeRows('c'), pal: EYE_PAL }, { rows: eyeRows('d'), pal: EYE_PAL }];

export const SPRITES: Record<string, Sprite[]> = {
  eye: EYE,
  shaman: SHAMAN,
  gu: GU,
  rider: RIDER,
  fox: FOX,
  roc: ROC,
  general: GENERAL,
  taotie: TAOTIE,
  zhulong: ZHULONG,
  painter: PAINTER,
  torb: TORB,
  ebolt: [EBOLT],
  foxfire: [FOXFIRE],
  flag: [FLAG],
  pine: [PINE],
  peach: [PEACH],
  rock: [ROCK],
  lantern: [LANTERN],
  pavilion: [PAVILION],
  bamboo: [BAMBOO],
  pond: [POND],
  cloud: [CLOUD],
  flowers: [FLOWERS],
  jiangshi: JIANGSHI,
  paper: PAPER,
  imp: IMP,
  magma: MAGMA,
  deadtree: [DEADTREE],
  grave: [GRAVE],
  hut: [HUT],
  redlantern: [REDLANTERN],
  weeds: [WEEDS],
  spire: [SPIRE],
  basalt: [BASALT],
  bones: [BONES],
  lava: [LAVA],
  hero: HERO,
  heroSit: [HERO_SIT],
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
