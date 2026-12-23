import Phaser from 'phaser';
import { COOP_SERVER } from './net';

// Player settings that trade looks for speed, plus a small always-on performance monitor:
// frame times split into logic / stage / drawing / rendering, object counts, co-op round-trip
// and snapshot gaps. The monitor feeds the optional on-screen panel, the auto-downgrade
// (fewer effects when the frame rate sags) and a plain-text log the player can copy and send.

export type NumMode = 'all' | 'crit' | 'off';
export interface Settings {
  /** floating damage numbers: all, only crits and your own hp changes, or none */
  nums: NumMode;
  /** 简约模式: no weather, fog, glows, critters, screen shake; far fewer particles */
  lite: boolean;
  /** drop effects on their own when the frame rate stays low */
  auto: boolean;
  shake: boolean;
  /** the on-screen performance panel */
  diag: boolean;
  /** phones: enter fullscreen on any tap, hiding the browser's address bar */
  full: boolean;
  /** 普攻：手动按键，或有妖怪靠近就自动出手 */
  atk: 'manual' | 'auto';
  /** phones: short vibration on dodges, heavy hits and getting hurt */
  vib: boolean;
}

const KEY = 'sa-settings';
const DEFAULTS: Settings = { nums: 'all', lite: false, auto: true, shake: true, diag: false, full: true, atk: 'manual', vib: true };

function load(): Settings {
  let s: Settings = { ...DEFAULTS };
  try { s = { ...s, ...(JSON.parse(localStorage.getItem(KEY) || '{}') as Partial<Settings>) }; } catch { /* storage unavailable */ }
  const q = new URLSearchParams(location.search);
  if (q.has('lite')) s.lite = true;
  if (q.has('diag')) s.diag = true;
  if (!['all', 'crit', 'off'].includes(s.nums)) s.nums = 'all';
  if (s.atk !== 'auto') s.atk = 'manual';
  return s;
}

export const settings: Settings = load();

/** random ids for the performance reports: one per device (kept), one per page load */
const rid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
export const DEVICE_ID = (() => {
  try { let d = localStorage.getItem('sa-dev'); if (!d || !/^[a-z0-9]{6,24}$/.test(d)) { d = rid(); localStorage.setItem('sa-dev', d); } return d; } catch { return rid(); }
})();
const SESSION_ID = rid();
const subs: (() => void)[] = [];
export function onSettings(fn: () => void): void { subs.push(fn); }
export function setSetting<K extends keyof Settings>(k: K, v: Settings[K]): void {
  settings[k] = v;
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* storage unavailable */ }
  if ((k === 'lite' || k === 'auto') && !v) perf.level = 0; // turning either off by hand also clears the auto downgrade
  apply();
  for (const f of subs) f();
}

/** auto-downgrade steps: 0 full effects, 1 trimmed, 2 the same as 简约模式 */
export function fxLevel(): number { return settings.lite ? 2 : perf.level; }
export const isLite = () => fxLevel() >= 2;
/** how many particles a burst keeps */
export const fxScale = () => [1, 0.5, 0.2][fxLevel()];
export const shakeOn = () => settings.shake && fxLevel() < 1;
/** should a damage number be shown here; self: the player's own hp change */
export function showNum(mode: NumMode, big: boolean, self: boolean): boolean {
  return mode === 'all' || (mode === 'crit' && (big || self));
}

function apply(): void {
  document.body.classList.toggle('lite', isLite());
  panel?.classList.toggle('on', settings.diag);
}

// ---------------------------------------------------------------- monitor
interface Second { t: number; fps: number; lo: number; step: number; rnd: number; sim: number; stg: number; drw: number; c: Record<string, number>; rtt: number; gap: number; gapMax: number; kbs: number }
type Counter = () => Record<string, number>;

