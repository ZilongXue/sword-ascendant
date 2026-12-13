// Game content tables. Add new skills, passives, enemies here; the systems read them.

export type School = 'sword' | 'thunder' | 'fire' | 'body' | 'array';

export interface SchoolDef {
  name: string;
  color: string;
  tiers: [string, string, string]; // effects at 2 / 4 / 6 tags
}

export const SCHOOLS: Record<School, SchoolDef> = {
  sword: { name: '剑修', color: '#4fd6e0', tiers: ['飞剑与剑气数量 +1', '剑类伤害 +25%', '每 6 秒万剑齐发'] },
  thunder: { name: '雷法', color: '#b48cff', tiers: ['雷链弹跳 +2', '暴击率 +10%，雷类伤害 +25%', '暴击时引落天雷'] },
  fire: { name: '火法', color: '#ff8a3d', tiers: ['火类范围 +20%', '火类伤害 +30%', '被火烧死的妖怪会爆炸'] },
  body: { name: '体修', color: '#e0b040', tiers: ['最大生命 +20%，每秒回复 0.5', '受到伤害 -3', '受击时震开周围敌人'] },
  array: { name: '阵符', color: '#6fe0c0', tiers: ['冷却 -10%', '拾取范围 +50%，阵法持续 +20%', '冷却再 -15%，范围 +15%'] },
};

export const SCHOOL_ORDER: School[] = ['sword', 'thunder', 'fire', 'body', 'array'];
export const TIER_AT = [2, 4, 6];

export interface DualDef {
  id: string;
  name: string;
  need: [School, School];
  desc: string;
}

// 双修: both schools at tier 1 (2 tags each)
export const DUALS: DualDef[] = [
  { id: 'thunderSword', name: '雷剑', need: ['sword', 'thunder'], desc: '剑类命中有 15% 几率引下落雷' },
  { id: 'thunderFire', name: '雷火', need: ['thunder', 'fire'], desc: '火焰爆炸时向周围放出雷链' },
  { id: 'swordBody', name: '剑体', need: ['sword', 'body'], desc: '金刚拳的冲击波会向四周甩出剑气' },
];

export type StatKey = 'dmg' | 'cnt' | 'pierce' | 'cd' | 'r' | 'jumps' | 'dur';
export const STAT_LABEL: Record<StatKey, string> = { dmg: '伤害', cnt: '数量', pierce: '穿透', cd: '冷却', r: '范围', jumps: '弹跳', dur: '持续' };
export type Stats = Partial<Record<StatKey, number>> & { spin?: number };

export interface SkillDef {
  name: string;
  tags: School[];
  desc: string;
  stats: (l: number) => Stats;
}

