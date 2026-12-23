import { L, SEP } from '../i18n';

// Game content tables. Add new skills, passives, enemies here; the systems read them.

export type School = 'sword' | 'thunder' | 'fire' | 'body' | 'array';

export interface SchoolDef {
  name: string;
  color: string;
  tiers: [string, string, string]; // effects at 2 / 4 / 6 tags
}

export const SCHOOLS: Record<School, SchoolDef> = {
  sword: { name: L('剑修', 'Sword'), color: '#4fd6e0', tiers: [L('飞剑与剑气数量 +1', '+1 flying sword and sword qi'), L('剑类伤害 +25%', 'Sword damage +25%'), L('每 6 秒万剑齐发', 'Myriad Swords volley every 6s')] },
  thunder: { name: L('雷法', 'Thunder'), color: '#b48cff', tiers: [L('雷链弹跳 +2', 'Chain lightning +2 jumps'), L('暴击率 +10%，雷类伤害 +25%', 'Crit rate +10%, thunder damage +25%'), L('暴击时引落天雷', 'Crits call down heavenly lightning')] },
  fire: { name: L('火法', 'Fire'), color: '#ff8a3d', tiers: [L('火类范围 +20%', 'Fire area +20%'), L('火类伤害 +30%', 'Fire damage +30%'), L('被火烧死的妖怪会爆炸', 'Demons burned to death explode')] },
  body: { name: L('体修', 'Body'), color: '#e0b040', tiers: [L('最大生命 +20%，每秒回复 0.5', 'Max HP +20%, regen 0.5/s'), L('受到伤害 -3', 'Damage taken -3'), L('受击时震开周围敌人', 'Getting hit knocks back nearby foes')] },
  array: { name: L('阵符', 'Array'), color: '#6fe0c0', tiers: [L('冷却 -10%', 'Cooldown -10%'), L('拾取范围 +50%，阵法持续 +20%', 'Pickup range +50%, array duration +20%'), L('冷却再 -15%，范围 +15%', 'Cooldown another -15%, area +15%')] },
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
  { id: 'thunderSword', name: L('雷剑', 'Thunder Sword'), need: ['sword', 'thunder'], desc: L('剑类命中有 15% 几率引下落雷', 'Sword hits have a 15% chance to call lightning') },
  { id: 'thunderFire', name: L('雷火', 'Thunderfire'), need: ['thunder', 'fire'], desc: L('火焰爆炸时向周围放出雷链', 'Fire explosions release chain lightning') },
  { id: 'swordBody', name: L('剑体', 'Sword Body'), need: ['sword', 'body'], desc: L('金刚拳的冲击波会向四周甩出剑气', 'Vajra Fist shockwaves fling sword qi all around') },
];