const RING = 240;
class Monitor {
  level = 0;
  /** frame intervals, step and render time, ms */
  private iv = new Float32Array(RING);
  private st = new Float32Array(RING);
  private rd = new Float32Array(RING);
  private n = 0;
  private seg = { sim: 0, stg: 0, drw: 0 };
  private segAcc = { sim: 0, stg: 0, drw: 0, n: 0 };
  private t0 = 0;
  private r0 = 0;
  private game: Phaser.Game | null = null;
  private counter: Counter = () => ({});
  /** scene state for the report */
  extra: () => Record<string, unknown> = () => ({});
  playing = () => false;
  roleOf: () => string = () => 'solo';
  hist: Second[] = [];
  events: string[] = [];
  /** how many seconds / events were ever recorded, and how many went out in reports */
  private histN = 0;
  private evN = 0;
  private sentHist = 0;
  private sentEv = 0;
  private seq = 0;
  private upT = 0;
  private secT = 0;
  private sec = { frames: 0, iv: 0, step: 0, rnd: 0, worst: 0 };
  private lowWin = 0;
  private winT = 0;
  private winIv = 0;
  private winN = 0;
  private calm = 0;
  /** co-op */
  rtt: number[] = [];
  private gaps: number[] = [];
  private bytes = 0;
  private lastSnap = 0;
  inputRtt = 0;
  /** co-op guest: how far behind the host the jitter buffer plays */
  jitterDelay = 0;
  chunkMs: number[] = [];
  started = performance.now();
  bootMs = 0;
  private gl = '';
  onDowngrade: (lvl: number) => void = () => {};

  attach(game: Phaser.Game): void {
    this.game = game;
    const E = Phaser.Core.Events;
    game.events.on(E.PRE_STEP, () => { this.t0 = performance.now(); });
    game.events.on(E.PRE_RENDER, () => { this.r0 = performance.now(); });
    game.events.on(E.POST_RENDER, () => this.frame(performance.now()));
    game.events.on(E.CONTEXT_LOST, () => this.log('WebGL 上下文丢失'));
    document.addEventListener('visibilitychange', () => { this.calm = 3000; if (document.hidden) { this.log('切到后台'); if (settings.diag) this.upload(true); } });
    apply();
  }

  setCounter(c: Counter): void { this.counter = c; }

  /** GameScene.update reports how long its parts took */
  segments(sim: number, stg: number, drw: number): void {
    this.seg = { sim, stg, drw };
    this.segAcc.sim += sim; this.segAcc.stg += stg; this.segAcc.drw += drw; this.segAcc.n++;
  }

  log(msg: string): void {
    const t = ((performance.now() - this.started) / 1000).toFixed(1);
    this.events.push(`[${t}s] ${msg}`);
    this.evN++;
    if (this.events.length > 60) this.events.shift();
  }

  chunk(ms: number): void {
    this.chunkMs.push(ms);
    if (this.chunkMs.length > 40) this.chunkMs.shift();
    if (ms > 40) this.log(`地块生成 ${ms.toFixed(0)}ms`);
  }

  /** co-op: relay ping round trip */
  pong(ms: number): void {
    this.rtt.push(ms);
    if (this.rtt.length > 30) this.rtt.shift();
  }

  /** co-op guest: a snapshot arrived */
  snap(bytes: number): void {
    const now = performance.now();
    if (this.lastSnap) { this.gaps.push(now - this.lastSnap); if (this.gaps.length > 90) this.gaps.shift(); }
    this.lastSnap = now;
    this.bytes += bytes;
  }

  private frame(now: number): void {
    if (!this.game) return;
    const d = this.game.loop.rawDelta || this.game.loop.delta;
    const step = this.r0 - this.t0, rnd = now - this.r0;
    const i = this.n++ % RING;
    this.iv[i] = d; this.st[i] = step; this.rd[i] = rnd;
    const s = this.sec;
    s.frames++; s.iv += d; s.step += step; s.rnd += rnd; s.worst = Math.max(s.worst, d);
    if (d > 120 && !document.hidden && this.calm <= 0 && this.playing()) this.log(`长帧 ${d.toFixed(0)}ms（逻辑 ${this.seg.sim.toFixed(1)} 场景 ${this.seg.stg.toFixed(1)} 绘制 ${this.seg.drw.toFixed(1)} 渲染 ${rnd.toFixed(1)}）`);
    this.calm -= d;
    this.secT += d;
    if (this.secT >= 1000) { this.secT = 0; this.second(); }
    this.autoTune(d);
    if (settings.diag && this.n % 15 === 0) this.paint();
  }

