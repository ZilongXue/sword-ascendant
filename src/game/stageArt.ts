import Phaser from 'phaser';
import { SPRITES, type Sprite } from './art';
import { addBitmap, posterize } from './texture';
import { INK, render } from './pix';
import { BIGTREE } from './props';
import { BUILDINGS } from './buildings';
import { makeGrounds } from './ground';

// Procedural textures for the living stage: weather bits, critters, glows, landmarks,
// seasonal ground tiles and palette-swapped props. Built once at boot, no image files.

type Px = (col: string, x: number, y: number, w?: number, h?: number) => void;

function canvas(w: number, h: number, draw: (px: Px, ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  const px: Px = (col, X, Y, W = 1, H = 1) => {
    x.fillStyle = col;
    x.fillRect(Math.floor(X), Math.floor(Y), W, H);
  };
  draw(px, x);
  return c;
}

/** a drawing with an ink contour around it, one pixel larger on every side */
function inked(c: HTMLCanvasElement): HTMLCanvasElement {
  const w = c.width, h = c.height, a = c.getContext('2d')!.getImageData(0, 0, w, h).data;
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 0;
  return canvas(w + 2, h + 2, (px, ctx) => {
    for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) px(INK, x + 1, y + 1);
    ctx.drawImage(c, 1, 1);
  });
}

/** filled pixel ellipse; `pick` chooses the colour from the normalised offset */
function ell(px: Px, cx: number, cy: number, rx: number, ry: number, pick: string | ((dx: number, dy: number, d: number) => string | null)): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d = Math.hypot(dx, dy);
      if (d > 1) continue;
      const c = typeof pick === 'string' ? pick : pick(dx, dy, d);
      if (c) px(c, x, y);
    }
}

function sprite(scene: Phaser.Scene, key: string, s: Sprite): void {
  addBitmap(scene, key, render(s));
}

function swap(scene: Phaser.Scene, key: string, base: string, pal: Record<string, string>): void {
  const frames = SPRITES[base];
  if (!frames) return;
  frames.forEach((s, i) => sprite(scene, `${key}${i}`, { ...s, pal: { ...s.pal, ...pal } }));
}