export type StatKey = 'dmg' | 'cnt' | 'pierce' | 'cd' | 'r' | 'jumps' | 'dur';
export const STAT_LABEL: Record<StatKey, string> = { dmg: L('伤害', 'Damage'), cnt: L('数量', 'Count'), pierce: L('穿透', 'Pierce'), cd: L('冷却', 'Cooldown'), r: L('范围', 'Area'), jumps: L('弹跳', 'Jumps'), dur: L('持续', 'Duration') };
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
    name: L('御剑术', 'Flying Sword'), tags: ['sword'], desc: L('飞剑绕身旋转，碰到即伤', 'Flying swords orbit you, cutting whatever they touch'),
    stats: (l) => ({ dmg: 8 + 2.6 * (l - 1), cnt: Math.min(12, 2 + f(l / 2)), r: 26 + Math.min(30, 1.2 * l), spin: 2.6 + Math.min(3, 0.1 * l) }),
  },
  swordQi: {
    name: L('剑气斩', 'Sword Qi Slash'), tags: ['sword'], desc: L('朝最近的妖怪斩出可穿透的剑气', 'Slashes piercing sword qi at the nearest demon'),
    stats: (l) => ({ dmg: 12 + 3.4 * (l - 1), cnt: 1 + f(l / 3), pierce: 2 + f(l / 4), cd: Math.max(0.25, 0.7 * 0.96 ** (l - 1)) }),
  },
  palmThunder: {
    name: L('掌心雷', 'Palm Thunder'), tags: ['thunder'], desc: L('雷链在妖怪之间弹跳', 'Chain lightning leaps between demons'),
    stats: (l) => ({ dmg: 12 + 4.2 * (l - 1), jumps: 2 + f(l / 2), cd: Math.max(0.3, 1.4 * 0.95 ** (l - 1)) }),
  },
  thunderTalisman: {
    name: L('引雷符', 'Thunder Talisman'), tags: ['thunder', 'array'], desc: L('符箓引天雷劈向随机妖怪', 'Talismans call heavenly lightning on random demons'),
    stats: (l) => ({ dmg: 16 + 5 * (l - 1), cnt: 1 + f(l / 3), r: Math.min(40, 14 + 0.8 * l), cd: Math.max(0.4, 1.8 * 0.95 ** (l - 1)) }),
  },
  samadhiFire: {
    name: L('三昧火', 'Samadhi Fire'), tags: ['fire'], desc: L('掷出火球，落地爆炸', 'Hurls fireballs that explode on landing'),
    stats: (l) => ({ dmg: 20 + 6.5 * (l - 1), cnt: 1 + f(l / 4), r: Math.min(60, 20 + 1.6 * (l - 1)), cd: Math.max(0.5, 2.2 * 0.95 ** (l - 1)) }),
  },
  fireLotus: {
    name: L('火莲', 'Fire Lotus'), tags: ['fire', 'array'], desc: L('脚下火莲持续灼烧身边的妖怪', 'A lotus of flame beneath you burns nearby demons'),
    stats: (l) => ({ dmg: 4 + 1.6 * (l - 1), r: Math.min(90, 24 + 2.2 * (l - 1)) }),
  },
  vajraFist: {
    name: L('金刚拳', 'Vajra Fist'), tags: ['body'], desc: L('一拳震出冲击波，击退四周妖怪', 'A punch sends out a shockwave that knocks demons back'),
    stats: (l) => ({ dmg: 14 + 5 * (l - 1), r: Math.min(90, 30 + 2 * (l - 1)), cd: Math.max(0.6, 2 * 0.95 ** (l - 1)) }),
  },
  // 插旗布阵：逻辑在 formation.ts。cnt 是最多同时存在的阵旗数，决定能围多大的圈
  formationFlag: {
    name: L('阵旗', 'Array Flags'), tags: ['array'], desc: L('走过的路上自动插旗，绕一圈回到旧旗旁即成阵：小圈杀阵、中圈困阵、大圈聚灵阵', 'Plants flags along your path; loop back to an old flag to form an array: small loop Killing, medium Binding, large Qi-Gathering'),
    stats: (l) => ({ dmg: 10 + 3.6 * (l - 1), cnt: Math.min(14, 6 + l), dur: Math.min(16, 8 + 0.8 * (l - 1)) }),
  },
  // 新功法：剑雨从天而降；雷珠缓缓飘向妖群；疾影步越走越强。三门都登记了拼接三段（fusion.ts）
  swordRain: {
    name: L('天剑雨', 'Sword Rain'), tags: ['sword', 'array'], desc: L('数柄飞剑从天而降，插进妖群里', 'Swords fall from the sky into the demon horde'),
    stats: (l) => ({ dmg: 10 + 3.2 * (l - 1), cnt: Math.min(10, 3 + f(l / 2)), r: Math.min(18, 10 + 0.5 * l), cd: Math.max(0.6, 1.6 * 0.95 ** (l - 1)) }),
  },
  thunderOrb: {
    name: L('紫霄雷珠', 'Purple Thunder Orb'), tags: ['thunder'], desc: L('放出一颗雷珠缓缓飘向妖怪，不停电击身边的妖怪', 'Releases a thunder orb that drifts toward demons, shocking everything near it'),
    stats: (l) => ({ dmg: 6 + 2.2 * (l - 1), cnt: 1 + f(l / 4), r: Math.min(60, 30 + 1.5 * l), dur: Math.min(6, 3 + 0.2 * l), cd: Math.max(1.5, 3.5 * 0.95 ** (l - 1)) }),
  },
  shadowStep: {
    name: L('疾影步', 'Shadow Step'), tags: ['body'], desc: L('移动时沿路留下残影，片刻后残影炸开；站着不动就不会留影', 'Moving leaves afterimages that soon explode; standing still leaves none'),
    stats: (l) => ({ dmg: 14 + 5 * (l - 1), r: Math.min(50, 22 + 1.2 * l), cd: Math.max(0.25, 0.9 * 0.95 ** (l - 1)) }),
  },
};