  private second(): void {
    const s = this.sec, a = this.segAcc, k = Math.max(1, a.n), n = Math.max(1, s.frames);
    const gl = this.gaps.slice(-15);
    this.hist.push({
      t: Math.round((performance.now() - this.started) / 1000), fps: Math.round((1000 * n) / Math.max(1, s.iv)), lo: Math.round(1000 / Math.max(1, s.worst)),
      step: +(s.step / n).toFixed(1), rnd: +(s.rnd / n).toFixed(1), sim: +(a.sim / k).toFixed(1), stg: +(a.stg / k).toFixed(1), drw: +(a.drw / k).toFixed(1),
      c: this.counter(), rtt: Math.round(this.rtt[this.rtt.length - 1] ?? 0),
      gap: gl.length ? Math.round(gl.reduce((x, y) => x + y, 0) / gl.length) : 0, gapMax: gl.length ? Math.round(Math.max(...gl)) : 0, kbs: +(this.bytes / 1024).toFixed(1),
    });
    this.histN++;
    if (this.hist.length > 180) this.hist.shift();
    // 性能诊断 on: send a report to the server every 30 s
    if (settings.diag && ++this.upT >= 30) { this.upT = 0; this.upload(); }
    this.sec = { frames: 0, iv: 0, step: 0, rnd: 0, worst: 0 };
    this.segAcc = { sim: 0, stg: 0, drw: 0, n: 0 };
    this.bytes = 0;
  }

  /** two 4-second windows in a row under ~38 fps while playing: step the effects down */
  private autoTune(d: number): void {
    if (!settings.auto || settings.lite || this.level >= 2 || !this.playing() || document.hidden || this.calm > 0) { this.winT = this.winIv = this.winN = 0; return; }
    this.winT += d; this.winIv += d; this.winN++;
    if (this.winT < 4000) return;
    const avg = this.winIv / this.winN;
    this.winT = this.winIv = this.winN = 0;
    this.lowWin = avg > 26 ? this.lowWin + 1 : 0;
    if (this.lowWin >= 2) {
      this.lowWin = 0;
      this.level++;
      this.calm = 2000;
      this.log(`帧率偏低（平均 ${(1000 / avg).toFixed(0)} FPS），自动降级到 ${this.level}`);
      apply();
      this.onDowngrade(this.level);
    }
  }

  private pct(a: Float32Array, p: number): number {
    const m = Math.min(this.n, RING);
    if (!m) return 0;
    const s = Array.from(a.subarray(0, m)).sort((x, y) => x - y);
    return s[Math.min(m - 1, Math.floor(m * p))];
  }
  private mean(a: Float32Array): number {
    const m = Math.min(this.n, RING);
    let t = 0;
    for (let i = 0; i < m; i++) t += a[i];
    return m ? t / m : 0;
  }

  /** what is most likely holding the frame rate back, in a few words */
  verdict(): string {
    const iv = this.mean(this.iv), st = this.mean(this.st), rd = this.mean(this.rd);
    if (iv < 19) return '流畅';
    const busy = st + rd;
    if (busy > iv * 0.6) return st > rd ? 'CPU：游戏逻辑/特效计算偏重' : 'CPU：提交渲染偏重（同屏物体多）';
    if (Math.abs(iv - 33.3) < 2.5 && this.pct(this.iv, 0.9) < 37) return '浏览器锁 30 帧（省电模式/内置浏览器）';
    return 'GPU 或浏览器合成偏慢（特效叠加、屏幕填充）';
  }

  renderer(): string {
    const g = this.game;
    if (!g) return '?';
    if (g.renderer.type !== Phaser.WEBGL) return 'Canvas（未启用 WebGL）';
    if (!this.gl) {
      try {
        const gl = (g.renderer as Phaser.Renderer.WebGL.WebGLRenderer).gl;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        this.gl = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
      } catch { this.gl = 'WebGL'; }
    }
    return 'WebGL · ' + this.gl;
  }