export function makeStageTextures(scene: Phaser.Scene): void {
  const add = (key: string, c: HTMLCanvasElement) => scene.textures.addCanvas(key, c);

  // ---- light and mist: shapes cut into a few flat steps
  const soft = (key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, steps?: [number, number][]) => {
    add(key, canvas(w, h, (_, ctx) => { draw(ctx); posterize(ctx, w, h, steps); }));
  };
  soft('st-glow', 64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.6)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.18)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  });
  // a shaft of light: a bright core between two dimmer bands, thinning towards the top
  add('st-beam', canvas(32, 128, (px) => {
    for (let y = 0; y < 128; y++) for (let x = 0; x < 32; x++) {
      const side = Math.abs(x - 15.5), band = side < 5 ? 1 : side < 10 ? 0.6 : 0.3, top = Math.min(1, Math.floor(y / 14) / 5);
      if (top) px(`rgba(255,255,255,${band * top})`, x, y);
    }
  }));
  // a mote of light, and a puff of smoke or spray
  sprite(scene, 'st-mote', { rows: ['.b.', 'bab', '.b.'], pal: { a: '#ffffff', b: '#ffffff80' } });
  sprite(scene, 'st-puff', { rows: ['..aaaa...', '.aaaaaab.', 'aaaaaaabb', 'aaaaabbbb', '.bbbbbbb.'], pal: { a: '#ffffff', b: '#d8dcec' } });
  // a bank of mist: scalloped puffs along a flat foot
  add('st-bank', canvas(256, 80, (px) => {
    let seed = 41;
    const r = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const puffs = Array.from({ length: 26 }, (_, i) => [14 + i * 9, 48 - Math.sin((i / 25) * Math.PI) * 18 + r() * 10, 9 + r() * 16 * Math.sin((i / 25) * Math.PI)]);
    for (let y = 0; y < 80; y++) for (let x = 0; x < 256; x++) {
      let d = 1;
      for (const [a, b, s] of puffs) d = Math.min(d, ((x - a) / (s * 1.6)) ** 2 + ((y - b) / s) ** 2);
      if (d < 1) px(d < 0.5 ? '#ffffff' : 'rgba(255,255,255,0.6)', x, y);
    }
  }));

  // dappled shade cast by a canopy overhead: dark with sunlit holes
  soft('st-dapple', 128, 128, (ctx) => {
    let seed = 99;
    const r = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const blob = (x: number, y: number, rad: number, a: number) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, `rgba(255,255,255,${a})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    };
    for (let i = 0; i < 14; i++) blob(20 + r() * 88, 20 + r() * 88, 18 + r() * 22, 0.55);
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 22; i++) blob(10 + r() * 108, 10 + r() * 108, 3 + r() * 6, 0.9);
  });

  // ---- weather bits (white, tinted at runtime)
  sprite(scene, 'st-petal', { rows: ['ab.', '.bb'], pal: { a: '#ffffff', b: '#e8e8e8' } });
  sprite(scene, 'st-leaf', { rows: ['.ab', 'abb', 'bb.'], pal: { a: '#ffffff', b: '#d8d8d8' } });
  sprite(scene, 'st-flake', { rows: ['a.', 'aa'], pal: { a: '#ffffff' } });
  sprite(scene, 'st-drop', { rows: ['a', 'a', 'a', 'a', 'a', 'a'], pal: { a: '#ffffff' } });
  sprite(scene, 'st-ash', { rows: ['ab', 'b.'], pal: { a: '#ffffff', b: '#cccccc' } });

  // ---- critters
  const fly0 = ['a.....a', 'ab...ba', '.bbcbb.', '...b...', '.......'];
  const fly1 = ['.......', '...c...', '.bbbbb.', 'ab.b.ba', 'a.....a'];
  const sit = ['..aa..', '.abbca', 'abbb..', '.bbb..', '..d.d.'];
  const birds: Record<string, Record<string, string>> = {
    sparrow: { a: '#4a3424', b: '#a87850', c: '#f0d0a0', d: '#f0a040' },
    crow: { a: '#101018', b: '#30303c', c: '#5a5a6a', d: '#c8a040' },
    firecrow: { a: '#4a1008', b: '#e0502a', c: '#ffd060', d: '#ffd060' },
  };
  for (const [k, pal] of Object.entries(birds)) {
    sprite(scene, `st-${k}0`, { rows: fly0, pal });
    sprite(scene, `st-${k}1`, { rows: fly1, pal });
    sprite(scene, `st-${k}2`, { rows: sit, pal });
  }
  sprite(scene, 'st-fish0', { rows: ['.aab.', 'acaab', '.aab.'], pal: { a: '#f08a3a', b: '#ffd0a0', c: '#202020' } });
  sprite(scene, 'st-fly0', { rows: ['aa.aa', 'aabaa', '.a.a.'], pal: { a: '#ffffff', b: '#303030' } });
  sprite(scene, 'st-fly1', { rows: ['.....', 'aabaa', '.....'], pal: { a: '#ffffff', b: '#303030' } });

  for (const [k, art] of Object.entries(BUILDINGS)) sprite(scene, k, art);

  makeGrounds(scene);

  // ---- seasonal props (palette swaps of the base scenery)
  swap(scene, 'peach-summer', 'peach', { a: '#2f6a4c', b: '#54996a', c: '#9ccf94', d: '#dff2b0' });
  swap(scene, 'flowers-summer', 'flowers', { b: '#8ad8ff', d: '#d8f4ff' });
  swap(scene, 'peach-autumn', 'peach', { a: '#a83a28', b: '#de6a3a', c: '#f8b45a', d: '#ffe08a' });
  swap(scene, 'flowers-autumn', 'flowers', { a: '#f0a040', b: '#e05030', c: '#ffd24a', d: '#ffc080', e: '#9a8040' });
  swap(scene, 'bamboo-autumn', 'bamboo', { a: '#6a6a20', b: '#a8a040', c: '#ece08a', l: '#b09a3c', m: '#dcc85c' });
  swap(scene, 'rock-autumn', 'rock', { f: '#a8903c', m: '#e4cc70' });
  swap(scene, 'pine-winter', 'pine', { a: '#2f5a60', b: '#e8f1f8', c: '#ffffff' });
  swap(scene, 'peach-winter', 'peach', { a: '#b83a50', b: '#e06070', c: '#ffffff', d: '#ffffff' });
  swap(scene, 'flowers-winter', 'flowers', { a: '#ffffff', b: '#d84050', d: '#ffe0ec', e: '#6a8a70' });
  swap(scene, 'bamboo-winter', 'bamboo', { c: '#e8f2f8', m: '#e4f0f4' });
  swap(scene, 'rock-winter', 'rock', { a: '#5b6580', b: '#7f8aa3', c: '#f4f8fd', f: '#e8f0f8', m: '#ffffff' });
  swap(scene, 'pond-winter', 'pond', { s: '#7aa8c8', c: '#a8d4ec', h: '#d0ecf8', d: '#ffffff', e: '#c8dce8', m: '#ffffff', f: '#ffffff' });
  swap(scene, 'pavilion-winter', 'pavilion', { a: '#5b7a98', b: '#e6eff8', c: '#ffffff', d: '#c9d8e8' });
  swap(scene, 'spire-obsidian', 'spire', { b: '#2a1a40', c: '#5a3a8a', d: '#c070ff', e: '#f4d8ff' });
  swap(scene, 'basalt-obsidian', 'basalt', { b: '#2a1a3a', c: '#4a3068', d: '#7a50a8', f: '#c070ff' });

  swap(scene, 'crystal-obsidian', 'crystal', { a: '#3a1470', b: '#9a4ae0', c: '#e0a8ff', d: '#ffffff', k: '#1c1230' });
  swap(scene, 'bigbamboo-autumn', 'bigbamboo', { k: '#5a5018', a: '#7a7028', b: '#b0a040', c: '#ece08a', l: '#a08a38', m: '#e4c858' });
  swap(scene, 'fern-autumn', 'fern', { a: '#e8c458', b: '#b88e34', c: '#7a6020' });

  bambooSea(scene);
  landmarks(scene);
  extras(scene);
  isles(scene);
  mapThumbs(scene);
}

// ---------------------------------------------------------------- map cards
/** small pixel vignettes of each map for the map picker, handed to CSS as --thumb-<id> */
function mapThumbs(scene: Phaser.Scene): void {
  const W = 132, H = 44;
  const src = (k: string) => scene.textures.exists(k) ? (scene.textures.get(k).getSourceImage() as CanvasImageSource) : null;
  const scenes: Record<string, { ground: string; put: [string, number, number][]; water?: string; tint?: string }> = {
    qingyun: { ground: 'tile-qingyun', water: '#5ab0d8', put: [['lm-bigtree-spring', 22, 46], ['pine0', 52, 30], ['pine0', 62, 36], ['pavilion0', 96, 34], ['peach0', 120, 40], ['flowers0', 74, 42], ['rock0', 40, 44]] },
    village: { ground: 'tile-bamboo', water: '#4a9a90', put: [['bigbamboo0', 10, 46], ['bigbamboo0', 26, 50], ['lm-temple', 74, 44], ['stupa0', 112, 38], ['bigbamboo0', 124, 48], ['fern0', 46, 44], ['lantern0', 104, 46]] },
    volcano: { ground: 'tile-volcano', put: [['lm-crater', 40, 40], ['spire0', 86, 30], ['spire0', 96, 38], ['lava0', 112, 44], ['basalt0', 70, 46], ['crystal0', 124, 30], ['bones0', 16, 44]], tint: '#ff6a2a' },
  };
  for (const [id, S] of Object.entries(scenes)) {
    const c = canvas(W * 3, H * 3, (px, ctx) => {
      ctx.scale(3, 3);
      ctx.imageSmoothingEnabled = false;
      const g = src(S.ground);
      if (g) ctx.drawImage(g, 40, 60, W * 2, H * 2, 0, 0, W, H);
      if (S.water) for (let x = 0; x < W; x++) { const y = 22 + Math.round(Math.sin(x / 13) * 5); px('#ffffff55', x, y - 1, 1, 1); px(S.water, x, y, 1, 4); }
      for (const [k, x, y] of S.put) {
        const im = src(k);
        if (!im) continue;
        const iw = scene.textures.getFrame(k).width, ih = scene.textures.getFrame(k).height, sc = ih > 40 ? 40 / ih : 1;
        ctx.drawImage(im, Math.round(x - (iw * sc) / 2), Math.round(y - ih * sc), Math.round(iw * sc), Math.round(ih * sc));
      }
      if (S.tint) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#ff6a2a18'; ctx.fillRect(0, 0, W, H); }
    });
    document.documentElement.style.setProperty(`--thumb-${id}`, `url(${c.toDataURL()})`);
  }
}

// ---------------------------------------------------------------- 浮空仙岛, seen from far above
function isles(scene: Phaser.Scene): void {
  const isle = (P: { top: string; topL: string; rim: string; rock: string; rockD: string; fall: string; fallL: string }, deco: (px: Px) => void) =>
    inked(canvas(104, 96, (px) => {
      // underside: a rocky cone tapering down
      for (let y = 30; y < 92; y++) {
        const w = Math.max(0, 40 * (1 - (y - 30) / 62) ** 1.3 + Math.sin(y * 0.9) * 2);
        for (let x = Math.round(52 - w); x < 52 + w; x++) px((x + y * 3) % 9 === 0 ? P.rockD : x > 52 + w * 0.3 ? P.rockD : P.rock, x, y);
      }
      // waterfall off the near edge, thinning as it falls
      for (let y = 34; y < 96; y++) {
        const a = 1 - (y - 34) / 62;
        for (let x = 74; x < 80; x++) if ((x * 7 + y * 3) % 5 < 2 + a * 3) px((x + y) % 3 ? P.fall : P.fallL, x, y);
      }
      ell(px, 52, 28, 48, 18, P.rim);
      ell(px, 52, 26, 46, 16, (dx, dy) => (dx + dy < -0.8 ? P.topL : P.top));
      ell(px, 77, 30, 4, 2, P.fall);
      deco(px);
    }));
  const pine = (px: Px, x: number, y: number) => {
    for (let i = 0; i < 4; i++) { const w = 2 + i * 1.5; px('#1e3a2e', x - w - 1, y - 14 + i * 3, w * 2 + 2, 3); px('#3f8a5a', x - w, y - 14 + i * 3, w * 2, 2); }
    px('#5a3a26', x - 1, y - 2, 2, 3);
  };
  const pavilion = (px: Px, x: number, y: number) => {
    px('#7c8496', x - 9, y - 2, 18, 3); px('#c0392b', x - 7, y - 10, 2, 8); px('#c0392b', x + 5, y - 10, 2, 8);
    for (let i = 0; i < 5; i++) px(i % 2 ? '#2f7a7a' : '#1e4a4a', x - 11 + i, y - 12 - i, 22 - i * 2, 1);
    px('#f0c060', x - 1, y - 18, 2, 2);
  };
  scene.textures.addCanvas('st-isle-qingyun', isle(
    { top: '#78b868', topL: '#a8d896', rim: '#4a7a40', rock: '#8a8478', rockD: '#5c574e', fall: '#8ad8ff', fallL: '#ffffff' },
    (px) => { pine(px, 30, 30); pine(px, 40, 24); pavilion(px, 62, 28); for (let i = 0; i < 9; i++) px(i % 2 ? '#f2a6c0' : '#ffffff', 22 + i * 7, 34 - (i % 3) * 3); },
  ));
  scene.textures.addCanvas('st-isle-village', isle(
    { top: '#5a9a50', topL: '#8ac070', rim: '#2f6a30', rock: '#7a8478', rockD: '#4e5650', fall: '#9ae0d8', fallL: '#ffffff' },
    (px) => {
      for (const x of [26, 32, 38, 44]) for (let y = 8; y < 32; y++) px((32 - y) % 6 === 0 ? '#2f6a30' : x % 12 ? '#5aa050' : '#8ad070', x, y);
      px('#c8bca4', 60, 14, 8, 16); px('#3a4048', 56, 12, 16, 2); px('#3a4048', 57, 20, 14, 2); px('#f0d070', 63, 6, 2, 6);
    },
  ));
  scene.textures.addCanvas('st-isle-volcano', isle(
    { top: '#4a3a34', topL: '#6a4a40', rim: '#1a0e0c', rock: '#3a2a28', rockD: '#1a0e0c', fall: '#ff6a2a', fallL: '#ffd060' },
    (px) => { ell(px, 50, 24, 12, 5, '#a02010'); ell(px, 50, 24, 9, 3.5, '#ff6a2a'); ell(px, 50, 23.5, 4, 1.5, '#ffd060'); for (let i = 0; i < 6; i++) px('#ff8a3a', 30 + i * 9, 30 - (i % 2) * 4, 2, 1); },
  ));
}

// ---------------------------------------------------------------- more detail
function extras(scene: Phaser.Scene): void {
  const add = (key: string, c: HTMLCanvasElement) => scene.textures.addCanvas(key, inked(c));
  // 药圃: fenced herb beds
  add('lm-herbs', canvas(72, 44, (px) => {
    const herbs = [['#d84050', '#ffd24a'], ['#8a6ae0', '#ffffff'], ['#f0a040', '#ffe080'], ['#40a0d8', '#e0f8ff']];
    for (let b = 0; b < 4; b++) {
      const x0 = 6 + (b % 2) * 32, y0 = 8 + Math.floor(b / 2) * 17;
      px('#5a3a26', x0, y0, 28, 13); px('#8a5a3a', x0 + 1, y0 + 1, 26, 11);
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 6; j++) {
          const x = x0 + 3 + j * 4, y = y0 + 3 + i * 4;
          px('#3f8a40', x, y + 1, 2, 2); px('#5aaa50', x + 1, y, 1, 2);
          if ((i + j + b) % 2) px(herbs[b][(i + j) % 2], x, y - 1, 2, 1);
        }
    }
    for (let x = 1; x < 71; x += 5) { px('#4a3020', x, 2, 2, 7); px('#4a3020', x, 36, 2, 7); }
    for (let y = 2; y < 43; y += 5) { px('#4a3020', 1, y, 2, 4); px('#4a3020', 69, y, 2, 4); }
    px('#7a5236', 1, 4, 70, 1); px('#7a5236', 1, 38, 70, 1); px('#7a5236', 1, 2, 1, 40); px('#7a5236', 70, 2, 1, 40);
    px('#c8b484', 33, 36, 6, 8);
  }));

  // 练剑场: a flagstone yard with wooden posts and a weapon rack
  add('lm-dummies', canvas(76, 48, (px) => {
    for (let y = 10; y < 46; y++)
      for (let x = 2; x < 74; x++) {
        const seam = y % 9 === 0 || (x + Math.floor(y / 9) * 6) % 12 === 0;
        px(seam ? '#8a8a80' : (x * 7 + y * 3) % 23 === 0 ? '#d8d8cc' : '#b8b8aa', x, y);
      }
    px('#5a5a50', 2, 45, 72, 2);
    for (const [x, y] of [[16, 30], [38, 26], [60, 32]]) {
      px('#2a1a10', x - 2, y - 20, 5, 22); px('#8a5a3a', x - 1, y - 19, 3, 20); px('#a8744a', x - 1, y - 19, 1, 20);
      px('#2a1a10', x - 6, y - 14, 13, 3); px('#8a5a3a', x - 5, y - 13, 11, 1);
      px('#c8b090', x - 2, y - 22, 5, 3); px('#4a3020', x - 3, y + 1, 7, 2);
    }
    px('#4a3020', 24, 2, 28, 3); px('#4a3020', 24, 2, 2, 12); px('#4a3020', 50, 2, 2, 12);
    for (let i = 0; i < 5; i++) { px('#d6dce6', 28 + i * 5, 0, 1, 12); px('#c8a040', 27 + i * 5, 4, 3, 1); }
  }));
}

// ---------------------------------------------------------------- 竹海古寺 scenery
function bambooSea(scene: Phaser.Scene): void {
  swap(scene, 'mossrock', 'rock', { a: '#465448', b: '#6a7a6a', c: '#94a690', d: '#bccab2', f: '#4a8a40', m: '#8ac868' });
}

// ---------------------------------------------------------------- landmarks
function landmarks(scene: Phaser.Scene): void {
  const add = (key: string, c: HTMLCanvasElement) => scene.textures.addCanvas(key, inked(c));

  // 剑冢: a stone mound bristling with old swords
  add('lm-swordtomb', canvas(64, 54, (px) => {
    ell(px, 32, 44, 30, 9, '#3a4050');
    ell(px, 32, 43, 28, 8, (dx, dy) => (dy < -0.3 ? '#a8b0c0' : '#7c8496'));
    for (const [x, y, r] of [[14, 42, 5], [24, 39, 6], [41, 40, 6], [51, 43, 4], [32, 44, 5]]) {
      ell(px, x, y, r + 1, r * 0.6 + 1, '#3a4050');
      ell(px, x, y, r, r * 0.6, (dx, dy) => (dx + dy < -0.5 ? '#d6dce6' : dy > 0.3 ? '#7c8496' : '#a8b0c0'));
    }
    for (let i = 0; i < 18; i++) px(i % 3 ? '#6aa860' : '#8ad070', 6 + ((i * 37) % 52), 44 + ((i * 13) % 6));
    const swords: [number, number, number][] = [[16, 14, -1], [25, 6, 0], [33, 2, 0], [41, 9, 1], [50, 16, 1]];
    for (const [x0, top, lean] of swords) {
      const bx = (y: number) => x0 + Math.round(((y - top) / 30) * lean * 2);
      px('#f0c060', bx(top), top, 2, 2);
      for (let y = top + 2; y < top + 7; y++) px('#5a3a26', bx(y), y, 2, 1);
      px('#c0392b', bx(top + 4) + 2, top + 4);
      px('#3a4050', bx(top + 7) - 3, top + 7, 8, 3);
      px('#f0c060', bx(top + 7) - 2, top + 8, 6, 1);
      for (let y = top + 10; y < 42; y++) {
        px('#3a4050', bx(y) - 1, y, 4, 1);
        px('#eef4fa', bx(y), y);
        px('#a8b0c0', bx(y) + 1, y);
      }
    }
  }));

  // 灵泉: a stone-ringed spirit spring
  add('lm-spring', canvas(66, 32, (px) => {
    ell(px, 33, 17, 32, 14, '#3a4050');
    ell(px, 33, 16, 31, 13, (dx) => (Math.floor((Math.atan2(dx, 1) + 3) * 5) % 2 ? '#a8b0c0' : '#8a92a4'));
    ell(px, 33, 16, 25, 10, '#2a7aa8');
    ell(px, 33, 16, 24, 9, '#5ab0d8');
    ell(px, 33, 15, 15, 5, '#8ad8f0');
    ell(px, 33, 14, 7, 2, '#e0f8ff');
    for (const [x, y] of [[18, 18], [46, 13], [44, 20]]) {
      ell(px, x, y, 3, 1.6, '#4a9a48');
      px('#f2a6c0', x, y - 1, 2, 1);
    }
  }));

  // 千年古树, one canopy per season
  const trees: Record<string, Record<string, string>> = {
    spring: {},
    summer: { o: '#0e2616', a: '#1f5630', b: '#3f8a48', c: '#98d872', d: '#ffe070' },
    autumn: { o: '#34100a', a: '#8a2a14', b: '#dc5a28', c: '#ffbe4c', d: '#fff2a0' },
    winter: { o: '#2a3448', a: '#8496b4', b: '#d4e0ee', c: '#ffffff', d: '#e84a5c' },
  };
  for (const [season, pal] of Object.entries(trees)) sprite(scene, `lm-bigtree-${season}`, { ...BIGTREE, pal: { ...BIGTREE.pal, ...pal } });

  // 古井
  add('lm-well', canvas(34, 36, (px) => {
    for (const x of [4, 27]) { px('#2a2020', x, 2, 4, 20); px('#5a4030', x + 1, 2, 2, 20); }
    px('#2a2020', 3, 1, 29, 3); px('#7a5a40', 4, 2, 27, 1);
    px('#8a7a60', 17, 4, 1, 9); px('#5a4030', 15, 12, 5, 4); px('#7a5a40', 16, 12, 3, 1);
    for (let y = 22; y < 34; y++) {
      px('#3a3a44', 4, y, 26, 1);
      for (let x = 5; x < 29; x++) px((x + (y % 4 < 2 ? 0 : 3)) % 6 === 0 || y % 4 === 1 ? '#4a4a54' : '#7a7a86', x, y);
    }
    ell(px, 17, 22, 13, 5, '#3a3a44');
    ell(px, 17, 22, 12, 4, '#9a9aa6');
    ell(px, 17, 22, 9, 2.6, '#0a0c18');
    ell(px, 17, 22.5, 5, 1.2, '#2a4a8a');
  }));

  // 火山口
  add('lm-crater', canvas(76, 44, (px) => {
    ell(px, 38, 34, 37, 10, '#120a0a');
    ell(px, 38, 31, 33, 12, (dx, dy) => (dx < -0.4 && dy < 0 ? '#6a4a40' : dy > 0.4 ? '#3a2a28' : '#5a4038'));
    ell(px, 38, 22, 20, 9, '#2a1a18');
    ell(px, 38, 21, 18, 7, (dx, dy) => (dy < -0.3 ? '#6a4a40' : '#4a302a'));
    ell(px, 38, 20, 12, 4, '#a02010');
    ell(px, 38, 20, 10, 3, '#ff6a2a');
    ell(px, 38, 19.5, 5, 1.5, '#ffd060');
    for (const [x0, dir] of [[30, -1], [44, 1], [37, 0]]) {
      let x = x0, y = 24;
      for (let k = 0; k < 14; k++) {
        px(k % 4 ? '#ff6a2a' : '#ffb050', x, y, 2, 1);
        x += dir * (k % 2); y += 1;
      }
    }
  }));

  // 熔岩祭坛
  add('lm-altar', canvas(56, 40, (px) => {
    ell(px, 28, 33, 27, 7, '#0a0810');
    ell(px, 28, 32, 26, 6, '#2a2030');
    ell(px, 28, 28, 20, 5, '#0a0810');
    ell(px, 28, 27, 19, 4.5, '#4a3a58');
    for (const [x, y] of [[8, 30], [48, 30], [14, 22], [42, 22]]) {
      px('#0a0810', x - 2, y - 14, 5, 15); px('#2a2030', x - 1, y - 13, 3, 13); px('#ff6a2a', x, y - 10, 1, 2); px('#ff6a2a', x, y - 6, 1, 1);
    }
    px('#120a0a', 21, 14, 14, 10); px('#5a4038', 22, 15, 12, 8); px('#7a5a48', 22, 15, 12, 2);
    ell(px, 28, 14, 6, 2, '#ff6a2a'); ell(px, 28, 13.5, 3, 1, '#ffd060');
  }));

  // 龙骨
  add('lm-dragon', canvas(88, 36, (px) => {
    const bone = '#e8e0d0', shade = '#a89c88', dark = '#6a6058';
    const spine = (x: number) => 20 - Math.sin((x - 18) / 12) * 5;
    for (let x = 18; x < 86; x += 4) {
      const y = spine(x), s = x > 70 ? 2 : 3;
      px(dark, x - 1, y - 1, s + 2, s + 2); px(bone, x, y, s, s); px(shade, x, y + s - 1, s, 1);
      if (x < 66 && x % 8 === 2) {
        const len = 12 - (x - 18) / 6;
        for (let k = 0; k < len; k++) {
          const cx = x + Math.sin(k / len * 1.6) * 3;
          px(dark, cx - 1, y + 3 + k, 3, 1); px(k % 4 ? bone : shade, cx, y + 3 + k);
          px(dark, cx - 1, y - 2 - k * 0.6, 3, 1); px(bone, cx, y - 2 - k * 0.6);
        }
      }
    }
    ell(px, 10, 20, 10, 7, dark);
    ell(px, 10, 19.5, 9, 6, (dx, dy) => (dy > 0.4 ? shade : bone));
    ell(px, 8, 18, 2.4, 2, '#2a1a18');
    px('#ff6a2a', 8, 18);
    for (let i = 0; i < 4; i++) px(bone, 2 + i * 3, 25, 1, 2);
    px(dark, 12, 11, 2, 3); px(bone, 13, 8, 1, 4); px(dark, 16, 12, 2, 2); px(bone, 17, 9, 1, 3);
  }));
}
