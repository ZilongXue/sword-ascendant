// 瓶颈渡劫与道果：到大境界（金丹起每 10 级）时经验卡在瓶颈，出现照着你主修流派出招的心魔；
// 斩了心魔才能突破，突破时三选一一枚道果。道果改的是打法，不是单纯加数值。
// 这里只放数据和纯函数，触发点都在 GameScene 的「瓶颈与道果」一节。

import { L } from '../i18n';

export interface DaoguoDef { id: string; name: string; icon: string; desc: string; hint: string }

export const DAOGUO: DaoguoDef[] = [
  { id: 'jianyi', name: L('剑意溢出', 'Overflowing Sword Intent'), icon: 'splitLight', desc: L('暴击时从命中处向两侧迸出穿透剑气', 'Crits burst two piercing sword waves from the target'), hint: L('暴击流', 'Crit builds') },
  { id: 'leiyin', name: L('雷引九霄', 'Ninefold Thunder Call'), icon: 'thunderRoot', desc: L('每斩 40 只妖怪，向场上最硬的敌人劈下一道重雷', 'Every 40 kills, a heavy bolt strikes the toughest enemy on screen'), hint: L('专打精英和 Boss', 'Hunts elites and bosses') },
  { id: 'beishui', name: L('背水', 'Last Stand'), icon: 'bloodRiver', desc: L('气血低于 40% 时，伤害 ×1.5，移速 +20%', 'Below 40% HP: damage ×1.5, move speed +20%'), hint: L('残血搏命', 'Live dangerously') },
  { id: 'shayi', name: L('杀意', 'Killing Frenzy'), icon: 'swordHeart', desc: L('连斩够快时进入杀意 5 秒：所有功法冷却速度翻倍', 'Kill fast enough to enter a 5 s frenzy: all skills cool down twice as fast'), hint: L('越杀越快', 'Snowball the horde') },
  { id: 'budong', name: L('不动明王', 'Immovable King'), icon: 'immortalBody', desc: L('站着不动时受到伤害 -40%，每秒震开身边的妖怪', 'While standing still: take 40% less damage and shove nearby demons away every second'), hint: L('站桩、打坐', 'For standing and meditating') },
  { id: 'fanzhen', name: L('反震', 'Recoil'), icon: 'gangQi', desc: L('护盾或闪避挡下伤害时，向四周放出一圈 12 道剑气', 'When a shield or dodge stops a hit, release a ring of 12 sword waves'), hint: L('配护体罡气、幻影身', 'Pairs with shields and dodge') },
  { id: 'yinyao', name: L('引妖爆', 'Demon Detonation'), icon: 'fireHeart', desc: L('妖怪死时 15% 几率爆开，炸伤周围的妖怪（按其最大气血算）', 'Slain demons have a 15% chance to explode, hurting those around them by their own max HP'), hint: L('怪越硬越好用', 'Better as demons get tougher') },
];
export const daoguoById = (id: string) => DAOGUO.find((d) => d.id === id);

/** 第几级是瓶颈：20、30、40…… */
export const isGate = (level: number) => level >= 20 && level % 10 === 0;

/** 心魔的血量：全队这么多秒的输出（再加一点底子）；拖过 at 秒后心魔渐弱，每多 per 秒受到伤害再 +100%，不会卡住升级太久 */
export const XINMO_SEC = 4;
export const XINMO_WEAK = { at: 30, per: 10, gone: 90 };

/** 心魔按你伤害占比最高的流派出招 */
export type XinmoStyle = 'sword' | 'thunder' | 'fire' | 'body' | 'array';
export const XINMO_STYLE_NAME: Record<XinmoStyle, string> = {
  sword: L('剑气扇射', 'sword fans'),
  thunder: L('落雷', 'lightning'),
  fire: L('火球轰炸', 'fire bombs'),
  body: L('冲撞', 'charges'),
  array: L('困阵', 'binding arrays'),
};

/** 杀意：连斩计数每秒衰减这么多，攒到 need 就触发 */
export const SHAYI = { decay: 18, need: 50, dur: 5 };
export const LEIYIN_EVERY = 40;
