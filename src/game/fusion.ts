// 功法拼接自创：每门功法拆成 起手（怎么发出）/ 行气（命中时怎么传开）/ 收势（命中处留下什么）三段。
// 大境界突破时，可以从已有功法里各取一段拼成一门新功法。
//
// 自创功法的 id 编码了三段来源：`fz:<起手功法>.<行气功法>.<收势功法>`，例如 `fz:swordQi.palmThunder.fireLotus`。
// 所以存档、联机快照、升级卡片都只需要传一个字符串，和原有功法一样。
//
// 给其他系统用的接口：
// - skillDef(id)  原有功法和自创功法都能查（名字、标签、描述、stats），代替直接读 SKILLS[id]
// - isFused(id) / parseFused(id)
// - CAST / FLOW / END  每段的数据表；新功法只要在这里登记三段，就能参与拼接

import { SKILLS, type School, type SkillDef, type Stats } from './data';

export type CastKind = 'orbit' | 'shot' | 'palm' | 'sky' | 'lob' | 'aura' | 'nova' | 'rain' | 'drift' | 'trail';
export type FlowKind = 'twin' | 'pierce' | 'bounce' | 'land' | 'split' | 'dot' | 'area' | 'scatter' | 'magnet' | 'fork';
export type EndKind = 'cross' | 'execute' | 'zap' | 'bolt' | 'blast' | 'lotus' | 'quake' | 'pin' | 'shock' | 'mend';

export interface PartDef<K extends string> {
  kind: K;
  /** 用于自动命名：起手 1 字，行气、收势各 2 字 */
  word: string;
  /** 段落短名，显示在拼接界面的按钮上 */
  label: string;
  desc: string;
}

/** 每门原有功法的三段。新功法在这里加一行即可参与拼接。 */
export const CAST: Record<string, PartDef<CastKind>> = {
  flyingSword: { kind: 'orbit', word: '剑', label: '御剑环身', desc: '飞剑绕身旋转，碰到即发动' },
  swordQi: { kind: 'shot', word: '斩', label: '剑气直射', desc: '朝最近的妖怪射出剑气' },
  palmThunder: { kind: 'palm', word: '掌', label: '掌心点射', desc: '瞬间击中身前最近的妖怪' },
  thunderTalisman: { kind: 'sky', word: '符', label: '符引天降', desc: '从天而降，落在随机妖怪头上' },
  samadhiFire: { kind: 'lob', word: '火', label: '抛掷火球', desc: '掷向随机妖怪，落地发动' },
  fireLotus: { kind: 'aura', word: '莲', label: '脚下莲台', desc: '持续灼烧身边妖怪，并不时发动' },
  vajraFist: { kind: 'nova', word: '拳', label: '震地出拳', desc: '妖怪近身时震出冲击波' },
  swordRain: { kind: 'rain', word: '雨', label: '万剑天落', desc: '数柄飞剑从天而降，落进妖群里' },
  thunderOrb: { kind: 'drift', word: '珠', label: '雷珠缓行', desc: '放出一颗缓缓飘向妖怪的雷珠，不时对身边妖怪发动' },
  shadowStep: { kind: 'trail', word: '影', label: '步步留影', desc: '移动时沿路留下残影，片刻后发动' },
};

export const FLOW: Record<string, PartDef<FlowKind>> = {
  flyingSword: { kind: 'twin', word: '回风', label: '回旋再斩', desc: '0.3 秒后同一处再发动一次（七成威力）' },
  swordQi: { kind: 'pierce', word: '贯日', label: '穿透', desc: '命中后剑气贯穿而出，继续穿透身后妖怪' },
  palmThunder: { kind: 'bounce', word: '雷行', label: '弹跳', desc: '在妖怪之间弹跳，每跳一次都触发收势' },
  thunderTalisman: { kind: 'land', word: '天降', label: '蓄势落下', desc: '延迟片刻落下，伤害与收势范围更大' },
  samadhiFire: { kind: 'split', word: '流星', label: '分裂', desc: '命中后迸成三道火星四散' },
  fireLotus: { kind: 'dot', word: '焚心', label: '灼烧', desc: '命中的妖怪持续灼烧 1.5 秒' },
  vajraFist: { kind: 'area', word: '震岳', label: '化为范围', desc: '命中变成一圈范围伤害' },
  swordRain: { kind: 'scatter', word: '飞花', label: '余剑追落', desc: '再落下两柄小剑，落在附近的妖怪身上（五成威力）' },
  thunderOrb: { kind: 'magnet', word: '摄灵', label: '摄引', desc: '把周围的妖怪吸向命中处' },
  shadowStep: { kind: 'fork', word: '分影', label: '分影', desc: '向两侧各分出一道残影，同样发动（五成威力）' },
};