export const SKILL_MAX = 8;
export const PASSIVE_MAX = 5;

/** 觉醒：技能满级 + 持有对应心法，可以觉醒成强化版（一次质变，替代无限堆等级） */
export interface AwakenDef { skill: string; passive: string; name: string; desc: string; mod: (s: Stats) => Stats }
export const AWAKEN: AwakenDef[] = [
  { skill: 'flyingSword', passive: 'swordHeart', name: L('天罡剑阵', 'Heavenly Sword Formation'), desc: L('飞剑 +4，伤害 ×2，环绕范围扩大', '+4 flying swords, damage ×2, wider orbit'), mod: (s) => ({ ...s, dmg: s.dmg! * 2, cnt: (s.cnt ?? 2) + 4, r: s.r! * 1.25 }) },
  { skill: 'swordQi', passive: 'splitLight', name: L('剑气纵横', 'Sword Qi Unbound'), desc: L('剑气 +2 道，穿透 +4，伤害 ×2', '+2 sword qi, pierce +4, damage ×2'), mod: (s) => ({ ...s, dmg: s.dmg! * 2, cnt: s.cnt! + 2, pierce: s.pierce! + 4 }) },
  { skill: 'palmThunder', passive: 'thunderRoot', name: L('九霄神雷', 'Ninefold Divine Thunder'), desc: L('雷链多跳 5 次，伤害 ×2.2', 'Chain lightning +5 jumps, damage ×2.2'), mod: (s) => ({ ...s, dmg: s.dmg! * 2.2, jumps: s.jumps! + 5 }) },
  { skill: 'thunderTalisman', passive: 'cycle', name: L('五雷正法', 'Five Thunders Rite'), desc: L('每次多引 2 道天雷，范围 ×1.4，伤害 ×2', '+2 lightning bolts per cast, area ×1.4, damage ×2'), mod: (s) => ({ ...s, dmg: s.dmg! * 2, cnt: s.cnt! + 2, r: s.r! * 1.4 }) },
  { skill: 'samadhiFire', passive: 'fireHeart', name: L('焚天真火', 'Sky-Burning True Fire'), desc: L('火球 +2，爆炸范围 ×1.4，伤害 ×2', '+2 fireballs, blast area ×1.4, damage ×2'), mod: (s) => ({ ...s, dmg: s.dmg! * 2, cnt: s.cnt! + 2, r: s.r! * 1.4 }) },
  { skill: 'fireLotus', passive: 'gatherQi', name: L('业火红莲', 'Karmic Red Lotus'), desc: L('火莲范围 ×1.4，灼烧伤害 ×2.5', 'Lotus area ×1.4, burn damage ×2.5'), mod: (s) => ({ ...s, dmg: s.dmg! * 2.5, r: s.r! * 1.4 }) },
  { skill: 'formationFlag', passive: 'turtle', name: L('周天星斗大阵', 'Grand Star Array'), desc: L('每个阵同时是杀阵、困阵和聚灵阵，持续 ×1.3', 'Every array is Killing, Binding and Qi-Gathering at once, duration ×1.3'), mod: (s) => ({ ...s, dur: s.dur! * 1.3 }) },
  { skill: 'swordRain', passive: 'heavenEye', name: L('万剑天诛', 'Myriad Swords Judgment'), desc: L('每轮多落 4 柄剑，伤害 ×2，落点范围 ×1.3', '+4 swords per volley, damage ×2, spread ×1.3'), mod: (s) => ({ ...s, dmg: s.dmg! * 2, cnt: s.cnt! + 4, r: s.r! * 1.3 }) },
  { skill: 'thunderOrb', passive: 'thunderRoot', name: L('雷祖法身', 'Thunder Ancestor Avatar'), desc: L('雷珠 +1，电击范围和持续 ×1.4，伤害 ×2', '+1 orb, shock area and duration ×1.4, damage ×2'), mod: (s) => ({ ...s, dmg: s.dmg! * 2, cnt: s.cnt! + 1, r: s.r! * 1.4, dur: s.dur! * 1.4 }) },
  { skill: 'shadowStep', passive: 'mirageStep', name: L('千幻分身', 'Thousand Phantoms'), desc: L('残影更密，炸开范围 ×1.4，伤害 ×2.2', 'Denser afterimages, blast area ×1.4, damage ×2.2'), mod: (s) => ({ ...s, dmg: s.dmg! * 2.2, r: s.r! * 1.4, cd: s.cd! * 0.6 }) },
  { skill: 'vajraFist', passive: 'immortalBody', name: L('金刚法相', 'Vajra Dharma Form'), desc: L('冲击波范围 ×1.5，伤害 ×2.2，冷却减半', 'Shockwave area ×1.5, damage ×2.2, cooldown halved'), mod: (s) => ({ ...s, dmg: s.dmg! * 2.2, r: s.r! * 1.5, cd: s.cd! * 0.5 }) },
];
export const awakenOf = (skill: string) => AWAKEN.find((a) => a.skill === skill);