const f = Math.floor;
export const SKILLS: Record<string, SkillDef> = {
  flyingSword: {
    name: '御剑术', tags: ['sword'], desc: '飞剑绕身旋转，碰到即伤',
    stats: (l) => ({ dmg: 8 + 2.6 * (l - 1), cnt: Math.min(12, 2 + f(l / 2)), r: 26 + Math.min(30, 1.2 * l), spin: 2.6 + Math.min(3, 0.1 * l) }),
  },
  swordQi: {
    name: '剑气斩', tags: ['sword'], desc: '朝最近的妖怪斩出可穿透的剑气',
    stats: (l) => ({ dmg: 12 + 3.4 * (l - 1), cnt: 1 + f(l / 3), pierce: 2 + f(l / 4), cd: Math.max(0.25, 0.7 * 0.96 ** (l - 1)) }),
  },
  palmThunder: {
    name: '掌心雷', tags: ['thunder'], desc: '雷链在妖怪之间弹跳',
    stats: (l) => ({ dmg: 12 + 4.2 * (l - 1), jumps: 2 + f(l / 2), cd: Math.max(0.3, 1.4 * 0.95 ** (l - 1)) }),
  },
  thunderTalisman: {
    name: '引雷符', tags: ['thunder', 'array'], desc: '符箓引天雷劈向随机妖怪',
    stats: (l) => ({ dmg: 16 + 5 * (l - 1), cnt: 1 + f(l / 3), r: Math.min(40, 14 + 0.8 * l), cd: Math.max(0.4, 1.8 * 0.95 ** (l - 1)) }),
  },
  samadhiFire: {
    name: '三昧火', tags: ['fire'], desc: '掷出火球，落地爆炸',
    stats: (l) => ({ dmg: 20 + 6.5 * (l - 1), cnt: 1 + f(l / 4), r: Math.min(60, 20 + 1.6 * (l - 1)), cd: Math.max(0.5, 2.2 * 0.95 ** (l - 1)) }),
  },
  fireLotus: {
    name: '火莲', tags: ['fire', 'array'], desc: '脚下火莲持续灼烧身边的妖怪',
    stats: (l) => ({ dmg: 4 + 1.6 * (l - 1), r: Math.min(90, 24 + 2.2 * (l - 1)) }),
  },
  vajraFist: {
    name: '金刚拳', tags: ['body'], desc: '一拳震出冲击波，击退四周妖怪',
    stats: (l) => ({ dmg: 14 + 5 * (l - 1), r: Math.min(90, 30 + 2 * (l - 1)), cd: Math.max(0.6, 2 * 0.95 ** (l - 1)) }),
  },
  // 插旗布阵：逻辑在 formation.ts。cnt 是最多同时存在的阵旗数，决定能围多大的圈
  formationFlag: {
    name: '阵旗', tags: ['array'], desc: '走过的路上自动插旗，绕一圈回到旧旗旁即成阵：小圈杀阵、中圈困阵、大圈聚灵阵',
    stats: (l) => ({ dmg: 10 + 3.6 * (l - 1), cnt: Math.min(14, 6 + l), dur: Math.min(16, 8 + 0.8 * (l - 1)) }),
  },
  // 新功法：剑雨从天而降；雷珠缓缓飘向妖群；疾影步越走越强。三门都登记了拼接三段（fusion.ts）
  swordRain: {
    name: '天剑雨', tags: ['sword', 'array'], desc: '数柄飞剑从天而降，插进妖群里',
    stats: (l) => ({ dmg: 10 + 3.2 * (l - 1), cnt: Math.min(10, 3 + f(l / 2)), r: Math.min(18, 10 + 0.5 * l), cd: Math.max(0.6, 1.6 * 0.95 ** (l - 1)) }),
  },
  thunderOrb: {
    name: '紫霄雷珠', tags: ['thunder'], desc: '放出一颗雷珠缓缓飘向妖怪，不停电击身边的妖怪',
    stats: (l) => ({ dmg: 6 + 2.2 * (l - 1), cnt: 1 + f(l / 4), r: Math.min(60, 30 + 1.5 * l), dur: Math.min(6, 3 + 0.2 * l), cd: Math.max(1.5, 3.5 * 0.95 ** (l - 1)) }),
  },
  shadowStep: {
    name: '疾影步', tags: ['body'], desc: '移动时沿路留下残影，片刻后残影炸开；站着不动就不会留影',
    stats: (l) => ({ dmg: 14 + 5 * (l - 1), r: Math.min(50, 22 + 1.2 * l), cd: Math.max(0.25, 0.9 * 0.95 ** (l - 1)) }),
  },
};

export const SKILL_MAX = 8;
export const PASSIVE_MAX = 5;

