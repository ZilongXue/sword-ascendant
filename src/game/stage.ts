import Phaser from 'phaser';
import type { MapDef } from './data';
import { L } from '../i18n';
import { Ground, TERRAIN, Terrain } from './terrain';
import { hud } from '../ui/hud';

// The living stage: every run rolls a "局况" (season / sky) for its map, scatters seeded landmarks,
// groups props into groves and clearings, and runs a day–night cycle with drifting weather,
// critters and glows on top. Purely visual and local: co-op peers share the seed, so both
// see the same ground and landmarks, while the small moving bits are drawn on each side.

type Img = Phaser.GameObjects.Image;
type Weather = 'petals' | 'leaves' | 'snow' | 'rain' | 'fog' | 'ash' | 'embers' | 'wisps' | 'meteors' | 'sunbeams' | 'clear';
type Bird = 'sparrow' | 'crow' | 'firecrow';

interface Variant {
  id: string; name: string; ground: string; groundTint?: number; tint: number;
  swap: Record<string, string>;
  base: Weather[]; pool: Weather[];
  night: number; nightCol: number;
  tree?: string; bird: Bird; fly?: Bird | 'crane'; butterflies?: boolean; fireflies?: boolean;
  fall?: number[]; wisp?: number; ember?: number; lm: string[];
  /** ground palette (terrain.ts) and how often this look is rolled */
  ter: string; w?: number;
}

const QY_LM = ['swordtomb', 'spring', 'bigtree', 'herbs', 'dummies'];
const VG_LM = ['temple', 'pagoda', 'well', 'shrine'];
const VO_LM = ['crater', 'altar', 'dragon'];
const VARIANTS: Record<string, Variant[]> = {
  qingyun: [
    { id: 'spring', name: L('春 · 桃花纷飞', 'Spring · Peach Blossoms'), ground: 'tile-qingyun', tint: 0xffffff, swap: {}, base: ['petals'], pool: ['petals', 'sunbeams', 'clear', 'rain'],
      night: 0.42, nightCol: 0x6a78c0, tree: 'spring', bird: 'sparrow', fly: 'crane', butterflies: true, fireflies: true, fall: [0xf2a6c0, 0xffe0ec, 0xffffff], lm: QY_LM, ter: 'spring' },
    { id: 'summer', name: L('夏 · 烟雨青山', 'Summer · Misty Rain'), ground: 'tile-qingyun-summer', tint: 0xffffff, swap: { peach: 'peach-summer', flowers: 'flowers-summer' }, base: [], pool: ['rain', 'sunbeams', 'fog', 'clear'],
      night: 0.45, nightCol: 0x5a70b8, tree: 'summer', bird: 'sparrow', fly: 'crane', butterflies: true, fireflies: true, fall: [0x8ad070, 0xb8e890], lm: QY_LM, ter: 'summer' },
    { id: 'autumn', name: L('秋 · 红枫满山', 'Autumn · Red Maples'), ground: 'tile-qingyun-autumn', tint: 0xfff6ea,
      swap: { peach: 'peach-autumn', flowers: 'flowers-autumn', bamboo: 'bamboo-autumn', rock: 'rock-autumn' }, base: ['leaves'], pool: ['leaves', 'sunbeams', 'clear', 'fog'],
      night: 0.42, nightCol: 0x7a70b0, tree: 'autumn', bird: 'sparrow', fly: 'crane', butterflies: false, fireflies: true, fall: [0xe0602a, 0xf0a040, 0xc04028, 0xf8c050], lm: QY_LM, ter: 'autumn' },
    { id: 'winter', name: L('冬 · 瑞雪丰年', 'Winter · Auspicious Snow'), ground: 'tile-qingyun-winter', tint: 0xf4f8ff,
      swap: { pine: 'pine-winter', peach: 'peach-winter', flowers: 'flowers-winter', bamboo: 'bamboo-winter', rock: 'rock-winter', pond: 'pond-winter', pavilion: 'pavilion-winter' },
      base: ['snow'], pool: ['snow', 'fog', 'clear', 'sunbeams'], night: 0.38, nightCol: 0x7080c8, tree: 'winter', bird: 'sparrow', fly: 'crane', fall: [0xd84050, 0xffe8ec], lm: QY_LM, ter: 'winter', w: 2 },
  ],
  // 竹海古寺 (the map keeps its old id so saves and unlocks carry over)
  village: [
    { id: 'mist', name: L('晨雾 · 竹影婆娑', 'Morning Mist · Swaying Bamboo'), ground: 'tile-bamboo', tint: 0xffffff, swap: {}, base: ['fog'], pool: ['fog', 'sunbeams', 'leaves', 'clear'],
      night: 0.45, nightCol: 0x4a6a98, bird: 'sparrow', fly: 'crane', butterflies: true, fireflies: true, fall: [0x8ad070, 0x5aa050, 0xb8e890], lm: VG_LM, ter: 'bamboo' },
    { id: 'rain', name: L('夜雨 · 古寺钟声', 'Night Rain · Temple Bells'), ground: 'tile-bamboo', groundTint: 0xe4eeea, tint: 0xe8f0f0, swap: {}, base: ['rain'], pool: ['rain', 'fog', 'clear'],
      night: 0.5, nightCol: 0x3a5088, bird: 'crow', fly: 'crow', fireflies: true, fall: [0x5aa050], lm: VG_LM, ter: 'bamboo' },
    { id: 'moon', name: L('月下 · 萤火竹林', 'Moonlight · Firefly Grove'), ground: 'tile-bamboo', tint: 0xeef2ff, swap: {}, base: ['wisps'], pool: ['fog', 'clear', 'leaves'],
      night: 0.55, nightCol: 0x3a4a90, bird: 'sparrow', fly: 'crane', fireflies: true, wisp: 0xc8ff90, fall: [0x8ad070, 0x5aa050], lm: VG_LM, ter: 'bamboo' },
    { id: 'autumn', name: L('秋 · 黄竹禅意', 'Autumn · Golden Bamboo'), ground: 'tile-bamboo-autumn', tint: 0xfff6ea, swap: { bigbamboo: 'bigbamboo-autumn', bamboo: 'bamboo-autumn', fern: 'fern-autumn' },
      base: ['leaves'], pool: ['leaves', 'sunbeams', 'clear', 'fog'], night: 0.45, nightCol: 0x6a6098, bird: 'sparrow', fly: 'crane', fireflies: true,
      fall: [0xf0c040, 0xd8a030, 0xe8d060], lm: VG_LM, ter: 'bambooAutumn' },
  ],
  volcano: [
    { id: 'ash', name: L('灰烬 · 天昏地暗', 'Ashfall · Darkened Sky'), ground: 'tile-volcano', groundTint: 0xe8e0dc, tint: 0xf4ece8, swap: {}, base: ['ash', 'embers'], pool: ['ash', 'embers', 'meteors'],
      night: 0.35, nightCol: 0x803030, bird: 'firecrow', fly: 'firecrow', ember: 0xff8a3a, lm: VO_LM, ter: 'volcano' },
    { id: 'meteor', name: L('流火 · 天降火雨', 'Meteor Fire · Burning Rain'), ground: 'tile-volcano', tint: 0xffffff, swap: {}, base: ['embers'], pool: ['meteors', 'embers', 'ash'],
      night: 0.4, nightCol: 0x702838, bird: 'firecrow', fly: 'firecrow', ember: 0xffb050, lm: VO_LM, ter: 'volcano' },
    { id: 'obsidian', name: L('黑曜 · 紫焰幽光', 'Obsidian · Violet Flames'), ground: 'tile-volcano', groundTint: 0xe0d8f0, tint: 0xf0e8ff, swap: { spire: 'spire-obsidian', basalt: 'basalt-obsidian', crystal: 'crystal-obsidian' },
      base: ['embers'], pool: ['embers', 'meteors', 'ash'], night: 0.4, nightCol: 0x502870, bird: 'firecrow', fly: 'firecrow', ember: 0xc070ff, lm: VO_LM, ter: 'volcano' },
  ],
};