export interface PassiveDef {
  name: string;
  tags: School[];
  desc: (l: number) => string;
}

export const PASSIVES: Record<string, PassiveDef> = {
  swordHeart: { name: L('剑心通明', 'Lucid Sword Heart'), tags: ['sword'], desc: (l) => L(`所有伤害 +${10 * l}%`, `All damage +${10 * l}%`) },
  thunderRoot: { name: L('雷灵根', 'Thunder Spirit Root'), tags: ['thunder'], desc: (l) => L(`暴击率 +${6 * l}%，暴击伤害 +${10 * l}%`, `Crit rate +${6 * l}%, crit damage +${10 * l}%`) },
  fireHeart: { name: L('离火之心', 'Heart of Li Fire'), tags: ['fire'], desc: (l) => L(`攻击范围 +${10 * l}%`, `Attack area +${10 * l}%`) },
  immortalBody: { name: L('不灭体', 'Undying Body'), tags: ['body'], desc: (l) => L(`最大生命 +${25 * l}，每秒回复 ${(0.4 * l).toFixed(1)}`, `Max HP +${25 * l}, regen ${(0.4 * l).toFixed(1)}/s`) },
  windStep: { name: L('风行诀', 'Wind Walker'), tags: ['body'], desc: (l) => L(`移动速度 +${Math.round(100 * Math.min(1, 0.08 * l))}%，闪避恢复快 ${6 * l}%`, `Move speed +${Math.round(100 * Math.min(1, 0.08 * l))}%, dodge recovers ${6 * l}% sooner`) },
  gatherQi: { name: L('聚灵诀', 'Qi Gathering'), tags: ['array'], desc: (l) => L(`拾取范围 +${30 * l}%，灵气获取 +${5 * l}%`, `Pickup range +${30 * l}%, qi gain +${5 * l}%`) },
  cycle: { name: L('周天运转', 'Circulation'), tags: ['array'], desc: (l) => L(`冷却缩短至 ${Math.round(100 * Math.max(0.3, 0.92 ** l))}%`, `Cooldowns reduced to ${Math.round(100 * Math.max(0.3, 0.92 ** l))}%`) },
  bloodRiver: { name: L('血河心法', 'Blood River Art'), tags: ['body'], desc: (l) => L(`斩妖回复 ${(0.4 * l).toFixed(1)} 气血（每秒至多 ${(1.5 * l).toFixed(1)}），斩精英回复 ${8 * l}`, `Kills heal ${(0.4 * l).toFixed(1)} HP (up to ${(1.5 * l).toFixed(1)}/s), elite kills heal ${8 * l}`) },
  gangQi: { name: L('护体罡气', 'Gang Qi Barrier'), tags: ['body'], desc: (l) => L(`${Math.ceil(l / 2)} 层护盾，每层挡下一次伤害，${Math.max(4, 10 - 1.2 * l).toFixed(1)} 秒回充一层`, `${Math.ceil(l / 2)} shield layer(s), each blocks one hit; one recharges every ${Math.max(4, 10 - 1.2 * l).toFixed(1)}s`) },
  turtle: { name: L('龟息功', 'Turtle Breath'), tags: ['array'], desc: (l) => L(`受到伤害 -${Math.min(30, 6 * l)}%，每秒回复 ${(0.3 * l).toFixed(1)}`, `Damage taken -${Math.min(30, 6 * l)}%, regen ${(0.3 * l).toFixed(1)}/s`) },
  splitLight: { name: L('分光化影', 'Split Light'), tags: ['sword'], desc: (l) => L(`投射物数量 +${l}`, `Projectiles +${l}`) },
  heavenEye: { name: L('天眼通', 'Heavenly Eye'), tags: ['thunder'], desc: (l) => L(`对 Boss 与精英伤害 +${12 * l}%，暴击率 +${3 * l}%`, `Damage to bosses and elites +${12 * l}%, crit rate +${3 * l}%`) },
  phoenixBlood: { name: L('涅槃火', 'Nirvana Flame'), tags: ['fire'], desc: (l) => L(`受到致命伤时浴火重生，回复 ${20 + 10 * l}% 气血并炸飞周围妖怪，${150 - 15 * l} 秒一次`, `On a fatal blow, rise from the flames with ${20 + 10 * l}% HP and blast nearby demons away; once every ${150 - 15 * l}s`) },
  mirageStep: { name: L('幻影身', 'Mirage Body'), tags: ['body'], desc: (l) => L(`${8 * l}% 几率闪避伤害，闪避后移速 +30% 一秒`, `${8 * l}% chance to dodge; +30% move speed for 1s after a dodge`) },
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
  /** 后期特殊妖怪的行为：夔牛远处召怪，火狻猊贴身自爆，墨麒麟蓄力冲锋 */
  ai?: 'shaman' | 'gu' | 'rider' | 'eye' | 'xinmo';
}