/** 觉醒：技能满级 + 持有对应心法，可以觉醒成强化版（一次质变，替代无限堆等级） */
export interface AwakenDef { skill: string; passive: string; name: string; desc: string; mod: (s: Stats) => Stats }
export const AWAKEN: AwakenDef[] = [
  { skill: 'flyingSword', passive: 'swordHeart', name: '天罡剑阵', desc: '飞剑 +4，伤害 ×2，环绕范围扩大', mod: (s) => ({ ...s, dmg: s.dmg! * 2, cnt: (s.cnt ?? 2) + 4, r: s.r! * 1.25 }) },
  { skill: 'swordQi', passive: 'splitLight', name: '剑气纵横', desc: '剑气 +2 道，穿透 +4，伤害 ×2', mod: (s) => ({ ...s, dmg: s.dmg! * 2, cnt: s.cnt! + 2, pierce: s.pierce! + 4 }) },
  { skill: 'palmThunder', passive: 'thunderRoot', name: '九霄神雷', desc: '雷链多跳 5 次，伤害 ×2.2', mod: (s) => ({ ...s, dmg: s.dmg! * 2.2, jumps: s.jumps! + 5 }) },
  { skill: 'thunderTalisman', passive: 'cycle', name: '五雷正法', desc: '每次多引 2 道天雷，范围 ×1.4，伤害 ×2', mod: (s) => ({ ...s, dmg: s.dmg! * 2, cnt: s.cnt! + 2, r: s.r! * 1.4 }) },
  { skill: 'samadhiFire', passive: 'fireHeart', name: '焚天真火', desc: '火球 +2，爆炸范围 ×1.4，伤害 ×2', mod: (s) => ({ ...s, dmg: s.dmg! * 2, cnt: s.cnt! + 2, r: s.r! * 1.4 }) },
  { skill: 'fireLotus', passive: 'gatherQi', name: '业火红莲', desc: '火莲范围 ×1.4，灼烧伤害 ×2.5', mod: (s) => ({ ...s, dmg: s.dmg! * 2.5, r: s.r! * 1.4 }) },
  { skill: 'formationFlag', passive: 'turtle', name: '周天星斗大阵', desc: '每个阵同时是杀阵、困阵和聚灵阵，持续 ×1.3', mod: (s) => ({ ...s, dur: s.dur! * 1.3 }) },
  { skill: 'swordRain', passive: 'heavenEye', name: '万剑天诛', desc: '每轮多落 4 柄剑，伤害 ×2，落点范围 ×1.3', mod: (s) => ({ ...s, dmg: s.dmg! * 2, cnt: s.cnt! + 4, r: s.r! * 1.3 }) },
  { skill: 'thunderOrb', passive: 'thunderRoot', name: '雷祖法身', desc: '雷珠 +1，电击范围和持续 ×1.4，伤害 ×2', mod: (s) => ({ ...s, dmg: s.dmg! * 2, cnt: s.cnt! + 1, r: s.r! * 1.4, dur: s.dur! * 1.4 }) },
  { skill: 'shadowStep', passive: 'mirageStep', name: '千幻分身', desc: '残影更密，炸开范围 ×1.4，伤害 ×2.2', mod: (s) => ({ ...s, dmg: s.dmg! * 2.2, r: s.r! * 1.4, cd: s.cd! * 0.6 }) },
  { skill: 'vajraFist', passive: 'immortalBody', name: '金刚法相', desc: '冲击波范围 ×1.5，伤害 ×2.2，冷却减半', mod: (s) => ({ ...s, dmg: s.dmg! * 2.2, r: s.r! * 1.5, cd: s.cd! * 0.5 }) },
];
export const awakenOf = (skill: string) => AWAKEN.find((a) => a.skill === skill);

export interface PassiveDef {
  name: string;
  tags: School[];
  desc: (l: number) => string;
}

