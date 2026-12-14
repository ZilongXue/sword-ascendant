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

import { L } from '../i18n';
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
  flyingSword: { kind: 'orbit', word: L('剑', 'Sword'), label: L('御剑环身', 'Orbiting Swords'), desc: L('飞剑绕身旋转，碰到即发动', 'Flying swords orbit you and trigger on contact') },
  swordQi: { kind: 'shot', word: L('斩', 'Slash'), label: L('剑气直射', 'Sword Qi Shot'), desc: L('朝最近的妖怪射出剑气', 'Fires sword qi at the nearest demon') },
  palmThunder: { kind: 'palm', word: L('掌', 'Palm'), label: L('掌心点射', 'Palm Strike'), desc: L('瞬间击中身前最近的妖怪', 'Instantly hits the nearest demon in front of you') },
  thunderTalisman: { kind: 'sky', word: L('符', 'Talisman'), label: L('符引天降', 'Talisman Drop'), desc: L('从天而降，落在随机妖怪头上', 'Falls from the sky onto a random demon') },
  samadhiFire: { kind: 'lob', word: L('火', 'Fire'), label: L('抛掷火球', 'Lobbed Fireball'), desc: L('掷向随机妖怪，落地发动', 'Thrown at a random demon, triggers on landing') },
  fireLotus: { kind: 'aura', word: L('莲', 'Lotus'), label: L('脚下莲台', 'Lotus Seat'), desc: L('持续灼烧身边妖怪，并不时发动', 'Keeps burning nearby demons and triggers now and then') },
  vajraFist: { kind: 'nova', word: L('拳', 'Fist'), label: L('震地出拳', 'Ground Punch'), desc: L('妖怪近身时震出冲击波', 'Releases a shockwave when demons get close') },
  swordRain: { kind: 'rain', word: L('雨', 'Rain'), label: L('万剑天落', 'Falling Swords'), desc: L('数柄飞剑从天而降，落进妖群里', 'Swords fall from the sky into the horde') },
  thunderOrb: { kind: 'drift', word: L('珠', 'Orb'), label: L('雷珠缓行', 'Drifting Orb'), desc: L('放出一颗缓缓飘向妖怪的雷珠，不时对身边妖怪发动', 'Releases an orb that drifts toward demons, triggering on those near it') },
  shadowStep: { kind: 'trail', word: L('影', 'Shadow'), label: L('步步留影', 'Afterimages'), desc: L('移动时沿路留下残影，片刻后发动', 'Moving leaves afterimages that trigger shortly after') },
};

export const FLOW: Record<string, PartDef<FlowKind>> = {
  flyingSword: { kind: 'twin', word: L('回风', 'Whirlwind'), label: L('回旋再斩', 'Echo Strike'), desc: L('0.3 秒后同一处再发动一次（七成威力）', 'Triggers again at the same spot 0.3s later (70% power)') },
  swordQi: { kind: 'pierce', word: L('贯日', 'Sunpiercing'), label: L('穿透', 'Pierce'), desc: L('命中后剑气贯穿而出，继续穿透身后妖怪', 'Bursts through on hit and keeps piercing the demons behind') },
  palmThunder: { kind: 'bounce', word: L('雷行', 'Leaping'), label: L('弹跳', 'Bounce'), desc: L('在妖怪之间弹跳，每跳一次都触发收势', 'Bounces between demons, triggering the finisher on every jump') },
  thunderTalisman: { kind: 'land', word: L('天降', 'Heavenfall'), label: L('蓄势落下', 'Charged Drop'), desc: L('延迟片刻落下，伤害与收势范围更大', 'Lands after a short delay with more damage and a bigger finisher') },
  samadhiFire: { kind: 'split', word: L('流星', 'Meteor'), label: L('分裂', 'Split'), desc: L('命中后迸成三道火星四散', 'Bursts into three scattering sparks on hit') },
  fireLotus: { kind: 'dot', word: L('焚心', 'Searing'), label: L('灼烧', 'Burn'), desc: L('命中的妖怪持续灼烧 1.5 秒', 'Demons hit burn for 1.5s') },
  vajraFist: { kind: 'area', word: L('震岳', 'Quaking'), label: L('化为范围', 'Area'), desc: L('命中变成一圈范围伤害', 'Hits become an area blast') },
  swordRain: { kind: 'scatter', word: L('飞花', 'Petalfall'), label: L('余剑追落', 'Follow-up Swords'), desc: L('再落下两柄小剑，落在附近的妖怪身上（五成威力）', 'Two small swords fall on nearby demons (50% power)') },
  thunderOrb: { kind: 'magnet', word: L('摄灵', 'Soulpull'), label: L('摄引', 'Pull'), desc: L('把周围的妖怪吸向命中处', 'Pulls nearby demons toward the impact') },
  shadowStep: { kind: 'fork', word: L('分影', 'Forked'), label: L('分影', 'Fork'), desc: L('向两侧各分出一道残影，同样发动（五成威力）', 'Splits off an afterimage to each side that also triggers (50% power)') },
};

