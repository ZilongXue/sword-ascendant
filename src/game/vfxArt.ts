import Phaser from 'phaser';

import { posterize } from './texture';

// Effect textures: white (or grey) shapes that are tinted, stretched and spun at runtime. Each is
// painted at boot in several sizes and cut into flat steps; the one nearest to the size on screen
// is used, so an effect's pixels stay about as large as everything else's.

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const rng = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

/** animation length of the explosion flipbook */
export const BOOM_FRAMES = 8;

/** texture widths, in world units */
const SIZES = [16, 32, 64, 128, 256];
/** the texture whose pixels come out closest to one world unit when drawn this wide */
export const fxTex = (key: string, width: number): string => `${key}-${SIZES.find((s) => width <= s * 1.4) ?? 256}`;

export function makeVfxTextures(scene: Phaser.Scene): void {
  const add = (key: string, w: number, h: number, draw: (x: Ctx) => void) => {
    for (const W of SIZES) {
      const c = document.createElement('canvas'), k = W / w;
      c.width = W;
      c.height = Math.max(3, Math.round(h * k));
      const x = c.getContext('2d', { willReadFrequently: true })!;
      x.scale(k, c.height / h);
      draw(x);
      x.setTransform(1, 0, 0, 1, 0, 0);
      posterize(x, c.width, c.height);
      scene.textures.addCanvas(`${key}-${W}`, c);
    }
  };
  const radial = (x: Ctx, cx: number, cy: number, r: number, stops: [number, number][], rgb = '255,255,255') => {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    for (const [o, a] of stops) g.addColorStop(o, `rgba(${rgb},${a})`);
    x.fillStyle = g;
    x.fillRect(cx - r, cy - r, r * 2, r * 2);
  };
  const white = (a: number) => `rgba(255,255,255,${a})`;

  // a shock front: bright leading edge, wake fading inwards
  add('fx-ring', 128, 128, (x) => radial(x, 64, 64, 64, [[0, 0], [0.8, 0.1], [0.84, 0.4], [0.9, 0.6], [0.92, 1], [0.99, 1], [1, 0]]));
  add('fx-shock', 128, 128, (x) => {
    radial(x, 64, 64, 64, [[0, 0], [0.5, 0], [0.7, 0.35], [0.86, 0.5], [0.94, 0.7], [1, 0]]);
    // ragged wake
    x.globalCompositeOperation = 'destination-out';
    const r = rng(4);
    x.translate(64, 64);
    for (let i = 0; i < 46; i++) { x.rotate(r() * TAU); x.fillStyle = `rgba(0,0,0,${0.25 + r() * 0.6})`; x.beginPath(); x.moveTo(20, 0); x.lineTo(50 + r() * 9, -1.4 - r() * 2); x.lineTo(50 + r() * 9, 1.4 + r() * 2); x.fill(); }
  });
  // a filled danger zone: faint inside, stronger towards a crisp rim
  add('fx-zone', 128, 128, (x) => radial(x, 64, 64, 64, [[0, 0.2], [0.91, 0.2], [0.93, 1], [0.99, 1], [1, 0]]));
  add('fx-dot', 64, 64, (x) => radial(x, 32, 32, 32, [[0, 1], [0.97, 1], [1, 0]]));
  add('fx-flash', 128, 128, (x) => {
    radial(x, 64, 64, 64, [[0, 1], [0.3, 1], [0.34, 0], [1, 0]]);
    x.translate(64, 64);
    for (let i = 0; i < 8; i++) {
      const L = i % 2 ? 34 : 62;
      x.fillStyle = white(1);
      x.beginPath(); x.moveTo(0, -7); x.lineTo(L, 0); x.lineTo(0, 7); x.fill();
      x.rotate(TAU / 8);
    }
  });
  // horizontal light: soft across, solid along
  add('fx-beam', 64, 32, (x) => {
    const g = x.createLinearGradient(0, 0, 0, 32);
    for (const [o, a] of [[0, 0.5], [0.2, 0.5], [0.24, 1], [0.76, 1], [0.8, 0.5], [1, 0.5]]) g.addColorStop(o, white(a));
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 32);
  });
  // a blade's sweep: a crescent facing right, sharp on the outside and at both tips
  add('fx-slash', 128, 128, (x) => {
    const moon = (r0: number, r1: number, half: number, a: number) => {
      x.fillStyle = white(a);
      x.beginPath();
      for (let i = 0; i <= 40; i++) { const t = -half + (i / 40) * half * 2; x.lineTo(64 + Math.cos(t) * r1, 64 + Math.sin(t) * r1); }
      for (let i = 40; i >= 0; i--) { const t = -half + (i / 40) * half * 2, r = r1 - (r1 - r0) * Math.cos((t / half) * Math.PI / 2); x.lineTo(64 + Math.cos(t) * r, 64 + Math.sin(t) * r); }
      x.fill();
    };
    moon(34, 63, 1.35, 0.5);
    x.globalCompositeOperation = 'source-atop';
    moon(50, 63, 1.25, 1);
  });
  // comet tail: two nested wedges, the head on the right
  add('fx-tail', 128, 32, (x) => {
    const wedge = (from: number, half: number, a: number) => { x.fillStyle = white(a); x.beginPath(); x.moveTo(from, 16); x.lineTo(112, 16 - half); x.quadraticCurveTo(134, 16, 112, 16 + half); x.fill(); };
    wedge(0, 14, 0.5);
    x.globalCompositeOperation = 'source-atop';
    wedge(44, 8, 1);
  });
  add('fx-swirl', 192, 192, (x) => {
    x.translate(96, 96);
    x.lineCap = 'round';
    for (let arm = 0; arm < 5; arm++)
      for (let i = 0; i < 70; i++) {
        const k = i / 70, a = (arm / 5) * TAU + k * 4.2, r = 94 * (1 - k) ** 0.9 + 3, a2 = a + 0.07, r2 = 94 * (1 - k - 1 / 70 > 0 ? 1 - k - 1 / 70 : 0) ** 0.9 + 3;
        x.strokeStyle = white(Math.sin(Math.min(1, k * 1.4) * Math.PI * 0.6) * (arm % 2 ? 0.4 : 0.85));
        x.lineWidth = 1 + 9 * k * (1 - k) * 2.4;
        x.beginPath(); x.moveTo(Math.cos(a) * r, Math.sin(a) * r); x.lineTo(Math.cos(a2) * r2, Math.sin(a2) * r2); x.stroke();
      }
  });

  // ---- magic circles
  const trigrams = [7, 6, 5, 4, 0, 1, 2, 3];
  const circle = (key: string, S: number, body: (x: Ctx, R: number) => void) => add(key, S, S, (x) => {
    x.translate(S / 2, S / 2);
    x.strokeStyle = x.fillStyle = '#fff';
    body(x, S / 2 - 5);
  });
  const ring = (x: Ctx, r: number, w: number, a = 1) => { x.globalAlpha = a; x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.stroke(); x.globalAlpha = 1; };
  const poly = (x: Ctx, r: number, n: number, skip: number, w: number, off = 0) => {
    x.lineWidth = w;
    x.beginPath();
    for (let i = 0; i <= n; i++) { const a = off - Math.PI / 2 + ((i * skip) / n) * TAU; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    x.stroke();
  };
  // 八卦阵: eight trigrams around a yin-yang
  circle('fx-bagua', 256, (x, R) => {
    ring(x, R, 4); ring(x, R * 0.68, 3); ring(x, R * 0.32, 3);
    for (let i = 0; i < 8; i++) {
      x.save();
      x.rotate((i / 8) * TAU);
      for (let b = 0; b < 3; b++) {
        const y = -R * (0.76 + b * 0.055), w = R * 0.2;
        if (trigrams[i] & (1 << b)) x.fillRect(-w / 2, y, w, 3.4);
        else { x.fillRect(-w / 2, y, w * 0.42, 3.4); x.fillRect(w * 0.08, y, w * 0.42, 3.4); }
      }
      x.rotate(TAU / 16);
      x.globalAlpha = 0.6;
      x.fillRect(-0.7, -R * 0.68, 1.4, R * 0.36);
      x.restore();
    }
    poly(x, R * 0.68, 8, 3, 2.4);
    const r = R * 0.28;
    x.beginPath(); x.arc(0, 0, r, Math.PI / 2, -Math.PI / 2); x.arc(0, -r / 2, r / 2, -Math.PI / 2, Math.PI / 2); x.arc(0, r / 2, r / 2, -Math.PI / 2, Math.PI / 2, true); x.fill();
    x.beginPath(); x.arc(0, r / 2, r * 0.14, 0, TAU); x.fill();
    x.globalCompositeOperation = 'destination-out';
    x.beginPath(); x.arc(0, -r / 2, r * 0.14, 0, TAU); x.fill();
  });
  // a seal of nested stars and ticks
  circle('fx-seal', 256, (x, R) => {
    ring(x, R, 4); ring(x, R * 0.55, 3);
    for (let i = 0; i < 36; i++) { x.save(); x.rotate((i / 36) * TAU); x.globalAlpha = i % 3 ? 0.5 : 1; x.fillRect(-1, -R, 2, R * (i % 3 ? 0.05 : 0.1)); x.restore(); }
    poly(x, R * 0.9, 6, 2, 3); poly(x, R * 0.9, 6, 2, 3, TAU / 12); poly(x, R * 0.55, 8, 3, 2.4);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU - Math.PI / 2; x.beginPath(); x.arc(Math.cos(a) * R * 0.9, Math.sin(a) * R * 0.9, 6, 0, TAU); x.fill(); }
  });
  // 莲花: petals for meditation, fire lotus and rebirth
  circle('fx-lotus', 256, (x, R) => {
    const petal = (r0: number, r1: number, w: number, n: number, off: number, a: number) => {
      for (let i = 0; i < n; i++) {
        x.save();
        x.rotate(((i + off) / n) * TAU);
        x.beginPath(); x.moveTo(0, -r0); x.quadraticCurveTo(w, -(r0 + r1) / 2, 0, -r1); x.quadraticCurveTo(-w, -(r0 + r1) / 2, 0, -r0);
        x.globalAlpha = a * 0.28; x.fill(); x.globalAlpha = a; x.lineWidth = 2; x.stroke();
        x.restore();
      }
    };
    petal(R * 0.3, R, 42, 8, 0.5, 0.65); petal(R * 0.2, R * 0.78, 36, 8, 0, 1); petal(R * 0.08, R * 0.42, 20, 8, 0.5, 0.9);
    ring(x, R * 0.12, 2);
  });
  // 冰: a snow crystal
  circle('fx-frost', 192, (x, R) => {
    for (let i = 0; i < 6; i++) {
      x.save();
      x.rotate((i / 6) * TAU);
      x.lineWidth = 2.4;
      x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -R);
      for (const k of [0.35, 0.58, 0.8]) for (const s of [-1, 1]) { x.moveTo(0, -R * k); x.lineTo(s * R * 0.2 * (1.2 - k), -R * (k + 0.14)); }
      x.stroke();
      x.restore();
    }
    ring(x, R * 0.96, 1.4, 0.6);
  });

  // ---- explosion flipbook: a noisy ball that swells, tears open and leaves smoke rings
  const N = 96;
  for (let f = 0; f < BOOM_FRAMES; f++)
    add(`fx-boom${f}`, N, N, (x) => {
      const k = (f + 0.6) / BOOM_FRAMES, r = rng(99), R = (N / 2 - 3) * (0.5 + 0.5 * k ** 0.45);
      for (let i = 0; i < 34; i++) {
        const a = r() * TAU, d = Math.sqrt(r()) * R * (0.42 + 0.34 * k), s = R * (0.2 + r() * 0.22) * (1 - k * 0.45), g = r();
        radial(x, N / 2 + Math.cos(a) * d, N / 2 + Math.sin(a) * d, s, [[0, 1], [0.9, 1], [1, 0]], g < 0.35 + k * 0.4 ? '178,170,170' : '255,255,255');
      }
      // the middle burns out first
      x.globalCompositeOperation = 'destination-out';
      if (k > 0.3) radial(x, N / 2, N / 2, R * (k - 0.2) * 1.05, [[0, 1], [0.9, 1], [1, 0]], '0,0,0');
      const q = rng(7 + f);
      if (k > 0.45) for (let i = 0; i < 16; i++) { const a = q() * TAU, d = R * (0.45 + q() * 0.5); radial(x, N / 2 + Math.cos(a) * d, N / 2 + Math.sin(a) * d, R * 0.22 * k, [[0, 1], [0.8, 1], [1, 0]], '0,0,0'); }
    });
  // ink splash
  add('fx-ink', 128, 128, (x) => {
    const r = rng(31);
    x.fillStyle = '#fff';
    x.translate(64, 64);
    x.beginPath();
    for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU, d = 34 + 7 * Math.sin(a * 5 + 1) + 5 * Math.sin(a * 11) + r() * 4; x.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
    x.fill();
    for (let i = 0; i < 26; i++) { const a = r() * TAU, d = 40 + r() * 21, s = (62 - d) * 0.14 + r() * 1.6; x.beginPath(); x.ellipse(Math.cos(a) * d, Math.sin(a) * d, s * 1.8, s, a, 0, TAU); x.fill(); }
  });
  // molten / bloody pool: lumpy rim, streaks inside
  add('fx-pool', 128, 128, (x) => {
    const r = rng(12);
    x.translate(64, 64);
    x.beginPath();
    for (let i = 0; i <= 48; i++) { const a = (i / 48) * TAU, d = 57 + 3.4 * Math.sin(a * 6) + 2.4 * Math.sin(a * 13 + 2); x.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
    x.fillStyle = 'rgba(120,120,120,0.85)'; x.fill();
    x.lineWidth = 4; x.strokeStyle = 'rgba(210,210,210,0.95)'; x.stroke();
    x.lineCap = 'round';
    for (let i = 0; i < 22; i++) { const a = r() * TAU, d = r() * 44, L = 0.3 + r() * 0.8; x.strokeStyle = white(0.25 + r() * 0.5); x.lineWidth = 1.5 + r() * 2.5; x.beginPath(); x.arc(0, 0, d, a, a + L); x.stroke(); }
    for (let i = 0; i < 9; i++) { const a = r() * TAU, d = r() * 46; radial(x, Math.cos(a) * d, Math.sin(a) * d, 5, [[0, 1], [0.6, 0.6], [1, 0]]); }
  });
  add('fx-vignette', 128, 128, (x) => {
    const g = x.createRadialGradient(64, 64, 30, 64, 64, 88);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.6, 'rgba(255,255,255,0.3)'); g.addColorStop(1, 'rgba(255,255,255,1)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
  });
}
