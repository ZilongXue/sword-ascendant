// Pixel-art backdrop for the menus (start screen, sect): sky, sun, cloud sea and jade peaks.
// Painted once into a small canvas and scaled up with image-rendering: pixelated.

const W = 240, H = 135;

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number) => {
  const A = hex(a), B = hex(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`;
};

// 4x4 Bayer matrix: dithered gradient bands like old 16-bit skies
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

function paint(ctx: CanvasRenderingContext2D): void {
  const r = rng(7);
  const px = (x: number, y: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1); };

  // sky: 6 bands from clear blue to warm horizon, dithered between bands
  const sky = ['#6cc4f4', '#8fd3f8', '#b4e2fa', '#d4effb', '#eef7f4', '#fff0d2'];
  const skyH = 96;
  for (let y = 0; y < skyH; y++) {
    const f = (y / skyH) * (sky.length - 1), i = Math.floor(f), t = f - i;
    for (let x = 0; x < W; x++) px(x, y, sky[t > BAYER[(y % 4) * 4 + (x % 4)] ? Math.min(i + 1, sky.length - 1) : i]);
  }

  // sun with a soft halo
  const sx = 182, sy = 30;
  for (let y = -16; y <= 16; y++) for (let x = -16; x <= 16; x++) {
    const d = Math.hypot(x, y);
    if (d < 7) px(sx + x, sy + y, '#fffbe6');
    else if (d < 8.5) px(sx + x, sy + y, '#fff2b8');
    else if (d < 13 && (x + y) % 2 === 0) px(sx + x, sy + y, '#fff4cc');
  }

  // a few cranes
  for (const [bx, by] of [[54, 22], [64, 28], [72, 19]]) {
    px(bx - 2, by - 1, '#3a4a5a'); px(bx - 1, by, '#3a4a5a'); px(bx, by, '#3a4a5a'); px(bx + 1, by, '#3a4a5a'); px(bx + 2, by - 1, '#3a4a5a');
  }

  const cloud = (cx: number, cy: number, w: number, light: string, shade: string) => {
    const puffs: [number, number, number][] = [];
    for (let i = 0; i < w / 6; i++) puffs.push([cx + (i - w / 12) * 6 + r() * 3, cy - r() * 3, 4 + r() * 4]);
    for (let y = -10; y <= 6; y++) for (let x = -w / 2 - 8; x <= w / 2 + 8; x++) {
      const X = cx + x, Y = cy + y;
      if (Y > cy + 4) continue;
      const inside = puffs.some(([a, b, rad]) => Math.hypot(X - a, Y - b) < rad);
      if (inside) px(Math.round(X), Y, Y > cy + 1 ? shade : light);
    }
  };
  cloud(36, 44, 40, '#ffffff', '#dcecf4');
  cloud(128, 34, 30, '#ffffff', '#dcecf4');
  cloud(214, 56, 36, '#ffffff', '#dcecf4');

  // mountain ridges, far to near
  const ridge = (base: number, amp: number, freq: number, phase: number, col: string, snow?: string) => {
    const tops: number[] = [];
    for (let x = 0; x < W; x++) {
      const n = Math.sin(x * freq + phase) * 0.6 + Math.sin(x * freq * 2.3 + phase * 1.7) * 0.3 + Math.sin(x * freq * 5.1 + phase) * 0.1;
      const top = Math.round(base - amp * Math.max(0, n) - amp * 0.15);
      tops.push(top);
      for (let y = top; y < H; y++) px(x, y, y < top + 2 && snow && n > 0.55 ? snow : col);
      if (snow && n > 0.4) px(x, top, mix(col, '#ffffff', 0.45));
    }
    return tops;
  };
  ridge(84, 46, 0.045, 1.2, '#b9dcd8', '#ffffff');
  const mid = ridge(94, 30, 0.07, 3.4, '#8cc8b8', '#e8fbf4');

  // a pagoda on the middle ridge
  const pg = (x: number, y: number) => {
    const roof = '#c8403a', wall = '#f4e6c8', dark = '#5a3a2a';
    for (let i = 0; i < 3; i++) {
      const ty = y - i * 7, hw = 7 - i * 2;
      for (let dx = -hw - 2; dx <= hw + 2; dx++) px(x + dx, ty - 4, roof);
      px(x - hw - 3, ty - 5, roof); px(x + hw + 3, ty - 5, roof);
      for (let dy = -3; dy <= 0; dy++) for (let dx = -hw; dx <= hw; dx++) px(x + dx, ty + dy, (dx === 0 && dy > -3) ? dark : wall);
    }
    for (let dy = 1; dy < 4; dy++) px(x, y - 21 - dy, '#e8b445');
  };
  // perch it on the highest point of the right third, clear of the title on the left
  let px0 = 160;
  for (let x = 150; x < 230; x++) if (mid[x] < mid[px0]) px0 = x;
  pg(px0, mid[px0] + 2);

  ridge(104, 20, 0.09, 0.4, '#5fae94');

  // cloud sea along the bottom
  for (let x = 0; x < W; x++) {
    const top = Math.round(112 + Math.sin(x * 0.13) * 2.5 + Math.sin(x * 0.31 + 1) * 1.5);
    for (let y = top; y < H; y++) px(x, y, y === top ? '#ffffff' : y < top + 4 ? '#f4fbff' : (x + y) % 7 === 0 ? '#dcecf4' : '#eaf5fb');
  }
  ridge(124, 18, 0.11, 2.2, '#3f8f78');
  for (let x = 0; x < W; x++) {
    const top = Math.round(128 + Math.sin(x * 0.2 + 2) * 2);
    for (let y = top; y < H; y++) px(x, y, y === top ? '#ffffff' : '#eef7fb');
  }
}

let url = '';
/** Data URL of the menu backdrop (painted on first use). */
export function sceneryURL(): string {
  if (url) return url;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  paint(c.getContext('2d')!);
  url = c.toDataURL();
  return url;
}