export const END: Record<string, PartDef<EndKind>> = {
  flyingSword: { kind: 'cross', word: L('裂空', 'Rifting'), label: L('剑痕', 'Sword Scar'), desc: L('留下剑痕，随即向四方迸出剑气', 'Leaves a sword scar that bursts sword qi in four directions') },
  swordQi: { kind: 'execute', word: L('断魂', 'Severing'), label: L('斩杀', 'Execute'), desc: L('残血小怪直接斩杀，其余追加一斩', 'Executes weakened small demons; others take an extra slash') },
  palmThunder: { kind: 'zap', word: L('惊雷', 'Thunderclap'), label: L('余雷', 'Arc'), desc: L('雷光跳向附近两只妖怪', 'Lightning arcs to two nearby demons') },
  thunderTalisman: { kind: 'bolt', word: L('引雷', 'Stormcalling'), label: L('落雷', 'Lightning Bolt'), desc: L('引下一道天雷', 'Calls down a bolt of heavenly lightning') },
  samadhiFire: { kind: 'blast', word: L('爆炎', 'Blazing'), label: L('爆炸', 'Explosion'), desc: L('火焰爆炸，炸飞周围妖怪', 'A fiery explosion that blasts nearby demons away') },
  fireLotus: { kind: 'lotus', word: L('焚莲', 'Lotusfire'), label: L('留下火莲', 'Fire Lotus'), desc: L('地上开出一朵火莲，灼烧 2 秒', 'A fire lotus blooms on the ground, burning for 2s') },
  vajraFist: { kind: 'quake', word: L('撼山', 'Earthshaking'), label: L('震退', 'Knockback'), desc: L('冲击波震退周围妖怪', 'A shockwave knocks back nearby demons') },
  swordRain: { kind: 'pin', word: L('钉魂', 'Soulpinning'), label: L('钉住', 'Pin'), desc: L('把命中的妖怪钉在原地 0.8 秒', 'Pins demons hit in place for 0.8s') },
  thunderOrb: { kind: 'shock', word: L('麻痹', 'Numbing'), label: L('麻痹', 'Paralyze'), desc: L('命中处一圈妖怪麻痹 2 秒：变慢，受到伤害 +25%', 'Demons around the impact are paralyzed for 2s: slowed and take +25% damage') },
  shadowStep: { kind: 'mend', word: L('回元', 'Renewing'), label: L('回元', 'Restore'), desc: L('每次发动为施法者回复少量气血（每秒有上限）', 'Each trigger heals the caster a little (capped per second)') },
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

export function fusedName(f: Fused): string { return [FLOW[f.flow].word, END[f.end].word, CAST[f.cast].word].join(L('', ' ')); }

export function fusedTags(f: Fused): School[] {
  const out: School[] = [];
  for (const id of fusedSources(f)) for (const t of SKILLS[id].tags) if (!out.includes(t)) out.push(t);
  return out.slice(0, 3);
}

export function fusedDesc(f: Fused): string {
  return [CAST[f.cast].desc, FLOW[f.flow].desc, END[f.end].desc].join(L('；', '. '));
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