export const END: Record<string, PartDef<EndKind>> = {
  flyingSword: { kind: 'cross', word: '裂空', label: '剑痕', desc: '留下剑痕，随即向四方迸出剑气' },
  swordQi: { kind: 'execute', word: '断魂', label: '斩杀', desc: '残血小怪直接斩杀，其余追加一斩' },
  palmThunder: { kind: 'zap', word: '惊雷', label: '余雷', desc: '雷光跳向附近两只妖怪' },
  thunderTalisman: { kind: 'bolt', word: '引雷', label: '落雷', desc: '引下一道天雷' },
  samadhiFire: { kind: 'blast', word: '爆炎', label: '爆炸', desc: '火焰爆炸，炸飞周围妖怪' },
  fireLotus: { kind: 'lotus', word: '焚莲', label: '留下火莲', desc: '地上开出一朵火莲，灼烧 2 秒' },
  vajraFist: { kind: 'quake', word: '撼山', label: '震退', desc: '冲击波震退周围妖怪' },
  swordRain: { kind: 'pin', word: '钉魂', label: '钉住', desc: '把命中的妖怪钉在原地 0.8 秒' },
  thunderOrb: { kind: 'shock', word: '麻痹', label: '麻痹', desc: '命中处一圈妖怪麻痹 2 秒：变慢，受到伤害 +25%' },
  shadowStep: { kind: 'mend', word: '回元', label: '回元', desc: '每次发动为施法者回复少量气血（每秒有上限）' },
};

export const FUSE_PREFIX = 'fz:';
/** 同时最多持有几门自创功法；满了再拼会替换最早的一门 */
export const MAX_FUSED = 2;
/** 自创之功：拼出来的功法整体伤害加成 */
export const FUSE_DMG = 1;

export interface Fused { cast: string; flow: string; end: string }

export const isFused = (id: string) => id.startsWith(FUSE_PREFIX);
export const canFuseFrom = (id: string) => !!(SKILLS[id] && CAST[id] && FLOW[id] && END[id]);

export function fusedId(f: Fused): string { return `${FUSE_PREFIX}${f.cast}.${f.flow}.${f.end}`; }

export function parseFused(id: string): Fused | null {
  if (!isFused(id)) return null;
  const [cast, flow, end] = id.slice(FUSE_PREFIX.length).split('.');
  if (!CAST[cast] || !FLOW[flow] || !END[end]) return null;
  return { cast, flow, end };
}

/** 至少要用到两门不同的功法，否则就是原功法本身 */
export function validFusion(f: Fused): boolean {
  return canFuseFrom(f.cast) && canFuseFrom(f.flow) && canFuseFrom(f.end) && new Set([f.cast, f.flow, f.end]).size >= 2;
}

export const fusedSources = (f: Fused) => [...new Set([f.cast, f.flow, f.end])];

export function fusedName(f: Fused): string { return FLOW[f.flow].word + END[f.end].word + CAST[f.cast].word; }

export function fusedTags(f: Fused): School[] {
  const out: School[] = [];
  for (const id of fusedSources(f)) for (const t of SKILLS[id].tags) if (!out.includes(t)) out.push(t);
  return out.slice(0, 3);
}

export function fusedDesc(f: Fused): string {
  return `${CAST[f.cast].desc}；${FLOW[f.flow].desc}；${END[f.end].desc}`;
}

/**
 * 自创功法的数值：起手决定伤害、数量、冷却、环绕/光环半径；行气决定穿透 / 弹跳 / 范围；收势决定收势范围。
 * 都按各自来源功法在同一等级时的数值换算，所以三段一起随等级成长。
 */
export function fusedStats(f: Fused, l: number): Stats & { er: number; fr: number } {
  const c = SKILLS[f.cast].stats(l);
  const fl = SKILLS[f.flow].stats(l);
  const en = SKILLS[f.end].stats(l);
  const s: Stats & { er: number; fr: number } = {
    dmg: c.dmg! * FUSE_DMG,
    er: 0, fr: 0,
  };
  if (c.cnt !== undefined) s.cnt = c.cnt;
  if (c.cd !== undefined) s.cd = c.cd;
  if (c.spin !== undefined) s.spin = c.spin;
  if (c.r !== undefined) s.r = c.r;
  if (c.dur !== undefined) s.dur = c.dur;
  if (CAST[f.cast].kind === 'palm') s.cd = c.cd;
  switch (FLOW[f.flow].kind) {
    case 'pierce': s.pierce = fl.pierce ?? 2; break;
    case 'bounce': s.jumps = Math.min(8, fl.jumps ?? 2); break;
    case 'area': s.fr = Math.min(48, (fl.r ?? 30) * 0.5); break;
    case 'magnet': s.fr = Math.min(56, (fl.r ?? 40) * 1.1); break;
    default: break;
  }
  const endR: Record<EndKind, number> = {
    cross: 0, execute: 0, zap: 0,
    bolt: en.r ?? 16,
    blast: (en.r ?? 20) * 0.8,
    lotus: Math.min(40, (en.r ?? 24) * 0.6),
    quake: Math.min(54, (en.r ?? 30) * 0.6),
    pin: 0, mend: 0,
    shock: Math.min(36, (en.r ?? 30) * 0.6),
  };
  s.er = endR[END[f.end].kind];
  return s;
}

const fusedCache = new Map<string, SkillDef>();

/** 原有功法和自创功法的统一入口 */
export function skillDef(id: string): SkillDef {
  const base = SKILLS[id];
  if (base) return base;
  let d = fusedCache.get(id);
  if (d) return d;
  const f = parseFused(id);
  if (!f) return { name: id, tags: [], desc: '', stats: () => ({}) };
  d = { name: fusedName(f), tags: fusedTags(f), desc: fusedDesc(f), stats: (l) => fusedStats(f, l) };
  fusedCache.set(id, d);
  return d;
}

/** 图标：用起手功法的图标 */
export function skillIcon(id: string): string {
  const f = parseFused(id);
  return f ? f.cast : id;
}