  private paint(): void {
    if (!panel) return;
    const iv = this.mean(this.iv), lo = this.pct(this.iv, 0.95);
    const c = this.counter();
    const sg = this.seg;
    const rows = [
      `FPS ${(1000 / Math.max(1, iv)).toFixed(0)}  低 ${(1000 / Math.max(1, lo)).toFixed(0)}  帧 ${iv.toFixed(1)}ms`,
      `逻辑 ${sg.sim.toFixed(1)} 场景 ${sg.stg.toFixed(1)} 绘制 ${sg.drw.toFixed(1)} 渲染 ${this.mean(this.rd).toFixed(1)}`,
      Object.entries(c).map(([k, v]) => `${k}${v}`).join(' '),
      `特效 ${['全开', '降级', '简约'][fxLevel()]} · ${this.verdict()} · 编号 ${DEVICE_ID}`,
    ];
    const role = this.roleOf();
    if (role !== 'solo') {
      const g = this.gaps.slice(-30), avg = g.length ? g.reduce((a, b) => a + b, 0) / g.length : 0;
      const sd = g.length ? Math.sqrt(g.reduce((a, b) => a + (b - avg) ** 2, 0) / g.length) : 0;
      rows.push(`联机 ${role === 'host' ? '房主' : '队友'} RTT ${Math.round(this.rtt[this.rtt.length - 1] ?? 0)}ms` +
        (role === 'guest' ? ` 操作 ${Math.round(this.inputRtt)}ms 快照 ${avg.toFixed(0)}±${sd.toFixed(0)}ms 缓冲 ${Math.round(this.jitterDelay)}ms` : ''));
    }
    panel.textContent = rows.join('\n');
  }

