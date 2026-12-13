// 原创背景音乐：WebAudio 实时合成，不用任何音频文件。
// 旋律用简谱写（1 2 3 5 6 为五声音阶，' 高八度，, 低八度，- 延长，. 休止），每格一个八分音符。
import { audioCtx, isMuted, noiseBuffer } from './sfx';

type Lead = 'pluck' | 'flute' | 'square';
interface Track {
  bpm: number;
  key: number; // 简谱 1 的 MIDI 音高
  lead: Lead;
  leadVol: number;
  melody: string; // 小节用 | 分隔，每小节 8 格
  roots: number[]; // 每小节低音根音（相对 key 的半音）
  bass: string; // 8 格：r 根音，o 高八度，f 五度，. 空
  arp?: number[]; // 古筝分解和弦（相对根音的半音），每格一个
  drums: string; // 8 格：K 大鼓 s 小鼓 h 镲 w 木鱼
  drone?: boolean;
}

const TRACKS: Record<string, Track> = {
  // 青云山：明亮、悠扬，古筝 + 笛
  qingyun: {
    bpm: 92, key: 74, lead: 'flute', leadVol: 0.05,
    melody:
      "3 5 6 1' 6 - 5 3 | 2 3 5 - 3 2 1 - | 3 5 6 1' 2' - 1' 6 | 5 6 3 5 2 - - - |" +
      "6 1' 6 5 3 - 5 6 | 1' - 6 5 3 2 3 - | 2 3 5 6 5 3 2 1 | 6, 1 2 3 1 - - -",
    roots: [0, -3, 5, 7, -3, 5, 2, 0],
    bass: 'r...f...',
    arp: [0, 7, 12, 16, 19, 16, 12, 7],
    drums: '....w...',
  },
  // 荒村鬼市：阴冷、稀疏，羽调式
  village: {
    bpm: 72, key: 72, lead: 'pluck', leadVol: 0.06,
    melody:
      "6, - 1 - 2 3 - . | 2 - 1 6, - - . . | 3 - 5 6 5 3 2 - | 1 2 1 6, - - . . |" +
      "6 - 5 3 - 2 3 - | 5 3 2 1 2 - . . | 6, 1 2 3 2 1 6, - | 6, - - - . . . .",
    roots: [-3, -3, -7, -5, -3, -7, -5, -3],
    bass: 'r.......',
    drums: 'w.....h.',
    drone: true,
  },
  // 赤焰火山：急促、有力，大鼓推进
  volcano: {
    bpm: 118, key: 74, lead: 'pluck', leadVol: 0.055,
    melody:
      "6 - 1' 6 5 - 3 5 | 6 - - 5 3 2 3 - | 2 3 5 6 1' - 6 5 | 6 - 5 - 3 - - - |" +
      "1' 2' 1' 6 5 6 1' 2' | 3' - 2' 1' 6 - 5 - | 3 5 6 1' 6 5 3 2 | 3 - - - 6, - - -",
    roots: [-3, -3, -5, -3, 0, -5, -7, -3],
    bass: 'rrorrfro',
    drums: 'K.s.K.sK',
  },
  // Boss 战：紧张、激烈
  boss: {
    bpm: 148, key: 67, lead: 'square', leadVol: 0.035,
    melody:
      "6 6 3' 6 2' 6 1' 7 | 6 - 3 - 5 6 - - | 6 6 3' 6 2' 6 1' 2' | 3' - 2' 1' 7 5 6 - |" +
      "1' 1' 7 6 5 - 3 5 | 6 - 7 1' 2' - 3' - | 6' - 5' 3' 2' 1' 7 6 | 3 - 5 - 6 - - -",
    roots: [-3, -3, -7, -5, -7, -5, -3, -3],
    bass: 'rorororo',
    drums: 'KhsKKhsh',
  },
};