export const ENEMIES: Record<string, EnemyDef> = {
  wolf: { name: L('狰', 'Zheng'), sprite: 'zheng', hp: 10, spd: 22, dmg: 5, xp: 1, r: 5, color: '#d8503c', from: 0, weight: 10 },
  bee: { name: L('雷隼', 'Thunder Falcon'), sprite: 'falcon', hp: 6, spd: 32, dmg: 5, xp: 1, r: 4, color: '#ffd83a', from: 30, weight: 8, wobble: true },
  ghost: { name: L('剑灵', 'Sword Spirit'), sprite: 'spirit', hp: 9, spd: 28, dmg: 6, xp: 1, r: 4, color: '#58c8e8', from: 70, weight: 7, wobble: true },
  golem: { name: L('石犼', 'Stone Hou'), sprite: 'lion', hp: 42, spd: 14, dmg: 11, xp: 3, r: 6, color: '#8a96a8', from: 110, weight: 4 },
  demon: { name: L('玄甲天兵', 'Heavenly Guard'), sprite: 'guard', hp: 20, spd: 24, dmg: 9, xp: 2, r: 5, color: '#f0c050', from: 150, weight: 5, ranged: true },
  jiangshi: { name: L('白虎', 'White Tiger'), sprite: 'tiger', hp: 18, spd: 18, dmg: 7, xp: 1, r: 5, color: '#c8d2e6', from: 1e9, weight: 0 },
  paper: { name: L('裁云鹤', 'Razor Crane'), sprite: 'crane', hp: 6, spd: 34, dmg: 5, xp: 1, r: 4, color: '#f4f8ff', from: 1e9, weight: 0, wobble: true },
  imp: { name: L('毕方', 'Bifang'), sprite: 'bifang', hp: 12, spd: 30, dmg: 7, xp: 1, r: 4, color: '#4a8ad0', from: 1e9, weight: 0 },
  magma: { name: L('炎甲玄龟', 'Lava Tortoise'), sprite: 'turtle', hp: 60, spd: 13, dmg: 14, xp: 3, r: 7, color: '#f0602a', from: 1e9, weight: 0 },
  shaman: { name: L('夔牛', 'Kui Ox'), sprite: 'kui', hp: 60, spd: 22, dmg: 6, xp: 5, r: 5, color: '#a0d0ff', from: 1e9, weight: 0, ai: 'shaman' },
  gu: { name: L('火狻猊', 'Fire Suanni'), sprite: 'suanni', hp: 10, spd: 46, dmg: 7, xp: 2, r: 4, color: '#e8523a', from: 1e9, weight: 0, ai: 'gu' },
  rider: { name: L('墨麒麟', 'Ink Qilin'), sprite: 'qilin', hp: 80, spd: 20, dmg: 12, xp: 5, r: 7, color: '#30a0b0', from: 1e9, weight: 0, ai: 'rider' },
  xinmo: { name: L('心魔', 'Heart Demon'), sprite: 'hero', hp: 400, spd: 30, dmg: 16, xp: 0, r: 6, color: '#7a4aa0', from: 1e9, weight: 0, ai: 'xinmo' },
  eye: { name: L('阵眼', 'Array Eye'), sprite: 'eye', hp: 1, spd: 0, dmg: 0, xp: 8, r: 6, color: '#d060d0', from: 1e9, weight: 0, ai: 'eye' },
  boss: { name: L('赤月魔尊', 'Crimson Moon Lord'), sprite: 'boss', hp: 1600, spd: 20, dmg: 25, xp: 80, r: 10, color: '#ff2020', from: 1e9, weight: 0 },
};

