// Generates the PWA icons from the hero pixel art. Run: npm run icons
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { HERO, SPRITES, paint, size } from '../src/game/art.ts';

function png(w, h, rgba) {
  const crcT = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

function render(N) {
  const buf = Buffer.alloc(N * N * 4);
  const ctx = {
    fillStyle: '#000',
    fillRect(x, y, w, h) {
      const c = this.fillStyle.replace('#', '');
      const [r, g, b] = [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16));
      for (let yy = Math.max(0, y); yy < Math.min(N, y + h); yy++)
        for (let xx = Math.max(0, x); xx < Math.min(N, x + w); xx++) {
          const o = (yy * N + xx) * 4;
          buf[o] = r; buf[o + 1] = g; buf[o + 2] = b; buf[o + 3] = 255;
        }
    },
  };
  ctx.fillStyle = '#0e1220'; ctx.fillRect(0, 0, N, N);
  const px = N / 32;
  ctx.fillStyle = '#16304a'; ctx.fillRect(4 * px, 22 * px, 24 * px, 3 * px);
  const sword = SPRITES.sword[0];
  paint(ctx, sword, Math.round(22 * px), Math.round(5 * px), px);
  const { w, h } = size(HERO[0]);
  const hs = Math.round(px / 2) * 2; // whole pixels: a sprite cell is two pixels wide
  paint(ctx, HERO[0], Math.round((N - w * hs) / 2 - 2 * px), Math.round((N - h * hs) / 2 + px), hs);
  return png(N, N, buf);
}

for (const n of [192, 512]) writeFileSync(new URL(`../public/icon-${n}.png`, import.meta.url), render(n));
console.log('icons written');