export const PASSIVES: Record<string, PassiveDef> = {
  swordHeart: { name: '剑心通明', tags: ['sword'], desc: (l) => `所有伤害 +${10 * l}%` },
  thunderRoot: { name: '雷灵根', tags: ['thunder'], desc: (l) => `暴击率 +${6 * l}%，暴击伤害 +${10 * l}%` },
  fireHeart: { name: '离火之心', tags: ['fire'], desc: (l) => `攻击范围 +${10 * l}%` },
  immortalBody: { name: '不灭体', tags: ['body'], desc: (l) => `最大生命 +${25 * l}，每秒回复 ${(0.4 * l).toFixed(1)}` },
  windStep: { name: '风行诀', tags: ['body'], desc: (l) => `移动速度 +${Math.round(100 * Math.min(1, 0.08 * l))}%` },
  gatherQi: { name: '聚灵诀', tags: ['array'], desc: (l) => `拾取范围 +${30 * l}%，灵气获取 +${5 * l}%` },
  cycle: { name: '周天运转', tags: ['array'], desc: (l) => `冷却缩短至 ${Math.round(100 * Math.max(0.3, 0.92 ** l))}%` },
  bloodRiver: { name: '血河心法', tags: ['body'], desc: (l) => `斩妖回复 ${(0.4 * l).toFixed(1)} 气血（每秒至多 ${(1.5 * l).toFixed(1)}），斩精英回复 ${8 * l}` },
  gangQi: { name: '护体罡气', tags: ['body'], desc: (l) => `${Math.ceil(l / 2)} 层护盾，每层挡下一次伤害，${Math.max(4, 10 - 1.2 * l).toFixed(1)} 秒回充一层` },
  turtle: { name: '龟息功', tags: ['array'], desc: (l) => `受到伤害 -${Math.min(30, 6 * l)}%，每秒回复 ${(0.3 * l).toFixed(1)}` },
  splitLight: { name: '分光化影', tags: ['sword'], desc: (l) => `投射物数量 +${l}` },
  heavenEye: { name: '天眼通', tags: ['thunder'], desc: (l) => `对 Boss 与精英伤害 +${12 * l}%，暴击率 +${3 * l}%` },
  phoenixBlood: { name: '涅槃火', tags: ['fire'], desc: (l) => `受到致命伤时浴火重生，回复 ${20 + 10 * l}% 气血并炸飞周围妖怪，${150 - 15 * l} 秒一次` },
  mirageStep: { name: '幻影身', tags: ['body'], desc: (l) => `${8 * l}% 几率闪避伤害，闪避后移速 +30% 一秒` },
};

export interface EnemyDef {
  name: string;
  sprite: string;
  hp: number;
  spd: number;
  dmg: number;
  xp: number;
  r: number;
  color: string;
  from: number; // seconds into the run when it starts appearing
  weight: number;
  wobble?: boolean;
  ranged?: boolean;
  /** 后期特殊妖怪的行为：符师远处召怪，血蛊贴身自爆，铁骑蓄力冲锋 */
  ai?: 'shaman' | 'gu' | 'rider' | 'eye';
}

export const ENEMIES: Record<string, EnemyDef> = {
  wolf: { name: '小妖狼', sprite: 'wolf', hp: 10, spd: 22, dmg: 5, xp: 1, r: 5, color: '#a4a2b8', from: 0, weight: 10 },
  bee: { name: '毒蜂', sprite: 'bee', hp: 6, spd: 32, dmg: 5, xp: 1, r: 4, color: '#f0c040', from: 30, weight: 8, wobble: true },
  ghost: { name: '鬼火', sprite: 'ghost', hp: 9, spd: 28, dmg: 6, xp: 1, r: 4, color: '#3fa0ff', from: 70, weight: 7, wobble: true },
  golem: { name: '石傀儡', sprite: 'golem', hp: 42, spd: 14, dmg: 11, xp: 3, r: 6, color: '#8a8076', from: 110, weight: 4 },
  demon: { name: '魔修弟子', sprite: 'demon', hp: 20, spd: 24, dmg: 9, xp: 2, r: 5, color: '#8a4ac0', from: 150, weight: 5, ranged: true },
  jiangshi: { name: '僵尸', sprite: 'jiangshi', hp: 18, spd: 18, dmg: 7, xp: 1, r: 5, color: '#5a48a0', from: 1e9, weight: 0 },
  paper: { name: '纸人', sprite: 'paper', hp: 6, spd: 34, dmg: 5, xp: 1, r: 4, color: '#f4f0e6', from: 1e9, weight: 0, wobble: true },
  imp: { name: '火鬼', sprite: 'imp', hp: 12, spd: 30, dmg: 7, xp: 1, r: 4, color: '#e04a20', from: 1e9, weight: 0 },
  magma: { name: '熔岩兽', sprite: 'magma', hp: 60, spd: 13, dmg: 14, xp: 3, r: 7, color: '#ff6a2a', from: 1e9, weight: 0 },
  shaman: { name: '符师', sprite: 'shaman', hp: 60, spd: 22, dmg: 6, xp: 5, r: 5, color: '#f0c040', from: 1e9, weight: 0, ai: 'shaman' },
  gu: { name: '血蛊', sprite: 'gu', hp: 10, spd: 46, dmg: 7, xp: 2, r: 4, color: '#e02040', from: 1e9, weight: 0, ai: 'gu' },
  rider: { name: '铁骑', sprite: 'rider', hp: 80, spd: 20, dmg: 12, xp: 5, r: 7, color: '#7a8296', from: 1e9, weight: 0, ai: 'rider' },
  eye: { name: '阵眼', sprite: 'eye', hp: 1, spd: 0, dmg: 0, xp: 8, r: 6, color: '#d060d0', from: 1e9, weight: 0, ai: 'eye' },
  boss: { name: '血魔老祖', sprite: 'boss', hp: 1600, spd: 20, dmg: 25, xp: 80, r: 10, color: '#ff2020', from: 1e9, weight: 0 },
};