  /** a compact report for the server: device, settings, frame stats and the seconds since the last one */
  private payload(): Record<string, unknown> {
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { effectiveType?: string; rtt?: number; downlink?: number } };
    const navT = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const g = this.game;
    const fresh = Math.min(this.histN - this.sentHist, this.hist.length, 60);
    const rows = this.hist.slice(this.hist.length - fresh);
    const evs = this.events.slice(-Math.min(this.evN - this.sentEv, this.events.length, 30));
    const avg = (k: 'fps' | 'step' | 'rnd') => (rows.length ? +(rows.reduce((a, r) => a + r[k], 0) / rows.length).toFixed(1) : 0);
    const sorted = (a: number[]) => [...a].sort((x, y) => x - y);
    const q = (a: number[], p: number) => (a.length ? Math.round(a[Math.min(a.length - 1, Math.floor(a.length * p))]) : null);
    const rtt = sorted(this.rtt), gaps = sorted(this.gaps);
    this.sentHist = this.histN;
    this.sentEv = this.evN;
    return {
      v: 1, dev: DEVICE_ID, sid: SESSION_ID, seq: ++this.seq, t: Math.round((performance.now() - this.started) / 1000),
      ua: navigator.userAgent.slice(0, 300), gpu: this.renderer().slice(0, 200),
      scr: [screen.width, screen.height, devicePixelRatio], cv: [g?.canvas.width, g?.canvas.height], cores: navigator.hardwareConcurrency ?? null, mem: nav.deviceMemory ?? null,
      net: nav.connection ? [nav.connection.effectiveType, nav.connection.rtt, nav.connection.downlink] : null,
      load: this.seq === 1 && navT ? [Math.round(navT.responseStart), Math.round(navT.domContentLoadedEventEnd), Math.round(navT.loadEventEnd), Math.round(this.bootMs)] : null,
      set: settings, lvl: this.level, verdict: this.verdict(),
      fps: avg('fps'), step: avg('step'), rnd: avg('rnd'),
      role: this.roleOf(), rtt: [q(rtt, 0.5), q(rtt, 0.9), q(rtt, 1)], gap: [q(gaps, 0.5), q(gaps, 0.9), q(gaps, 1)], inRtt: Math.round(this.inputRtt), buf: Math.round(this.jitterDelay),
      chunk: this.chunkMs.slice(-10).map((x) => Math.round(x)), ex: this.extra(),
      ck: Object.keys(rows[rows.length - 1]?.c ?? {}),
      rows: rows.map((h) => [h.t, h.fps, h.lo, h.sim, h.stg, h.drw, h.rnd, ...Object.values(h.c), h.rtt, h.gap, h.gapMax, h.kbs]),
      ev: evs,
    };
  }

  /** send a report now; beacon: the page is going away */
  upload(beacon = false): void {
    if (this.histN === this.sentHist && this.seq) return;
    let body: string;
    try { body = JSON.stringify(this.payload()); } catch { return; }
    if (body.length > 20000) return;
    const url = COOP_SERVER.replace(/^ws/, 'http') + '/telemetry';
    try {
      if (beacon && navigator.sendBeacon) navigator.sendBeacon(url, body);
      else void fetch(url, { method: 'POST', body, keepalive: true, headers: { 'content-type': 'text/plain' } }).catch(() => {});
    } catch { /* offline */ }
  }

  /** the text a player copies and sends back */
  report(): string {
    const extra = this.extra();
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { effectiveType?: string; rtt?: number; downlink?: number } };
    const navT = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const res = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    const g = this.game;
    const rtt = [...this.rtt].sort((a, b) => a - b);
    const gaps = [...this.gaps].sort((a, b) => a - b);
    const q = (a: number[], p: number) => (a.length ? Math.round(a[Math.min(a.length - 1, Math.floor(a.length * p))]) : '-');
    const lines = [
      '== Sword Ascendant 性能日志 ==',
      `诊断编号 ${DEVICE_ID} / ${SESSION_ID}`,
      `时间 ${new Date().toISOString()}  版本 ${document.querySelector('script[type=module]')?.getAttribute('src') ?? ''}`,
      `UA ${navigator.userAgent}`,
      `屏幕 ${screen.width}x${screen.height} DPR ${devicePixelRatio} 画布 ${g?.canvas.width}x${g?.canvas.height} 核心 ${navigator.hardwareConcurrency ?? '?'} 内存 ${nav.deviceMemory ?? '?'}GB`,
      `渲染 ${this.renderer()}`,
      `网络 ${nav.connection ? `${nav.connection.effectiveType} rtt≈${nav.connection.rtt}ms ${nav.connection.downlink}Mbps` : '未知'}`,
      navT ? `加载 首字节 ${Math.round(navT.responseStart)}ms DOM ${Math.round(navT.domContentLoadedEventEnd)}ms 完成 ${Math.round(navT.loadEventEnd)}ms 进游戏 ${Math.round(this.bootMs)}ms 资源 ${res.length} 个 ${Math.round(res.reduce((a, r) => a + (r.transferSize || 0), 0) / 1024)}KB${navigator.serviceWorker?.controller ? '（离线缓存）' : ''}` : '',
      `设置 ${JSON.stringify(settings)} 自动降级 ${this.level}`,
      `帧 平均 ${this.mean(this.iv).toFixed(1)}ms p50 ${this.pct(this.iv, 0.5).toFixed(1)} p95 ${this.pct(this.iv, 0.95).toFixed(1)} 逻辑+场景+绘制 ${this.mean(this.st).toFixed(1)} 渲染 ${this.mean(this.rd).toFixed(1)}`,
      `判断 ${this.verdict()}`,
      `地块生成 ms ${this.chunkMs.map((x) => x.toFixed(0)).join(',') || '-'}`,
      `联机 ${this.roleOf()} RTT p50 ${q(rtt, 0.5)} p90 ${q(rtt, 0.9)} max ${q(rtt, 1)}ms 操作回显 ${Math.round(this.inputRtt)}ms 快照间隔 p50 ${q(gaps, 0.5)} p90 ${q(gaps, 0.9)} max ${q(gaps, 1)}ms`,
      `场景 ${JSON.stringify(extra)}`,
      '-- 事件 --',
      ...this.events,
      `-- 每秒 (t fps 最低 逻辑 场景 绘制 渲染 | ${Object.keys(this.hist[this.hist.length - 1]?.c ?? {}).join(' ')} | rtt 快照 最大 KB/s) --`,
      ...this.hist.slice(-120).map((h) => `${h.t} ${h.fps} ${h.lo} ${h.sim} ${h.stg} ${h.drw} ${h.rnd} | ${Object.values(h.c).join(' ')} | ${h.rtt} ${h.gap} ${h.gapMax} ${h.kbs}`),
    ];
    return lines.filter(Boolean).join('\n');
  }
}

export const perf = new Monitor();

let panel: HTMLElement | null = null;
export function mountPanel(): void {
  panel = document.getElementById('perf');
  apply();
}