interface LmDef {
  name: string; tex: string; r: number;
  beam?: number; spark?: number; glow?: [number, number, number, number]; // dx, dy, color, scale
  wisp?: number; smoke?: boolean; lava?: boolean; ember?: boolean; fall?: boolean; ripple?: boolean; flat?: boolean;
}
const LANDMARKS: Record<string, LmDef> = {
  swordtomb: { name: L('剑冢', 'Sword Tomb'), tex: 'lm-swordtomb', r: 46, beam: 0x8ad8ff, spark: 0xbfefff },
  spring: { name: L('灵泉', 'Spirit Spring'), tex: 'lm-spring', r: 44, beam: 0xfff0a0, spark: 0xffffff, glow: [0, -16, 0x8ad8ff, 2.2], ripple: true },
  bigtree: { name: L('千年古树', 'Ancient Tree'), tex: 'lm-bigtree', r: 42, fall: true },
  herbs: { name: L('药圃', 'Herb Garden'), tex: 'lm-herbs', r: 44, spark: 0xd8ffb0, flat: true },
  dummies: { name: L('练剑场', 'Sword Yard'), tex: 'lm-dummies', r: 46, flat: true },
  temple: { name: L('古寺', 'Old Temple'), tex: 'lm-temple', r: 56, smoke: true, glow: [0, -14, 0xffc060, 1.6] },
  pagoda: { name: L('舍利塔', 'Relic Pagoda'), tex: 'lm-pagoda', r: 30, beam: 0xffe8a0, spark: 0xfff0c0 },
  well: { name: L('古井', 'Old Well'), tex: 'lm-well', r: 30, wisp: 1, glow: [0, -14, 0x4ac0a0, 1.4] },
  shrine: { name: L('山神祠', 'Mountain Shrine'), tex: 'lm-shrine', r: 40, smoke: true, glow: [0, -24, 0xff6a50, 1.2] },
  crater: { name: L('火山口', 'Crater'), tex: 'lm-crater', r: 46, lava: true, smoke: true, glow: [0, -24, 0xff6a2a, 2.4] },
  altar: { name: L('熔岩祭坛', 'Lava Altar'), tex: 'lm-altar', r: 36, beam: 0xff7030, spark: 0xffd060, glow: [0, -26, 0xff8a3a, 1.6] },
  dragon: { name: L('龙骨', 'Dragon Bones'), tex: 'lm-dragon', r: 48, ember: true, glow: [-34, -18, 0xff6a2a, 0.6] },
};

const GLOW_PROPS: Record<string, [number, number, number, boolean]> = {
  // dy from the prop's feet, colour, scale, always lit
  lantern: [-9, 0xffd070, 0.7, false],
  redlantern: [-9, 0xff6a50, 0.7, false],
  lava: [-9, 0xff7030, 1.6, true],
  spire: [-5, 0xff6a2a, 0.5, true],
  crystal: [-7, 0xff7040, 0.8, true],
  pavilion: [-14, 0xffd070, 1.2, false],
  hut: [-6, 0xffb060, 0.6, false],
};
const TREES = new Set(['pine', 'peach', 'bamboo', 'bigbamboo', 'deadtree', 'spire', 'basalt']);
const FIXED = new Set(['lava']); // hazards keep their density so runs stay fair

const ADD = Phaser.BlendModes.ADD;
const D_FX = 7e5, D_FLY = 7.5e5, D_TINT = 8e5, D_GLOW = 8.5e5, D_FLASH = 9e5;
const SC = 640; // landmark super-cell, in world units
const R = Math.random;
const TAU = Math.PI * 2;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (c1: number, c2: number, k: number) => {
  const r = lerp((c1 >> 16) & 255, (c2 >> 16) & 255, k), g = lerp((c1 >> 8) & 255, (c2 >> 8) & 255, k), b = lerp(c1 & 255, c2 & 255, k);
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
};
const pickOf = <T>(a: T[]) => a[Math.floor(R() * a.length)];

interface Part {
  img: Img; k: 'fall' | 'rain' | 'rise' | 'wisp' | 'smoke' | 'drop' | 'meteor' | 'fly';
  w: string; x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; ml: number; ph: number; vr: number; a: number; s: number;
}
interface Critter { img: Img; sh?: Img; kind: 'bird' | 'flyer' | 'butterfly'; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; st: number; tex: string; ph: number }
interface Lm { def: LmDef; img: Img; x: number; y: number; beam?: Img; glow?: Img; key: number; spawn: number; t: number }

export class Stage {
  /** particle budget, 0.35..1; drops on its own when the frame rate sags */
  q = 1;
  /** 简约模式: ground, props and landmarks only; set by the game from the player's settings */
  lite = false;
  private liteOn = false;
  name = '';
  ground = 'tile-qingyun';
  groundTint = 0xffffff;
  private map!: MapDef;
  private v!: Variant;
  private seed = 1;
  private parts: Part[] = [];
  private free: Img[] = [];
  private counts = new Map<string, number>();
  private fog: Img[] = [];
  private beams: Img[] = [];
  private shadows: { img: Img; x: number; y: number }[] = [];
  /** parallax layers: dappled canopy shade and high fast clouds, offset against the camera */
  private dapples: { img: Img; bx: number; by: number }[] = [];
  private high: { img: Img; bx: number; by: number; v: number }[] = [];
  /** a floating isle drifting far overhead, with its shadow on the ground */
  private isle: { img: Img; sh: Img; sx: number; sy: number; vx: number; t: number } | null = null;
  private isleT = 25;
  private lastV = { x: 0, y: 0 };
  private tint: Phaser.GameObjects.Rectangle;
  private flashR: Phaser.GameObjects.Rectangle;
  private flashA = 0;
  private flashC = 0xffffff;
  private glows = new Map<number, { img: Img; def: [number, number, number, boolean]; ph: number }>();
  private heroGlows: Img[] = [];
  private lms = new Map<number, Lm>();
  private named = new Set<number>();
  private critters: Critter[] = [];
  private flyT = 12;
  private flockT = 4;
  private boltT = 3;
  private meteorT = 2;
  private bless = 0;
  private major = -1;
  private storm = 0;
  private perf = { acc: 0, n: 0 };
  private wind = 1;
  private texts: { t: Phaser.GameObjects.Text; life: number }[] = [];
  light = 1;
  private terrain: Terrain;

  constructor(private scene: Phaser.Scene) {
    this.terrain = new Terrain(scene);
    this.tint = scene.add.rectangle(0, 0, 4, 4, 0xffffff).setOrigin(0).setDepth(D_TINT).setBlendMode(Phaser.BlendModes.MULTIPLY).setVisible(false);
    this.flashR = scene.add.rectangle(0, 0, 4, 4, 0xffffff).setOrigin(0).setDepth(D_FLASH).setAlpha(0).setVisible(false);
    for (let i = 0; i < 8; i++) this.fog.push(scene.add.image(0, 0, 'st-fog').setDepth(D_FX + 1).setScale(4, 3).setAlpha(0).setVisible(false));
    for (let i = 0; i < 3; i++) this.beams.push(scene.add.image(0, 0, 'st-beam').setOrigin(0.5, 0).setBlendMode(ADD).setDepth(D_GLOW).setRotation(-0.45).setAlpha(0).setVisible(false));
    for (let i = 0; i < 3; i++) this.shadows.push({ img: scene.add.image(0, 0, 'st-fog').setTint(0x203040).setAlpha(0).setScale(6, 7).setDepth(4e5), x: R() * 600 - 300, y: R() * 400 - 200 });
    for (let i = 0; i < 6; i++) this.dapples.push({ img: scene.add.image(0, 0, 'st-dapple').setTint(0x10281a).setDepth(4e5 + 2).setScale(2.2).setAlpha(0), bx: (i % 3) * 300 + R() * 80, by: Math.floor(i / 3) * 260 + R() * 80 });
    for (let i = 0; i < 3; i++) this.high.push({ img: scene.add.image(0, 0, 'cloud0').setDepth(7.6e5).setScale(3.4).setAlpha(0), bx: i * 340 + R() * 100, by: R() * 400, v: 14 + R() * 10 });
    for (let i = 0; i < 2; i++) this.heroGlows.push(scene.add.image(0, 0, 'st-glow').setBlendMode(ADD).setDepth(D_GLOW).setTint(0xffc880).setScale(2.4).setAlpha(0).setVisible(false));
    const qs = new URLSearchParams(location.search).get('fx') ?? (() => { try { return localStorage.getItem('sa-fx'); } catch { return null; } })();
    this.q = qs === 'low' ? 0.35 : qs === 'mid' ? 0.6 : (navigator.hardwareConcurrency || 8) <= 4 ? 0.6 : 1;
  }

