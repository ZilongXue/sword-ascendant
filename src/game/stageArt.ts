import Phaser from 'phaser';
import { SPRITES, paint, size, type Sprite } from './art';

// Procedural textures for the living stage: weather bits, critters, glows, landmarks,
// seasonal ground tiles and palette-swapped props. Built once at boot, no image files.

type Px = (col: string, x: number, y: number, w?: number, h?: number) => void;

function canvas(w: number, h: number, draw: (px: Px, ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d')!;
  const px: Px = (col, X, Y, W = 1, H = 1) => {
    x.fillStyle = col;
    x.fillRect(Math.floor(X), Math.floor(Y), W, H);
  };
  draw(px, x);
  return c;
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
  const { w, h } = size(s);
  scene.textures.addCanvas(key, canvas(w, h, (_, ctx) => paint(ctx, s)));
}

function swap(scene: Phaser.Scene, key: string, base: string, pal: Record<string, string>): void {
  const frames = SPRITES[base];
  if (!frames) return;
  frames.forEach((s, i) => sprite(scene, `${key}${i}`, { rows: s.rows, pal: { ...s.pal, ...pal } }));
}

export function makeStageTextures(scene: Phaser.Scene): void {
  const add = (key: string, c: HTMLCanvasElement) => scene.textures.addCanvas(key, c);

  // ---- soft shapes: smooth gradients with linear filtering, so glows stay soft when scaled up
  const soft = (key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) => {
    add(key, canvas(w, h, (_, ctx) => draw(ctx)));
    scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR);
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
  soft('st-beam', 32, 128, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 32, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 128);
    ctx.globalCompositeOperation = 'destination-in';
    const v = ctx.createLinearGradient(0, 0, 0, 128);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(0.6, 'rgba(0,0,0,1)');
    v.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, 32, 128);
  });
  soft('st-fog', 64, 32, (ctx) => {
    const g = ctx.createRadialGradient(32, 16, 0, 32, 16, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.6)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.setTransform(1, 0, 0, 0.5, 0, 8);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  });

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
  const cranePal = { w: '#ffffff', s: '#dfe6ee', b: '#202028', r: '#e02030', y: '#f0c060', g: '#202028' };
  sprite(scene, 'st-crane0', {
    rows: ['bbb...................', '.bsw..................', '..bsww................', '...sswww...........rr..', '....swwwwwwwwwwwwwwwwyy', '..gggwwwwwwwwww........', '........gg............'],
    pal: cranePal,
  });
  sprite(scene, 'st-crane1', {
    rows: ['......................', '...................rr..', '....swwwwwwwwwwwwwwwwyy', '..gggwwwwwwwwww........', '......swww.............', '.......sswww...........', '.........bbbb..........'],
    pal: cranePal,
  });
  sprite(scene, 'st-fish0', { rows: ['.aab.', 'acaab', '.aab.'], pal: { a: '#f08a3a', b: '#ffd0a0', c: '#202020' } });
  sprite(scene, 'st-fly0', { rows: ['aa.aa', 'aabaa', '.a.a.'], pal: { a: '#ffffff', b: '#303030' } });
  sprite(scene, 'st-fly1', { rows: ['.....', 'aabaa', '.....'], pal: { a: '#ffffff', b: '#303030' } });

  // ---- seasonal ground for 青云山
  ground(scene, 'tile-qingyun-summer', 2024, {
    base: '#86c474', speck: ['#92cc80', '#78b868'], patch: ['#9ed48a', '#a6d892'], tuft: ['#4f9a48', '#5eaa54'],
    pebble: ['#c8ccd2', '#9aa0aa'], dots: ['#ffffff', '#ffd24a', '#8ad8ff'], stem: '#3f8a40', dotN: 30, tuftN: 110,
  });
  ground(scene, 'tile-qingyun-autumn', 1031, {
    base: '#c9bf76', speck: ['#d2c884', '#bdb36a'], patch: ['#d8d090', '#ddd59a'], tuft: ['#a89a4c', '#b8a858'],
    pebble: ['#c8ccd2', '#9aa0aa'], dots: ['#e0602a', '#f0a040', '#c04028', '#f8c050'], stem: '#9a7a40', dotN: 70, tuftN: 60,
  });
  ground(scene, 'tile-qingyun-winter', 1225, {
    base: '#e6edf4', speck: ['#f2f6fb', '#dbe4ee'], patch: ['#ffffff', '#f6faff'], tuft: ['#c4d2dc', '#d2dde6'],
    pebble: ['#c0c8d4', '#a8b0c0'], dots: ['#d84050', '#ffffff'], stem: '#a8b8b0', dotN: 12, tuftN: 30,
  });

  // ---- seasonal props (palette swaps of the base scenery)
  swap(scene, 'peach-summer', 'peach', { a: '#2f6a30', b: '#5aa050', c: '#8ad070' });
  swap(scene, 'flowers-summer', 'flowers', { b: '#8ad8ff', d: '#d8f4ff' });
  swap(scene, 'peach-autumn', 'peach', { a: '#8a2a18', b: '#e0602a', c: '#f8b040' });
  swap(scene, 'flowers-autumn', 'flowers', { a: '#f0a040', b: '#e05030', c: '#ffd24a', d: '#ffc080', e: '#9a8040' });
  swap(scene, 'bamboo-autumn', 'bamboo', { a: '#6a6a20', b: '#a8a040', c: '#d0c860', l: '#b8a848' });
  swap(scene, 'rock-autumn', 'rock', { f: '#b0a050' });
  swap(scene, 'pine-winter', 'pine', { c: '#dfe9f4', d: '#ffffff' });
  swap(scene, 'peach-winter', 'peach', { a: '#7a2030', b: '#d84050', c: '#ffe8ec' });
  swap(scene, 'flowers-winter', 'flowers', { a: '#ffffff', b: '#d84050', d: '#ffe0ec', e: '#6a8a70' });
  swap(scene, 'bamboo-winter', 'bamboo', { c: '#e8f2f8' });
  swap(scene, 'rock-winter', 'rock', { c: '#e8eef4', d: '#ffffff', f: '#ffffff' });
  swap(scene, 'pond-winter', 'pond', { c: '#a8d4ec', d: '#ffffff', e: '#c8dce8', f: '#ffffff' });
  swap(scene, 'pavilion-winter', 'pavilion', { a: '#c8d4e0', b: '#ffffff', c: '#ffffff' });
  swap(scene, 'spire-obsidian', 'spire', { b: '#2a1a40', c: '#5a3a8a', d: '#c070ff' });
  swap(scene, 'basalt-obsidian', 'basalt', { b: '#2a1a3a', c: '#4a3068', d: '#7a50a8', f: '#c070ff' });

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
    const c = canvas(W, H, (px, ctx) => {
      const g = src(S.ground);
      if (g) ctx.drawImage(g, 20, 30, W, H, 0, 0, W, H);
      if (S.water) for (let x = 0; x < W; x++) { const y = 22 + Math.round(Math.sin(x / 13) * 5); px('#ffffff55', x, y - 1, 1, 1); px(S.water, x, y, 1, 4); }
      for (const [k, x, y] of S.put) {
        const im = src(k);
        if (!im) continue;
        const iw = (im as HTMLCanvasElement).width, ih = (im as HTMLCanvasElement).height, sc = ih > 40 ? 40 / ih : 1;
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
    canvas(104, 96, (px) => {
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
    });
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
  const add = (key: string, c: HTMLCanvasElement) => scene.textures.addCanvas(key, c);
  // glowing ore crystals for the volcano
  const crystal = (P: { a: string; b: string; c: string; d: string }) => canvas(16, 18, (px) => {
    const spikes: [number, number, number][] = [[4, 10, 2], [8, 16, 3], [12, 9, 2]];
    for (const [x, h, w] of spikes)
      for (let y = 0; y < h; y++) {
        const ww = Math.max(1, Math.round(w * Math.min(1, (y + 1) / 3)));
        const yy = 17 - h + y;
        px(P.a, x - ww, yy, ww * 2 + 1, 1);
        if (ww > 1) { px(P.b, x - ww + 1, yy, ww * 2 - 1, 1); px(P.c, x - ww + 1, yy, 1, 1); }
        else px(P.b, x, yy, 1, 1);
      }
    px(P.d, 8, 3, 1, 3); px(P.d, 4, 9, 1, 2); px('#120a0a', 1, 17, 14, 1);
  });
  add('crystal0', crystal({ a: '#5a1010', b: '#e04a2a', c: '#ffb070', d: '#fff0c0' }));
  add('crystal-obsidian0', crystal({ a: '#2a1040', b: '#9a4ae0', c: '#e0a8ff', d: '#ffffff' }));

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
  const add = (key: string, c: HTMLCanvasElement) => scene.textures.addCanvas(key, c);
  ground(scene, 'tile-bamboo', 808, {
    base: '#78a862', speck: ['#82b06c', '#6c9c58'], patch: ['#8ab874', '#5e9050'], tuft: ['#4a8040', '#5a9048'],
    pebble: ['#a0a49a', '#80847a'], dots: ['#c8e8a0', '#ffffff', '#5a9048'], stem: '#3f7a40', dotN: 40, tuftN: 120,
  });
  ground(scene, 'tile-bamboo-autumn', 909, {
    base: '#b4aa6a', speck: ['#bcb276', '#a89e5e'], patch: ['#c4ba80', '#a09658'], tuft: ['#8a8040', '#9a904a'],
    pebble: ['#a0a49a', '#80847a'], dots: ['#f0c040', '#d8a030', '#e05030'], stem: '#7a7038', dotN: 60, tuftN: 80,
  });

  // a dense clump of tall bamboo
  const clump = (P: { a: string; b: string; c: string; l: string; m: string }) => canvas(26, 56, (px) => {
    const stalks: [number, number][] = [[4, 40], [8, 52], [12, 46], [16, 54], [20, 42]];
    for (const [x, h] of stalks) {
      for (let y = 56 - h; y < 56; y++) {
        const node = (56 - y) % 7 === 0;
        px(node ? P.a : P.b, x, y); px(node ? P.a : P.c, x + 1, y);
      }
      for (let y = 56 - h + 3; y < 44; y += 7) {
        const d = (x + y) % 2 ? 1 : -1;
        px(P.l, x + 1 + d * 2, y); px(P.l, x + 1 + d * 3, y - 1); px(P.m, x + 1 + d * 4, y - 1); px(P.l, x + 1 + d, y + 1);
      }
    }
    for (const [x, y, r] of [[5, 16, 5], [12, 6, 6], [19, 10, 5], [9, 26, 4], [18, 24, 4]])
      ell(px, x, y, r, r * 0.55, (dx, dy) => ((dx * 7 + dy * 5) % 0.5 > 0.25 ? null : dy < -0.2 ? P.m : P.l));
  });
  add('bigbamboo0', clump({ a: '#2f6a30', b: '#5aa050', c: '#8ad070', l: '#3f8a40', m: '#7cc070' }));
  add('bigbamboo-autumn0', clump({ a: '#6a6a20', b: '#a8a040', c: '#d0c860', l: '#a89040', m: '#e0c860' }));

  sprite(scene, 'fern0', { rows: ['..a...a.....', '.aba.aba.a..', 'ab.babab.aba', '.a.bbbbbab..', '..bcbcbcb...', '...ccccc....'], pal: { a: '#5aa050', b: '#3f8a40', c: '#2f6a30' } });
  sprite(scene, 'fern-autumn0', { rows: ['..a...a.....', '.aba.aba.a..', 'ab.babab.aba', '.a.bbbbbab..', '..bcbcbcb...', '...ccccc....'], pal: { a: '#d8b048', b: '#b08a30', c: '#7a6020' } });
  swap(scene, 'mossrock', 'rock', { b: '#6a7a6a', c: '#8a9a88', d: '#a8b8a0', f: '#4a8a40' });
  sprite(scene, 'stupa0', {
    rows: ['.....g.....', '....aga....', '.....a.....', '...abbba...', '....aca....', '..abbbbba..', '...accca...', '.abbbbbbba.', '..acccccca.', '..acdddca..', '..acdddca..', '..acccccca.', '.abbbbbbba.', 'aaaaaaaaaaa', 'aeeeeeeeeea'],
    pal: { a: '#3a4038', b: '#8a9488', c: '#a8b0a4', d: '#5a6058', e: '#4a8a40', g: '#c8a040' },
  });
  sprite(scene, 'stele0', {
    rows: ['..aaaaaa..', '.abbbbbba.', '.abccccba.', '.abcddcba.', '.abccccba.', '.abcddcba.', '.abccccba.', '.abcddcba.', '.abccccbae', '.abccccbee', 'aaaaaaaaaa', 'affaaffaaa'],
    pal: { a: '#3a4038', b: '#7a8478', c: '#a0a89c', d: '#5a6258', e: '#5aa050', f: '#4a8a40' },
  });

  // 古寺: a weathered hall on a stone terrace
  add('lm-temple', canvas(96, 66, (px) => {
    px('#3a3a34', 4, 52, 88, 14); px('#9a9a8c', 5, 52, 86, 4); px('#7a7a6c', 5, 56, 86, 9);
    for (let i = 0; i < 4; i++) { px('#5a5a50', 36 - i * 2, 58 + i * 2, 24 + i * 4, 1); px('#b0b0a2', 36 - i * 2, 56 + i * 2, 24 + i * 4, 2); }
    px('#2a2020', 10, 28, 76, 24); px('#8a6a4a', 11, 29, 74, 23);
    for (const x of [12, 26, 44, 50, 68, 82]) { px('#5a1810', x - 1, 29, 4, 23); px('#9a3020', x, 29, 2, 23); }
    px('#2a1810', 38, 34, 20, 18); px('#6a2418', 39, 35, 18, 17); px('#4a1810', 47, 35, 1, 17);
    for (const x of [16, 72]) { px('#2a2020', x, 34, 8, 10); px('#c8b888', x + 1, 35, 6, 8); px('#8a7a58', x + 4, 35, 1, 8); px('#8a7a58', x + 1, 39, 6, 1); }
    px('#c8a040', 40, 30, 16, 4); px('#2a2020', 42, 31, 12, 2);
    for (let y = 0; y < 22; y++) {
      const w = 96 - Math.abs(y - 16) * 3 - (y < 8 ? (8 - y) * 3.5 : 0);
      px(y > 18 ? '#22242a' : y % 3 ? '#3a4048' : '#56606a', 48 - w / 2, y + 7, w, 1);
    }
    px('#56606a', 0, 20, 4, 2); px('#56606a', 92, 20, 4, 2); px('#3a4048', 2, 18, 2, 2); px('#3a4048', 92, 18, 2, 2);
    px('#c8a040', 26, 7, 44, 2); px('#c8a040', 20, 4, 4, 4); px('#c8a040', 72, 4, 4, 4);
    for (const [x, y, w] of [[30, 12, 6], [62, 15, 5], [50, 10, 3]]) px('#1a1a1e', x, y, w, 2);
    for (let i = 0; i < 26; i++) px(i % 3 ? '#4a8a40' : '#6aa858', 6 + ((i * 41) % 84), 10 + ((i * 17) % 50) * (i % 4 === 0 ? 1 : 0) + (i % 4 ? 48 : 0));
    for (let y = 29; y < 46; y++) if (y % 3) px('#3f7a40', 11 + (y % 2), y);
  }));

  // 舍利塔: a five-tier pagoda
  add('lm-pagoda', canvas(40, 84, (px) => {
    px('#3a3a34', 4, 76, 32, 8); px('#9a9a8c', 5, 76, 30, 3);
    let y = 76;
    for (let t = 0; t < 5; t++) {
      const w = 22 - t * 3, h = 9 - Math.floor(t / 2), x = 20 - w / 2;
      y -= h;
      px('#3a3430', x - 1, y, w + 2, h); px('#c8bca4', x, y, w, h); px('#a89c84', x + w - 3, y, 3, h);
      px('#5a1810', 19, y + 2, 3, h - 2);
      const ew = w + 10;
      y -= 3;
      px('#22242a', 20 - ew / 2, y + 2, ew, 1); px('#3a4048', 20 - ew / 2 + 1, y + 1, ew - 2, 1); px('#56606a', 20 - ew / 2 + 3, y, ew - 6, 1);
      px('#c8a040', 20 - ew / 2, y + 3, 1, 2); px('#c8a040', 20 + ew / 2 - 1, y + 3, 1, 2);
    }
    for (let i = 0; i < 10; i++) px(i % 3 ? '#c8a040' : '#f0d070', 19, y - 1 - i, 2, 1);
    px('#f0d070', 18, y - 4, 4, 1); px('#f0d070', 18, y - 7, 4, 1);
    for (let i = 0; i < 12; i++) px('#4a8a40', 8 + ((i * 13) % 24), 70 + (i % 5));
  }));
}

interface GroundPal { base: string; speck: string[]; patch: string[]; tuft: string[]; pebble: string[]; dots: string[]; stem: string; dotN: number; tuftN: number }
function ground(scene: Phaser.Scene, key: string, seed0: number, P: GroundPal): void {
  const S = 192;
  let seed = seed0;
  const r = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  scene.textures.addCanvas(key, canvas(S, S, (px) => {
    px(P.base, 0, 0, S, S);
    for (let i = 0; i < 1400; i++) px(r() < 0.5 ? P.speck[0] : P.speck[1], r() * S, r() * S);
    for (let i = 0; i < 9; i++) {
      const X = r() * S, Y = r() * S, w = 14 + r() * 26;
      px(P.patch[0], X, Y, w, 3);
      px(P.patch[1], X + 3, Y - 1, w - 6, 1);
    }
    for (let i = 0; i < P.tuftN; i++) {
      const X = r() * S, Y = r() * S;
      px(P.tuft[0], X, Y, 1, 2);
      px(P.tuft[1], X + 1, Y - 1, 1, 3);
      px(P.tuft[0], X + 2, Y, 1, 2);
    }
    for (let i = 0; i < 10; i++) {
      const X = r() * S, Y = r() * S;
      px(P.pebble[0], X, Y, 2, 1);
      px(P.pebble[1], X, Y + 1, 2, 1);
    }
    for (let i = 0; i < P.dotN; i++) {
      const X = r() * S, Y = r() * S;
      px(P.dots[(r() * P.dots.length) | 0], X, Y);
      if (r() < 0.5) px(P.stem, X, Y + 1);
    }
  }));
}

// ---------------------------------------------------------------- landmarks
function landmarks(scene: Phaser.Scene): void {
  const add = (key: string, c: HTMLCanvasElement) => scene.textures.addCanvas(key, c);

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
  const trees: Record<string, { o: string; m: string; l: string; d: string }> = {
    spring: { o: '#a04a6a', m: '#f2a6c0', l: '#ffe0ec', d: '#ffffff' },
    summer: { o: '#1e4a2e', m: '#3f8a4a', l: '#7cc070', d: '#ffd24a' },
    autumn: { o: '#7a2a10', m: '#e0602a', l: '#f8b040', d: '#ffe080' },
    winter: { o: '#7a8aa0', m: '#dce6f0', l: '#ffffff', d: '#d84050' },
  };
  for (const [season, P] of Object.entries(trees))
    add(`lm-bigtree-${season}`, canvas(76, 84, (px) => {
      ell(px, 38, 80, 22, 4, 'rgba(0,0,0,0.18)');
      for (let y = 40; y < 80; y++) {
        const w = 8 + Math.max(0, y - 66) * 0.9;
        px('#3a2418', 38 - w / 2 - 1, y, w + 2, 1);
        px('#7a5236', 38 - w / 2, y, w, 1);
        px('#5a3a26', 38 - w / 2, y, 2, 1);
        if (y % 7 === 0) px('#5a3a26', 37, y, 3, 1);
      }
      for (let i = 0; i < 4; i++) px('#7a5236', 22 + i * 10, 78 + (i % 2), 6, 2);
      const blobs: [number, number, number][] = [[38, 30, 24], [18, 38, 15], [58, 38, 15], [28, 16, 14], [50, 18, 14], [38, 46, 14]];
      for (const [x, y, r] of blobs) ell(px, x, y, r + 1, r * 0.85 + 1, P.o);
      for (const [x, y, r] of blobs) ell(px, x, y, r, r * 0.85, (dx, dy) => (dx + dy < -0.7 ? P.l : P.m));
      let s = 7;
      for (let i = 0; i < 60; i++) {
        s = (s * 1103515245 + 12345) & 0x7fffffff;
        const [x, y, r] = blobs[s % blobs.length];
        const a = (s % 628) / 100, d = ((s >> 8) % 100) / 100;
        px(i % 3 ? P.l : P.d, x + Math.cos(a) * r * d * 0.9, y + Math.sin(a) * r * d * 0.75);
      }
    }));

  // 牌坊: an old memorial gate
  add('lm-paifang', canvas(68, 58, (px) => {
    for (const x of [6, 56]) {
      px('#4a1010', x - 1, 14, 8, 40);
      px('#a02018', x, 14, 6, 40);
      px('#c84030', x + 1, 14, 1, 40);
      px('#3a3a44', x - 3, 52, 12, 6);
      px('#8a8a96', x - 2, 52, 10, 4);
    }
    px('#4a1010', 4, 20, 60, 6);
    px('#a02018', 5, 21, 58, 4);
    px('#c8a040', 23, 26, 22, 11);
    px('#2a2020', 25, 28, 18, 7);
    for (let i = 0; i < 4; i++) px('#e8c860', 27 + i * 4, 30, 2, 3);
    for (let y = 0; y < 14; y++) {
      const w = 68 - Math.abs(y - 9) * 3 - (y < 4 ? (4 - y) * 4 : 0);
      px(y > 10 ? '#2a2830' : y % 3 ? '#3a3438' : '#5a5460', 34 - w / 2, y + 2, w, 1);
    }
    px('#5a5460', 0, 9, 3, 2); px('#5a5460', 65, 9, 3, 2);
    px('#c8a040', 32, 0, 4, 3);
  }));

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

  // 祠堂
  add('lm-shrine', canvas(60, 54, (px) => {
    px('#3a3a44', 2, 46, 56, 8); px('#8a8a96', 3, 46, 54, 3); px('#6a6a76', 3, 49, 54, 4);
    px('#2a2020', 7, 24, 46, 22); px('#7a5a40', 8, 25, 44, 21);
    for (const x of [8, 20, 37, 49]) px('#a02018', x, 25, 3, 21);
    px('#2a1010', 24, 30, 12, 16); px('#7a1a12', 25, 31, 10, 15); px('#5a1010', 29, 31, 1, 15); px('#e8c860', 27, 38, 1, 2); px('#e8c860', 31, 38, 1, 2);
    px('#c8a040', 23, 26, 14, 3);
    for (let y = 0; y < 18; y++) {
      const w = 60 - Math.abs(y - 13) * 3 - (y < 6 ? (6 - y) * 3 : 0);
      px(y > 14 ? '#2a2830' : y % 3 ? '#3a3438' : '#5a5460', 30 - w / 2, y + 6, w, 1);
    }
    px('#c8a040', 16, 6, 28, 2); px('#c8a040', 28, 2, 4, 4);
    for (const x of [12, 46]) { px('#2a2020', x, 26, 1, 2); ell(px, x + 0.5, 31, 3, 3.5, '#c02020'); px('#ffd070', x, 30, 1, 2); }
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