export const REALMS = L('练气 筑基 金丹 元婴 化神 炼虚 合体 大乘 渡劫', 'Qi Refining|Foundation|Golden Core|Nascent Soul|Spirit Severing|Void Refining|Integration|Mahayana|Tribulation').split(L(' ', '|'));

export function realmName(level: number): string {
  const i = Math.floor(level / 10);
  const layer = (level % 10) + (i === 0 ? 0 : 1);
  if (i < REALMS.length) return L(`${REALMS[i]} ${layer} 层`, `${REALMS[i]} ${layer}`);
  return L(`仙人 第 ${i - REALMS.length + 1} 重天`, `Immortal · Heaven ${i - REALMS.length + 1}`);
}

export function majorRealm(level: number): string {
  const i = Math.floor(level / 10);
  return i < REALMS.length ? REALMS[i] : L(`仙人 第 ${i - REALMS.length + 1} 重天`, `Immortal · Heaven ${i - REALMS.length + 1}`);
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
  { id: 'bloodDemon', name: L('赤月魔尊', 'Crimson Moon Lord'), sprite: 'boss', hp: 1300, spd: 20, dmg: 22, r: 10, color: '#ff2020', resist: { fire: 0.5, thunder: 1.5 }, tip: L('会蓄力冲撞，冲过的地方留下血池', 'Charges up and rams you, leaving pools of blood in its wake') },
  { id: 'fox', name: L('九尾妖狐', 'Nine-Tailed Fox'), sprite: 'fox', hp: 1100, spd: 30, dmg: 18, r: 9, color: '#f0a040', resist: { thunder: 0.5, sword: 1.5 }, tip: L('放出环形狐火弹幕，半血时分出分身', 'Fires rings of foxfire and splits off a clone at half health') },
  { id: 'roc', name: L('雷翼鹏王', 'Thunderwing Roc King'), sprite: 'roc', hp: 1200, spd: 36, dmg: 20, r: 10, color: '#6aa0e0', resist: { thunder: 0.3, fire: 1.5 }, tip: L('召唤落雷，看到地上的红圈快躲开', 'Summons lightning strikes; get out of the red circles') },
  { id: 'stoneGeneral', name: L('玄甲天将', 'Heavenly General'), sprite: 'general', hp: 1700, spd: 16, dmg: 28, r: 10, color: '#9aa0ae', resist: { sword: 0.5, body: 0.7, thunder: 1.5 }, tip: L('重甲只吃两成伤害，砸地之后破甲 4 秒，抓紧输出', 'Heavy armor takes only 20% damage; after a ground slam its armor breaks for 4s, so strike then') },
  { id: 'taotie', name: L('饕餮', 'Taotie'), sprite: 'taotie', hp: 1500, spd: 18, dmg: 24, r: 11, color: '#7a5ab0', resist: { fire: 0.5, array: 1.5 }, tip: L('张口吸人吞灵珠，绝招会吞掉每人一门功法：狠狠打它，就能逼它吐出来', 'Inhales players and qi orbs; its ultimate swallows one technique from each of you. Hit it hard to make it spit it back out') },
  { id: 'zhulong', name: L('烛龙', 'Zhulong, the Torch Dragon'), sprite: 'zhulong', hp: 1250, spd: 32, dmg: 20, r: 10, color: '#ff6a3a', resist: { fire: 0.2, thunder: 0.7, sword: 1.5 }, tip: L('闭眼即入夜，你三秒前走过的路会燃起烛火，别走回头路', 'When it closes its eyes night falls, and the path you walked 3s ago bursts into flame. Never backtrack') },
  { id: 'painter', name: L('画中仙', 'Painted Immortal'), sprite: 'painter', hp: 1150, spd: 26, dmg: 20, r: 9, color: '#2a2a3a', resist: { sword: 0.6, fire: 1.5 }, tip: L('泼墨瞬移，绝招把人画进画卷：只有墨圈里是安全的，圈会越收越小', 'Teleports in splashes of ink; its ultimate paints you into a scroll where only the shrinking ink circle is safe') },
];