  /** pick this run's look for a map; the same seed always gives the same stage */
  setMap(map: MapDef, seed: number): void {
    this.map = map;
    this.seed = seed >>> 0 || 1;
    const vs = VARIANTS[map.id] ?? VARIANTS.qingyun;
    // ?stage=<id> forces a look, for testing
    const force = new URLSearchParams(location.search).get('stage');
    let r = this.h(91, 17) * vs.reduce((a, x) => a + (x.w ?? 1), 0);
    this.v = vs.find((x) => x.id === force) ?? vs.find((x) => (r -= x.w ?? 1) < 0) ?? vs[0];
    this.terrain.reset(TERRAIN[this.v.ter], this.seed);
    this.name = this.v.name;
    this.ground = this.v.ground;
    this.groundTint = this.v.groundTint ?? 0xffffff;
    this.wind = this.h(5, 5) < 0.5 ? -1 : 1;
    for (const p of this.parts) this.drop(p.img);
    this.parts = [];
    this.counts.clear();
    for (const l of this.lms.values()) this.killLm(l);
    this.lms.clear();
    this.named.clear();
    for (const c of this.critters) { c.img.destroy(); c.sh?.destroy(); }
    this.critters = [];
    for (const g of this.glows.values()) g.img.destroy();
    this.glows.clear();
    this.major = -1;
    this.bless = 0;
  }