export const REALMS = ['练气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫'];

export function realmName(level: number): string {
  const i = Math.floor(level / 10);
  const layer = (level % 10) + (i === 0 ? 0 : 1);
  if (i < REALMS.length) return `${REALMS[i]} ${layer} 层`;
  return `仙人 第 ${i - REALMS.length + 1} 重天`;
}

export function majorRealm(level: number): string {
  const i = Math.floor(level / 10);
  return i < REALMS.length ? REALMS[i] : `仙人 第 ${i - REALMS.length + 1} 重天`;
}

export type Resist = Partial<Record<School, number>>;

export interface BossDef {
  id: 'bloodDemon' | 'fox' | 'roc' | 'stoneGeneral' | 'taotie' | 'zhulong' | 'painter';
  name: string;
  sprite: string;
  hp: number;
  spd: number;
  dmg: number;
  r: number;
  color: string;
  resist: Resist;
  tip: string;
}

// One every 3 minutes, in this order, then repeating stronger.
export const BOSSES: BossDef[] = [
  { id: 'bloodDemon', name: '血魔老祖', sprite: 'boss', hp: 1300, spd: 20, dmg: 22, r: 10, color: '#ff2020', resist: { fire: 0.5, thunder: 1.5 }, tip: '会蓄力冲撞，冲过的地方留下血池' },
  { id: 'fox', name: '九尾妖狐', sprite: 'fox', hp: 1100, spd: 30, dmg: 18, r: 9, color: '#f0a040', resist: { thunder: 0.5, sword: 1.5 }, tip: '放出环形狐火弹幕，半血时分出分身' },
  { id: 'roc', name: '雷翼鹏王', sprite: 'roc', hp: 1200, spd: 36, dmg: 20, r: 10, color: '#6aa0e0', resist: { thunder: 0.3, fire: 1.5 }, tip: '召唤落雷，看到地上的红圈快躲开' },
  { id: 'stoneGeneral', name: '石魔将', sprite: 'general', hp: 1700, spd: 16, dmg: 28, r: 10, color: '#9aa0ae', resist: { sword: 0.5, body: 0.7, thunder: 1.5 }, tip: '重甲只吃两成伤害，砸地之后破甲 4 秒，抓紧输出' },
  { id: 'taotie', name: '饕餮', sprite: 'taotie', hp: 1500, spd: 18, dmg: 24, r: 11, color: '#7a5ab0', resist: { fire: 0.5, array: 1.5 }, tip: '张口吸人吞灵珠，绝招会吞掉每人一门功法：狠狠打它，就能逼它吐出来' },
  { id: 'zhulong', name: '烛龙', sprite: 'zhulong', hp: 1250, spd: 32, dmg: 20, r: 10, color: '#ff6a3a', resist: { fire: 0.2, thunder: 0.7, sword: 1.5 }, tip: '闭眼即入夜，你三秒前走过的路会燃起烛火，别走回头路' },
  { id: 'painter', name: '画中仙', sprite: 'painter', hp: 1150, spd: 26, dmg: 20, r: 9, color: '#2a2a3a', resist: { sword: 0.6, fire: 1.5 }, tip: '泼墨瞬移，绝招把人画进画卷：只有墨圈里是安全的，圈会越收越小' },
];