export interface AffixDef { name: string; color: string }
export const AFFIXES: Record<string, AffixDef> = {
  shield: { name: L('护盾', 'Shielded'), color: '#8ad8ff' },
  split: { name: L('分裂', 'Splitting'), color: '#7fffa0' },
  berserk: { name: L('狂暴', 'Berserk'), color: '#ff5d73' },
  swift: { name: L('迅捷', 'Swift'), color: '#ffe14a' },
  ward: { name: L('抗性', 'Warded'), color: '#c0a0ff' },
  // 后期词缀：没有对应的精魄，不会掉落
  bomb: { name: L('爆裂', 'Volatile'), color: '#ff8a3d' },
  summon: { name: L('召唤', 'Summoner'), color: '#f0c040' },
  frost: { name: L('寒霜', 'Frost'), color: '#a0e8ff' },
};
/** 5 分钟前只出这几种词缀 */
export const EARLY_AFFIXES = ['shield', 'split', 'berserk', 'swift', 'ward'];

export function resistText(r: Resist): string {
  const res = SCHOOL_ORDER.filter((s) => (r[s] ?? 1) < 1).map((s) => SCHOOLS[s].name);
  const weak = SCHOOL_ORDER.filter((s) => (r[s] ?? 1) > 1).map((s) => SCHOOLS[s].name);
  return [res.length ? L(`抗 ${res.join('、')}`, `Resists ${res.join(SEP)}`) : '', weak.length ? L(`怕 ${weak.join('、')}`, `Weak to ${weak.join(SEP)}`) : ''].filter(Boolean).join(' · ');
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
    id: 'qingyun', name: L('青云山', 'Azure Cloud Mountain'), desc: L('山清水秀，狰与雷隼出没。适合入门。', 'Green hills and clear streams, roamed by horned Zheng and thunder falcons. A good place to start.'), bg: '#9cd08a', tier: 1,
    roster: { wolf: [0, 10], bee: [30, 8], ghost: [70, 7], golem: [110, 4], demon: [150, 5] },
    bosses: ['fox', 'painter', 'stoneGeneral', 'taotie', 'roc', 'bloodDemon', 'zhulong'],
    props: [['pine', 0.06], ['peach', 0.04], ['rock', 0.07], ['bamboo', 0.03], ['lantern', 0.015], ['pond', 0.015], ['pavilion', 0.007], ['flowers', 0.083]],
    cloud: [0xffffff, 0.55], motes: [0xffffff, 0xfff0a0],
  },
  {
    id: 'village', name: L('竹海古寺', 'Bamboo Sea Temple'), desc: L('翠竹连天，古寺荒废，白虎踏雾，裁云鹤漫天。怪更硬，灵石 ×1.3。', 'An abandoned temple in an endless bamboo sea; white tigers stalk the mist beneath flocks of razor cranes. Tougher demons, spirit stones ×1.3.'), bg: '#78a862', tier: 1.45, need: 'qingyun',
    roster: { jiangshi: [0, 10], paper: [20, 9], ghost: [45, 8], wolf: [90, 5], demon: [130, 6], golem: [200, 3] },
    bosses: ['taotie', 'bloodDemon', 'painter', 'fox', 'stoneGeneral', 'zhulong', 'roc'],
    props: [['bigbamboo', 0.17], ['bamboo', 0.06], ['fern', 0.1], ['mossrock', 0.04], ['lantern', 0.02], ['stupa', 0.02], ['stele', 0.015], ['pond', 0.012]],
    cloud: [0xf0f6f0, 0.45], motes: [0xd8ffb0, 0x8ad8ff],
  },
  {
    id: 'volcano', name: L('赤焰火山', 'Crimson Flame Volcano'), desc: L('毕方与玄龟盘踞，熔岩遍地，踩进会掉血。怪最硬，灵石 ×1.6。', 'Home of Bifang and lava tortoises. Lava everywhere, and stepping in it burns. Toughest demons, spirit stones ×1.6.'), bg: '#4a302a', tier: 2.1, need: 'village', hazard: 'lava',
    roster: { imp: [0, 10], bee: [25, 6], magma: [50, 5], ghost: [80, 5], demon: [110, 6], golem: [160, 4] },
    bosses: ['taotie', 'stoneGeneral', 'zhulong', 'bloodDemon', 'fox', 'painter', 'roc'],
    props: [['basalt', 0.09], ['spire', 0.06], ['lava', 0.05], ['bones', 0.06], ['crystal', 0.025]],
    cloud: [0x3a2a2a, 0.35], motes: [0xff8a3a, 0xffd060],
  },
];
export const mapById = (id: string) => MAPS.find((m) => m.id === id) ?? MAPS[0];