  /** seeded hash in [0, 1) */
  h(x: number, y: number): number {
    let h = (Math.imul(x ^ this.seed, 374761393) + Math.imul(y + (this.seed >>> 7), 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  /** smooth value noise over prop cells, for groves and clearings */
  private noise(x: number, y: number, s: number, salt: number): number {
    const gx = Math.floor(x / s), gy = Math.floor(y / s), fx = x / s - gx, fy = y / s - gy;
    const sm = (t: number) => t * t * (3 - 2 * t);
    const a = this.h(gx * 31 + salt, gy), b = this.h((gx + 1) * 31 + salt, gy), c = this.h(gx * 31 + salt, gy + 1), d = this.h((gx + 1) * 31 + salt, gy + 1);
    return lerp(lerp(a, b, sm(fx)), lerp(c, d, sm(fx)), sm(fy));
  }

  /** which prop (if any) grows in a 64-unit cell */
  pick(cx: number, cy: number, C: number): string {
    if (this.nearLm((cx + 0.5) * C, (cy + 0.5) * C, 34)) return '';
    if (this.terrain.at((cx + 0.5) * C, (cy + 0.5) * C) !== Ground.Grass) return '';
    const zone = this.noise(cx, cy, 6, 3);
    const lead = this.noise(cx, cy, 9, 7);
    const trees = this.map.props.filter(([k]) => TREES.has(k));
    const lk = trees.length ? trees[Math.floor(lead * trees.length * 0.999)][0] : '';
    const dense = zone > 0.62 ? 1 + (zone - 0.62) * 6 : zone < 0.3 ? 0.35 : 1;
    let acc = 0;
    const r = this.h(cx * 7 + 1, cy * 13 + 2);
    for (const [k, w0] of this.map.props) {
      let w = w0;
      if (!FIXED.has(k)) {
        w *= 0.65 + this.h(k.length * 101 + k.charCodeAt(0), 3) * 0.7;
        if (TREES.has(k)) w *= zone > 0.62 ? (k === lk ? 2.4 : 0.6) * dense : dense;
        else w *= zone < 0.3 ? 1.3 : 1;
      }
      acc += w;
      if (r < acc) return k;
    }
    return '';
  }

  /** the texture a prop kind uses in this run's season */
  tex(kind: string): string { return this.v.swap[kind] ?? kind; }

  private lmAt(sx: number, sy: number): { x: number; y: number; id: string } | null {
    if (this.h(sx * 5 + 900, sy * 3 + 77) > 0.45) return null;
    const ids = this.v.lm;
    const l = {
      x: sx * SC + SC / 2 + (this.h(sx, sy + 401) - 0.5) * 256,
      y: sy * SC + SC / 2 + (this.h(sx + 403, sy) - 0.5) * 256,
      id: ids[Math.floor(this.h(sx + 11, sy + 23) * ids.length)],
    };
    // nothing is built in a lake or across a stream
    return this.terrain.at(l.x, l.y) === Ground.Grass && this.terrain.at(l.x, l.y - 20) === Ground.Grass ? l : null;
  }

  private nearLm(x: number, y: number, pad: number): boolean {
    const l = this.lmAt(Math.floor(x / SC), Math.floor(y / SC));
    if (!l) return false;
    const r = LANDMARKS[l.id].r + pad;
    return (x - l.x) ** 2 + ((y - l.y) * 1.4) ** 2 < r * r;
  }

  onProp(key: number, kind: string, img: Img): void {
    const def = GLOW_PROPS[kind];
    if (!def || this.glows.has(key)) return;
    const g = this.scene.add.image(img.x, img.y + def[0], 'st-glow').setBlendMode(ADD).setDepth(D_GLOW).setTint(def[1]).setScale(def[2] * 0.6).setAlpha(0);
    this.glows.set(key, { img: g, def, ph: R() * TAU });
  }

  offProp(key: number): void {
    const g = this.glows.get(key);
    if (g) { g.img.destroy(); this.glows.delete(key); }
  }

  // ---------------------------------------------------------------- frame
  update(dt: number, c: { t: number; heroes: { x: number; y: number }[]; level: number; boss: boolean; play: boolean }): void {
    if (!this.v) return;
    if (this.lite) { this.liteFrame(dt); return; }
    if (this.liteOn) this.liteOff();
    this.adapt();
    const cam = this.scene.cameras.main, v = cam.worldView;
    this.terrain.update(v);
    const t = c.t;

    // day–night: a 6-minute day that starts in the morning
    const ph = (t / 360 + 0.08 + this.h(1, 2) * 0.06) % 1;
    const sun = 0.5 + 0.5 * Math.cos((ph - 0.12) * TAU); // 1 at noon
    const night = clamp((0.42 - sun) / 0.36);
    const dusk = clamp(1 - Math.abs(sun - 0.45) / 0.18) * (ph < 0.5 ? 1 : 0.6);
    this.storm = lerp(this.storm, c.boss ? 1 : 0, clamp(dt * 0.8));
    this.light = 1 - night;

    // weather: base layers plus a seeded event every ~50 s, cross-faded
    const seg = Math.floor(t / 50), st = t - seg * 50;
    const ev = seg === 0 ? this.v.base[0] ?? 'clear' : this.v.pool[Math.floor(this.h(seg, 333) * this.v.pool.length)];
    const evK = clamp(Math.min(st / 6, (50 - st) / 6)) * (seg === 0 ? 0.6 : 0.55 + this.h(seg, 334) * 0.45);
    const lvl = (w: Weather) => {
      let k = this.v.base.includes(w) ? 0.45 : 0;
      if (ev === w) k = Math.max(k, evK);
      const stormy = this.map.id === 'volcano' ? w === 'embers' || w === 'meteors' : w === 'rain';
      if (stormy) k = Math.max(k, this.storm * 0.9);
      if (w === 'sunbeams') k *= (1 - night) * (1 - this.storm);
      if (w === 'petals' && this.bless > 0) k = Math.max(k, 1);
      return k;
    };

    // tint: season, dusk warmth, night, storm gloom
    let col = this.v.tint;
    col = mix(col, 0xffc890, dusk * 0.35);
    col = mix(col, this.v.nightCol, night * this.v.night);
    col = mix(col, this.map.id === 'volcano' ? 0xc06060 : 0x8090b0, this.storm * 0.3);
    // the world's colour shifts as the realm rises: warmer, then golden, then spirit-violet
    const grade = [0xffffff, 0xfff6ea, 0xfff0d0, 0xf0eaff, 0xeaf4ff, 0xfff0f6][Math.min(5, Math.floor(c.level / 10))] ?? 0xffffff;
    col = (((((col >> 16) & 255) * ((grade >> 16) & 255)) / 255) << 16) | (((((col >> 8) & 255) * ((grade >> 8) & 255)) / 255) << 8) | (((col & 255) * (grade & 255)) / 255);
    col = mix(col, 0xffffff, clamp(this.bless) * 0.6);
    const pulse = this.map.id === 'volcano' && this.storm > 0.3 ? 0.08 * this.storm * (0.5 + 0.5 * Math.sin(t * 3)) : 0;
    if (pulse) col = mix(col, 0xff9070, pulse);
    this.tint.setVisible(col !== 0xffffff).setPosition(v.x - 2, v.y - 2).setSize(v.width + 4, v.height + 4).setFillStyle(col);

    // lightning in storms; warm flash on breakthroughs
    if (this.storm > 0.6 && this.map.id !== 'volcano') {
      this.boltT -= dt;
      if (this.boltT <= 0) { this.boltT = 2.5 + R() * 4; this.flash(0xffffff, 0.32); }
    }
    this.flashA = Math.max(0, this.flashA - dt * 1.6);
    this.flashR.setVisible(this.flashA > 0.01).setAlpha(this.flashA).setFillStyle(this.flashC).setPosition(v.x - 2, v.y - 2).setSize(v.width + 4, v.height + 4);

    const major = Math.floor(c.level / 10);
    if (this.major >= 0 && major > this.major && c.play) this.blessing(c.heroes[0] ?? { x: v.centerX, y: v.centerY });
    this.major = major;
    this.bless = Math.max(0, this.bless - dt);

    this.weather(dt, v, lvl, night, major);
    // the sky dial under the clock
    const tod = ph < 0.04 || ph > 0.94 ? L('清晨', 'Dawn') : ph < 0.2 ? L('正午', 'Noon') : ph < 0.34 ? L('午后', 'Afternoon') : ph < 0.44 ? L('黄昏', 'Dusk') : ph < 0.8 ? L('夜', 'Night') : L('拂晓', 'Daybreak');
    const W: Record<string, string> = {
      petals: L('花雨', 'Petals'), leaves: L('落叶', 'Leaves'), snow: L('飞雪', 'Snow'), rain: L('细雨', 'Rain'), fog: L('薄雾', 'Mist'), ash: L('灰烬', 'Ash'), embers: L('余烬', 'Embers'),
      wisps: this.map.id === 'village' ? L('萤光', 'Fireflies') : L('鬼火', 'Wisps'), meteors: L('流火', 'Meteors'), sunbeams: L('晴光', 'Sunbeams'), clear: night > 0.5 ? L('星夜', 'Starry') : L('晴', 'Clear'),
    };
    const wName = this.storm > 0.5 ? (this.map.id === 'volcano' ? L('火雨', 'Fire Rain') : L('雷暴', 'Thunderstorm')) : W[evK > 0.25 ? ev : this.v.base[0] ?? 'clear'] ?? L('晴', 'Clear');
    hud.sky(`${tod} · ${wName}`, this.storm > 0.5 ? 'storm' : night > 0.5 ? 'moon' : dusk > 0.5 ? 'dusk' : 'sun');
    this.layers(dt, v, lvl('fog'), lvl('sunbeams'), t);
    this.parallax(dt, v);
    this.landmarks(dt, v, c.heroes, night);
    this.lights(dt, night, c.heroes, t);
    this.life(dt, v, c.heroes, night);
    this.stepParts(dt, v);
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const x = this.texts[i];
      x.life -= dt;
      x.t.y -= dt * 4;
      x.t.setAlpha(clamp(Math.min(x.life, 3 - x.life) * 2));
      if (x.life <= 0) { x.t.destroy(); this.texts.splice(i, 1); }
    }
  }

  private adapt(): void {
    const d = this.scene.game.loop.delta;
    this.perf.acc += d;
    this.perf.n++;
    if (this.perf.acc < 4000) return;
    const avg = this.perf.acc / this.perf.n;
    this.perf = { acc: 0, n: 0 };
    if (avg > 25 && this.q > 0.35) this.q = this.q > 0.7 ? 0.6 : 0.35;
  }

  flash(color: number, a: number): void {
    this.flashC = color;
    this.flashA = Math.max(this.flashA, a);
  }

  /** a major-realm breakthrough: pillars of light and a shower of petals */
  private blessing(p: { x: number; y: number }): void {
    this.bless = 4;
    this.flash(0xfff0c0, 0.25);
    const v = this.scene.cameras.main.worldView;
    for (let i = 0; i < 6; i++) {
      const x = p.x + (R() - 0.5) * v.width * 0.8, y = p.y + (R() - 0.5) * v.height * 0.6;
      const img = this.take('st-beam').setOrigin(0.5, 1).setDepth(D_GLOW).setTint(0xffd040).setScale(0.9, 0);
      this.parts.push({ img, k: 'meteor', w: 'fx', x, y, z: 0, vx: 0, vy: 0, vz: 0, life: 2.2, ml: 2.2, ph: 0, vr: 0, a: 0.6, s: -1 });
      for (let k = 0; k < 6; k++) this.spark(x + (R() - 0.5) * 16, y, 0xffe080, 20 + R() * 30);
    }
  }

  // ---------------------------------------------------------------- weather
  private weather(dt: number, v: Phaser.Geom.Rectangle, lvl: (w: Weather) => number, night: number, major: number): void {
    const area = (v.width * v.height) / (400 * 230);
    const want = (w: Weather, n: number) => Math.round(n * lvl(w) * this.q * area);
    const spawn = (w: Weather, n: number, mk: () => void) => {
      const have = this.counts.get(w) ?? 0;
      for (let i = 0; i < Math.min(4, n - have); i++) mk();
    };
    const X = () => v.x - 20 + R() * (v.width + 40), Y = () => v.y - 10 + R() * (v.height + 60);
    const wind = this.wind * (8 + this.storm * 30);
    const fallCols = this.bless > 0 ? [0xffe080, 0xffffff, 0xffd0e0] : this.v.fall ?? [0xffffff];

    spawn('petals', want('petals', 110), () => this.add('petals', 'st-petal', 'fall', X(), Y(), 30 + R() * 90, wind + (R() - 0.5) * 6, 2, -(10 + R() * 8), pickOf(fallCols), R() < 0.4 ? 2 : 1.4));
    spawn('leaves', want('leaves', 80), () => this.add('leaves', 'st-leaf', 'fall', X(), Y(), 30 + R() * 90, wind * 1.2, 3, -(14 + R() * 8), pickOf(fallCols), R() < 0.4 ? 1.6 : 1.2));
    spawn('snow', want('snow', 150), () => this.add('snow', R() < 0.3 ? 'st-flake' : 'px', 'fall', X(), Y(), 30 + R() * 100, wind * 0.6, 0, -(8 + R() * 10), 0xffffff, R() < 0.5 ? 1 : 0.5));
    spawn('ash', want('ash', 150), () => this.add('ash', R() < 0.5 ? 'st-ash' : 'px', 'fall', X(), Y(), 30 + R() * 100, wind * 0.8, 0, -(6 + R() * 6), R() < 0.5 ? 0xc8c0bc : 0x8a8080, R() < 0.5 ? 1.5 : 1));
    spawn('rain', want('rain', 120), () => this.add('rain', 'st-drop', 'rain', X(), Y(), 60 + R() * 80, wind * 3 + 10, 30, -(220 + R() * 60), this.map.id === 'qingyun' ? 0x5a88c8 : 0xa8c0e0, 1));
    const em = this.v.ember ?? 0xff8a3a;
    spawn('embers', want('embers', 40 + major * 4), () => this.add('embers', 'st-glow', 'rise', X(), Y() + 20, 0, wind * 0.5, 0, 16 + R() * 20, R() < 0.3 ? 0xffd060 : em, 0.1 + R() * 0.08));
    const wc = this.v.wisp ?? 0x6ab0ff;
    spawn('wisps', want('wisps', 14), () => this.add('wisps', 'st-glow', 'wisp', X(), Y(), 6 + R() * 10, 0, 0, 0, wc, 0.22 + R() * 0.12));

    if (lvl('meteors') > 0.2) {
      this.meteorT -= dt * lvl('meteors');
      if (this.meteorT <= 0) {
        this.meteorT = 0.8 + R() * 1.6;
        const x = v.x + R() * v.width, y = v.y - 30;
        const img = this.take('st-beam').setOrigin(0.5, 0).setBlendMode(ADD).setDepth(D_GLOW).setTint(0xffa040).setScale(0.3, 0.45).setRotation(this.wind * -0.6);
        this.parts.push({ img, k: 'meteor', w: 'meteors', x, y, z: 0, vx: this.wind * 140, vy: 230, vz: 0, life: 1.6, ml: 1.6, ph: 0, vr: 0, a: 0.85, s: 1 });
      }
    }
    // spirit motes thicken as the realm rises
    const motes = Math.round((6 + major * 3) * this.q * area * (night > 0.3 ? 1.4 : 1));
    spawn('clear', motes, () => this.add('clear', 'st-glow', 'rise', X(), Y() + 20, 0, 0, 0, 6 + R() * 6, R() < 0.5 ? this.map.motes[0] : this.map.motes[1], 0.06 + R() * 0.04));
  }

  private take(tex: string): Img {
    const i = this.free.pop() ?? this.scene.add.image(0, 0, tex);
    return i.setTexture(tex).setVisible(true).setActive(true).setAlpha(1).setScale(1).setRotation(0).clearTint().setBlendMode(Phaser.BlendModes.NORMAL).setOrigin(0.5).setFlipX(false);
  }

  private drop(i: Img): void {
    i.setVisible(false).setActive(false);
    this.free.push(i);
  }

  private add(w: string, tex: string, k: Part['k'], x: number, y: number, z: number, vx: number, vy: number, vz: number, tint: number, s: number): void {
    if (this.lite) return;
    if (this.parts.length > 420 * this.q) return;
    const glow = k === 'rise' || k === 'wisp';
    const img = this.take(tex).setTint(tint).setScale(s).setDepth(glow ? D_GLOW + 1 : D_FX);
    if (glow) img.setBlendMode(ADD);
    const life = k === 'fall' ? 12 : k === 'rain' ? 2 : k === 'wisp' ? 5 + R() * 4 : k === 'smoke' ? 3 : 2.5 + R() * 2;
    this.parts.push({ img, k, w, x, y, z, vx, vy, vz, life, ml: life, ph: R() * TAU, vr: (R() - 0.5) * 6, a: glow ? 0.9 : 1, s });
    this.counts.set(w, (this.counts.get(w) ?? 0) + 1);
  }

  private spark(x: number, y: number, color: number, vz: number): void {
    this.add('fx', 'st-glow', 'rise', x, y, 2, (R() - 0.5) * 12, 0, vz, color, 0.08 + R() * 0.06);
  }

  private stepParts(dt: number, v: Phaser.Geom.Rectangle): void {
    const ps = this.parts;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.life -= dt;
      p.ph += dt;
      let alpha = p.a;
      switch (p.k) {
        case 'fall':
          if (p.z > 0) {
            p.z += p.vz * dt;
            p.x += (p.vx + Math.sin(p.ph * 2) * (6 + p.vy * 3)) * dt;
            p.img.rotation += p.vr * dt;
            if (p.z <= 0) { p.z = 0; p.life = Math.min(p.life, p.w === 'snow' || p.w === 'ash' ? 0.6 : 2.5); }
          }
          alpha = clamp(p.life * 2);
          break;
        case 'rain':
          p.z += p.vz * dt;
          p.x += p.vx * dt;
          p.img.setRotation(Math.atan2(-p.vz, p.vx) - Math.PI / 2);
          if (p.z <= 0) {
            p.life = 0;
            if (R() < 0.5 * this.q) this.add('fx', 'px', 'drop', p.x, p.y, 0.1, (R() - 0.5) * 30, 0, 40, 0xd8ecff, 0.5);
          }
          alpha = 0.7;
          break;
        case 'drop':
          p.vz -= 260 * dt;
          p.z += p.vz * dt;
          p.x += p.vx * dt;
          if (p.z <= 0) p.life = 0;
          break;
        case 'rise':
          p.z += p.vz * dt;
          p.x += (p.vx + Math.sin(p.ph * 3) * 4) * dt;
          alpha = p.a * clamp(Math.min(p.life, (p.ml - p.life) * 3));
          break;
        case 'wisp':
          p.x += Math.sin(p.ph * 0.9) * 10 * dt;
          p.y += Math.cos(p.ph * 0.7) * 6 * dt;
          p.z = 8 + Math.sin(p.ph * 2) * 4;
          alpha = p.a * clamp(Math.min(p.life, p.ml - p.life)) * (0.6 + 0.4 * Math.sin(p.ph * 9));
          break;
        case 'smoke':
          p.z += p.vz * dt;
          p.x += (p.vx + this.wind * 6) * dt;
          p.img.setScale(p.s * (1 + (p.ml - p.life) * 0.6));
          alpha = p.a * clamp(p.life / p.ml) * clamp((p.ml - p.life) * 4);
          break;
        case 'meteor':
          if (p.s < 0) {
            // breakthrough pillar: grows, then fades
            const k = 1 - p.life / p.ml;
            p.img.setScale(0.9 * (1 - k * 0.5), Math.min(1, k * 4) * 3.5);
            alpha = p.a * clamp(p.life);
          } else {
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            alpha = p.a * clamp(p.life * 2);
          }
          break;
        default:
          break;
      }
      if (p.life <= 0 || p.y < v.y - 200 || p.y > v.bottom + 260 || p.x < v.x - 200 || p.x > v.right + 200) {
        this.drop(p.img);
        ps[i] = ps[ps.length - 1];
        ps.pop();
        this.counts.set(p.w, (this.counts.get(p.w) ?? 1) - 1);
        continue;
      }
      p.img.setPosition(Math.round(p.x), Math.round(p.y - p.z)).setAlpha(alpha);
    }
  }

  // ---------------------------------------------------------------- fog, sunbeams, cloud shadows
  private layers(dt: number, v: Phaser.Geom.Rectangle, fog: number, beams: number, t: number): void {
    const fogN = Math.round(this.fog.length * Math.max(0.5, this.q));
    this.fog.forEach((f, i) => {
      const on = i < fogN && fog > 0.02;
      f.setVisible(on);
      if (!on) return;
      const out = f.x < v.x - 200 || f.x > v.right + 200 || f.y < v.y - 120 || f.y > v.bottom + 120;
      if (!f.getData('init') || out) {
        // first time: anywhere in view; afterwards: drift back in from the upwind edge
        const x = f.getData('init') ? (this.wind > 0 ? v.x - 120 : v.right + 120) : v.x + R() * v.width;
        f.setData('init', 1).setPosition(x, v.y + R() * v.height);
      }
      f.x += this.wind * (6 + i) * dt;
      f.setAlpha(fog * (0.28 + (i % 3) * 0.06));
      f.setTint(this.map.id === 'volcano' ? 0x806868 : 0xffffff);
    });
    this.beams.forEach((b, i) => {
      const a = beams * (0.12 + 0.05 * Math.sin(t * 0.6 + i * 2));
      b.setVisible(a > 0.01);
      if (a <= 0.01) return;
      b.setPosition(v.x + (i + 0.5) * (v.width / 3) + Math.sin(t * 0.07 + i) * 40, v.y - 30).setScale(2.5 + i * 0.5, (v.height + 80) / 80).setAlpha(a).setTint(0xfff4c0);
    });
    for (const s of this.shadows) {
      s.x += this.wind * 10 * dt;
      s.y += 3 * dt;
      if (s.x > v.right + 200) { s.x = v.x - 200; s.y = v.y + R() * v.height; }
      if (s.x < v.x - 200) { s.x = v.right + 200; s.y = v.y + R() * v.height; }
      if (s.y < v.y - 150) s.y = v.bottom + 100;
      if (s.y > v.bottom + 150) s.y = v.y - 100;
      s.img.setPosition(Math.round(s.x), Math.round(s.y)).setAlpha((0.1 + this.storm * 0.1) * this.light);
    }
  }

  /** layers that slide at a different rate from the ground, for depth */
  private parallax(dt: number, v: Phaser.Geom.Rectangle): void {
    // a floating isle every minute or two: high up, so it slides 60% faster than the ground
    const dvx = v.x - this.lastV.x, dvy = v.y - this.lastV.y;
    this.lastV = { x: v.x, y: v.y };
    this.isleT -= dt;
    if (!this.isle && this.isleT <= 0 && this.storm < 0.3) {
      const dir = R() < 0.5 ? 1 : -1;
      const img = this.scene.add.image(0, 0, `st-isle-${this.map.id}`).setDepth(7.7e5).setScale(1.4).setFlipX(dir < 0).setAlpha(0);
      const sh = this.scene.add.image(0, 0, 'st-fog').setDepth(4e5 + 1).setTint(0x102018).setScale(2.6, 2.2).setAlpha(0);
      this.isle = { img, sh, sx: dir > 0 ? -160 : v.width + 160, sy: v.height * (R() < 0.5 ? 0.1 + R() * 0.1 : 0.8 + R() * 0.1), vx: dir * (10 + R() * 6), t: 0 };
    }
    const il = this.isle;
    if (il) {
      il.t += dt;
      il.sx += il.vx * dt - (Math.abs(dvx) < 200 ? dvx * 0.6 : 0);
      il.sy -= Math.abs(dvy) < 200 ? dvy * 0.6 : 0;
      const x = v.x + il.sx, y = v.y + il.sy;
      // turn see-through while it hangs over the hero, so it never hides the fight
      const over = Math.abs(il.sx - v.width / 2) < 90 && Math.abs(il.sy + 20 - v.height / 2) < 80;
      il.img.setData('a', lerp((il.img.getData('a') as number | undefined) ?? 0.92, over ? 0.3 : 0.92, clamp(dt * 4)));
      const a = clamp(il.t / 3) * (il.img.getData('a') as number);
      il.img.setPosition(Math.round(x), Math.round(y)).setAlpha(a);
      il.sh.setPosition(Math.round(x + 50), Math.round(y + 110)).setAlpha(a * 0.16 * this.light);
      if (R() < dt * 4 * this.q) {
        // spray drifting off the bottom of its waterfall
        const fx = x + (il.img.flipX ? -36 : 36), fy = y + 60;
        this.add('fx', 'st-fog', 'smoke', fx, fy, 1, (R() - 0.5) * 6, 0, 3, this.map.id === 'volcano' ? 0x8a5040 : 0xffffff, 0.1);
        this.parts[this.parts.length - 1].img.setDepth(7.7e5 - 1);
      }
      if (il.sx < -260 || il.sx > v.width + 260 || il.sy < -260 || il.sy > v.height + 260) {
        il.img.destroy(); il.sh.destroy();
        this.isle = null;
        this.isleT = 60 + R() * 60;
      }
    }
    const wrap = (a: number, n: number) => ((a % n) + n) % n;
    const forest = this.map.id !== 'volcano';
    const W = 900, H = 520;
    for (const d of this.dapples) {
      // canopy overhead: slides 35% faster than the ground, thick where the groves are
      const sx = wrap(d.bx - v.x * 0.35, W) - 150, sy = wrap(d.by - v.y * 0.35, H) - 130;
      const x = v.x + sx, y = v.y + sy;
      const zone = forest ? clamp((this.noise(Math.floor(x / 64), Math.floor(y / 64), 6, 3) - 0.5) * 4) : 0;
      d.img.setPosition(x, y).setAlpha(zone * 0.16 * this.light * (1 - this.storm * 0.5)).setVisible(zone > 0.02);
    }
    const tint = this.map.id === 'volcano' ? 0x6a5050 : this.v.id === 'blood' ? 0xe0c0c0 : 0xffffff;
    for (const c of this.high) {
      // high clouds: twice the ground's speed, plus their own drift
      c.bx += this.wind * c.v * dt;
      const sx = wrap(c.bx - v.x, W + 400) - 200, sy = wrap(c.by - v.y, H + 300) - 150;
      c.img.setVisible(true).setPosition(v.x + sx, v.y + sy).setTint(tint).setAlpha(0.22 * (0.4 + this.light * 0.6));
    }
  }

  // ---------------------------------------------------------------- landmarks
  private landmarks(dt: number, v: Phaser.Geom.Rectangle, heroes: { x: number; y: number }[], night: number): void {
    const M = 200;
    const sx0 = Math.floor((v.x - M) / SC), sx1 = Math.floor((v.right + M) / SC), sy0 = Math.floor((v.y - M) / SC), sy1 = Math.floor((v.bottom + M) / SC);
    const seen = new Set<number>();
    for (let sx = sx0; sx <= sx1; sx++)
      for (let sy = sy0; sy <= sy1; sy++) {
        const key = (sx + 4096) * 8192 + (sy + 4096);
        const l = this.lmAt(sx, sy);
        if (!l) continue;
        if (l.x < v.x - M || l.x > v.right + M || l.y < v.y - M || l.y > v.bottom + M + 80) continue;
        seen.add(key);
        if (this.lms.has(key)) continue;
        const def = LANDMARKS[l.id];
        const tex = l.id === 'bigtree' ? `lm-bigtree-${this.v.tree ?? 'spring'}` : def.tex;
        const img = this.scene.add.image(l.x, l.y, tex).setOrigin(0.5, 1).setDepth(def.ripple || def.flat ? -2900 : l.y);
        const lm: Lm = { def, img, x: l.x, y: l.y, key, spawn: 0, t: R() * 10 };
        if (def.beam) lm.beam = this.scene.add.image(l.x, l.y - 8, 'st-beam').setOrigin(0.5, 1).setBlendMode(ADD).setDepth(D_GLOW).setTint(def.beam).setScale(1.1, 1.6);
        if (def.glow) lm.glow = this.scene.add.image(l.x + def.glow[0], l.y + def.glow[1], 'st-glow').setBlendMode(ADD).setDepth(D_GLOW).setTint(def.glow[2]).setScale(def.glow[3] * 0.6);
        this.lms.set(key, lm);
      }
    for (const [k, l] of this.lms) if (!seen.has(k)) { this.killLm(l); this.lms.delete(k); }

    for (const l of this.lms.values()) {
      const d = l.def;
      l.t += dt;
      l.spawn -= dt;
      if (l.beam) l.beam.setAlpha(0.22 + 0.1 * Math.sin(l.t * 2) + night * 0.2).setScale(1.1 + Math.sin(l.t * 1.3) * 0.15, 1.6);
      if (l.glow) l.glow.setAlpha((d.lava ? 0.45 : 0.25) + night * 0.4 + 0.08 * Math.sin(l.t * 4));
      const near = heroes.some((h) => (h.x - l.x) ** 2 + ((h.y - l.y) * 1.3) ** 2 < (d.r + 30) ** 2);
      if (l.spawn <= 0) {
        l.spawn = (near ? 0.12 : 0.3) / Math.max(0.35, this.q);
        if (d.spark) this.spark(l.x + (R() - 0.5) * d.r, l.y - 4 - R() * 10, d.spark, 14 + R() * 18);
        if (d.wisp && R() < 0.5) this.add('fx', 'st-glow', 'wisp', l.x + (R() - 0.5) * d.r, l.y - 6, 8, 0, 0, 0, this.v.wisp ?? 0x6ab0ff, 0.25);
        if (d.smoke && R() < 0.6) this.add('fx', 'st-fog', 'smoke', l.x + (d.lava ? 0 : 0) + (R() - 0.5) * 6, l.y, d.lava ? 26 : 46, (R() - 0.5) * 4, 0, 10 + R() * 6, d.lava ? 0x5a4a4a : 0xb8b8c0, 0.16);
        if (d.lava) for (let i = 0; i < 2; i++) this.add('fx', 'px', 'drop', l.x + (R() - 0.5) * 8, l.y, 24, (R() - 0.5) * 50, 0, 70 + R() * 60, R() < 0.5 ? 0xffd060 : 0xff6a2a, 1);
        if (d.ember) this.add('fx', 'st-glow', 'rise', l.x + (R() - 0.5) * d.r * 1.6, l.y - 6, 0, 0, 0, 12 + R() * 10, 0xff8a3a, 0.08);
        if (d.fall) this.add('fx', 'st-petal', 'fall', l.x + (R() - 0.5) * 56, l.y - 30 + (R() - 0.5) * 30, 40 + R() * 20, this.wind * 6, 2, -10, pickOf(this.v.fall ?? [0xffffff]), 1);
      }
      if (d.ripple && near && R() < dt * 6) {
        const h = heroes.find((h) => (h.x - l.x) ** 2 + ((h.y - l.y) * 1.3) ** 2 < (d.r + 30) ** 2)!;
        this.spark(h.x + (R() - 0.5) * 12, h.y, 0xbfefff, 20);
      }
      if (near && !this.named.has(l.key)) {
        this.named.add(l.key);
        const txt = this.scene.add.text(l.x, l.y - l.img.height - 4, d.name, { fontFamily: 'system-ui, sans-serif', fontSize: '9px', color: '#fff6d8', stroke: '#2a1a10', strokeThickness: 3 })
          .setOrigin(0.5, 1).setResolution(6).setDepth(1e6 - 2).setAlpha(0);
        this.texts.push({ t: txt, life: 3 });
        for (let i = 0; i < 10; i++) this.spark(l.x + (R() - 0.5) * d.r * 1.4, l.y - R() * 8, d.spark ?? 0xffe080, 18 + R() * 24);
      }
    }
  }

  private killLm(l: Lm): void {
    l.img.destroy();
    l.beam?.destroy();
    l.glow?.destroy();
  }

  // ---------------------------------------------------------------- lights
  private lights(dt: number, night: number, heroes: { x: number; y: number }[], t: number): void {
    for (const g of this.glows.values()) {
      const [, , s, always] = g.def;
      g.ph += dt * 3;
      const a = always ? 0.35 + night * 0.35 + Math.sin(g.ph) * 0.08 : night * (0.7 + Math.sin(g.ph * 2.3) * 0.1);
      g.img.setAlpha(a).setVisible(a > 0.02).setScale(s * 0.6 * (1 + Math.sin(g.ph) * 0.05));
    }
    this.heroGlows.forEach((g, i) => {
      const h = heroes[i];
      const a = h ? night * (this.v.id === 'winter' ? 0.14 : 0.3) : 0;
      g.setVisible(a > 0.02).setAlpha(a);
      if (h) g.setPosition(h.x, h.y - 4).setScale(2.6 + Math.sin(t * 2) * 0.1);
    });
  }

  // ---------------------------------------------------------------- critters
  private life(dt: number, v: Phaser.Geom.Rectangle, heroes: { x: number; y: number }[], night: number): void {
    const bird = this.v.bird;
    // spray and mist at the foot of waterfalls
    const falls = this.terrain.falls();
    for (let i = 0; i < falls.length; i += 2) {
      const x = falls[i], y = falls[i + 1];
      if (x < v.x - 20 || x > v.right + 20 || y < v.y - 20 || y > v.bottom + 20 || R() > dt * 5 * this.q) continue;
      if (TERRAIN[this.v.ter].ice) { if (R() < 0.3) this.add('fx', 'px', 'rise', x, y, 2, 0, 0, 6, 0xffffff, 0.5); continue; }
      this.add('fx', 'px', 'drop', x + (R() - 0.5) * 3, y, 1, (R() - 0.5) * 30, 0, 30 + R() * 30, 0xe8f8ff, 0.5);
      if (R() < 0.35) this.add('fx', 'st-fog', 'smoke', x, y + 2, 1, (R() - 0.5) * 6, 0, 4 + R() * 4, 0xffffff, 0.12);
    }
    // glints on running water, splashes where a hero wades
    if (!TERRAIN[this.v.ter].ice)
      for (let i = 0; i < 3; i++)
        if (R() < dt * 10 * this.q) {
          const x = v.x + R() * v.width, y = v.y + R() * v.height;
          if (this.terrain.at(x, y) === Ground.Water) this.add('fx', 'px', 'rise', x, y, 0, this.wind * 4, 0, 1, 0xffffff, 0.5);
        }
    if (!TERRAIN[this.v.ter].ice && TERRAIN[this.v.ter].water && night < 0.7 && R() < dt * 0.5) {
      // a fish leaps
      const x = v.x + R() * v.width, y = v.y + R() * v.height;
      if (this.terrain.at(x, y) === Ground.Water && this.terrain.at(x + 12, y) === Ground.Water) {
        const dir = R() < 0.5 ? 1 : -1;
        this.add('fx', 'st-fish0', 'drop', x, y, 0.5, dir * 22, 0, 75, 0xffffff, 1);
        this.parts[this.parts.length - 1].img.setFlipX(dir < 0).setDepth(D_FX - 1);
        for (let i = 0; i < 4; i++) this.add('fx', 'px', 'drop', x + (R() - 0.5) * 6, y, 0.1, (R() - 0.5) * 24, 0, 25 + R() * 20, 0xd8f0ff, 0.5);
      }
    }
    for (const h of heroes)
      if (R() < dt * 6 && this.terrain.at(h.x, h.y + 4) === Ground.Water)
        for (let i = 0; i < 3; i++) this.add('fx', 'px', 'drop', h.x + (R() - 0.5) * 8, h.y + 4, 0.1, (R() - 0.5) * 30, 0, 30 + R() * 20, 0xd8f0ff, 0.5);
    // a flock pecking on the ground, scattering when a hero comes close
    this.flockT -= dt;
    const flocks = this.critters.filter((c) => c.kind === 'bird' && c.st === 0).length;
    if (this.flockT <= 0 && night < 0.6 && flocks < 6 * this.q) {
      this.flockT = 6 + R() * 8;
      let x = 0, y = 0, ok = false;
      for (let k = 0; k < 6 && !ok; k++) {
        x = v.x + 30 + R() * (v.width - 60); y = v.y + 30 + R() * (v.height - 60);
        ok = heroes.every((h) => (h.x - x) ** 2 + (h.y - y) ** 2 > 110 ** 2);
      }
      if (ok) for (let i = 0; i < 3 + Math.floor(R() * 3); i++) {
        const tex = `st-${bird}`;
        const img = this.scene.add.image(x + (R() - 0.5) * 30, y + (R() - 0.5) * 18, tex + '2').setOrigin(0.5, 1).setFlipX(R() < 0.5);
        this.critters.push({ img, kind: 'bird', x: img.x, y: img.y, z: 0, vx: 0, vy: 0, vz: 0, t: 0, st: 0, tex, ph: R() * 3 });
      }
    }
    // butterflies by day, crossing flyers now and then
    if (this.v.butterflies && night < 0.3 && this.critters.filter((c) => c.kind === 'butterfly').length < 5 * this.q && R() < dt * 0.8) {
      const img = this.scene.add.image(v.x + R() * v.width, v.y + R() * v.height, 'st-fly0').setTint(pickOf([0xffe080, 0xf2a6c0, 0x8ad8ff, 0xffffff, 0xc8b0ff]));
      this.critters.push({ img, kind: 'butterfly', x: img.x, y: img.y, z: 8, vx: 0, vy: 0, vz: 0, t: 0, st: 0, tex: 'st-fly', ph: R() * TAU });
    }
    if (this.v.fireflies && night > 0.35 && (this.counts.get('ff') ?? 0) < 16 * this.q) this.add('ff', 'st-glow', 'wisp', v.x + R() * v.width, v.y + R() * v.height, 6, 0, 0, 0, 0xd8ff80, 0.08 + R() * 0.05);
    this.flyT -= dt;
    if (this.flyT <= 0 && this.v.fly) {
      this.flyT = 25 + R() * 30;
      const dir = R() < 0.5 ? 1 : -1, n = this.v.fly === 'crane' ? 1 + Math.floor(R() * 3) : 4 + Math.floor(R() * 4);
      const y0 = v.y + v.height * (0.2 + R() * 0.5), x0 = dir > 0 ? v.x - 40 : v.right + 40;
      const tex = this.v.fly === 'crane' ? 'st-crane' : `st-${this.v.fly}`;
      for (let i = 0; i < n; i++) {
        const x = x0 - dir * i * 16, y = y0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 10;
        const img = this.scene.add.image(x, y, tex + '0').setDepth(D_FLY).setFlipX(dir < 0);
        const sh = this.scene.add.image(x, y, tex + '0').setDepth(4e5 + 1).setTint(0x000000).setAlpha(0.18).setFlipX(dir < 0).setScale(1, 0.5);
        this.critters.push({ img, sh, kind: 'flyer', x, y, z: 70, vx: dir * (this.v.fly === 'crane' ? 34 : 52), vy: -4, vz: 0, t: 0, st: 1, tex, ph: i * 0.4 });
      }
    }

    const cs = this.critters;
    for (let i = cs.length - 1; i >= 0; i--) {
      const c = cs[i];
      c.t += dt;
      c.ph += dt;
      let gone = false;
      if (c.kind === 'bird') {
        if (c.st === 0) {
          const h = heroes.find((h) => (h.x - c.x) ** 2 + (h.y - c.y) ** 2 < 46 ** 2);
          if (h || c.t > 30) {
            c.st = 1;
            const ang = Math.atan2(c.y - (h?.y ?? c.y + 1), c.x - (h?.x ?? c.x)) + (R() - 0.5) * 0.8;
            c.vx = Math.cos(ang) * (60 + R() * 30); c.vy = Math.sin(ang) * 30 - 10; c.vz = 50 + R() * 30;
            c.img.setFlipX(c.vx < 0).setDepth(D_FLY);
          } else if (R() < dt * 0.8) {
            c.x += (R() - 0.5) * 6; c.y += (R() - 0.5) * 3;
            c.img.setFlipX(R() < 0.5);
            c.z = 2;
          }
          c.z = Math.max(0, c.z - dt * 12);
          c.img.setTexture(c.tex + '2').setDepth(c.y);
        } else {
          c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
          c.img.setTexture(c.tex + (Math.floor(c.ph * 12) % 2));
          gone = c.z > 140;
          c.img.setAlpha(clamp((140 - c.z) / 40));
        }
      } else if (c.kind === 'butterfly') {
        c.vx += (R() - 0.5) * 120 * dt; c.vy += (R() - 0.5) * 120 * dt;
        const sp = Math.hypot(c.vx, c.vy);
        if (sp > 16) { c.vx *= 16 / sp; c.vy *= 16 / sp; }
        c.x += c.vx * dt; c.y += c.vy * dt; c.z = 8 + Math.sin(c.ph * 3) * 3;
        c.img.setTexture(c.tex + (Math.floor(c.ph * 10) % 2)).setDepth(c.y + 20);
        gone = c.t > 25 || night > 0.4;
      } else {
        c.x += c.vx * dt; c.y += c.vy * dt;
        c.img.setTexture(c.tex + (Math.floor(c.ph * (c.tex === 'st-crane' ? 3 : 8)) % 2));
        c.sh!.setTexture(c.img.texture.key).setPosition(Math.round(c.x + 10), Math.round(c.y + 30));
        gone = c.t > 30;
      }
      gone ||= c.x < v.x - 300 || c.x > v.right + 300 || c.y < v.y - 300 || c.y > v.bottom + 300;
      if (gone) { c.img.destroy(); c.sh?.destroy(); cs.splice(i, 1); continue; }
      c.img.setPosition(Math.round(c.x), Math.round(c.y - c.z));
    }
  }

  // ---------------------------------------------------------------- 简约模式
  /** no weather, fog, light shafts, glows, critters or tint: the ground, props and landmarks stay */
  private liteFrame(dt: number): void {
    const v = this.scene.cameras.main.worldView;
    this.terrain.update(v);
    if (!this.liteOn) {
      this.liteOn = true;
      for (const f of this.fog) f.setVisible(false);
      for (const b of this.beams) b.setVisible(false);
      for (const s of this.shadows) s.img.setVisible(false);
      for (const g of this.heroGlows) g.setVisible(false);
      for (const d of this.dapples) d.img.setVisible(false);
      for (const c of this.high) c.img.setVisible(false);
      if (this.isle) { this.isle.img.destroy(); this.isle.sh.destroy(); this.isle = null; }
      for (const c of this.critters) { c.img.destroy(); c.sh?.destroy(); }
      this.critters = [];
    }
    this.light = 1;
    hud.sky('', 'sun');
    this.tint.setVisible(false);
    this.flashA = 0;
    this.flashR.setVisible(false);
    for (const g of this.glows.values()) g.img.setVisible(false);
    this.landmarks(dt, v, [], 0);
    for (const l of this.lms.values()) { l.beam?.setVisible(false); l.glow?.setVisible(false); }
    this.stepParts(dt, v);
    for (let i = this.texts.length - 1; i >= 0; i--) { this.texts[i].t.destroy(); this.texts.splice(i, 1); }
  }

  private liteOff(): void {
    this.liteOn = false;
    for (const s of this.shadows) s.img.setVisible(true);
    for (const l of this.lms.values()) { l.beam?.setVisible(true); l.glow?.setVisible(true); }
  }

  destroy(): void {
    for (const t of this.texts) t.t.destroy();
    this.texts = [];
  }
}