const DEG: Record<string, number> = { '1': 0, '2': 2, '3': 4, '4': 5, '5': 7, '6': 9, '7': 11 };
type Note = { midi: number; len: number } | null;
const parsed = new Map<string, Note[]>();
function parse(melody: string): Note[] {
  const toks = melody.replace(/\|/g, ' ').trim().split(/\s+/);
  const out: Note[] = [];
  for (const t of toks) {
    if (t === '-') {
      for (let i = out.length - 1; i >= 0; i--) if (out[i]) { out[i]!.len++; break; }
      out.push(null);
    } else if (t === '.') out.push(null);
    else {
      const oct = (t.match(/'/g)?.length ?? 0) - (t.match(/,/g)?.length ?? 0);
      out.push({ midi: DEG[t[0]] + 12 * oct, len: 1 });
    }
  }
  return out;
}
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

interface Player { tr: Track; notes: Note[]; bus: GainNode; step: number; next: number }
let cur: Player | null = null;
let curName: string | null = null;
let timer = 0;
let duck = 1;

function env(g: GainNode, t: number, vol: number, a: number, dur: number): void {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}

function osc(ac: AudioContext, bus: AudioNode, type: OscillatorType, f: number, t: number, vol: number, a: number, dur: number, vib = 0): void {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (vib) {
    const l = ac.createOscillator(), lg = ac.createGain();
    l.frequency.value = 5.2;
    lg.gain.setValueAtTime(0, t);
    lg.gain.linearRampToValueAtTime(f * vib, t + Math.min(0.3, dur * 0.5));
    l.connect(lg).connect(o.frequency);
    l.start(t); l.stop(t + dur + 0.05);
  }
  env(g, t, vol, a, dur);
  o.connect(g).connect(bus);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function hit(ac: AudioContext, bus: AudioNode, kind: string, t: number): void {
  if (kind === 'K') {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    env(g, t, 0.32, 0.005, 0.22);
    o.connect(g).connect(bus);
    o.start(t); o.stop(t + 0.25);
    return;
  }
  if (kind === 'w') { osc(ac, bus, 'sine', 880, t, 0.06, 0.002, 0.07); return; }
  const nb = noiseBuffer();
  if (!nb) return;
  const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = nb;
  fl.type = kind === 'h' ? 'highpass' : 'bandpass';
  fl.frequency.value = kind === 'h' ? 7000 : 1800;
  const d = kind === 'h' ? 0.04 : 0.1;
  env(g, t, kind === 'h' ? 0.025 : 0.07, 0.002, d);
  s.connect(fl).connect(g).connect(bus);
  s.start(t, Math.random() * 0.5, d + 0.02);
}

function schedule(): void {
  const ac = audioCtx();
  if (!ac || !cur) return;
  const target = isMuted() ? 0.0001 : 0.55 * duck;
  cur.bus.gain.setTargetAtTime(target, ac.currentTime, 0.15);
  const p = cur, tr = p.tr, sd = 60 / tr.bpm / 2;
  if (p.next < ac.currentTime) p.next = ac.currentTime + 0.05;
  while (p.next < ac.currentTime + 0.3) {
    const t = p.next, i = p.step, bar = Math.floor(i / 8) % tr.roots.length, s8 = i % 8;
    const n = p.notes[i % p.notes.length];
    if (n) {
      const f = hz(tr.key + n.midi), dur = n.len * sd;
      if (tr.lead === 'pluck') { osc(ac, p.bus, 'triangle', f, t, tr.leadVol, 0.004, Math.max(0.5, dur)); osc(ac, p.bus, 'sine', f * 2, t, tr.leadVol * 0.3, 0.003, 0.25); }
      else if (tr.lead === 'flute') osc(ac, p.bus, 'sine', f, t, tr.leadVol, 0.05, dur * 0.95, 0.012);
      else osc(ac, p.bus, 'square', f, t, tr.leadVol, 0.01, dur * 0.9, 0.006);
    }
    const root = tr.key - 24 + tr.roots[bar];
    const b = tr.bass[s8];
    if (b !== '.') {
      const m = b === 'o' ? root + 12 : b === 'f' ? root + 7 : root;
      osc(ac, p.bus, 'triangle', hz(m - 12), t, 0.12, 0.005, sd * (tr.bpm > 130 ? 0.9 : 1.8));
    }
    if (tr.arp) osc(ac, p.bus, 'triangle', hz(root + 12 + tr.arp[s8]), t, 0.022, 0.003, 0.45);
    if (tr.drone && s8 === 0) {
      osc(ac, p.bus, 'sine', hz(root - 12 + 12), t, 0.05, 0.6, sd * 8);
      osc(ac, p.bus, 'sine', hz(root + 7), t, 0.02, 0.8, sd * 8, 0.004);
    }
    const d = tr.drums[s8];
    if (d !== '.') hit(ac, p.bus, d, t);
    p.step++;
    p.next += sd;
  }
}

/** 切换曲目（null 停止），旧曲淡出 */
export function playMusic(name: string | null): void {
  if (name === curName) return;
  const ac = audioCtx();
  curName = name;
  if (cur && ac) {
    const old = cur.bus;
    old.gain.cancelScheduledValues(ac.currentTime);
    old.gain.setTargetAtTime(0.0001, ac.currentTime, 0.25);
    setTimeout(() => old.disconnect(), 2000);
  }
  cur = null;
  if (!name || !ac || !TRACKS[name]) return;
  const tr = TRACKS[name];
  if (!parsed.has(name)) parsed.set(name, parse(tr.melody));
  const bus = ac.createGain();
  bus.gain.value = 0.0001;
  bus.connect(ac.destination);
  cur = { tr, notes: parsed.get(name)!, bus, step: 0, next: ac.currentTime + 0.1 };
  if (!timer) timer = window.setInterval(schedule, 80);
  schedule();
}

/** 暂停/菜单时把音乐压低 */
export function duckMusic(on: boolean): void {
  duck = on ? 0.35 : 1;
}

document.addEventListener('visibilitychange', () => {
  const ac = audioCtx();
  if (!ac) return;
  if (document.hidden) void ac.suspend();
  else void ac.resume();
});