export interface AffixDef { name: string; color: string }
export const AFFIXES: Record<string, AffixDef> = {
  shield: { name: '护盾', color: '#8ad8ff' },
  split: { name: '分裂', color: '#7fffa0' },
  berserk: { name: '狂暴', color: '#ff5d73' },
  swift: { name: '迅捷', color: '#ffe14a' },
  ward: { name: '抗性', color: '#c0a0ff' },
  // 后期词缀：没有对应的精魄，不会掉落
  bomb: { name: '爆裂', color: '#ff8a3d' },
  summon: { name: '召唤', color: '#f0c040' },
  frost: { name: '寒霜', color: '#a0e8ff' },
};
/** 5 分钟前只出这几种词缀 */
export const EARLY_AFFIXES = ['shield', 'split', 'berserk', 'swift', 'ward'];

export function resistText(r: Resist): string {
  const res = SCHOOL_ORDER.filter((s) => (r[s] ?? 1) < 1).map((s) => SCHOOLS[s].name);
  const weak = SCHOOL_ORDER.filter((s) => (r[s] ?? 1) > 1).map((s) => SCHOOLS[s].name);
  return [res.length ? `抗 ${res.join('、')}` : '', weak.length ? `怕 ${weak.join('、')}` : ''].filter(Boolean).join(' · ');
}

// ---------- 地图 ----------
export interface MapDef {
  id: string; name: string; desc: string; bg: string; tier: number;
  /** 本图出怪：key -> [出现时间, 权重] */
  roster: Record<string, [number, number]>;
  /** Boss 出场顺序，第 3 个是镇守（通关 Boss） */
  bosses: string[];
  props: [string, number][];
  need?: string;
  cloud: [number, number];
  motes: number[];
  hazard?: string;
}
export const MAPS: MapDef[] = [
  {
    id: 'qingyun', name: '青云山', desc: '山清水秀，妖狼毒蜂出没。适合入门。', bg: '#9cd08a', tier: 1,
    roster: { wolf: [0, 10], bee: [30, 8], ghost: [70, 7], golem: [110, 4], demon: [150, 5] },
    bosses: ['fox', 'painter', 'stoneGeneral', 'taotie', 'roc', 'bloodDemon', 'zhulong'],
    props: [['pine', 0.06], ['peach', 0.04], ['rock', 0.07], ['bamboo', 0.03], ['lantern', 0.015], ['pond', 0.015], ['pavilion', 0.007], ['flowers', 0.083]],
    cloud: [0xffffff, 0.55], motes: [0xffffff, 0xfff0a0],
  },
  {
    id: 'village', name: '竹海古寺', desc: '翠竹连天，古寺荒废，僵尸纸人藏在雾里。怪更硬，灵石 ×1.3。', bg: '#78a862', tier: 1.45, need: 'qingyun',
    roster: { jiangshi: [0, 10], paper: [20, 9], ghost: [45, 8], wolf: [90, 5], demon: [130, 6], golem: [200, 3] },
    bosses: ['taotie', 'bloodDemon', 'painter', 'fox', 'stoneGeneral', 'zhulong', 'roc'],
    props: [['bigbamboo', 0.17], ['bamboo', 0.06], ['fern', 0.1], ['mossrock', 0.04], ['lantern', 0.02], ['stupa', 0.02], ['stele', 0.015], ['pond', 0.012]],
    cloud: [0xf0f6f0, 0.45], motes: [0xd8ffb0, 0x8ad8ff],
  },
  {
    id: 'volcano', name: '赤焰火山', desc: '熔岩遍地，踩进岩浆会掉血。怪最硬，灵石 ×1.6。', bg: '#4a302a', tier: 2.1, need: 'village', hazard: 'lava',
    roster: { imp: [0, 10], bee: [25, 6], magma: [50, 5], ghost: [80, 5], demon: [110, 6], golem: [160, 4] },
    bosses: ['taotie', 'stoneGeneral', 'zhulong', 'bloodDemon', 'fox', 'painter', 'roc'],
    props: [['basalt', 0.09], ['spire', 0.06], ['lava', 0.05], ['bones', 0.06], ['crystal', 0.025]],
    cloud: [0x3a2a2a, 0.35], motes: [0xff8a3a, 0xffd060],
  },
];
export const mapById = (id: string) => MAPS.find((m) => m.id === id) ?? MAPS[0];
