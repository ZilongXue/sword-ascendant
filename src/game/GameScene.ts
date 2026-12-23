import Phaser from 'phaser';
import { SPRITES, size } from './art';
import { snap, view } from './view';
import { drawAuras, drawCharge, drawFx, drawHazards, drawLotus } from './effects';
import { LightMap } from './light';
import { KY, UNDER, Vfx } from './vfx';
import {
  AFFIXES, BOSSES, DUALS, ENEMIES, MAPS, mapById, type MapDef, resistText, type BossDef, type Resist, PASSIVES, SCHOOLS, SCHOOL_ORDER, SKILLS, STAT_LABEL, TIER_AT,
  majorRealm, realmName, awakenOf, SKILL_MAX, PASSIVE_MAX, EARLY_AFFIXES, type EnemyDef, type School, type StatKey, type Stats,
} from './data';
import { L, SEP } from '../i18n';
import { hud, type BuildItem, type CardOption, type FuseOffer } from '../ui/hud';
import { lobby } from '../ui/lobby';
import { sfx, type Sfx } from './sfx';
import { duckMusic, playMusic } from './music';
import { loadMeta, lv, saveMeta, settle, type Meta } from './meta';
import { onKey, readInput, readAttack, clearInput } from './input';
import { Combat, DODGE, artOf, inFan, newCombat, type AtkInput, type CombatCtx, type CombatState } from './combat';
import { getLink, setLink, type Link } from './net';
import { decodeSnap, SnapWriter, type Rec } from './snap';
import { Stage } from './stage';
import { fxLevel, fxScale, isLite, onSettings, perf, setSetting, settings, shakeOn, showNum, type NumMode } from './perf';
import {
  SeizeSystem, applySeize, applySouls, describeSeize, seizeActions, soulMight, soulSpeed, MOVES, SOULS, SOUL_DROP, SKIP_STONES,
  type MoveId, type SeizeAction, type SeizeCtx, type SeizeOffer, type SeizeSlot,
} from './seize';
import { drawFormations, FLAG_SKILL, Formations, type FormHero } from './formation';
import {
  KARMA, BEASTS, BELL_STUN, HERO_TINT, NOVA_HEAL, PATH_COLOR, addKarma, beastLabel, beastMove, karmaLabel, karmaMods, karmaSummary, newKarma, pathSkillOf,
  skillAllowed, stoneMul, thunderMul, type KarmaState, type Path,
} from './karma';
import { drawAura, heroRing } from './aura';
import { BODY, HERO_FOOT, HERO_LIFT } from './heroes';
import { karmaHud, resetKarmaHud } from '../ui/karmaHud';
import { drawMed, medHit, medRow, medStand, newMed, sitting, tickMed, MED, type MedState } from './meditate';
import {
  CONTACT_CD, HEAVY_HIT, WAVE_NAME, affixCount, contactInv, dmgMul, eliteGap, healMul, pickWave, shieldCdMul, specialCount, specialGap, squadSize, SPECIAL_FROM, type Wave,
} from './pressure';
import {
  EYE_EVERY, EYE_HEAL, EYE_HP, EYE_N, EYE_TIME, FRENZY_AT, MECH_NAME, MECH_TIP, NOHEAL_R, SAFE_R, TIANFA_DMG, TIANFA_EVERY, TIANFA_WARN,
  frenzyCount, frenzyGap, mechCount, pickMechs, type Mech,
} from './bossmech';
import { ARENA, RUSH_BOSSES, RUSH_FIRST, RUSH_HP, Trial, TRIAL_NAME, floorStones, fmtClock, milestone, trialLevel, type TrialCtx, type TrialMode, type TrialSave } from './trial';
import { CAST, END, FLOW, MAX_FUSED, canFuseFrom, fusedId, fusedName, fusedSources, isFused, parseFused, skillDef, skillIcon, validFusion, type Fused } from './fusion';

const TAU = Math.PI * 2;
const R = Math.random;
const MAX_ENEMIES = 420;
import { LUNHUI, MIGHT_SOFT, ROMAN, ZT_STEP, heroById, lh, lunhuiFirstBonus, lunhuiOpen, lunhuiStoneMul } from './endgame';

import { DAO, daoStep } from './director';
import { DAOGUO, LEIYIN_EVERY, SHAYI, XINMO_SEC, XINMO_WEAK, XINMO_STYLE_NAME, daoguoById, isGate, type XinmoStyle } from './daoguo';
const MAX_SKILLS = 6;
const MAX_PASSIVES = 6;
const BEST_KEY = 'sword-ascendant-best';
const RUN_KEY = 'sword-ascendant-run-v1';
// co-op: enemy health and spawn rate with two players
const COOP_HP = 1.7;
const COOP_SPAWN = 1.4;
const REVIVE_TIME = 3;
/** 主角基础移速（世界单位 / 秒） */
const SPEED = 84;
const SNAP_MS = 66;

interface RunSave {
  t: number; kills: number; ult: number; ultUses: number; rerolls: number; insight: number; eliteT: number; bossT: number; bosses: number;
  revives?: number; bossKills?: number; med?: [number, number]; map?: string; cleared?: boolean; jie?: number; curse?: number; karma?: KarmaState; seed?: number; lh?: number; dao?: number; gate?: number; dg?: string[];
  hp: number; level: number; xp: number; skills: [string, number, number?][]; passives: [string, number][];
  seized?: [string, number][]; souls?: [string, number][];
  /** 试炼（登仙塔 / 斩仙台）进行到哪 */
  trial?: TrialSave;
}

type Img = Phaser.GameObjects.Image;
const HIST_KEY = 'sword-ascendant-history';
const FLAT = new Set(['pond', 'flowers', 'lava', 'weeds', 'bones', 'fern']);
type Tiers = Record<School, number>;
type Opt = { kind: 'skill' | 'passive' | 'insight' | 'awaken' | 'heal' | 'stone' | 'curse' | 'seize' | 'daoguo'; id: string };

interface HeroStats {
  might: number; crit: number; critM: number; area: number; spd: number; mag: number; xpMul: number; cd: number; multi: number; armor: number; regen: number;
  dr: number; shieldMax: number; shieldCd: number; steal: number;
  fireArea: number; school: Record<School, number>;
  /** 天眼通：对 Boss 与精英的伤害倍率；幻影身闪避率；涅槃火等级 */
  eliteM: number; dodge: number; rebirth: number;
}

/** One player. Everything a build changes lives here, so two players can level different schools. */
interface Hero {
  idx: number; remote: boolean; meta: Meta;
  x: number; y: number; hp: number; mhp: number; inv: number; face: number; dx: number; dy: number; anim: number;
  img: Img; shadow: Img;
  skills: SkillRt[]; passives: Map<string, number>; S: HeroStats; counts: Record<School, number>; tier: Tiers; duals: Set<string>;
  insight: number; ult: number; ultUses: number; rerolls: number; revives: number; swordStormT: number; lavaT: number;
  pending: number; opts: Opt[] | null; down: boolean; reviveT: number;
  /** 功法拼接：大境界突破攒下的自创机会 */
  fuse: number; fuseOpen: boolean;
  inp: { x: number; y: number }; seq: number; vw: number; vh: number;
  /** 手动操作：普攻输入与连击、闪避的状态 */
  act: AtkInput; cb: CombatState;
  shieldN: number; shieldT: number; stealT: number; stealAcc: number;
  /** 寒霜光环的减速（每帧重算）；上次受伤顿帧的时间 */
  slow: number; hurtFx: number;
  /** 站在禁疗领域里：不回血、护盾不回充 */
  noHeal: boolean;
  /** 打坐顿悟 */
  med: MedState;
  dmgSchool: Record<string, number>; dmgTotal: number; win: number[]; winCur: number; peakDps: number;
  /** 夺取神通: seized boss moves, seized elite affixes, offers waiting to be shown */
  seized: SeizeSlot[]; souls: Map<string, number>; seizeQ: SeizeOffer[];
  karma: KarmaState;
  /** 最近 3 秒走过的位置（烛龙入夜时这里会燃起烛火）；涅槃火冷却；连杀热度 */
  trail: number[][]; trailT: number; rebirthT: number; heat: number;
  /** 道果：已得的、待选的次数，以及剑意冷却、雷引计数、杀意计数与剩余时间、不动明王震击计时 */
  dg: Set<string>; dgQ: number; jyT: number; lyN: number; syN: number; syT: number; bdT: number;
}

/** heavy: 闪避反击，伤害数字放大显示 */
interface Src { by: Hero; tags: School[]; x: number; y: number; kb?: number; noProc?: boolean; heavy?: boolean }

interface Enemy {
  /** animation frames of its sprite; how far a boss's picture sits above its position */
  frames: number; lift: number;
  def: EnemyDef; img: Img; x: number; y: number; hp: number; mhp: number; spd: number; dmg: number; xp: number;
  r: number; hh: number; kx: number; ky: number; flash: number; tinted: boolean; dead: boolean; elite: boolean; boss: boolean;
  ph: number; an: number; orbitCd: number; st: number; stT: number; cdx: number; cdy: number; scale: number; shadow: Img;
  resist: Resist; affixes: string[]; shield: number; label?: Phaser.GameObjects.Text; bossDef?: BossDef; atkT: number;
  armorT: number; age: number; enraged: boolean; cloned: boolean; berserk: boolean; poolT: number; guardian?: boolean; phased?: boolean; invulnT?: number; guards?: Enemy[]; sigT?: number; tide?: boolean; treasure?: boolean; tgt?: Hero;
  /** crowd control from seized moves: seconds left and speed multiplier */
  cc?: number; ccK?: number;
  /** 因果业力：灵兽的放生进度、正道追兵、被金钟定住的剩余秒数 */
  beast?: number; hunter?: boolean; stun?: number; life?: number;
  /** 饕餮腹中的功法，和吞下之后挨的伤害；麻痹（受伤 +25%）剩余秒数 */
  belly?: { h: Hero; w: SkillRt }[]; bellyDmg?: number; gulp?: number; vuln?: number;
  /** 挨了普攻：顿住并压扁的剩余时间 */
  punch?: number;
  /** 贴身伤害冷却；血蛊引信；召唤词缀计时；寒霜光环 */
  hitT?: number; fuse?: Hazard; sumT?: number; frost?: Hazard;
  /** 后期 Boss 机制：带了哪些，各自的计时；场上的阵眼；禁疗领域 */
  mech?: Mech[]; tfT?: number; eyeT?: number; eyeLeft?: number; eyes?: Enemy[]; frT?: number; noheal?: Hazard;
}
export interface Hazard {
  kind: 'strike' | 'pool' | 'slam' | 'beam' | 'zone' | 'ember' | 'ink' | 'scroll' | 'frost' | 'safe' | 'doom' | 'noheal'; x: number; y: number; r: number; delay: number; life: number; dmg: number; tick: number;
  follow?: Enemy; d0?: number; ang?: number; len?: number;
  /** 画中仙的墨笔：落下后沿线留墨；江山入画：只伤它圈住的那个人 */
  ink?: boolean; who?: Hero;
}
// 新种类只能往后加：联机快照按下标传
const HZ = ['strike', 'pool', 'slam', 'beam', 'zone', 'ember', 'ink', 'scroll', 'frost', 'safe', 'doom', 'noheal'] as const;
const LINGER = new Set<Hazard['kind']>(['pool', 'ember', 'ink']);
const SCROLL_LIFE = 7;
interface GameEvent { kind: 'thunder' | 'tide' | 'array' | 'rat'; t: number; dur: number; tick: number; hits: number; prog: number; zone?: Hazard; rat?: Enemy; done?: boolean }
interface Bullet { img: Img; x: number; y: number; vx: number; vy: number; life: number; dmg: number; tex: string }
interface Proj {
  kind: 'qi' | 'fire' | 'fz' | 'rain'; img: Img; x: number; y: number; vx: number; vy: number; life: number; dmg: number;
  pierce: number; hit: Set<Enemy>; tags: School[]; tx: number; ty: number; r: number; noProc?: boolean; by: Hero; onHit?: (e: Enemy) => void;
  /** 自创功法投射物：属于哪门功法；lob 表示飞到目标点才发动 */
  rt?: SkillRt; lob?: boolean;
  /** 剑雨：威力倍率；noFlow 表示余剑，落地只发动收势，不再分出余剑 */
  mul?: number; noFlow?: boolean;
}
interface Gem { img: Img; x: number; y: number; v: number; pull: boolean; sp: number; dead?: boolean }
interface Item { kind: 'chest' | 'pill' | 'orb' | 'soul'; img: Img; x: number; y: number; big: boolean; dead?: boolean; aff?: string }
interface Part { img: Img; x: number; y: number; vx: number; vy: number; life: number; ml: number }
interface Num { t: Phaser.GameObjects.BitmapText; x: number; y: number; life: number }
export interface Fx { kind: 'ring' | 'boom' | 'bolt' | 'strike' | 'flashRing' | 'beam' | 'vortex' | 'ink' | 'pillar' | 'slash' | 'hit'; x: number; y: number; r: number; life: number; ml: number; color: number; pts?: number[][] }
interface SkillRt {
  id: string; l: number; cd: number; a: number; orbs: Img[]; tick: number; evo?: boolean; fz?: Fused; ext?: number;
  /** 被饕餮吞下的剩余秒数；吐出后威力大增的剩余秒数 */
  seal?: number; boost?: number;
  /** 疾影步：上一帧位置和累计走过的路 */
  lx?: number; ly?: number; dist?: number;
}
/** 紫霄雷珠 */
interface TOrb { by: Hero; w: SkillRt; img: Img; x: number; y: number; life: number; tick: number; ext: number }
/** 疾影步留下的残影 */
interface Shade { by: Hero; w: SkillRt; img: Img; x: number; y: number; t: number; mul: number }
/** 自创功法「留下火莲」的地面火焰 */
interface Patch { by: Hero; x: number; y: number; r: number; life: number; tick: number; dmg: number }

/** What the host tells the guest every snapshot, besides the sprites. */
interface SnapHead {
  ax: number; ay: number; ms?: number; st: GameScene['state']; ack: number; me: number[];
  hud: number[]; boss: [number, string] | null;
  /** 场上 Boss：x, y, 颜色, 名字（队友画方向箭头和头顶标记用） */
  bp?: [number, number, number, string, number][];
  heroes: number[][]; hz: number[][]; tl: number[][]; lab: [number, string][]; ev: unknown[][]; reset: boolean;
  /** 插旗布阵：旗链和阵面 */
  fl?: { fc: number[][]; fm: number[][] };
}

let netSeq = 0;
class Pool {
  private free: Img[] = [];
  /** sprites the guest should see; scenery and particles are drawn locally on each side */
  readonly live = new Set<Img>();
  readonly ids = new WeakMap<Img, number>();
  constructor(private scene: Phaser.Scene) {}
  get(tex: string, local = false): Img {
    const i = this.free.pop() ?? this.scene.add.image(0, 0, tex);
    i.setTexture(tex).setVisible(true).setActive(true).setAlpha(1).setScale(1).setRotation(0).clearTint().setFlipX(false);
    if (!local) this.track(i);
    return i;
  }
  private used = new Set<number>();
  track(i: Img): void {
    const old = this.ids.get(i);
    if (old !== undefined && this.live.has(i)) this.used.delete(old);
    do netSeq = (netSeq + 1) & 0xffff; while (this.used.has(netSeq) || netSeq === 0);
    this.used.add(netSeq);
    this.live.add(i);
    this.ids.set(i, netSeq);
  }
  put(i: Img): void {
    if (this.live.delete(i)) this.used.delete(this.ids.get(i)!);
    i.setVisible(false).setActive(false);
    this.free.push(i);
  }
}

/** fingerprint of the texture table, so host and guest can tell they run the same build */
const texSig = (keys: string[]) => { let h = 0; for (const c of keys.join('|')) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0; return `${keys.length}:${(h >>> 0).toString(36)}`; };
// 50 级之后（构筑基本成型）升级明显变慢，避免后期每几秒弹一次选卡
const xpNeed = (l: number) => Math.floor(3 + l * 2.5 + l ** 1.5 + 0.8 * Math.max(0, l - 50) ** 2);
// ?debug in the URL: no damage taken and 5x spirit, for testing long runs.
const DEBUG = new URLSearchParams(location.search).has('debug');
const GUARD = L('镇守·', 'Guardian ');
const NONE = L('无', 'None');
const fmtNum = (n: number) => (n < 10000 ? String(n) : n < 1e6 ? (n / 1e3).toFixed(n < 1e5 ? 1 : 0) + 'K' : (n / 1e6).toFixed(1) + 'M');
const hex = (c: string) => parseInt(c.slice(1), 16);
const hash = (x: number, y: number) => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
const baseStats = (): HeroStats => ({
  might: 1, crit: 0.05, critM: 1.8, area: 1, spd: 1, mag: 1, xpMul: 1, cd: 1, multi: 0, armor: 0, regen: 0,
  dr: 0, shieldMax: 0, shieldCd: 12, steal: 0, eliteM: 1, dodge: 0, rebirth: 0,
  fireArea: 1, school: { sword: 1, thunder: 1, fire: 1, body: 1, array: 1 },
});
const zeroSchools = (): Record<School, number> => ({ sword: 0, thunder: 0, fire: 0, body: 0, array: 0 });

interface Ent { img: Img; fx: number; fy: number; tx: number; ty: number; fr: number; tr: number }

export class GameScene extends Phaser.Scene {
  state: 'ready' | 'play' | 'menu' | 'pause' | 'over' = 'ready';
  private pool!: Pool;
  private numPool: Phaser.GameObjects.BitmapText[] = [];
  private bg!: Phaser.GameObjects.TileSprite;
  private under!: Phaser.GameObjects.Graphics;
  private over!: Phaser.GameObjects.Graphics;

  private heroes: Hero[] = [];
  /** the hero this device controls */
  private me!: Hero;
  private team = { level: 1, xp: 0, next: xpNeed(1) };
  private t = 0;
  private stop = 0;
  private kills = 0;
  private bossKills = 0;
  private pillPity = 0;
  private meta: Meta = loadMeta();
  private map: MapDef = MAPS[0];
  private cleared = false;
  private clearBonus = 0;
  private bonusStones = 0;
  private jie = 0;
  /** 本局的轮回境（0 = 不入轮回） */
  private lh = 0;
  /** 天道压制：新刷小怪的血量倍率，随玩家清怪速度升降（director.ts） */
  private dao = 1;
  private daoPeak = 1;
  private daoAcc = { t: 0, sum: 0, n: 0, shown: 1 };
  /** 瓶颈：已经过了的最高一道瓶颈（等级），场上的心魔 */
  private gate = 0;
  private xinmo: Enemy | null = null;
  private jieT = 180;
  /** 正在打的试炼；普通局为 null */
  private trial: Trial<Enemy> | null = null;
  private curse = 0;
  private event: GameEvent | null = null;
  private eventT = 80;
  private lastEvent = '';
  private pull: { e: Enemy; t: number } | null = null;
  private spawnAcc = 0;
  private eliteT = 60;
  private specialT = 0;
  private lastWave: Wave | '' = '';
  private bossT = 300;
  private bosses = 0;
  private slowT = 0;
  /** 完美闪避后妖怪变慢的剩余秒数；冲刺残影 */
  private focusT = 0;
  private ghosts: { img: Img; life: number }[] = [];
  /** 被普攻打飞的妖怪尸身 */
  private corpses: { img: Img; vx: number; vy: number; spin: number; life: number }[] = [];
  /** 镜头偏移：看向 Boss 的平移，加上出招时的一推 */
  private look = { x: 0, y: 0 };
  private kick = { x: 0, y: 0 };
  private combat!: Combat<Hero, Enemy>;
  private seize!: SeizeSystem<Hero, Enemy>;
  private beastT: number = KARMA.beastFirst;
  private hunterT: number = KARMA.hunterEvery;

  private enemies: Enemy[] = [];
  private torbs: TOrb[] = [];
  private shades: Shade[] = [];
  /** 烛龙「烛阴闭目」：长夜剩余秒数，总长，烛火伤害 */
  private nightT = 0;
  private nightMax = 1;
  private nightDmg = 0;
  private emberT = 0;
  private projs: Proj[] = [];
  private patches: Patch[] = [];
  private gems: Gem[] = [];
  private items: Item[] = [];
  private parts: Part[] = [];
  private nums: Num[] = [];
  private fx: Fx[] = [];
  private grid = new Map<number, Enemy[]>();
  private hazards: Hazard[] = [];
  private bullets: Bullet[] = [];
  private props = new Map<number, Img>();
  /** textured effects and the light map laid over the world */
  private vfx!: Vfx;
  private light!: LightMap;
  /** weather, landmarks, day–night: the run's living backdrop */
  private stage!: Stage;
  /** rolls this run's season, groves and landmarks; shared with a co-op guest */
  private seed = 1;

  // ---- co-op
  private role: 'solo' | 'host' | 'guest' = 'solo';
  private link: Link | null = null;
  private evq: unknown[][] = [];
  private sfxSent = new Set<string>();
  private snapT = 0;
  private writer = new SnapWriter();
  private guestReady = false;
  private resync = false;
  private texIdx = new Map<string, number>();
  private texKeys: string[] = [];
  private bossName = '';
  // guest side
  private ents = new Map<number, Ent>();
  private labels = new Map<number, Phaser.GameObjects.Text>();
  private gHead: SnapHead | null = null;
  private gSnapAt = 0;
  private gSnapGap = SNAP_MS;
  /** jitter buffer: queued snapshots, recent arrival-minus-host-clock offsets, playout delay */
  private gQueue: { snap: ReturnType<typeof decodeSnap<SnapHead>>; due: number }[] = [];
  private gOff: number[] = [];
  private gDelay = 0;
  private gLastMs = 0;
  private gSent: { s: number; x: number; y: number; at: number }[] = [];
  private gSeq = 0;
  private gLastIn: { x: number; y: number; at: number; a: number; g: number | null } = { x: 9, y: 9, at: 0, a: 0, g: null };
  /** 队友端本地先演的闪避：等房主确认前后都接得上 */
  private gDash: { s: number; a: number; at: number } | null = null;
  private gPred = { x: 0, y: 0, ok: false };
  private gLotus: number[][] = [];
  private gTele: number[][] = [];
  private forms!: Formations<Enemy>;
  private gForms: { fc: number[][]; fm: number[][] } = { fc: [], fm: [] };
  private gBytes = 0;
  private mateTag: Phaser.GameObjects.Text | null = null;
  private hostWait: Phaser.Time.TimerEvent | null = null;
  /** the guest's own effect settings, so the host does not send what they would not draw */
  private prefsHooked = false;
  private gPrefs: { nums: NumMode; lite: boolean } = { nums: 'all', lite: false };

  constructor() {
    super('game');
  }

  // ---------------------------------------------------------------- setup
  create(): void {
    // ?debug：把场景挂到 window 上，方便在控制台和自动化测试里检查
    if (DEBUG) (window as unknown as { __scene: unknown }).__scene = this;
    this.resetState();
    this.pool = new Pool(this);
    this.seize = new SeizeSystem(this.seizeCtx());
    this.combat = new Combat(this.combatCtx());
    this.forms = this.makeFormations();
    this.texKeys = (this.registry.get('texKeys') as string[] | undefined) ?? this.textures.getTextureKeys().filter((k) => !/^terrain-\d+$/.test(k)).sort();
    this.texIdx = new Map(this.texKeys.map((k, i) => [k, i]));
    this.bg = this.add.tileSprite(0, 0, 10, 10, 'tile-qingyun').setOrigin(0).setDepth(-1e6);
    this.under = this.add.graphics().setDepth(-1e5);
    this.over = this.add.graphics().setDepth(1e6);
    this.vfx = new Vfx(this);
    this.light = new LightMap(this, 8e5);
    this.stage = new Stage(this, this.light);
    this.seed = (R() * 4294967296) >>> 0;
    this.props = new Map();
    this.me = this.mkHero(0, this.meta, false);
    this.heroes = [this.me];
    this.applyMap(this.meta.map);
    if (DEBUG) (window as unknown as { __g: unknown }).__g = this;
    this.cameras.main.startFollow(this.me.img, false, 1, 1).setRoundPixels(false);
    this.fitCamera();
    this.scale.on('resize', this.fitCamera, this);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.fitCamera, this);
      this.link?.on({});
      this.stage.destroy();
    });

    onKey('pause', () => this.togglePause());
    onKey('ult', () => this.castUlt(this.me));
    onKey('dash', () => this.dodge());
    onKey('auto', () => { if (this.state === 'play') this.toggleAuto(); });
    // pointerdown, not click: browsers drop click events while another finger holds the joystick
    const tap = (id: string, fn: () => void) => {
      document.getElementById(id)!.onpointerdown = (e) => { e.preventDefault(); e.stopPropagation(); fn(); };
    };
    tap('btn-pause', () => this.togglePause());
    tap('ult', () => this.castUlt(this.me));
    tap('dash', () => this.dodge());
    tap('atk-auto', () => this.toggleAuto());
    document.onvisibilitychange = () => { if (document.hidden) { if (this.state === 'play') this.togglePause(); else this.saveRun(); } };

    this.addSkill(this.me, 'swordQi');
    this.recalc(this.me, true);

    const link = getLink();
    const guestInit = this.registry.get('guestInit') as { map: string; seed?: number } | undefined;
    this.registry.remove('guestInit');
    if (link?.role === 'guest' && guestInit) { this.startGuest(link, guestInit); return; }
    const toLobby = this.registry.get('guestLobby');
    this.registry.remove('guestLobby');
    if (link?.role === 'host') this.bindHost(link);

    if (this.registry.get('autostart')) {
      this.registry.remove('autostart');
      const mode = this.registry.get('trial') as TrialMode | undefined;
      this.registry.remove('trial');
      if (mode && !this.link) this.trial = new Trial(this.trialCtx(), Trial.fresh(mode));
      if (this.link?.peer && this.link.hello) this.beginCoop();
      else this.begin(true);
    } else {
      this.showStart();
      if (toLobby && link?.role === 'guest') lobby.waitAsGuest(link);
      else lobby.restore();
    }
    this.time.addEvent({ delay: 5000, loop: true, callback: () => { if (this.state === 'play') this.saveRun(); } });
    this.watchPerf();
  }

  /** feed the performance monitor: what is on screen, and whether a run is going */
  private watchPerf(): void {
    if (!perf.bootMs) perf.bootMs = performance.now();
    perf.playing = () => this.scene.isActive() && this.state === 'play';
    perf.setCounter(() => {
      let vis = 0;
      for (const o of this.children.list) if ((o as Img).visible) vis++;
      return { 敌: this.enemies.length, 弹: this.projs.length + this.bullets.length, 粒: this.parts.length, 字: this.nums.length, 效: this.fx.length, 物: vis, 总: this.children.list.length };
    });
    perf.extra = () => ({ 地图: this.map.id, 局况: this.stage.name, 角色: this.role, 状态: this.state, 时间: Math.round(this.t), 等级: this.team.level, 镜头缩放: this.cameras.main.zoom, 天气预算: this.stage.q });
    perf.roleOf = () => this.role;
    perf.onDowngrade = (lvl) => hud.toast(lvl >= 2 ? L('帧率偏低，已自动切到简约特效（设置里可关）', 'Low frame rate: switched to lite effects (you can turn this off in Settings)') : L('帧率偏低，已自动减少特效', 'Low frame rate: effects reduced'), 3000);
    if (!this.prefsHooked) { this.prefsHooked = true; onSettings(() => this.sendPrefs()); }
  }

  /** primitives the 夺取神通 module casts with; all host-side, synced to the guest like any other effect */
  private seizeCtx(): SeizeCtx<Hero, Enemy> {
    return {
      level: () => this.team.level,
      live: () => this.state !== 'over' && this.state !== 'ready',
      query: (x, y, r, cb) => this.query(x, y, r, cb),
      nearest: (x, y, r) => this.nearest(x, y, r),
      hurt: (e, dmg, by, tags, x, y, kb) => this.hurt(e, dmg, { by, tags, x, y, kb, noProc: true }),
      strike: (by, x, y, r, dmg) => this.strike(by, x, y, r, dmg),
      bolt: (by, x, y, ang, speed, dmg, pierce, tex, tint, tags, onHit) => {
        const img = this.pool.get(tex).setRotation(ang).setTint(tint).setScale(1.3);
        this.projs.push({ kind: 'qi', img, x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, life: 1.3, dmg, pierce, hit: new Set(), tags, tx: 0, ty: 0, r: 5, noProc: true, by, onHit });
      },
      beamFx: (x, y, ang, len, w, color, life) => this.addFx({ kind: 'beam', x, y, r: w, life, ml: life, color, pts: [[x + Math.cos(ang) * len, y + Math.sin(ang) * len]] }),
      ring: (x, y, r, color) => this.addFx({ kind: 'flashRing', x, y, r, life: 0.35, ml: 0.35, color }),
      burst: (x, y, color, n, speed) => this.burst(x, y, color, n, speed),
      heal: (h, v) => this.heal(h, v, 6),
      shake: (ms, k, h) => this.shake(ms, k, h),
      sound: (name, h) => this.snd(name, h),
      later: (ms, fn) => { this.time.delayedCall(ms, fn); },
      pull: (x, y, r, k) => this.query(x, y, r, (e) => { if (!e.boss) { e.x += (x - e.x) * k; e.y += (y - e.y) * k; } }),
      blast: (by, x, y, r, dmg, tags) => {
        this.addFx({ kind: 'boom', x, y, r, life: 0.35, ml: 0.35, color: 0xb48cff });
        this.query(x, y, r, (e) => this.hurt(e, dmg, { by, tags, x, y, kb: 2.5, noProc: true }));
      },
      fx: (kind, x, y, r, color, life) => this.addFx({ kind, x, y, r, life, ml: life, color }),
      random: (h) => this.randomVisible(h),
    };
  }

  // ---------------------------------------------------------------- 试炼：登仙塔、斩仙台（流程在 trial.ts）
  private trialCtx(): TrialCtx<Enemy> {
    return {
      hero: () => this.me,
      foes: () => this.enemies.filter((e) => !e.dead),
      spawn: (x, y, elite, hp, dmg) => {
        // 第 5 层起混进夔牛、火狻猊、墨麒麟
        const odd = !elite && this.pow > 110 && R() < 0.12;
        const e = this.spawn(odd ? ['gu', 'rider', 'shaman'][(R() * 3) | 0] : this.pickType(), elite ? 1 : 0, 0, { x, y }, hp);
        e.dmg *= dmg;
        if (!odd) e.spd *= Math.min(1.7, 1.25 + 0.02 * this.trial!.s.f);
        return e;
      },
      boss: (f, peril, mechs) => {
        // 斩仙台固定顺序，用时才好比（石将军有重甲，血少给些）；登仙塔跟着当前地图的 Boss 表走
        const id = this.trial!.s.mode === 'rush' ? BOSSES[(f - 1) % BOSSES.length].id : this.map.bosses[(f / 5 - 1) % this.map.bosses.length];
        const def = BOSSES.find((b) => b.id === id)!;
        const e = this.spawn(def.id, 2, 0, { x: 0, y: -60 }, (peril ? 1.4 : 1) * (this.trial!.s.mode === 'rush' ? RUSH_HP * (id === 'stoneGeneral' ? 0.6 : 1) : 1.4));
        if (peril) e.dmg *= 1.35;
        this.music('boss');
        this.banner(`${this.trial!.label} · ${def.name}`, '#ff4d5e', 2600);
        this.toast(`${def.tip}${L('。', '. ')}${resistText(def.resist)}`, 5000);
        this.snd('boss');
        this.shake(400, 0.01);
        this.bossIntro(e);
        this.giveMechs(e, mechs);
        return e;
      },
      shot: (s) => { this.hazards.push({ life: 0, tick: 0, ...s }); },
      clear: () => {
        for (const e of this.enemies) if (!e.dead) {
          e.dead = true;
          e.label?.destroy(); e.label = undefined;
          this.burst(e.x, e.y, hex(e.def.color), 5, 50);
        }
        for (const b of this.bullets) b.life = 0;
        this.hazards = [];
        this.pull = null;
      },
      enter: (s) => {
        const map = s.mode === 'tower' ? MAPS[Math.floor((s.f - 1) / 5) % MAPS.length].id : 'qingyun';
        if (this.map.id !== map) this.applyMap(map);
        this.team.level = trialLevel(s.mode, s.f);
        this.team.xp = 0;
        const p = this.me;
        if (s.phase === 'fight') { p.x = 0; p.y = ARENA * 0.5; p.trail = []; p.inv = Math.max(p.inv, 1); }
        this.music(this.map.id);
        this.addFx({ kind: 'pillar', x: p.x, y: p.y, r: 14, life: 0.7, ml: 0.7, color: 0xf0c860 });
        this.flash(260, 255, 246, 220);
      },
      reward: (s, n) => {
        const p = this.me, boss = s.cur.rule === 'boss';
        p.pending += n;
        if (s.mode === 'rush') { p.hp = Math.min(p.mhp, p.hp + p.mhp * 0.35); this.bonusStones += 30; return; }
        this.bonusStones += floorStones(s.f);
        const heal = (boss ? 0.3 : 0) + (s.cur.reward === 'heal' ? 0.5 : 0);
        if (heal) { p.hp = Math.min(p.mhp, p.hp + p.mhp * heal); this.number(p.x, p.y - 34, Math.round(p.mhp * heal), 0x7fffa0, false, true); }
        if (s.cur.reward === 'stone') { const k = 30 + 5 * s.f; this.bonusStones += k; this.toast(L(`灵石 +${k}`, `Spirit stones +${k}`), 1800); }
        if (s.cur.reward === 'fruit') p.dgQ++;
        if (s.cur.reward === 'fuse' && this.fuseSources(p).length >= 2) p.fuse = 1;
      },
      sweep: () => { for (const it of this.items) if (!it.dead) { it.dead = true; this.collect(this.me, it); } },
      canFruit: () => this.me.dg.size < DAOGUO.length,
      canFuse: () => this.fuseSources(this.me).length >= 2,
      night: (sec) => { this.nightDmg = this.me.mhp * 0.06; this.night(sec); },
      finish: () => {
        this.cleared = true;
        // 最后一个 Boss 的夺取神通可能正开着，等选完再结算
        const end = () => { if (this.state === 'play') this.gameOver(true); else if (this.state !== 'over' && this.state !== 'ready') this.time.delayedCall(400, end); };
        this.time.delayedCall(1600, end);
      },
      save: () => this.saveRun(),
      banner: (t, c, ms) => this.banner(t, c, ms),
      toast: (t, ms) => this.toast(t, ms),
      tracker: (t, k) => this.tracker(t, k),
      sound: (n) => this.snd(n),
      burst: (x, y, c, n, s) => this.burst(x, y, c, n, s),
      text: () => this.add.text(0, 0, '', { fontFamily: 'system-ui, sans-serif', fontSize: '9px', fontStyle: 'bold', align: 'center', color: '#ffffff', stroke: '#1a1030', strokeThickness: 3 }).setOrigin(0.5, 0).setResolution(6).setDepth(1e6 - 1),
    };
  }

  /** 记下试炼的最佳成绩、发首次奖励，返回结算页要多显示的几行 */
  private settleTrial(s: TrialSave, done: number): [string, string][] {
    const m = this.meta;
    if (s.mode === 'tower') {
      const old = m.tower;
      let gift = 0;
      for (let f = old + 1; f <= done; f++) gift += milestone(f);
      this.clearBonus += gift;
      if (!DEBUG && done > old) { m.tower = done; saveMeta(m); }
      return [
        [L('登塔', 'Floors cleared'), L(`${done} 层${done > old ? ' 新纪录' : ''}`, `${done}${done > old ? ' (new best)' : ''}`)],
        [L('最高纪录', 'Best'), L(`${Math.max(old, done)} 层`, `${Math.max(old, done)} floors`)],
        [L('无伤过关', 'Untouched floors'), String(s.clean)],
        ...(gift ? [[L('登高奖励', 'Milestone reward'), L(`${gift} 灵石`, `${gift} stones`)] as [string, string]] : []),
      ];
    }
    const win = done >= RUSH_BOSSES, first = win && !m.rush.time, best = win && (first || s.clock < m.rush.time);
    if (first) this.clearBonus += RUSH_FIRST;
    const time = best ? s.clock : m.rush.time;
    if (!DEBUG) { m.rush = { n: Math.max(m.rush.n, done), time }; saveMeta(m); }
    return [
      [L('连斩', 'Bosses in a row'), `${done}/${RUSH_BOSSES}`],
      [L('战斗用时', 'Fight time'), fmtClock(s.clock) + (best ? L(' 新纪录', ' (new best)') : '')],
      ...(time ? [[L('最佳用时', 'Best time'), fmtClock(time)] as [string, string]] : []),
      ...(first ? [[L('首通奖励', 'First-clear reward'), L(`${RUSH_FIRST} 灵石`, `${RUSH_FIRST} stones`)] as [string, string]] : []),
    ];
  }

  private combatCtx(): CombatCtx<Hero, Enemy> {
    return {
      ...this.seizeCtx(),
      sound: (name, h) => this.snd(name, h),
      hurt: (e, dmg, by, tags, x, y, kb, heavy) => this.hurt(e, dmg, { by, tags, x, y, kb, noProc: true, heavy }),
      impact: (e, h, ang, power, spark) => this.impact(e, h, ang, power, spark),
      kick: (ang, k, h) => {
        if (h.remote) { this.ev(['kk', +ang.toFixed(2), k], h); return; }
        this.kickCam(ang, k);
      },
      slash: (x, y, r, ang, half, dir, color) => this.addFx({ kind: 'slash', x: Math.round(x), y: Math.round(y), r, life: 0.2, ml: 0.2, color, pts: [[+ang.toFixed(2), +half.toFixed(2), dir]] }),
      chain: (by, first, x, y, jumps, dmg) => this.chain(by, first, x, y, jumps, dmg, true),
      cut: (x, y, r, ang, half) => {
        let n = 0;
        for (const b of this.bullets) if (b.life > 0 && inFan(b.x - x, b.y - y, r, ang, half)) { b.life = 0; n++; this.burst(b.x, b.y, 0xe0f4ff, 5, 60); }
        return n;
      },
      ghost: (h) => {
        const img = this.pool.get(this.heroTex(h)).setPosition(snap(h.x), snap(h.y) - HERO_LIFT).setScale(BODY).setFlipX(h.face < 0).setTint(artOf(h.meta.hero).color).setAlpha(0.5).setDepth(h.y + 6);
        this.ghosts.push({ img, life: 0.28 });
      },
      buzz: (ms, h) => this.buzz(ms, h),
      freeze: (sec) => { this.stop = Math.max(this.stop, sec); },
      onJust: (h) => {
        this.focusT = DODGE.focus;
        h.ult = Math.min(this.ultNeed(h), h.ult + DODGE.ult);
        this.addFx({ kind: 'flashRing', x: h.cb.x0, y: h.cb.y0, r: 34, life: 0.4, ml: 0.4, color: 0xfff0a0 });
        this.banner(L('完美闪避 · 反击！', 'Perfect Dodge · Counter!'), '#fff0a0', 800, h);
        this.snd('just', h);
        this.buzz(25, h);
      },
    };
  }

  private kickCam(ang: number, k: number): void {
    if (!shakeOn()) return;
    this.kick.x = Math.cos(ang) * k; this.kick.y = Math.sin(ang) * k;
  }

  /** 普攻命中：火花、短暂顿住；小怪被打懵片刻，打死的整个飞出去 */
  private impact(e: Enemy, h: Hero, ang: number, power: 1 | 2 | 3, spark: boolean): void {
    if (e.beast !== undefined) return;
    if (spark) this.addFx({ kind: 'hit', x: Math.round(e.x - Math.cos(ang) * 4), y: Math.round(e.y - e.lift - Math.sin(ang) * 4), r: 7 + 3 * power, life: 0.14 + 0.03 * power, ml: 0.14 + 0.03 * power, color: artOf(h.meta.hero).color, pts: [[+ang.toFixed(2)]] });
    if (!e.dead) {
      e.punch = power > 1 ? 0.14 : 0.1;
      e.flash = 0.1;
      if (!e.boss && !e.def.ai) {
        // 正被定身或减速时取更强的那个，已过期的不算
        e.ccK = (e.cc ?? 0) > 0 ? Math.min(e.ccK ?? 1, 0.25) : 0.25;
        e.cc = Math.max(e.cc ?? 0, e.elite ? 0.1 : 0.15 + 0.1 * power);
      }
      return;
    }
    if (e.boss || this.corpses.length >= (fxLevel() ? 4 : 14)) return;
    const img = this.pool.get(e.img.texture.key).setPosition(e.img.x, e.img.y).setScale(e.scale).setFlipX(e.img.flipX).setTintFill(0xffffff).setDepth(e.y + 30);
    const v = 130 + 70 * power;
    this.corpses.push({ img, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, spin: (Math.cos(ang) < 0 ? -1 : 1) * (5 + R() * 6), life: 0.32 });
  }

  private updateCorpses(dt: number): void {
    if (!this.corpses.length) return;
    for (const c of this.corpses) {
      c.life -= dt;
      const k = Math.exp(-dt * 5);
      c.vx *= k; c.vy *= k;
      c.img.setPosition(c.img.x + c.vx * dt, c.img.y + c.vy * dt).setRotation(c.img.rotation + c.spin * dt).setAlpha(Math.max(0, Math.min(1, c.life / 0.2)));
      if (c.life < 0.24 && c.img.tintFill) c.img.setTint(0xff9a8a);
      if (c.life <= 0) this.pool.put(c.img);
    }
    this.corpses = this.corpses.filter((c) => c.life > 0);
  }

  /** 手机轻震：只震操作的那个人 */
  private buzz(ms: number, h: Hero): void {
    if (h.remote) { this.ev(['v', ms], h); return; }
    if (settings.vib) navigator.vibrate?.(ms);
  }

  /** 普攻手动 / 自动，开关就在攻击键旁边 */
  private toggleAuto(): void {
    setSetting('atk', settings.atk === 'auto' ? 'manual' : 'auto');
    hud.toast(settings.atk === 'auto' ? L('普攻：自动（按住「攻」仍可手动，伤害更高）', 'Basic attack: auto (hold Attack to strike by hand for more damage)') : L('普攻：手动', 'Basic attack: manual'), 1800);
    sfx('click');
  }

  /** 这一帧自己这边的普攻输入；鼠标按住时朝指针方向打 */
  private localAct(): AtkInput {
    const a = readAttack();
    if (!a.held) return { mode: settings.atk === 'auto' ? 1 : 0, aim: null };
    if (!a.at) return { mode: 2, aim: a.aim };
    const r = this.game.canvas.getBoundingClientRect(), v = this.cameras.main.worldView;
    const wx = v.x + ((a.at.x - r.left) / r.width) * v.width, wy = v.y + ((a.at.y - r.top) / r.height) * v.height;
    return { mode: 2, aim: Math.atan2(wy - this.me.y, wx - this.me.x) };
  }

  /** 第一次遇到攻击键和闪避键：开局后提示一次怎么用 */
  private controlHint(): void {
    try { if (localStorage.getItem('sa-hint-atk')) return; localStorage.setItem('sa-hint-atk', '1'); } catch { return; }
    const touch = matchMedia('(pointer: coarse)').matches;
    this.time.delayedCall(3000, () => hud.toast(touch
      ? L('按住「攻」三连击，拖动它可瞄准，能斩落弹幕；「闪」躲招，刚好躲开可反击', 'Hold Attack for a 3-hit combo and drag it to aim; it cuts bullets too. Dodge at the last moment to counter')
      : L('J / 左键三连击，能斩落弹幕；K / 右键闪避，刚好躲开可反击；Q 切换自动普攻', 'J / left click for a 3-hit combo that cuts bullets; K / right click to dodge, and a last-moment dodge lets you counter; Q toggles auto attack'), 6500));
  }

  /** 自己按了闪避 */
  private dodge(): void {
    if (this.state !== 'play') return;
    const inp = readInput();
    if (this.role !== 'guest') { if (!this.me.down) this.combat.dodge(this.me, inp.x, inp.y); return; }
    const h = this.gHead?.hud, now = this.time.now;
    if (!h || h[9]) return;
    const waiting = !!this.gDash && this.gHead!.ack < this.gDash.s;
    if ((h[15] ?? 0) - (waiting ? 1 : 0) < 1 || (this.gDash && now - this.gDash.at < DODGE.time * 1000)) return;
    let { x, y } = inp;
    if (!x && !y) { x = this.me.dx || this.me.face; y = this.me.dy; }
    const s = ++this.gSeq;
    this.link?.send({ t: 'dash', x: +x.toFixed(3), y: +y.toFixed(3), s });
    this.gSent.push({ s, x: inp.x, y: inp.y, at: now });
    this.gDash = { s, a: Math.atan2(y, x), at: now };
  }

  private showStart(): void {
    const label = () => { document.getElementById('btn-sect')!.textContent = L(`宗门 · 灵石 ${this.meta.stones}`, `Sect · ${this.meta.stones} Spirit Stones`); };
    const save = this.loadRun();
    hud.showStart(
      this.bestText(),
      // a host who came back here from the result screen still has the guest in the room: start together
      () => { this.clearRun(); if (this.link?.peer && this.link.hello) this.beginCoop(); else this.begin(true); },
      save ? { info: (save.trial ? new Trial(this.trialCtx(), save.trial).label + L('，', ', ') : '') + L(`${this.fmtTime(save.t)}，${realmName(save.level)}，斩妖 ${save.kills}`, `${this.fmtTime(save.t)}, ${realmName(save.level)}, ${save.kills} slain`), onContinue: () => { this.restoreRun(save); this.begin(false); } } : undefined,
      () => hud.showSect(this.meta, 'ov-start', () => { label(); heroes(); }),
    );
    label();
    hud.renderTrials(this.meta, (mode) => {
      if (this.link) { hud.toast(L('试炼目前只支持单人，先退出联机房间', 'Trials are solo only for now. Leave the co-op room first'), 3000); return false; }
      this.clearRun();
      this.trial = new Trial(this.trialCtx(), Trial.fresh(mode));
      this.begin(true);
      return true;
    });
    const lunhui = () => hud.renderLunhui(this.meta, () => {});
    const heroes = () => hud.renderHeroes(this.meta, () => {});
    const maps = () => { hud.renderMaps(this.meta, (id) => { this.meta.map = id; saveMeta(this.meta); this.applyMap(id); maps(); }); lunhui(); };
    maps();
    heroes();
    lobby.mount({
      mapName: () => this.map.name,
      meta: () => this.meta,
      view: () => this.viewSize(),
      onHost: (l) => this.bindHost(l),
      onHostStart: () => this.beginCoop(),
      onGuestInit: (init) => { this.registry.set('guestInit', init); this.scene.restart(); },
    });
  }

  /** 这一帧该用的贴图；御剑仙人停下时也在空中浮动 */
  private heroTex(p: Hero): string {
    const key = heroById(p.meta.hero).sprite;
    if (sitting(p.med)) return `${key}Sit0`;
    return key + (Math.floor(key === 'hero' ? this.t * 6 : p.anim) % 4);
  }

  private mkHero(idx: number, meta: Meta, remote: boolean): Hero {
    const shadow = this.add.image(0, 10, 'shadow0').setDepth(-1e4).setScale(0.62 * BODY);
    const img = this.add.image(0, 0, `${heroById(meta.hero).sprite}0`).setScale(BODY);
    this.pool?.track(shadow);
    this.pool?.track(img);
    return {
      idx, remote, meta, x: idx * 24, y: 0, hp: 100, mhp: 100, inv: 0, face: 1, dx: 1, dy: 0, anim: 0, img, shadow,
      skills: [], passives: new Map(), S: baseStats(), counts: zeroSchools(), tier: zeroSchools(), duals: new Set(),
      insight: 0, ult: 0, ultUses: 0, rerolls: 3, revives: 0, swordStormT: 6, lavaT: 0, pending: 0, opts: null, down: false, reviveT: 0, fuse: 0, fuseOpen: false,
      shieldN: 0, shieldT: 0, stealT: 0, stealAcc: 0, slow: 1, hurtFx: 0, noHeal: false, med: newMed(),
      dmgSchool: {}, dmgTotal: 0, win: [], winCur: 0, peakDps: 0, karma: newKarma(),
      seized: [], souls: new Map(), seizeQ: [], trail: [], trailT: 0, rebirthT: 0, heat: 0,
      dg: new Set(), dgQ: 0, jyT: 0, lyN: 0, syN: 0, syT: 0, bdT: 0,
      inp: { x: 0, y: 0 }, seq: 0, vw: 400, vh: 220, act: { mode: 0, aim: null }, cb: newCombat(),
    };
  }

  private resetState(): void {
    this.state = 'ready';
    this.role = 'solo';
    this.link = null;
    this.team = { level: 1, xp: 0, next: xpNeed(1) };
    this.t = this.stop = this.kills = this.spawnAcc = this.bosses = this.bossKills = this.clearBonus = this.bonusStones = this.jie = this.curse = this.slowT = this.focusT = this.lh = 0;
    this.dao = this.daoPeak = 1; this.daoAcc = { t: 0, sum: 0, n: 0, shown: 1 }; this.gate = 0; this.xinmo = null;
    this.trial = null; this.bossTags = [];
    this.jieT = 180; this.eventT = 80; this.event = null; this.pull = null; this.lastEvent = '';
    this.beastT = KARMA.beastFirst; this.hunterT = KARMA.hunterEvery;
    this.cleared = false;
    this.meta = loadMeta();
    this.eliteT = 50;
    this.specialT = 8; this.lastWave = '';
    this.bossT = 180;
    this.enemies = []; this.hazards = []; this.bullets = []; this.projs = []; this.patches = []; this.gems = []; this.items = []; this.parts = []; this.nums = []; this.fx = [];
    this.numPool = [];
    this.evq = []; this.ents = new Map(); this.labels = new Map(); this.gHead = null; this.gQueue = []; this.gOff = []; this.gLastMs = 0; this.gSent = []; this.gPred = { x: 0, y: 0, ok: false };
    this.gLotus = []; this.gTele = []; this.bossName = ''; this.mateTag = null;
    this.gForms = { fc: [], fm: [] };
    this.torbs = []; this.shades = []; this.ghosts = []; this.corpses = []; this.look = { x: 0, y: 0 }; this.kick = { x: 0, y: 0 }; this.nightT = 0;
    this.gDash = null; this.gLastIn = { x: 9, y: 9, at: 0, a: 0, g: null };
  }

  private alive(): Hero[] { return this.heroes.filter((h) => !h.down); }

  private nearestHero(x: number, y: number): Hero {
    let best = this.heroes[0], bd = Infinity;
    for (const h of this.heroes) {
      if (h.down && this.heroes.length > 1) continue;
      const d = (h.x - x) ** 2 + (h.y - y) ** 2;
      if (d < bd) { bd = d; best = h; }
    }
    return best;
  }

  private viewSize(): { w: number; h: number } {
    const v = this.cameras.main.worldView;
    return { w: Math.round(v.width), h: Math.round(v.height) };
  }

  /** the part of the world a hero's own screen shows */
  private viewOf(h: Hero): Phaser.Geom.Rectangle {
    if (!h.remote) return this.cameras.main.worldView;
    return new Phaser.Geom.Rectangle(h.x - h.vw / 2, h.y - h.vh / 2, h.vw, h.vh);
  }

  // ---------------------------------------------------------------- co-op: events the guest should also see
  private guest(): Hero | undefined { return this.role === 'host' ? this.heroes.find((h) => h.remote) : undefined; }

  private seenBy(g: Hero, x: number, y: number, m = 60): boolean {
    return Math.abs(x - g.x) < g.vw / 2 + m && Math.abs(y - g.y) < g.vh / 2 + m;
  }

  /** queue an event for the guest; `at` limits it to the guest's screen or to the guest's own hero */
  private ev(e: unknown[], at?: { x: number; y: number } | Hero): void {
    const g = this.guest();
    if (!g || !this.link?.peer) return;
    if (at && 'idx' in at) { if (at !== g) return; }
    else if (at && !this.seenBy(g, at.x, at.y)) return;
    this.evq.push(e);
  }

  private mine(h?: Hero): boolean { return !h || !h.remote; }

  private banner(text: string, color = '#f0c060', ms = 2200, h?: Hero): void {
    if (this.mine(h)) hud.banner(text, color, ms);
    this.ev(['b', text, color, ms], h);
  }

  private toast(text: string, ms = 2600, h?: Hero): void {
    if (this.mine(h)) hud.toast(text, ms);
    this.ev(['o', text, ms], h);
  }

  /** Live objective line for the running event, kept beside the status plate instead of over the hero. */
  private trLast: [string | null, number] = [null, 0];
  private tracker(text: string | null, ratio = 0): void {
    if (text === this.trLast[0] && Math.abs(ratio - this.trLast[1]) < 0.02) return;
    this.trLast = [text, ratio];
    hud.tracker(text, ratio);
    this.ev(['tr', text, ratio]);
  }

  private snd(name: Sfx, h?: Hero): void {
    if (this.mine(h)) sfx(name);
    if (!this.sfxSent.has(name)) { this.sfxSent.add(name); this.ev(['s', name], h); }
  }

  private shake(ms: number, k: number, h?: Hero): void {
    if (this.mine(h) && shakeOn()) this.cameras.main.shake(ms, k);
    this.ev(['k', ms, k], h);
  }

  private flash(ms: number, r: number, g: number, b: number): void {
    this.cameras.main.flash(ms, r, g, b);
    this.ev(['l', ms, r, g, b]);
  }

  private music(name: string | null): void {
    playMusic(name);
    this.ev(['m', name]);
  }

  private addFx(f: Fx): void {
    this.fx.push(f);
    this.ev(['f', f], f.kind === 'flashRing' ? undefined : f);
  }

  // ---------------------------------------------------------------- co-op: host side
  private bindHost(link: Link): void {
    this.link = link;
    link.on({
      msg: (m) => this.onGuestMsg(m),
      peer: (here) => {
        if (!here && (this.state === 'ready' || this.state === 'over')) link.hello = null;
        lobby.peer(here, !!link.hello);
        if (!here) this.guestLeft();
      },
      state: (s) => {
        if (s === 'reconnecting') hud.toast(L('联机断开，正在重连…', 'Connection lost, reconnecting…'), 4000);
        if (s === 'lost') { hud.toast(L('房间已失效，转为单人', 'The room is gone. Continuing solo'), 4000); this.guestLeft(); this.role = 'solo'; this.link = null; setLink(null); }
      },
    });
  }

  private onGuestMsg(m: Record<string, unknown>): void {
    const g = this.guest();
    switch (m.t) {
      case 'hello':
        this.link!.hello = m;
        lobby.peer(true, true);
        if (g && this.state !== 'ready' && this.state !== 'over') {
          // the guest came back: send them into the running game
          g.remote = true;
          if (m.vw) { g.vw = Number(m.vw); g.vh = Number(m.vh); }
          this.sendInit();
          hud.toast(L('队友回来了', 'Your partner is back'), 2500);
        }
        break;
      case 'in':
        if (g) {
          g.act = { mode: m.a === 1 || m.a === 2 ? m.a : 0, aim: typeof m.g === 'number' && Number.isFinite(m.g) ? m.g : null };
          g.inp.x = Math.max(-1, Math.min(1, Number(m.x) || 0)); g.inp.y = Math.max(-1, Math.min(1, Number(m.y) || 0)); g.seq = Number(m.s) || 0;
        }
        break;
      case 'dash':
        if (!g) break;
        g.seq = Number(m.s) || 0;
        if (this.state === 'play' && !g.down) this.combat.dodge(g, Math.max(-1, Math.min(1, Number(m.x) || 0)), Math.max(-1, Math.min(1, Number(m.y) || 0)));
        break;
      case 'ready':
        if (!g || this.state === 'ready') { this.link?.send({ t: 'lobby' }); break; }
        this.writer.reset();
        this.resync = true;
        this.guestReady = true;
        this.snapT = 0;
        if (g) { const items = [...this.buildLists(g).skills, ...this.buildLists(g).passives]; this.ev(['i', items], g); }
        if (this.state === 'pause' && g) this.link?.send({ t: 'pause', build: { ...this.buildLists(g), counts: g.counts, duals: [...g.duals].map((id) => DUALS.find((d) => d.id === id)!.name) } });
        if ((g?.opts || g?.fuseOpen) && this.state === 'menu') this.offerPick(g!);
        break;
      case 'prefs':
        this.gPrefs = { nums: (['all', 'crit', 'off'] as const).find((x) => x === m.nums) ?? 'all', lite: !!m.lite };
        break;
      case 'view':
        if (g) { g.vw = Math.min(1200, Number(m.vw) || 400); g.vh = Math.min(1200, Number(m.vh) || 220); }
        break;
      case 'ult':
        if (g) this.castUlt(g);
        break;
      case 'pick':
        if (g?.opts) this.pick(g, Number(m.i));
        break;
      case 'fuse': {
        if (!g?.fuseOpen) break;
        const pr = Array.isArray(m.parts) ? (m.parts as unknown[]).map(String) : null;
        this.doFuse(g, pr && pr.length === 3 ? { cast: pr[0], flow: pr[1], end: pr[2] } : null);
        break;
      }
      case 'reroll':
        if (g?.opts && g.rerolls > 0 && !g.seizeQ.length) { g.rerolls--; this.offerPick(g, true); }
        break;
      case 'pause':
        if (this.state === 'play') this.togglePause();
        break;
      case 'resume':
        if (this.state === 'pause') this.togglePause();
        break;
      case 'bye':
        this.guestLeft();
        break;
    }
  }

  private guestLeft(): void {
    const g = this.guest();
    if (!g) return;
    g.inp.x = g.inp.y = 0;
    g.act = { mode: 0, aim: null };
    if (this.state === 'ready' || this.state === 'over') return;
    // never leave the host waiting on a menu the guest can't answer
    this.autoPick(g);
    hud.toast(L('队友掉线了，可以等 Ta 用同一房间码回来', 'Your partner disconnected. They can rejoin with the same room code'), 4000);
    if (this.state === 'play') this.togglePause();
  }

  /** host: start a run with the guest who is waiting in the room */
  private beginCoop(): void {
    const link = this.link;
    if (!link?.hello) return;
    const gm = loadMeta();
    Object.assign(gm, (link.hello.meta as Partial<Meta>) ?? {});
    const g = this.mkHero(1, gm, true);
    g.vw = Number(link.hello.vw) || 400;
    g.vh = Number(link.hello.vh) || 220;
    this.heroes.push(g);
    this.role = 'host';
    this.sendInit();
    lobby.closeAll();
    this.begin(true);
  }

  /** (re)start the guest's screen; snapshots resume once it says it is ready */
  private sendInit(): void {
    this.guestReady = false;
    this.link?.send({ t: 'init', map: this.map.id, seed: this.seed, tk: texSig(this.texKeys) });
  }

  private sendSnap(): void {
    const g = this.guest();
    if (!g || !this.link?.peer || !this.guestReady) { this.evq = []; return; }
    if (!this.link.canSend) return;
    const now = this.time.now;
    if (now - this.snapT < SNAP_MS) return;
    this.snapT = now;
    const ax = Math.round(g.x), ay = Math.round(g.y);
    const hw = g.vw / 2 + 48, hh = g.vh / 2 + 48;
    const imgs: Img[] = [];
    for (const i of this.pool.live) if (i.visible && Math.abs(i.x - ax) < hw && Math.abs(i.y - ay) < hh) imgs.push(i);
    const boss = this.enemies.find((e) => e.boss && !e.dead);
    const head: SnapHead = {
      ax, ay, ms: Math.round(this.time.now), st: this.state, ack: g.seq, me: [this.pool.ids.get(g.img) ?? 0, this.pool.ids.get(g.shadow) ?? 0],
      hud: [g.hp, g.mhp, this.team.xp, this.team.next, this.team.level, this.t, this.kills, g.ult / this.ultNeed(g), SPEED * g.S.spd * g.slow, g.down ? 1 : 0, g.idx, Math.round(g.karma.v), g.karma.path, Math.round(g.heat), +Math.max(0, g.cb.dashT / DODGE.time).toFixed(2), +g.cb.charge.toFixed(2), g.cb.counter > 0 ? 1 : 0],
      boss: boss ? [boss.hp / boss.mhp, this.bossName] : null,
      bp: this.bossMarks(),
      heroes: this.heroes.map((h) => {
        const [lr, la] = this.lotusOf(h);
        return [Math.round(h.x), Math.round(h.y), lr, la, h.down ? h.reviveT / REVIVE_TIME : -1, ...medRow(h.med)];
      }),
      hz: this.hazards.filter((z) => z.kind === 'beam' || z.kind === 'doom' || this.seenBy(g, z.x, z.y)).map((z) => [HZ.indexOf(z.kind), Math.round(z.x), Math.round(z.y), z.r, +z.delay.toFixed(2), +(z.d0 ?? 1).toFixed(2), +z.life.toFixed(2), +(z.ang ?? 0).toFixed(3), z.len ?? 0]),
      tl: this.enemies.filter((e) => e.boss && e.st === 1 && e.tgt).map((e) => [Math.round(e.x), Math.round(e.y), Math.round(e.tgt!.x), Math.round(e.tgt!.y)]),
      fl: this.forms.net(),
      lab: this.enemies.filter((e) => e.label && !e.dead && this.seenBy(g, e.x, e.y)).map((e) => [this.pool.ids.get(e.img) ?? 0, e.label!.text]),
      ev: this.evq,
      reset: this.resync,
    };
    this.resync = false;
    this.link.sendBin(this.writer.encode(head, imgs, this.pool.ids, this.texIdx, ax, ay));
    this.evq = [];
    this.sfxSent.clear();
  }

  // ---------------------------------------------------------------- co-op: guest side
  private startGuest(link: Link, init: { map: string; seed?: number; tk?: string }): void {
    if (init.tk && init.tk !== texSig(this.texKeys)) hud.toast(L('双方游戏版本不同，画面会错乱：请两人都刷新页面再联机', 'You are on different game versions and the screen will glitch. Both of you, please reload and reconnect'), 8000);
    this.role = 'guest';
    this.link = link;
    this.applyMap(init.map, init.seed);
    this.me.img.setVisible(false);
    this.me.shadow.setVisible(false);
    this.pool.live.clear();
    this.state = 'play';
    clearInput();
    lobby.closeAll();
    hud.show(true);
    hud.boss(false);
    hud.inventory([]);
    resetKarmaHud();
    playMusic(this.map.id);
    duckMusic(false);
    const v = this.viewSize();
    link.send({ t: 'view', vw: v.w, vh: v.h });
    this.sendPrefs();
    link.send({ t: 'ready' });
    this.controlHint();
    this.scale.on('resize', () => { const s = this.viewSize(); link.send({ t: 'view', vw: s.w, vh: s.h }); });
    link.on({
      bin: (b) => this.onSnap(b),
      msg: (m) => this.onHostMsg(m),
      peer: (here) => {
        this.hostWait?.remove();
        this.hostWait = null;
        if (here) { hud.toast(L('房主回来了', 'The host is back'), 2000); link.send({ t: 'ready' }); return; }
        hud.toast(L('房主暂时离开了，等 Ta 回来…', 'The host stepped away. Waiting for them to return…'), 8000);
        this.hostWait = this.time.delayedCall(300000, () => this.hostLeft(L('房主 5 分钟没有回来', 'The host didn\'t return for 5 minutes')));
      },
      state: (s) => {
        if (s === 'reconnecting') hud.toast(L('联机断开，正在重连…', 'Connection lost, reconnecting…'), 4000);
        if (s === 'online') { hud.toast(L('已重新连上', 'Reconnected'), 1500); link.send({ t: 'ready' }); }
        if (s === 'lost') this.hostLeft(L('联机已断开', 'Disconnected'));
      },
    });
  }

  private hostLeft(why: string): void {
    hud.toast(why, 4000);
    setLink(null);
    this.time.delayedCall(1500, () => this.scene.restart());
  }

  private onHostMsg(m: Record<string, unknown>): void {
    switch (m.t) {
      case 'init':
        this.registry.set('guestInit', m);
        this.scene.restart();
        break;
      case 'lvl':
        clearInput();
        hud.showLevelUp(String(m.title), m.opts as CardOption[], Number(m.rerolls), m.counts as Record<School, number>, m.duals as string[],
          (i) => { sfx('click'); this.link?.send({ t: 'pick', i }); },
          () => { sfx('click'); this.link?.send({ t: 'reroll' }); });
        break;
      case 'fuse':
        clearInput();
        hud.showFusion(m.offer as FuseOffer, (f) => { sfx('click'); this.link?.send({ t: 'fuse', parts: f ? [f.cast, f.flow, f.end] : null }); });
        break;
      case 'wait':
        hud.toast(L('等待队友选择功法…', 'Waiting for your partner to choose…'), 2500);
        break;
      case 'pause': {
        clearInput();
        duckMusic(true);
        const b = m.build as { skills: BuildItem[]; passives: BuildItem[]; counts: Record<School, number>; duals: string[] };
        hud.showPause(b.skills, b.passives, b.counts, b.duals, () => this.link?.send({ t: 'resume' }), () => this.leaveRoom());
        break;
      }
      case 'bye':
        this.hostLeft(L('房主解散了房间', 'The host closed the room'));
        break;
      case 'lobby':
        // the host's page restarted; the run is gone but the room is still there
        this.hostWait?.remove();
        this.registry.set('guestLobby', true);
        this.scene.restart();
        break;
      case 'resume':
        hud.hidePause();
        duckMusic(false);
        break;
      case 'over': {
        const o = m as unknown as { title: string; time: number; kills: number; bossKills: number; tier: number; bonus: number; rows: [string, string][] };
        this.state = 'over';
        playMusic(null);
        const got = DEBUG ? 0 : settle(this.meta, o.time, o.kills, o.bossKills, o.tier, o.bonus);
        const rows: [string, string][] = [...o.rows, [L('灵石', 'Spirit Stones'), L(`+${got}（共 ${this.meta.stones}）`, `+${got} (total ${this.meta.stones})`)]];
        const show = () => hud.showGameOver(o.title, rows, () => { hud.toast(L('等房主再开一局', 'Wait for the host to start a new run'), 3000); show(); }, () => hud.showSect(this.meta, 'ov-over', () => {}), () => this.leaveRoom(), L('再入轮回要等房主开局；回到首页会离开房间', 'Going again waits for the host to start; going home leaves the room'));
        show();
        break;
      }
    }
  }

  private sendPrefs(): void {
    if (this.role === 'guest') this.link?.send({ t: 'prefs', nums: settings.nums, lite: isLite() });
  }

  private leaveRoom(): void {
    this.link?.send({ t: 'bye' });
    setLink(null);
    this.scene.restart();
  }

  /**
   * Snapshots reach a far-away guest in bursts (several at once, then nothing for a while).
   * Queue them and play them out on the host's own clock, a little behind: the delay follows
   * how much the arrivals jitter (at most 350 ms), so movement stays smooth instead of
   * freezing and jumping. The guest's own hero is predicted locally and does not wait.
   */
  private onSnap(buf: ArrayBuffer): void {
    const snap = decodeSnap<SnapHead>(buf);
    const now = this.time.now;
    this.gBytes += buf.byteLength;
    perf.snap(buf.byteLength);
    const ms = snap.head.ms;
    if (ms === undefined) { this.applySnap(snap, now, SNAP_MS); return; }
    if (this.gLastMs && ms < this.gLastMs - 1000) this.gOff = []; // the host restarted its scene
    // arrival minus host clock: its low point is the fastest trip, the spread above it is jitter
    this.gOff.push(now - ms);
    if (this.gOff.length > 60) this.gOff.shift();
    const sorted = [...this.gOff].sort((a, b) => a - b);
    const base = sorted[0], jit = sorted[Math.floor(sorted.length * 0.9)] - base;
    this.gDelay = Math.min(350, Math.max(0, jit + 10));
    this.gQueue.push({ snap, due: ms + base });
    perf.jitterDelay = this.gDelay;
  }

  /** release queued snapshots whose time has come; never let more than a few pile up */
  private playSnaps(now: number): void {
    while (this.gQueue.length) {
      const q = this.gQueue[0];
      if (now < q.due + this.gDelay && this.gQueue.length <= 6) break;
      this.gQueue.shift();
      const ms = q.snap.head.ms ?? 0;
      const gap = this.gLastMs ? Math.min(200, Math.max(30, ms - this.gLastMs)) : SNAP_MS;
      this.gLastMs = ms;
      this.applySnap(q.snap, now, gap);
    }
  }

  private applySnap({ head, gone, full, moves }: ReturnType<typeof decodeSnap<SnapHead>>, now: number, gap: number): void {
    this.gSnapGap = gap;
    this.gSnapAt = now;
    this.gHead = head;
    this.state = head.st;
    if (head.reset) { for (const e of this.ents.values()) this.pool.put(e.img); this.ents.clear(); }
    for (const e of this.ents.values()) { e.fx = e.img.x; e.fy = e.img.y; e.fr = e.img.rotation; }
    for (const id of gone) { const e = this.ents.get(id); if (e) { this.pool.put(e.img); this.ents.delete(id); } }
    for (const r of full) {
      let e = this.ents.get(r.id);
      const key = this.texKeys[r.tex] ?? '__MISSING';
      if (!e) {
        e = { img: this.pool.get(key, true).setPosition(r.x, r.y).setRotation(r.rot), fx: r.x, fy: r.y, tx: r.x, ty: r.y, fr: r.rot, tr: r.rot };
        this.ents.set(r.id, e);
      } else if (e.img.texture.key !== key) e.img.setTexture(key);
      e.tx = r.x; e.ty = r.y; e.tr = r.rot;
      if (Math.abs(e.tx - e.fx) + Math.abs(e.ty - e.fy) > 80) { e.fx = e.tx; e.fy = e.ty; e.fr = e.tr; }
      this.styleEnt(e.img, r);
    }
    for (const m of moves) {
      const e = this.ents.get(m.id);
      if (!e) continue;
      e.tx += m.dx; e.ty += m.dy;
      if (m.rot >= 0) e.tr = m.rot;
    }
    // elite labels
    const lab = new Set<number>();
    for (const [id, text] of head.lab) {
      lab.add(id);
      let t = this.labels.get(id);
      if (!t) {
        t = this.add.text(0, 0, text, { fontFamily: 'system-ui, sans-serif', fontSize: '8px', color: '#ffe14a', stroke: '#000000', strokeThickness: 2 })
          .setOrigin(0.5, 1).setResolution(6).setDepth(1e6 - 1);
        this.labels.set(id, t);
      } else if (t.text !== text) t.setText(text);
    }
    for (const [id, t] of this.labels) if (!lab.has(id)) { t.destroy(); this.labels.delete(id); }
    // forget inputs the host has already applied
    const acked = this.gSent.find((s) => s.s === head.ack);
    if (acked) perf.inputRtt = perf.inputRtt ? perf.inputRtt * 0.8 + (now - acked.at) * 0.2 : now - acked.at;
    this.gSent = this.gSent.filter((s) => s.s > head.ack);
    const myIdx = head.hud[10];
    const hx = head.heroes[myIdx];
    if (hx && !this.gPred.ok) { this.gPred = { x: hx[0], y: hx[1], ok: true }; }
    this.hazards = head.hz.map(([k, x, y, r, delay, d0, life, ang, len]) => ({ kind: HZ[k], x, y, r, delay, d0, life, ang, len, dmg: 0, tick: 0 }));
    this.gLotus = head.heroes;
    this.gTele = head.tl;
    this.gForms = head.fl ?? { fc: [], fm: [] };
    for (const e of head.ev) this.playEvent(e);
    const bossOn = !!head.boss;
    hud.boss(bossOn, head.boss?.[0] ?? 1, head.boss?.[1] ?? '');
    const [hp, mhp, xp, next, level, t, kills, ult] = head.hud;
    hud.update({ hp, mhp, xp, next, realm: realmName(level), time: t, kills, ult });
    const kv = head.hud[11] ?? 0, kp = (head.hud[12] ?? 0) as Path;
    karmaHud(kv, kp, karmaLabel({ v: kv, path: kp, freed: 0, slain: 0, blessed: false }));
    hud.combat({ charge: head.hud[15] ?? 0, max: DODGE.max, counter: !!head.hud[16], auto: settings.atk === 'auto' });
    this.t = t;
  }

  private styleEnt(img: Img, r: Rec): void {
    img.setScale(r.scale).setFlipX(r.flip).setAlpha(r.alpha).setDepth(r.depth);
    if (r.tint < 0) { if (img.isTinted) img.clearTint(); }
    else if (r.fill) img.setTintFill(r.tint);
    else img.setTint(r.tint);
  }

  private playEvent(e: unknown[]): void {
    const a = e as [string, ...never[]];
    switch (a[0]) {
      case 'b': hud.banner(a[1], a[2], a[3]); break;
      case 'o': hud.toast(a[1], a[2]); break;
      case 'tr': hud.tracker(a[1], a[2]); break;
      case 's': sfx(a[1]); break;
      case 'k': if (shakeOn()) this.cameras.main.shake(a[1], a[2]); break;
      case 'l': this.cameras.main.flash(a[1], a[2], a[3], a[4]); break;
      case 'm': playMusic(a[1]); break;
      case 'f': this.fx.push(a[1]); break;
      case 'p': this.burst(a[1], a[2], a[3], a[4], a[5]); break;
      case 'n': this.number(a[1], a[2], a[3], a[4], a[5], a[6]); break;
      case 'i': hud.inventory(a[1]); break;
      case 'kk': this.kickCam(a[1], a[2]); break;
      case 'v': if (settings.vib) navigator.vibrate?.(a[1]); break;
      case 'nt': this.nightT = a[1]; this.nightMax = Math.max(1, a[1]); break;
      case 'bz': this.lookAt(a[1], a[2]); break;
    }
  }

  /** guest frame: send the joystick, predict our own hero, slide everything else toward the last snapshot */
  private guestFrame(dt: number): void {
    const now = this.time.now;
    let inp = { x: 0, y: 0 };
    let act: AtkInput = { mode: 0, aim: null };
    if (this.state === 'play') { inp = readInput(); act = this.localAct(); }
    if (inp.x || inp.y) { this.me.dx = inp.x; this.me.dy = inp.y; if (Math.abs(inp.x) > 0.1) this.me.face = inp.x < 0 ? -1 : 1; }
    this.me.act = act;
    const L0 = this.gLastIn;
    const changed = Math.abs(inp.x - L0.x) + Math.abs(inp.y - L0.y) > 0.05 || act.mode !== L0.a || (act.aim === null) !== (L0.g === null) || Math.abs((act.aim ?? 0) - (L0.g ?? 0)) > 0.08;
    if ((changed && now - this.gLastIn.at >= 33) || now - this.gLastIn.at >= 150) {
      const s = ++this.gSeq;
      this.link?.send({ t: 'in', x: +inp.x.toFixed(3), y: +inp.y.toFixed(3), s, a: act.mode, g: act.aim === null ? null : +act.aim.toFixed(2) });
      this.gSent.push({ s, x: inp.x, y: inp.y, at: now });
      this.gLastIn = { x: inp.x, y: inp.y, at: now, a: act.mode, g: act.aim };
    }
    this.playSnaps(now);
    if (!this.gHead) return;
    const head = this.gHead;
    const k = Math.min(1, (now - this.gSnapAt) / this.gSnapGap);
    for (const e of this.ents.values()) {
      let dr = e.tr - e.fr;
      if (dr > Math.PI) dr -= TAU; else if (dr < -Math.PI) dr += TAU;
      e.img.setPosition(snap(e.fx + (e.tx - e.fx) * k), Math.round(e.fy + (e.ty - e.fy) * k)).setRotation(e.fr + dr * k);
      if (e.img.texture.key === 'fireball0' && R() < 0.5) this.particle(e.img.x, e.img.y, 0xff8a3d, (R() - 0.5) * 20, (R() - 0.5) * 20, 0.3);
    }
    // own hero: last confirmed position plus the input the host hasn't applied yet
    const myIdx = head.hud[10];
    const srv = head.heroes[myIdx];
    if (srv) {
      let px = srv[0], py = srv[1];
      if (!head.hud[9]) {
        const spd = head.hud[8];
        this.gSent.forEach((s, i) => {
          const until = i + 1 < this.gSent.length ? this.gSent[i + 1].at : now;
          const d = Math.min(0.5, (until - s.at) / 1000);
          px += s.x * spd * d;
          py += s.y * spd * d;
        });
      }
      // 闪避：自己这边立刻冲出去，房主那边已经走完的部分从预测里扣掉
      const D = this.gDash;
      if (D) {
        const acked = head.ack >= D.s, q = Math.min(1, (now - D.at) / (DODGE.time * 1000)), done = acked ? 1 - (head.hud[14] ?? 0) : 0;
        if ((acked && done >= 1) || now - D.at > 1500) this.gDash = null;
        else { const k = Math.max(0, q - done) * DODGE.dist; px += Math.cos(D.a) * k; py += Math.sin(D.a) * k; }
      }
      const f = Math.min(1, dt * (D ? 40 : 18));
      this.gPred.x += (px - this.gPred.x) * f;
      this.gPred.y += (py - this.gPred.y) * f;
      if (Math.abs(px - this.gPred.x) + Math.abs(py - this.gPred.y) > 60) { this.gPred.x = px; this.gPred.y = py; }
      const x = Math.round(this.gPred.x), y = Math.round(this.gPred.y);
      this.me.x = x; this.me.y = y;
      this.me.img.setPosition(x, y);
      const mine = this.ents.get(head.me[0]), sh = this.ents.get(head.me[1]);
      mine?.img.setPosition(x, y - HERO_LIFT).setDepth(y + 8);
      sh?.img.setPosition(x, y + HERO_FOOT);
      this.me.hp = head.hud[0];
      this.me.mhp = head.hud[1];
    }
    for (const [id, t] of this.labels) {
      const e = this.ents.get(id);
      if (e) t.setPosition(e.img.x, snap(e.img.y - e.img.displayHeight / 2 - 2));
    }
  }

  // ---------------------------------------------------------------- run save (local, solo only)
  private saveRun(): void {
    if (this.state === 'over' || this.state === 'ready' || this.role !== 'solo') return;
    const p = this.me;
    const save: RunSave = {
      t: this.t, kills: this.kills, ult: p.ult, ultUses: p.ultUses, rerolls: p.rerolls, insight: p.insight,
      eliteT: this.eliteT, bossT: this.bossT, bosses: this.bosses, revives: p.revives, bossKills: this.bossKills, map: this.map.id, cleared: this.cleared, jie: this.jie, curse: this.curse, karma: p.karma, seed: this.seed, lh: this.lh, dao: this.dao, gate: this.gate, dg: [...p.dg], hp: p.hp,
      level: this.team.level, xp: this.team.xp, skills: p.skills.map((s) => [s.id, s.l, s.evo ? 1 : 0]), passives: [...p.passives],
      seized: p.seized.map((s) => [s.id, s.l]), souls: [...p.souls],
      med: [p.med.prog, p.med.done],
      ...(this.trial ? { trial: { ...this.trial.s, owe: [p.pending, p.dgQ, p.fuse] as [number, number, number] } } : {}),
    };
    try { localStorage.setItem(RUN_KEY, JSON.stringify(save)); } catch { /* storage unavailable */ }
  }

  private loadRun(): RunSave | null {
    try {
      const s = JSON.parse(localStorage.getItem(RUN_KEY) || 'null') as RunSave | null;
      return s && Array.isArray(s.skills) && s.skills.length ? s : null;
    } catch { return null; }
  }

  private clearRun(): void {
    try { localStorage.removeItem(RUN_KEY); } catch { /* storage unavailable */ }
  }

  private restoreRun(s: RunSave): void {
    const p = this.me;
    Object.assign(this, { t: s.t, kills: s.kills, eliteT: s.eliteT, bossT: s.bossT, bosses: s.bosses, bossKills: s.bossKills ?? 0, cleared: s.cleared ?? false, jie: s.jie ?? 0, curse: s.curse ?? 0, lh: s.lh ?? 0, dao: s.dao ?? 1 });
    this.daoPeak = this.dao;
    p.dg = new Set((s.dg ?? []).filter((id) => daoguoById(id)));
    this.gate = s.gate ?? 0;
    Object.assign(p, { ult: s.ult, ultUses: s.ultUses, rerolls: s.rerolls, insight: s.insight, revives: s.revives ?? 0, karma: { ...newKarma(), ...s.karma } });
    this.applyMap(s.map ?? 'qingyun', s.seed);
    p.skills = [];
    for (const [id, l, evo] of s.skills) if (SKILLS[id] || parseFused(id)) { this.addSkill(p, id); Object.assign(p.skills[p.skills.length - 1], { l, evo: !!evo }); }
    p.passives = new Map(s.passives.filter(([id]) => PASSIVES[id]));
    p.seized = (s.seized ?? []).filter(([id]) => id in MOVES).map(([id, l]) => ({ id: id as MoveId, l, cd: 2 }));
    p.souls = new Map((s.souls ?? []).filter(([id]) => SOULS[id]));
    if (s.med) { p.med.prog = s.med[0]; p.med.done = s.med[1]; p.med.told = true; }
    this.team = { level: s.level, xp: s.xp, next: xpNeed(s.level) };
    this.recalc(p, true);
    p.hp = Math.min(p.mhp, Math.max(1, s.hp));
    if (s.trial) {
      this.trial = new Trial(this.trialCtx(), s.trial);
      [p.pending, p.dgQ, p.fuse] = s.trial.owe;
    }
  }

  private applyMap(id: string, seed = this.seed): void {
    const m = mapById(id);
    this.map = m;
    this.seed = seed;
    this.stage.setMap(m, seed);
    this.bg.setTexture(this.stage.ground).setTint(this.stage.groundTint);
    this.cameras.main.setBackgroundColor(m.bg);
    for (const [k, img] of this.props) if (img) { this.pool.put(img.setOrigin(0.5)); this.stage.offProp(k); }
    this.props.clear();
  }

  private begin(fresh: boolean): void {
    if (fresh) {
      this.lh = this.trial ? 0 : Math.max(0, Math.min(this.meta.lh ?? 0, lunhuiOpen(this.meta, this.map.id)));
      this.jie = lh.jie0(this.lh);
      if (this.lh) {
        const n = this.lh;
        this.time.delayedCall(800, () => {
          this.banner(L(`轮回 ${ROMAN[n]}`, `Samsara ${ROMAN[n]}`), '#c050f0', 2600);
          this.time.delayedCall(4000, () => this.toast(LUNHUI.slice(0, n).map((x) => x.rule).join(L('；', '. ')), 5000));
        });
      }
      for (const h of this.heroes) {
        for (const s of h.skills) for (const o of s.orbs) this.pool.put(o);
        h.skills = [];
        this.addSkill(h, h.meta.start);
        h.rerolls = lh.noReroll(this.lh) ? 0 : 3 + lv(h.meta, 'reroll');
        h.karma = newKarma();
        h.dg = new Set(); h.dgQ = 0; h.lyN = h.syN = h.syT = 0;
        h.revives = lv(h.meta, 'revive');
        this.recalc(h, true);
        h.hp = h.mhp;
        h.shieldN = h.S.shieldMax;
      }
    }
    if (DEBUG) {
      const dm = new URLSearchParams(location.search).get('map');
      if (dm) this.applyMap(dm);
      this.t = Number(new URLSearchParams(location.search).get('t') || 0);
      this.bossT = 180 - (this.t % 180);
      this.bosses = Math.floor(this.t / 180);
    }
    this.state = 'play';
    clearInput();
    this.music(this.enemies.some((e) => e.boss && !e.dead) ? 'boss' : this.map.id);
    duckMusic(false);
    hud.show(true);
    hud.boss(false);
    resetKarmaHud();
    for (const h of this.heroes) this.refreshInventory(h);
    if (fresh && !this.trial) hud.toast(L(`本局天象 · ${this.stage.name}`, `Today's sky · ${this.stage.name}`), 2600);
    this.controlHint();
    if (this.trial) {
      this.applyMap(this.map.id); // 擂台里不摆景物，重铺一次地面
      if (fresh) this.me.pending = this.trial.s.owe[0];
      this.trial.start(!fresh);
    }
  }

  private fitCamera(): void {
    const cam = this.cameras.main;
    cam.setSize(this.scale.width, this.scale.height);
    cam.setZoom(view.zoom);
  }

  private bestText(): string {
    try {
      const b = JSON.parse(localStorage.getItem(BEST_KEY) || 'null');
      if (b) return L(`最佳记录：${this.fmtTime(b.time)}，${b.realm}，斩妖 ${b.kills}`, `Best: ${this.fmtTime(b.time)}, ${b.realm}, ${b.kills} slain`);
    } catch { /* storage unavailable */ }
    return '';
  }

  private fmtTime(t: number): string {
    t = Math.floor(t);
    return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  }

  // ---------------------------------------------------------------- main loop
  update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 1 / 30);
    const kk = Math.exp(-dt * 16);
    this.kick.x *= kk; this.kick.y *= kk;
    this.cameras.main.setFollowOffset(-snap(this.look.x + this.kick.x), -snap(this.look.y + this.kick.y));
    const v = this.cameras.main.worldView;
    const bx = Math.floor(v.x) - 32, by = Math.floor(v.y) - 32;
    this.bg.setPosition(bx, by).setSize(Math.ceil(v.width) + 64, Math.ceil(v.height) + 64);
    this.bg.tilePositionX = bx;
    this.bg.tilePositionY = by;

    this.stage.lite = isLite();
    if (fxLevel() === 1) this.stage.q = Math.min(this.stage.q, 0.35);
    const t0 = performance.now();
    if (this.role === 'guest') {
      this.guestFrame(dt);
      const t1 = performance.now();
      this.scenery(dt);
      const t2 = performance.now();
      this.draw(dt);
      perf.segments(t1 - t0, t2 - t1, performance.now() - t2);
      return;
    }
    if (this.state === 'play') {
      if (this.stop > 0) this.stop -= dt;
      else if (this.slowT > 0) { this.slowT -= dt; this.sim(dt * 0.3); }
      else this.sim(dt);
      const p = this.me;
      hud.update({ hp: p.hp, mhp: p.mhp, xp: this.team.xp, next: this.team.next, realm: realmName(this.team.level), time: this.t, kills: this.kills, ult: p.ult / this.ultNeed(p) });
      hud.combat({ charge: p.cb.charge, max: DODGE.max, counter: p.cb.counter > 0, auto: settings.atk === 'auto' });
      karmaHud(p.karma.v, p.karma.path, karmaLabel(p.karma));
      if (this.heroes.some((h) => this.owes(h)) && this.state === 'play') this.openLevelUp();
    }
    const t1 = performance.now();
    this.scenery(dt);
    const t2 = performance.now();
    this.draw(this.state === 'play' && this.stop <= 0 ? dt : 0);
    if (this.role === 'host') this.sendSnap();
    perf.segments(t1 - t0, t2 - t1, performance.now() - t2);
  }

  private sim(dt: number): void {
    if (Math.floor(this.t) !== Math.floor(this.t + dt))
      for (const h of this.heroes) {
        h.win.push(h.winCur);
        if (h.win.length > 30) h.win.shift();
        h.winCur = 0;
        const last = h.win.slice(-5);
        h.peakDps = Math.max(h.peakDps, last.reduce((a, b) => a + b, 0) / 5);
      }
    this.t += dt;
    const local = readInput();
    for (const p of this.heroes) {
      const inp = p.remote ? p.inp : local;
      const sp = SPEED * p.S.spd * soulSpeed(p) * p.slow * (p.dg.has('beishui') && p.hp < p.mhp * 0.4 ? 1.2 : 1);
      if (!p.remote) { p.act = this.localAct(); p.inp = { x: inp.x, y: inp.y }; }
      if (!p.down) {
        if (!this.combat.move(p, dt)) { p.x += inp.x * sp * dt; p.y += inp.y * sp * dt; }
        this.trial?.clamp(p, 8);
        if (inp.x || inp.y) {
          p.dx = inp.x; p.dy = inp.y;
          p.anim += dt * 8;
          if (Math.abs(inp.x) > 0.1) p.face = inp.x < 0 ? -1 : 1;
        }
        if (this.pull && this.pull.t > 0 && !this.pull.e.dead) {
          const dx = this.pull.e.x - p.x, dy = this.pull.e.y - p.y, l = Math.hypot(dx, dy) || 1;
          if (l > 30) { p.x += (dx / l) * 48 * dt; p.y += (dy / l) * 48 * dt; }
        }
        p.inv -= dt;
        p.rebirthT -= dt;
        p.heat = Math.max(0, p.heat - dt * 6);
        p.trailT -= dt;
        if (p.trailT <= 0) { p.trailT = 0.25; p.trail.push([p.x, p.y]); if (p.trail.length > 12) p.trail.shift(); }
        if (!p.noHeal && (!this.trial || this.trial.fighting)) p.hp = Math.min(p.mhp, p.hp + p.S.regen * healMul(this.jie) * dt);
        p.stealT -= dt;
        if (p.stealT <= 0) { p.stealT = 1; p.stealAcc = 0; }
        if (p.shieldN < p.S.shieldMax && !p.noHeal) {
          p.shieldT -= dt;
          if (p.shieldT <= 0) { p.shieldN++; p.shieldT = p.S.shieldCd * shieldCdMul(this.jie); }
        } else p.shieldT = p.S.shieldCd * shieldCdMul(this.jie);
        const busy = !!(inp.x || inp.y) || p.cb.dashT > 0 || p.act.mode === 2;
        // 试炼里不能打坐（否则可以在传送门前坐着刷功法），但「不动明王」还要知道站了多久
        if (this.trial) p.med.still = busy ? 0 : p.med.still + dt;
        else this.tickMeditation(p, busy, dt);
      } else { medStand(p.med); p.cb.dashT = 0; }
      p.img.setPosition(snap(p.x), snap(p.y) - HERO_LIFT).setFlipX((p.cb.swing > 0 ? p.cb.face : p.face) < 0).setTexture(this.heroTex(p)).setDepth(p.y + 8);
      // 出招和冲刺时身子前倾
      p.img.setRotation(p.down ? -Math.PI / 2 : p.cb.dashT > 0 ? 0.3 * p.face : p.cb.swing > 0 ? 0.22 * p.cb.face * Math.sin((p.cb.swing / 0.16) * Math.PI) : 0);
      p.img.setAlpha(p.down ? 0.6 : p.inv > 0 && Math.floor(this.t * 20) % 2 ? 0.4 : 1);
      if (p.down) p.img.setTint(0x808890);
      else if (p.karma.path) p.img.setTint(HERO_TINT[p.karma.path]);
      // 两人选了同一个角色时，队友偏蓝一点好分清
      else if (p.idx === 1 && heroById(p.meta.hero) === heroById(this.heroes[0].meta.hero)) p.img.setTint(0xc8e0ff);
      else p.img.clearTint();
      p.shadow.setPosition(snap(p.x), snap(p.y) + HERO_FOOT);
    }
    this.tickRevive(dt);

    if (this.trial) { this.trial.update(dt); if ((this.state as string) === 'over') return; }
    else { this.spawner(dt); this.daoTick(dt); this.updateEvent(dt); this.karmaTick(dt); }
    if (this.pull) { this.pull.t -= dt; if (this.pull.t <= 0) this.pull = null; }
    if (this.cleared) {
      this.jieT -= dt;
      if (this.jieT <= 0) {
        this.jieT = 180;
        this.jie++;
        this.banner(L(`劫数 · 第 ${this.jie} 重`, `Tribulation · Tier ${this.jie}`), '#ff4d5e', 2600);
        this.toast(L(`妖魔更强更快，结算灵石 +${25 * this.jie}%`, `Demons grow stronger and faster. Spirit stones +${25 * this.jie}%`), 4000);
        this.snd('boss');
      }
    }
    this.buildGrid();
    // 完美闪避后的片刻，妖怪、弹幕和落点都慢下来，只有人是快的
    this.updateEnemies(this.focusT > 0 ? dt * DODGE.focusK : dt);
    this.focusT -= dt;
    for (const h of this.heroes) if (!h.down) {
      this.combat.attack(h, h.S.cd);
      const sealed = !!this.trial?.sealed;
      if (sealed) for (const w of h.skills) w.seal = Math.max(w.seal ?? 0, 0.1);
      this.updateSkills(h, dt);
      if (!sealed) { this.seize.tick(h, dt, h.S.cd); this.dgTick(h, dt); }
    }
    this.updateOrbs(dt);
    this.updateShades(dt);
    this.updateCorpses(dt);
    for (const g of this.ghosts) { g.life -= dt; g.img.setAlpha(Math.max(0, 0.5 * (g.life / 0.28))); if (g.life <= 0) this.pool.put(g.img); }
    this.ghosts = this.ghosts.filter((g) => g.life > 0);
    this.tickNight(dt);
    this.forms.update(dt);
    this.updateProjs(dt);
    this.updatePickups(dt);
    this.cleanup();
  }

  /** 打坐顿悟：松开摇杆入定，悟满换一次额外的功法选择 */
  private tickMeditation(p: Hero, moving: boolean, dt: number): void {
    let crowd = 0;
    if (!moving && p.med.still >= MED.settle) this.query(p.x, p.y, MED.crowdR, () => { crowd++; });
    const was = sitting(p.med);
    if (!tickMed(p.med, moving, crowd, dt)) {
      if (!was && sitting(p.med) && !p.med.told) {
        p.med.told = true;
        this.toast(L('盘膝打坐：静坐越久悟得越快，悟满可多选一次功法。小心被围！', 'Meditating: the longer you sit, the faster insight comes; fill it for an extra technique pick. Don\'t get surrounded!'), 3600, p);
      }
      return;
    }
    p.pending++;
    this.banner(this.heroes.length > 1 ? (p.idx === 0 ? L('房主 · 顿悟！', 'Host · Epiphany!') : L('队友 · 顿悟！', 'Partner · Epiphany!')) : L('顿悟 · 灵台清明', 'Epiphany · A Clear Mind'), '#c8a8ff', 2000);
    this.snd('level', p);
    this.addFx({ kind: 'flashRing', x: p.x, y: p.y, r: 46, life: 0.5, ml: 0.5, color: 0xc8a8ff });
    this.burst(p.x, p.y - 6, 0xc8a8ff, 16, 60);
    this.query(p.x, p.y, 46, (e) => { if (!e.boss) { const dx = e.x - p.x, dy = e.y - p.y, l = Math.hypot(dx, dy) || 1; e.kx += (dx / l) * 140; e.ky += (dy / l) * 140; } });
  }

  /** co-op: stand next to a fallen partner to help them up */
  private tickRevive(dt: number): void {
    for (const h of this.heroes) {
      if (!h.down) continue;
      const near = this.heroes.some((o) => o !== h && !o.down && (o.x - h.x) ** 2 + (o.y - h.y) ** 2 < 26 * 26);
      h.reviveT = near ? h.reviveT + dt : Math.max(0, h.reviveT - dt * 0.5);
      if (h.reviveT >= REVIVE_TIME) {
        h.down = false;
        h.reviveT = 0;
        h.hp = h.mhp * 0.5;
        h.inv = 2;
        this.banner(h.idx === 0 ? L('房主被扶起来了', 'The host is back on their feet') : L('队友被扶起来了', 'Your partner is back on their feet'), '#7fffa0', 1800);
        this.snd('level');
        this.addFx({ kind: 'flashRing', x: h.x, y: h.y, r: 40, life: 0.4, ml: 0.4, color: 0x7fffa0 });
      }
    }
  }

  // ---------------------------------------------------------------- spawning
  /** 难度走到第几秒：普通局就是时间，试炼看层数 */
  private get pow(): number { return this.trial ? this.trial.power : this.t; }
  private hpMul(): number { return (1 + this.pow / 45 + (this.pow / 150) ** 2.2) * (this.trial ? 1 : this.map.tier) * (this.heroes.length > 1 ? COOP_HP : 1); }

  /** 天道压制：每秒看一次小怪死在多远，还没走近就被清光，就让新怪更硬 */
  private daoTick(dt: number): void {
    const a = this.daoAcc;
    a.t += dt;
    if (a.t < 1) return;
    this.dao = daoStep(this.dao, this.t, this.lh, a.n ? a.sum / a.n : 0, a.n);
    this.daoPeak = Math.max(this.daoPeak, this.dao);
    a.t = a.sum = a.n = 0;
    // 每翻一倍提示一次，让玩家知道怪变硬是因为自己太强
    if (this.dao >= a.shown * 2) {
      a.shown *= 2;
      this.toast(L(`天道压制 ×${a.shown}：你清怪太快，妖魔随之变强`, `Heaven's Balance ×${a.shown}: you clear too fast, so demons grow tougher`), 2600);
    } else if (this.dao < a.shown / 2.5) a.shown = Math.max(1, a.shown / 2);
  }

  // ---------------------------------------------------------------- 瓶颈与道果
  /** 经验卡在大境界前：心魔现身，照着你伤害最高的流派出招 */
  private summonXinmo(): void {
    const near = this.alive()[(R() * this.alive().length) | 0] ?? this.me;
    const style = this.xinmoStyle(near);
    const e = this.spawn('xinmo', 1, R() * TAU, undefined, 1, near);
    e.hp = e.mhp = this.teamDps() * XINMO_SEC + 60 * this.hpMul();
    e.dmg = Math.max(e.dmg, near.mhp * 0.12);
    e.scale = 1.5 * BODY; e.img.setScale(e.scale); e.r = 9;
    e.cdx = SCHOOL_ORDER.indexOf(style);
    e.atkT = 2.5;
    e.label = this.add.text(0, 0, `${L('心魔', 'Heart Demon')} · ${XINMO_STYLE_NAME[style]}`, { fontFamily: 'system-ui, sans-serif', fontSize: '8px', color: '#e0b0ff', stroke: '#000000', strokeThickness: 2 })
      .setOrigin(0.5, 1).setResolution(6).setDepth(1e6 - 1);
    this.xinmo = e;
    this.banner(L(`瓶颈 · ${majorRealm(this.team.level + 1)}`, `Bottleneck · ${majorRealm(this.team.level + 1)}`), '#c070ff', 2600);
    this.toast(L(`心魔现身，用你的${XINMO_STYLE_NAME[style]}来打你。斩了它才能突破，突破时可选一枚道果`, `Your heart demon appears and fights with your own ${XINMO_STYLE_NAME[style]}. Slay it to break through and claim a Dao Fruit`), 5000);
    this.snd('boss');
  }

  private xinmoStyle(h: Hero): XinmoStyle {
    let best: XinmoStyle = 'sword', bv = -1;
    for (const s of SCHOOL_ORDER) { const v = h.dmgSchool[s] ?? 0; if (v > bv) { bv = v; best = s; } }
    return best;
  }

  private xinmoSlain(e: Enemy): void {
    this.xinmo = null;
    this.gate = this.team.level + 1;
    e.label?.destroy(); e.label = undefined;
    this.toast(L('心魔已斩，境界突破', 'Heart demon slain. Breaking through'), 2600);
    // 卡住的经验现在可以过关了
    this.time.delayedCall(300, () => this.gainXp(this.me, 0));
  }

  /** 心魔出招：剑气扇射、落雷、火球、冲撞、困阵，离得太远就瞬移到你身边 */
  private xinmoAI(e: Enemy, p: Hero, _dt: number, nx: number, ny: number, l: number, vx: number, vy: number): [number, number] {
    const style = SCHOOL_ORDER[e.cdx] as XinmoStyle;
    // 拖太久心魔自散，照样突破，不让升级卡死
    if (e.age > XINMO_WEAK.gone) { this.kill(e, { by: p, tags: [], x: e.x, y: e.y, noProc: true }); return [0, 0]; }
    if (l > 200) {
      const a = R() * TAU;
      this.burst(e.x, e.y, 0x8a4ab0, 14, 70);
      e.x = p.x + Math.cos(a) * 90; e.y = p.y + Math.sin(a) * 90;
      this.burst(e.x, e.y, 0x8a4ab0, 14, 70);
      return [0, 0];
    }
    // 冲撞：先蓄力（站定、地上有红线），再沿红线冲出去
    if (e.st === 1) { if (e.stT <= 0) { e.st = 2; e.stT = 0.6; this.snd('dash'); } return [0, 0]; }
    if (e.st === 2) {
      if (e.stT <= 0) { e.st = 0; e.atkT = 2.2; }
      return [Math.cos(e.ph) * 210, Math.sin(e.ph) * 210];
    }
    if (e.atkT > 0) return l < 60 ? [-ny * e.spd, nx * e.spd] : [vx, vy];
    e.atkT = 2.6 + R() * 0.8;
    const d = e.dmg;
    if (style === 'sword') {
      const a0 = Math.atan2(ny, nx);
      for (let i = -2; i <= 2; i++) this.shoot(e.x, e.y, a0 + i * 0.22, 110, d * 0.6, 'ebolt');
    } else if (style === 'thunder') {
      this.hazards.push({ kind: 'strike', x: p.x, y: p.y, r: 17, delay: 1.0, life: 0, dmg: d, tick: 0 });
      for (let i = 0; i < 3; i++) { const a = R() * TAU, r = 30 + R() * 30; this.hazards.push({ kind: 'strike', x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, r: 17, delay: 1.2 + i * 0.15, life: 0, dmg: d, tick: 0 }); }
    } else if (style === 'fire') {
      for (let i = 0; i < 3; i++) { const a = R() * TAU, r = i ? 26 + R() * 24 : 0; this.hazards.push({ kind: 'slam', x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, r: 24, delay: 1.2 + i * 0.2, life: 0, dmg: d, tick: 0 }); }
    } else if (style === 'body') {
      e.st = 1; e.stT = 0.7; e.ph = Math.atan2(ny, nx);
      this.hazards.push({ kind: 'beam', x: e.x, y: e.y, r: 10, delay: 0.7, life: 0, dmg: d * 1.2, tick: 0, ang: e.ph, len: 150 });
    } else {
      // 困阵：一圈落点围住你，留一个缺口
      const gap = (R() * 8) | 0;
      for (let i = 0; i < 8; i++) if (i !== gap) { const a = (i / 8) * TAU; this.hazards.push({ kind: 'slam', x: p.x + Math.cos(a) * 40, y: p.y + Math.sin(a) * 40, r: 18, delay: 1.3, life: 0, dmg: d, tick: 0 }); }
      this.hazards.push({ kind: 'slam', x: p.x, y: p.y, r: 22, delay: 1.9, life: 0, dmg: d * 1.3, tick: 0 });
    }
    return [0, 0];
  }

  /** 突破时的道果三选一：没拿过的里随机三枚 */
  private daoguoOpts(h: Hero): Opt[] {
    const pool = DAOGUO.filter((d) => !h.dg.has(d.id)).sort(() => R() - 0.5).slice(0, 3);
    const out: Opt[] = pool.map((d) => ({ kind: 'daoguo', id: d.id }));
    if (!out.length) out.push({ kind: 'insight', id: 'insight' });
    return out;
  }

  private offerDaoguo(h: Hero): void {
    h.opts = this.daoguoOpts(h);
    if (h.opts[0].kind !== 'daoguo') { h.dgQ = 0; h.pending++; this.offerPick(h); return; }
    const opts = h.opts.map((o) => this.describe(h, o));
    const title = `${L('道果', 'Dao Fruit')} · ${majorRealm(this.team.level)}`;
    const duals = [...h.duals].map((id) => DUALS.find((d) => d.id === id)!.name);
    if (h.remote) {
      if (this.link?.peer) this.link.send({ t: 'lvl', title, opts, rerolls: -1, counts: h.counts, duals });
      else this.autoPick(h);
      return;
    }
    hud.showLevelUp(title, opts, -1, h.counts, duals, (i) => { sfx('click'); this.pick(h, i); }, () => {});
  }

  /** 一道穿透剑气（剑意溢出、反震用） */
  private qiBolt(by: Hero, x: number, y: number, ang: number, dmg: number, pierce: number): void {
    const img = this.pool.get('qi0').setRotation(ang).setTint(0xc8f4ff);
    this.projs.push({ kind: 'qi', img, x, y, vx: Math.cos(ang) * 200, vy: Math.sin(ang) * 200, life: 0.7, dmg, pierce, hit: new Set(), tags: ['sword'], tx: 0, ty: 0, r: 5, noProc: true, by });
  }

  /** 反震：护盾或闪避挡下一击时放一圈剑气 */
  private recoil(p: Hero): void {
    if (!p.dg.has('fanzhen')) return;
    const dmg = 12 + 5 * this.team.level;
    for (let i = 0; i < 12; i++) this.qiBolt(p, p.x, p.y, (i / 12) * TAU, dmg, 4);
  }

  private dgKill(h: Hero, e: Enemy): void {
    if (!h.dg.size) return;
    if (h.dg.has('leiyin') && ++h.lyN >= LEIYIN_EVERY) {
      h.lyN = 0;
      const v = this.viewOf(h);
      let best: Enemy | null = null;
      for (const x of this.enemies) if (!x.dead && x !== e && x.beast === undefined && v.contains(x.x, x.y) && (!best || x.hp > best.hp)) best = x;
      if (best) this.strike(h, best.x, best.y, 20, (this.teamDps() * 1.5) / Math.max(1, h.S.might));
    }
    if (h.dg.has('shayi')) {
      h.syN += 1;
      if (h.syN >= SHAYI.need && h.syT <= 0) { h.syN = 0; h.syT = SHAYI.dur; this.toast(L('杀意 · 冷却翻倍 5 秒', 'Frenzy · skills cool down twice as fast for 5 s'), 1500, h); }
    }
    if (h.dg.has('yinyao') && !e.boss && R() < 0.15) {
      const r = 30, dmg = e.mhp * 0.25;
      this.addFx({ kind: 'boom', x: e.x, y: e.y, r, life: 0.3, ml: 0.3, color: 0xff8a3d });
      this.query(e.x, e.y, r, (x) => { if (x !== e && !x.boss) this.hurt(x, dmg / Math.max(1, h.S.might), { by: h, tags: ['fire'], x: e.x, y: e.y, kb: 1.5, noProc: true }); });
    }
  }

  private dgTick(h: Hero, dt: number): void {
    if (!h.dg.size) return;
    if (h.syT > 0) h.syT -= dt;
    h.syN = Math.max(0, h.syN - SHAYI.decay * dt);
    if (h.dg.has('budong') && h.med.still > 0.4) {
      h.bdT -= dt;
      if (h.bdT <= 0) { h.bdT = 1; this.shockwave(h, h.x, h.y, 36, 8 + 3 * this.team.level, 2.5, ['body'], true); }
    } else h.bdT = 0.3;
  }

  private spawner(dt: number): void {
    const t = this.t;
    const coop = this.heroes.length > 1 ? COOP_SPAWN : 1;
    const target = Math.min(MAX_ENEMIES, (10 + t * 0.7) * coop);
    this.spawnAcc += dt * Math.min(45 * coop, (1.2 + t / 12) * coop);
    while (this.spawnAcc >= 1) {
      this.spawnAcc--;
      if (this.enemies.length < target) this.spawn(this.pickType());
    }
    this.eliteT -= dt;
    if (this.eliteT <= 0) {
      this.eliteT = eliteGap(t);
      // 精英小队：同一个方向一起来，词缀各不相同
      const n = Math.min(6, squadSize(t, this.jie) + lh.squad(this.lh)), a = R() * TAU, near = this.alive()[(R() * this.alive().length) | 0];
      for (let i = 0; i < n; i++) this.spawn(this.pickType(), 1, a + (i - (n - 1) / 2) * 0.18, undefined, 1, near);
      if (n > 1) this.toast(L(`精英小队来袭 · ${n} 只`, `Elite squad incoming · ${n}`), 2200);
    }
    if (t >= SPECIAL_FROM) {
      this.specialT = Math.min(this.specialT, specialGap(t, this.jie)) - dt;
      if (this.specialT <= 0) { this.specialT = specialGap(t, this.jie); this.spawnSpecials(); }
    }
    // 场上还有 Boss 没打死时不倒计时，避免几个 Boss 叠在一起追人
    if (!this.enemies.some((e) => e.boss && !e.dead && e.beast === undefined)) this.bossT -= dt;
    if (this.bossT <= 0) {
      this.bossT = 180;
      const def = BOSSES.find((b) => b.id === this.map.bosses[this.bosses % this.map.bosses.length])!;
      const guard = this.bosses === 2 && !this.cleared;
      const e = this.spawn(def.id, 2, undefined, undefined, guard ? 2.2 : 1);
      if (guard) { e.guardian = true; e.def = { ...e.def, name: GUARD + def.name }; }
      this.music('boss');
      this.banner(guard ? L(`${this.map.name}镇守 ${def.name} 现身`, `${this.map.name}'s guardian, ${def.name}, appears`) : L(`${def.name} 现身`, `${def.name} appears`), '#ff4d5e', 2600);
      this.toast(`${def.tip}${L('。', '. ')}${resistText(def.resist)}`, 5000);
      this.snd('boss');
      this.shake(400, 0.01);
      this.bossIntro(e);
      this.giveMechs(e);
    }
    // 兽潮每 50 秒一次，5 分钟后换着阵型来
    if (Math.floor((t - dt) / 50) !== Math.floor(t / 50) && t > 20) this.wave(pickWave(t, this.lastWave));
  }

  private wave(w: Wave): void {
    this.lastWave = w;
    const t = this.t;
    const n = Math.min(60, 18 + Math.floor(t / 15));
    const type = this.pickType();
    if (t >= 300) this.toast(WAVE_NAME[w], 1800);
    // 兽潮可以越过平时的上限，但不能无限堆（手机性能）
    const room = Math.max(0, MAX_ENEMIES + 80 - this.enemies.length);
    if (!room) return;
    const per = Math.ceil(room / Math.max(1, this.alive().length));
    for (const h of this.alive()) {
      const v = this.viewOf(h), far = Math.hypot(v.width, v.height) / 2 + 20;
      const start = this.enemies.length;
      const full = () => this.enemies.length - start >= per;
      const at = (a: number, d: number) => ({ x: h.x + Math.cos(a) * d, y: h.y + Math.sin(a) * d });
      if (w === 'ring') for (let i = 0; i < n && !full(); i++) this.spawn(type, 0, (i / n) * TAU, undefined, 1, h);
      else if (w === 'double') {
        for (let i = 0; i < n && !full(); i++) this.spawn(type, 0, 0, at((i / n) * TAU, far), 1, h);
        for (let i = 0; i < n && !full(); i++) this.spawn(type, 0, 0, at(((i + 0.5) / n) * TAU, far + 36), 1, h);
      } else if (w === 'stampede') {
        // 一群狂奔的妖怪从同一个方向冲过来
        const a = R() * TAU;
        for (let i = 0; i < n && !full(); i++) {
          const e = this.spawn(type, 0, 0, at(a + (R() - 0.5) * 0.7, far + R() * 40), 1, h);
          e.berserk = true;
        }
      } else if (w === 'wall') {
        // 一整面妖墙，宽过画面，从一侧压过来
        const a = R() * TAU, px = -Math.sin(a), py = Math.cos(a), c = at(a, far), wd = Math.max(v.width, v.height) * 1.3;
        for (let i = 0; i < n * 1.5 && !full(); i++) {
          const k = (i / (n * 1.5) - 0.5) * wd;
          this.spawn(type, 0, 0, { x: c.x + px * k, y: c.y + py * k }, 1, h);
        }
      } else {
        const a = R() * TAU;
        for (const s of [0, Math.PI]) for (let i = 0; i < n * 0.6 && !full(); i++) this.spawn(type, 0, 0, at(a + s + (R() - 0.5) * 0.6, far + R() * 30), 1, h);
      }
    }
  }

  /** 后期特殊妖怪：夔牛、火狻猊、墨麒麟 */
  private spawnSpecials(): void {
    const t = this.t, n = specialCount(t, this.jie);
    const kinds = ['gu', 'rider', 'shaman'];
    const key = kinds[(R() * kinds.length) | 0];
    const cnt = key === 'gu' ? n * 3 : key === 'shaman' ? Math.max(1, Math.ceil(n / 2)) : n;
    const a = R() * TAU;
    for (let i = 0; i < cnt; i++) this.spawn(key, 0, a + (R() - 0.5) * 1.2);
  }

  private pickType(): string {
    const list = Object.entries(this.map.roster).filter(([k, [from]]) => ENEMIES[k] && this.pow >= from);
    let sum = list.reduce((s, [, [, w]]) => s + w, 0) * R();
    for (const [k, [, w]] of list) if ((sum -= w) <= 0) return k;
    return list[0]?.[0] ?? 'wolf';
  }

  /** 局内事件：大约每 110 秒一次，Boss 在场时顺延 */
  private updateEvent(dt: number): void {
    const ev = this.event;
    if (!ev) {
      this.eventT -= dt;
      if (this.eventT > 0) return;
      if (this.enemies.some((e) => e.boss && !e.dead) || this.bossT < 40) { this.eventT = 10; return; }
      const kinds = (['thunder', 'tide', 'array', 'rat'] as const).filter((k) => k !== this.lastEvent);
      this.startEvent(kinds[(R() * kinds.length) | 0]);
      return;
    }
    ev.t += dt;
    ev.tick -= dt;
    const left = Math.ceil(ev.dur - ev.t);
    const alive = this.alive();
    if (ev.kind === 'thunder') {
      if (ev.tick <= 0) {
        ev.tick = 1.3;
        const dmg = (10 + this.t / 25) * thunderMul(this.heroes.map((x) => x.karma));
        for (const h of alive) {
          this.hazards.push({ kind: 'strike', x: h.x, y: h.y, r: 16, delay: 1.0, life: 0, dmg, tick: 0 });
          for (let i = 0; i < 2; i++) { const a = R() * TAU; this.hazards.push({ kind: 'strike', x: h.x + Math.cos(a) * 30, y: h.y + Math.sin(a) * 30, r: 16, delay: 1.2, life: 0, dmg, tick: 0 }); }
        }
      }
      this.tracker(L(`天雷劫 · 剩 ${left} 秒 · 被劈 ${ev.hits} 次（≤2 次有赏）`, `Heavenly Tribulation · ${left}s left · struck ${ev.hits} times (≤2 for a reward)`), 1 - ev.t / ev.dur);
      if (ev.t >= ev.dur) this.endEvent(ev.hits <= 2, L('渡过天雷劫', 'Tribulation weathered'));
    } else if (ev.kind === 'tide') {
      const rest = this.enemies.filter((e) => e.tide && !e.dead).length;
      if (ev.tick <= 0) { ev.tick = 0.25; this.tracker(L(`妖潮 · 剩 ${rest} 只 · ${left} 秒`, `Demon Tide · ${rest} left · ${left}s`), 1 - ev.t / ev.dur); }
      if (rest === 0 && ev.t > 3) this.endEvent(true, L('击退妖潮', 'Demon Tide repelled'));
      else if (ev.t >= ev.dur) { for (const e of this.enemies) e.tide = false; this.endEvent(false, L('妖潮', 'Demon Tide')); }
    } else if (ev.kind === 'array') {
      const z = ev.zone!;
      if (alive.some((h) => (h.x - z.x) ** 2 + ((h.y - z.y) * 1.25) ** 2 < z.r * z.r)) ev.prog += dt;
      z.d0 = ev.prog / 12;
      if (ev.tick <= 0) { ev.tick = 0.25; this.tracker(L(`守阵 · 站进金色法阵 ${Math.floor(ev.prog)}/12 秒 · 剩 ${left} 秒`, `Hold the Array · stand in the golden circle ${Math.floor(ev.prog)}/12s · ${left}s left`), ev.prog / 12); }
      if (ev.prog >= 12) this.endEvent(true, L('法阵已成', 'Array complete'));
      else if (ev.t >= ev.dur) this.endEvent(false, L('守阵', 'Hold the Array'));
    } else {
      const r = ev.rat!;
      if (ev.tick <= 0) { ev.tick = 0.25; this.tracker(L(`寻宝灵鼠 · 追上它 · 剩 ${left} 秒`, `Treasure Rat · catch it · ${left}s left`), 1 - ev.t / ev.dur); }
      if (ev.done) this.endEvent(true, '');
      else if (ev.t >= ev.dur) {
        if (!r.dead) { r.dead = true; r.hp = 0; r.label?.destroy(); r.label = undefined; this.burst(r.x, r.y, 0xf0c060, 20, 80); }
        this.endEvent(false, L('灵鼠逃走了', 'The rat got away'));
      }
    }
  }

  private startEvent(kind: GameEvent['kind']): void {
    const ev: GameEvent = { kind, t: 0, dur: 20, tick: 0, hits: 0, prog: 0 };
    this.lastEvent = kind;
    const h = this.alive()[0] ?? this.me;
    if (kind === 'thunder') { ev.dur = 20; this.banner(L('天雷劫', 'Heavenly Tribulation'), '#8ad8ff', 2000); this.flash(300, 180, 220, 255); }
    else if (kind === 'tide') {
      ev.dur = 35;
      this.banner(L('妖潮来袭', 'Demon Tide Incoming'), '#ff8a3d', 2000);
      const n = Math.round(40 * (this.heroes.length > 1 ? COOP_SPAWN : 1)), base = R() * TAU, type = this.pickType();
      for (let i = 0; i < n; i++) {
        const e = this.spawn(type, 0, base + (R() - 0.5) * 1.1, undefined, 1.5);
        e.tide = true;
        e.spd *= 1.25;
      }
    } else if (kind === 'array') {
      ev.dur = 35;
      const a = R() * TAU;
      ev.zone = { kind: 'zone', x: h.x + Math.cos(a) * 90, y: h.y + Math.sin(a) * 90, r: 32, delay: 0, life: 1, dmg: 0, tick: 0, d0: 0 };
      this.hazards.push(ev.zone);
      this.banner(L('守阵 · 站进金色法阵', 'Hold the Array · Stand in the Golden Circle'), '#f0c060', 2000);
    } else {
      ev.dur = 25;
      const r = this.spawn('wolf', 0, R() * TAU, undefined, 20, h);
      r.treasure = true;
      r.img.setScale(0.8);
      r.def = { ...r.def, name: L('寻宝灵鼠', 'Treasure Rat'), color: '#f0c060' };
      r.label = this.add.text(r.x, r.y, r.def.name, { fontFamily: 'sans-serif', fontSize: '8px', color: '#ffe080', stroke: '#000', strokeThickness: 2, resolution: 6 }).setOrigin(0.5, 1).setDepth(2e5);
      ev.rat = r;
      this.banner(L('寻宝灵鼠出没', 'A Treasure Rat Appears'), '#f0c060', 2000);
    }
    this.event = ev;
    this.snd('chest');
  }

  private endEvent(ok: boolean, what: string): void {
    const ev = this.event!;
    this.event = null;
    this.eventT = 110;
    this.tracker(null);
    if (ev.zone) this.hazards = this.hazards.filter((z) => z !== ev.zone);
    if (!ok) { if (what) this.toast(L(`${what}失败`, `${what} failed`), 2200); return; }
    const h = this.alive()[0] ?? this.me;
    if (ev.kind === 'thunder') for (const x of this.alive()) this.karmaAdd(x, KARMA.thunder, L('渡劫有成', 'Tribulation passed'));
    if (ev.kind === 'thunder' || ev.kind === 'tide') {
      this.dropItem('chest', h.x + 14, h.y, true);
      this.bonusStones += 30;
    } else if (ev.kind === 'array') {
      for (const x of this.heroes) { x.pending++; if (!x.down) x.hp = x.mhp; }
      this.bonusStones += 30;
    }
    if (what) this.banner(L(`${what} · 获得奖励`, `${what} · Reward`), '#f0c060', 2000);
    this.snd('realm');
  }

  /** Boss 绝招：每个 Boss 一招，带名字、闪屏和大范围预警 */
  private bossSkill(e: Enemy, p: Hero): void {
    const dmg = e.dmg * 1.2;
    const id = e.bossDef!.id;
    if (id === 'bloodDemon') {
      this.banner(L('血河倒卷', 'Blood River Reversal'), '#ff3050', 1400);
      this.flash(250, 120, 0, 20);
      const off = R() * TAU;
      for (let w = 0; w < 2; w++)
        for (let i = 0; i < 6; i++)
          this.hazards.push({ kind: 'beam', x: e.x, y: e.y, r: 9, delay: 1.1 + w * 0.8, life: 0, dmg, tick: 0, ang: off + (i * TAU) / 6 + w * (TAU / 12), len: 240 });
    } else if (id === 'fox') {
      this.banner(L('狐媚惑心', 'Bewitching Fox Charm'), '#ff8ad0', 1400);
      this.flash(300, 255, 120, 200);
      this.pull = { e, t: 1.8 };
      for (let w = 0; w < 2; w++) {
        const off = R() * TAU;
        this.time.delayedCall(400 + w * 700, () => { if (!e.dead) for (let i = 0; i < 18; i++) if (i % 6) this.shoot(e.x, e.y, off + (i * TAU) / 18, 42, e.dmg * 0.6, 'foxfire'); });
      }
    } else if (id === 'roc') {
      this.banner(L('九天雷暴', 'Ninefold Thunderstorm'), '#8ad8ff', 1400);
      this.flash(200, 180, 220, 255);
      const par = R() < 0.5 ? 0 : 1, S = 34;
      for (const h of this.alive())
        for (let i = -3; i <= 3; i++)
          for (let j = -3; j <= 3; j++) {
            const x = h.x + i * S, y = h.y + j * S * 0.8;
            const first = (i + j + 8) % 2 === par;
            this.hazards.push({ kind: 'strike', x, y, r: 17, delay: first ? 1.4 : 2.6, life: 0, dmg, tick: 0 });
          }
    } else if (id === 'taotie') {
      this.banner(L('饕餮吞天', 'Taotie Devours the Sky'), '#c8a0ff', 1400);
      this.flash(250, 120, 60, 200);
      this.devour(e);
    } else if (id === 'zhulong') {
      this.banner(L('烛阴闭目 · 长夜降临', 'The Torch Dragon Closes Its Eyes · Night Falls'), '#ff8a3d', 1600);
      this.toast(L('三秒前走过的路会燃起烛火，别走回头路，也别站着不动', 'The path you walked 3s ago bursts into flame. Don\'t backtrack, and don\'t stand still'), 3600);
      this.nightDmg = e.dmg * 0.4;
      this.night(9);
    } else if (id === 'painter') {
      this.banner(L('江山入画', 'Into the Painting'), '#f4f0e6', 1400);
      this.flash(250, 240, 236, 220);
      this.toast(L('待在墨圈里！圈外的留白会伤人，墨圈越收越小', 'Stay inside the ink circle! The blank paper outside hurts, and the circle keeps shrinking'), 3200);
      // 两人离得近就画进同一幅画卷，远了各画一幅
      const al = this.alive();
      if (al.length > 1 && Math.hypot(al[0].x - al[1].x, al[0].y - al[1].y) < 110)
        this.hazards.push({ kind: 'scroll', x: (al[0].x + al[1].x) / 2, y: (al[0].y + al[1].y) / 2, r: 140, delay: 1.2, life: SCROLL_LIFE, dmg: e.dmg * 0.45, tick: 0, len: 140 });
      else for (const h of al) this.hazards.push({ kind: 'scroll', x: h.x, y: h.y, r: 120, delay: 1.2, life: SCROLL_LIFE, dmg: e.dmg * 0.45, tick: 0, len: 120, who: h });
    } else {
      this.banner(L('山崩地裂', 'Earthsplitter'), '#c8a070', 1400);
      this.shake(500, 0.012);
      for (let i = 0; i < 4; i++) this.hazards.push({ kind: 'beam', x: e.x, y: e.y, r: 11, delay: 1.2, life: 0, dmg, tick: 0, ang: (i * TAU) / 4 + (R() < 0.5 ? 0 : TAU / 8), len: 260 });
      for (let i = 0; i < 8; i++) {
        const a = R() * TAU, d = 20 + R() * 80;
        this.hazards.push({ kind: 'slam', x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, r: 20, delay: 1.4 + i * 0.12, life: 0, dmg, tick: 0 });
      }
    }
    this.snd('boss');
  }

  /** team damage per second over the last 30 s */
  private teamDps(): number {
    let sum = 0;
    for (const h of this.heroes) sum += h.win.length ? h.win.reduce((a, b) => a + b, 0) / h.win.length : 0;
    return sum;
  }

  /** 半血护体：Boss 无敌，召出护法，护法全灭或 10 秒后破除 */
  private bossPhase(e: Enemy): void {
    e.phased = true;
    e.invulnT = 10;
    e.guards = [];
    const n = 4 + this.heroes.length * 2;
    const key = this.pickType();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const g = this.spawn(key, 0, a, { x: e.x + Math.cos(a) * 46, y: e.y + Math.sin(a) * 46 }, 6);
      g.img.setScale(1.35);
      e.guards.push(g);
    }
    this.banner(L(`${e.def.name} 护体 · 先斩护法`, `${e.def.name} is shielded · Slay the guards first`), '#ffe14a', 2200);
    this.snd('boss');
  }

  private spawn(key: string, kind = 0, ang = R() * TAU, at?: { x: number; y: number }, hpScale = 1, near?: Hero): Enemy {
    const bossDef = kind === 2 ? BOSSES.find((b) => b.id === key)! : undefined;
    const d: EnemyDef = bossDef
      ? { name: bossDef.name, sprite: bossDef.sprite, hp: bossDef.hp, spd: bossDef.spd, dmg: bossDef.dmg, xp: 80, r: bossDef.r, color: bossDef.color, from: 1e9, weight: 0 }
      : key === 'xinmo' ? { ...ENEMIES.xinmo, sprite: heroById((near ?? this.me).meta.hero).sprite } // 心魔就是你自己的样子
      : ENEMIES[key];
    const alive = this.alive();
    const h = near ?? alive[(R() * alive.length) | 0] ?? this.me;
    const v = this.viewOf(h);
    const elite = kind === 1, boss = kind === 2;
    // 小怪刷在画面外；Boss 刷在画面里、离人不远不近，一出场就看得见
    const dist = boss ? Math.min(v.width, v.height) * 0.4 : Math.hypot(v.width, v.height) / 2 + 14 + R() * 16;
    if (boss) this.bosses++;
    // 地图加成对 Boss 只算一半：竹海古寺 Boss ×1.23，赤焰火山 ×1.55
    const bossTier = this.trial ? 1 : (1 + (this.map.tier - 1) * 0.5) / this.map.tier;
    const hm = this.hpMul() * hpScale * (elite ? 14 : boss ? (1 + Math.floor((this.bosses - 1) / BOSSES.length) * 1.5) * bossTier : 1);
    // 灵兽、追兵和阵眼本来就小，不缩
    const scale = (elite ? 1.4 : 1) * (d.ai === 'eye' || BEASTS.includes(key) || key === 'hunter' ? 1 : BODY);
    const img = this.pool.get(d.sprite + '0').setScale(scale);
    if (elite) img.setTint(0xffe0a0);
    const sz = size(SPRITES[d.sprite][0]);
    const shadow = this.pool.get('shadow0').setDepth(-5000).setScale((scale * sz.w * (boss ? 0.75 : 0.85)) / 28);
    const e: Enemy = {
      def: d, img, x: at ? at.x : h.x + Math.cos(ang) * dist, y: at ? at.y : h.y + Math.sin(ang) * dist,
      hp: d.hp * hm, mhp: d.hp * hm, spd: d.spd * (1 + Math.min(0.35, this.pow / 1500)) * (0.9 + R() * 0.2) * (elite ? 0.9 : 1),
      dmg: d.dmg * dmgMul(this.pow) * (elite ? 1.8 : 1), xp: d.xp * (elite ? 12 : 1), r: d.r * (elite ? 1.7 : 1), frames: SPRITES[d.sprite].length, lift: boss ? sz.h * scale * 0.17 : 0, hh: (sz.h * scale) / 2,
      kx: 0, ky: 0, flash: 0, tinted: elite, dead: false, elite, boss, ph: R() * TAU, an: R() * 2, orbitCd: 0,
      st: 0, stT: 3, cdx: 0, cdy: 0, scale, shadow,
      resist: { ...(bossDef?.resist ?? {}) }, affixes: [], shield: 0, bossDef, atkT: 2 + R() * 2, armorT: 0, age: 0,
      enraged: false, cloned: false, berserk: false, poolT: 0,
    };
    if (this.jie || this.curse) {
      const k = (1 + 0.35 * this.jie) * (1 + 0.15 * this.curse);
      e.hp *= k; e.mhp *= k;
      e.dmg *= (1 + 0.2 * this.jie) * (1 + 0.15 * this.curse);
      e.spd *= 1 + 0.04 * this.jie;
    }
    if (this.lh) { const k = lh.hp(this.lh); e.hp *= k; e.mhp *= k; }
    if (!boss && this.dao > 1) { e.hp *= this.dao; e.mhp *= this.dao; e.dmg *= this.dao ** DAO.dmgPow; }
    if (boss) {
      // Boss 至少要扛住全队约 8 秒的总输出（含清小怪）。天道压制让小怪吃满伤害后，测到的输出更接近真实值，所以从 12 秒降到 8 秒
      // 斩仙台比用时，Boss 血量固定，不跟着输出涨
      const need = this.trial?.s.mode === 'rush' ? 0 : this.teamDps() * 8 * hpScale;
      if (need > e.mhp) e.hp = e.mhp = need;
    }
    // 轮回境：精英至少要扛住全队几秒的输出，靠堆数值秒不掉，避免后期割草
    if (elite && this.lh) {
      const need = this.teamDps() * lh.eliteSec(this.lh);
      if (need > e.mhp) e.hp = e.mhp = need;
    }
    if (elite && d.ai !== 'xinmo') this.giveAffixes(e);
    this.enemies.push(e);
    return e;
  }

  private giveAffixes(e: Enemy): void {
    const n = affixCount(this.pow) + lh.affix(this.lh);
    const pool = this.pow < 300 ? EARLY_AFFIXES : Object.keys(AFFIXES);
    const keys = [...pool].sort(() => R() - 0.5).slice(0, n);
    if (keys.includes('summon')) e.sumT = 3;
    if (keys.includes('frost')) {
      e.frost = { kind: 'frost', x: e.x, y: e.y, r: 56, delay: 0, life: 1, dmg: 0, tick: 0 };
      this.hazards.push(e.frost);
    }
    e.affixes = keys;
    if (keys.includes('shield')) e.shield = e.mhp * 0.6;
    if (keys.includes('swift')) e.spd *= 1.5;
    let ward = '';
    if (keys.includes('ward')) {
      const s = SCHOOL_ORDER[(R() * SCHOOL_ORDER.length) | 0];
      e.resist[s] = 0.2;
      ward = L(`·抗${SCHOOLS[s].name.slice(0, 1)}`, `·Resists ${SCHOOLS[s].name}`);
    }
    const txt = keys.filter((k) => k !== 'ward').map((k) => AFFIXES[k].name).join('·') + ward;
    e.label = this.add.text(0, 0, txt.replace(/^·/, ''), { fontFamily: 'system-ui, sans-serif', fontSize: '8px', color: '#ffe14a', stroke: '#000000', strokeThickness: 2 })
      .setOrigin(0.5, 1).setResolution(6).setDepth(1e6 - 1);
  }

  // ---------------------------------------------------------------- enemies
  private key(cx: number, cy: number): number { return (cx + 32768) * 65536 + (cy + 32768); }

  private buildGrid(): void {
    this.grid.clear();
    for (const e of this.enemies) {
      if (e.dead) continue;
      const k = this.key(Math.floor(e.x / 24), Math.floor(e.y / 24));
      let a = this.grid.get(k);
      if (!a) this.grid.set(k, (a = []));
      a.push(e);
    }
  }

  private query(x: number, y: number, r: number, cb: (e: Enemy) => void): void {
    const m = r + 12;
    const x0 = Math.floor((x - m) / 24), x1 = Math.floor((x + m) / 24), y0 = Math.floor((y - m) / 24), y1 = Math.floor((y + m) / 24);
    for (let cx = x0; cx <= x1; cx++)
      for (let cy = y0; cy <= y1; cy++) {
        const a = this.grid.get(this.key(cx, cy));
        if (!a) continue;
        for (const e of a) {
          if (e.dead) continue;
          const dx = e.x - x, dy = e.y - y, rr = r + e.r;
          if (dx * dx + dy * dy <= rr * rr) cb(e);
        }
      }
  }

  private nearest(x: number, y: number, maxR: number, skip?: Set<Enemy>): Enemy | null {
    let best: Enemy | null = null, bd = maxR * maxR;
    for (const e of this.enemies) {
      if (e.dead || e.beast !== undefined || skip?.has(e)) continue;
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  private randomVisible(h: Hero): Enemy | null {
    const v = this.viewOf(h);
    for (let i = 0; i < 16 && this.enemies.length; i++) {
      const e = this.enemies[(R() * this.enemies.length) | 0];
      if (!e.dead && e.beast === undefined && v.contains(e.x, e.y)) return e;
    }
    return this.nearest(h.x, h.y, 200);
  }

  private updateEnemies(dt: number): void {
    const dec = Math.exp(-dt * 9);
    for (const h of this.heroes) { h.slow = 1; h.noHeal = false; }
    for (const e of this.enemies) {
      if (e.dead) continue;
      const p = this.nearestHero(e.x, e.y);
      e.tgt = p;
      const v = this.viewOf(p);
      const far = this.trial ? 1e9 : Math.hypot(v.width, v.height) * 0.85;
      const dx = p.x - e.x, dy = p.y - e.y, l = Math.hypot(dx, dy) || 1;
      let vx = (dx / l) * e.spd, vy = (dy / l) * e.spd;
      if (e.def.wobble) {
        e.ph += dt * 6;
        const w = Math.sin(e.ph) * 22;
        vx += (-dy / l) * w;
        vy += (dx / l) * w;
      }
      if (e.berserk) { vx *= 1.8; vy *= 1.8; }
      if (e.treasure) { vx = -(dx / l) * 50 + Math.sin(this.t * 3 + e.ph) * 30; vy = -(dy / l) * 50 + Math.cos(this.t * 3 + e.ph) * 30; }
      if (e.beast !== undefined) [vx, vy] = this.beastAI(e, dt);
      else if (e.boss) [vx, vy] = this.bossAI(e, p, dt, dx / l, dy / l, l, vx, vy);
      else if (e.def.ai) [vx, vy] = this.specialAI(e, p, dt, dx / l, dy / l, l, vx, vy);
      else if (e.def.ranged && !(e.cc && e.cc > 0 && !e.ccK)) {
        e.atkT -= dt;
        if (e.atkT <= 0 && l < 120) {
          e.atkT = 4.5 + R() * 2;
          if (this.bullets.filter((b) => b.tex === 'ebolt').length < 10) this.shoot(e.x, e.y, Math.atan2(dy, dx), 44, e.dmg * 0.6, 'ebolt');
        }
      }
      // Boss 被甩到画面外太远时快步追回来，不会一直在屏幕外
      if (e.boss && l > far * 0.7 && e.st !== 1) { const k = Math.max(e.spd * 2.2, 80); vx = (dx / l) * k; vy = (dy / l) * k; }
      if (e.cc && e.cc > 0) {
        e.cc -= dt;
        const k = e.boss ? Math.max(0.5, e.ccK ?? 1) : e.ccK ?? 1;
        vx *= k; vy *= k;
      }
      if (e.stun && e.stun > 0) { e.stun -= dt; vx = vy = 0; }
      // 挨了普攻先顿住一瞬，再带着击退飞开
      const held = e.punch !== undefined && e.punch > 0.05;
      if (e.punch !== undefined && (e.punch -= dt) <= 0) { e.punch = undefined; e.img.setScale(e.scale); }
      if (held) vx = vy = 0;
      const slow = this.forms.forms.length ? this.forms.slowAt(e.x, e.y, e.boss) : 1;
      if (!held || e.boss) {
        e.x += (vx * slow + e.kx) * dt;
        e.y += (vy * slow + e.ky) * dt;
        e.kx *= dec;
        e.ky *= dec;
      }
      e.flash -= dt;
      e.orbitCd -= dt;
      if (e.invulnT && e.invulnT > 0) {
        e.invulnT -= dt;
        if (e.guards?.every((g) => g.dead)) e.invulnT = 0;
        if (e.invulnT <= 0) { this.banner(L(`${e.def.name} 护体已破`, `${e.def.name}'s shield is broken`), '#ff8a3d', 1600); e.guards = []; }
      }
      e.an += dt * (e.spd / 6);
      if (l > far && !e.boss && e.def.ai !== 'eye') {
        e.x = p.x + (dx / l) * far * 0.9;
        e.y = p.y + (dy / l) * far * 0.9;
      }
      this.trial?.clamp(e, e.boss ? 14 : 4);
      if (e.hitT) e.hitT -= dt;
      if (l < e.r + 5 && !e.treasure && e.beast === undefined && !(e.hitT && e.hitT > 0) && !(e.fuse && e.def.ai === 'gu') && e.def.ai !== 'eye') {
        if (this.hurtPlayer(p, e.dmg, true, e.st === 2)) e.hitT = CONTACT_CD;
      }
      if (e.sumT !== undefined) {
        e.sumT -= dt;
        if (e.sumT <= 0 && l < far * 0.7 && this.enemies.length < MAX_ENEMIES) {
          e.sumT = 7;
          const key = this.pickType();
          for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; this.spawn(key, 0, 0, { x: e.x + Math.cos(a) * 18, y: e.y + Math.sin(a) * 18 }); }
          this.addFx({ kind: 'flashRing', x: e.x, y: e.y, r: 24, life: 0.4, ml: 0.4, color: 0xf0c040 });
        }
      }
      if (e.frost) {
        e.frost.x = e.x; e.frost.y = e.y; e.frost.life = 1;
        if (!this.hazards.includes(e.frost)) this.hazards.push(e.frost);
        for (const h of this.heroes) if ((h.x - e.x) ** 2 + ((h.y - e.y) * 1.25) ** 2 < e.frost.r ** 2) h.slow = 0.6;
      }

      const flash = e.flash > 0 || (e.boss && e.st === 1 && Math.floor(this.t * 16) % 2 === 0);
      const armored = e.bossDef?.id === 'stoneGeneral' && e.armorT <= 0;
      if (flash) { e.img.setTintFill(0xffffff); e.tinted = true; }
      else if (e.invulnT && e.invulnT > 0) { e.img.setTint(0xfff080); e.tinted = true; }
      else if (e.treasure) { e.img.setTint(0xffd040); e.tinted = true; }
      else if (e.stun && e.stun > 0) { e.img.setTint(0xffe8a0); e.tinted = true; }
      else if (e.def.ai === 'xinmo') { e.img.setTint(0x8a4ab0); e.tinted = true; }
      else if (e.elite || armored || e.berserk) { e.img.setTint(e.berserk ? 0xff9090 : armored ? 0xb0c0d8 : 0xffe0a0); e.tinted = true; }
      else if (e.tinted) { e.img.clearTint(); e.tinted = false; }
      e.img.setTexture(e.def.sprite + (Math.floor(e.an) % e.frames)).setPosition(snap(e.x), snap(e.y - e.lift)).setFlipX(dx < 0).setDepth(e.boss ? e.y + 400 : e.y);
      if (e.punch !== undefined) {
        const q = Math.min(1, e.punch / 0.1) * (e.boss ? 0.07 : 0.2);
        e.img.setScale(e.scale * (1 + q), e.scale * (1 - q)).setX(snap(e.x + (held ? (R() - 0.5) * 3 : 0)));
      }
      e.shadow.setPosition(snap(e.x), snap(e.y - e.lift + e.hh - 2));
      e.label?.setPosition(snap(e.x), snap(e.y - e.hh - 2));
    }
    // separation inside each grid cell
    for (const a of this.grid.values()) {
      const n = Math.min(a.length, 14);
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n; j++) {
          const A = a[i], B = a[j];
          let dx = B.x - A.x, dy = B.y - A.y;
          const d2 = dx * dx + dy * dy, rr = (A.r + B.r) * 1.3; // 造型比碰撞圈宽，排开一点才看得清
          if (d2 < rr * rr && d2 > 0.01) {
            const d = Math.sqrt(d2), o = ((rr - d) / d) * 0.25;
            dx *= o; dy *= o;
            if (!A.boss) { A.x -= dx; A.y -= dy; }
            if (!B.boss) { B.x += dx; B.y += dy; }
          }
        }
    }
    const boss = this.enemies.find((e) => e.boss && !e.dead);
    if (boss) {
      const st = boss.bossDef!.id === 'stoneGeneral' ? (boss.armorT > 0 ? L('　破甲！', ' · Armor broken!') : L('　重甲', ' · Heavy armor')) : '';
      this.bossName = `${boss.def.name}${boss.enraged ? L('（狂怒）', ' (Enraged)') : ''}${st}${L('　', ' · ')}${resistText(boss.resist)}`;
      hud.boss(true, boss.hp / boss.mhp, this.bossName);
    } else hud.boss(false);
    this.updateHazards(dt);
  }

  /** 夔牛远处擂鼓召怪；火狻猊贴身后点燃引信自爆；墨麒麟蓄力后沿红线冲锋 */
  private specialAI(e: Enemy, p: Hero, dt: number, nx: number, ny: number, l: number, vx: number, vy: number): [number, number] {
    e.stT -= dt;
    e.atkT -= dt;
    switch (e.def.ai) {
      case 'shaman': {
        if (e.st === 1) {
          if (Math.floor(e.stT * 8) % 2 === 0) e.flash = 0.04;
          if (e.stT <= 0) {
            e.st = 0;
            e.atkT = 6 + R() * 2;
            const key = this.pickType();
            if (this.enemies.length < MAX_ENEMIES) for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; this.spawn(key, 0, 0, { x: e.x + Math.cos(a) * 16, y: e.y + Math.sin(a) * 16 }); }
            this.addFx({ kind: 'flashRing', x: e.x, y: e.y, r: 26, life: 0.45, ml: 0.45, color: 0xf0c040 });
            this.burst(e.x, e.y, 0xf0c040, 10, 50);
          }
          return [0, 0];
        }
        if (e.atkT <= 0 && l < 170) { e.st = 1; e.stT = 1.1; return [0, 0]; }
        // 保持距离：太近就退，太远就进，中间绕着走
        if (l < 75) return [-vx, -vy];
        if (l < 110) return [-ny * e.spd * 0.8, nx * e.spd * 0.8];
        return [vx, vy];
      }
      case 'gu': {
        if (e.fuse) {
          if (Math.floor(e.stT * 12) % 2 === 0) e.flash = 0.04;
          if (e.stT <= 0) {
            e.fuse = undefined;
            e.dead = true;
            e.label?.destroy();
            this.burst(e.x, e.y, 0xe02040, 14, 90);
          }
          return [0, 0];
        }
        if (l < 24) {
          e.stT = 0.75;
          e.fuse = { kind: 'slam', x: e.x, y: e.y, r: 30, delay: 0.75, life: 0, dmg: e.dmg * 3, tick: 0 };
          this.hazards.push(e.fuse);
          return [0, 0];
        }
        return [vx, vy];
      }
      case 'xinmo': return this.xinmoAI(e, p, dt, nx, ny, l, vx, vy);
      case 'eye':
        e.kx = e.ky = 0;
        e.an = this.t * 3;
        return [0, 0];
      case 'rider': {
        if (e.st === 1) {
          if (e.stT <= 0) { e.st = 2; e.stT = 0.75; this.snd('dash'); }
          return [0, 0];
        }
        if (e.st === 2) {
          if (e.stT <= 0) { e.st = 0; e.atkT = 3.5 + R() * 2; }
          return [e.cdx * 200, e.cdy * 200];
        }
        if (e.atkT <= 0 && l < 140) {
          e.st = 1; e.stT = 0.8; e.cdx = nx; e.cdy = ny;
          this.hazards.push({ kind: 'beam', x: e.x, y: e.y, r: 9, delay: 0.8, life: 0, dmg: e.dmg * 1.6, tick: 0, ang: Math.atan2(ny, nx), len: 160 });
          return [0, 0];
        }
        return [vx, vy];
      }
    }
    return [vx, vy];
  }

  // ---------------------------------------------------------------- 后期 Boss 通用机制
  private giveMechs(e: Enemy, n = Math.max(mechCount(this.bosses, this.cleared, this.jie), lh.mechMin(this.lh))): void {
    if (!n) return;
    e.mech = pickMechs(n);
    e.tfT = 9; e.eyeT = 14; e.frT = 0;
    if (e.mech.includes('noheal')) {
      e.noheal = { kind: 'noheal', x: e.x, y: e.y, r: NOHEAL_R, delay: 0, life: 1, dmg: 0, tick: 0 };
      this.hazards.push(e.noheal);
    }
    this.time.delayedCall(2600, () => {
      if (e.dead) return;
      this.banner(`${e.def.name} · ${e.mech!.map((m) => MECH_NAME[m]).join(' · ')}`, '#c050f0', 2600);
      this.toast(e.mech!.map((m) => MECH_TIP[m]).join(L('；', '. ')), 6000);
    });
  }

  private bossMech(e: Enemy, p: Hero, dt: number): void {
    const has = (m: Mech) => e.mech!.includes(m);
    const busy = !!(e.invulnT && e.invulnT > 0);
    if (has('tianfa')) {
      e.tfT! -= dt;
      if (e.tfT! <= 0 && !busy) { e.tfT = TIANFA_EVERY; this.tianfa(e); }
    }
    if (has('eyes')) {
      if (e.eyes?.length) {
        e.eyeLeft! -= dt;
        const alive = e.eyes.filter((x) => !x.dead);
        for (const x of alive) x.label?.setText(`${L('阵眼', 'Eye')} ${Math.max(0, Math.ceil(e.eyeLeft!))}`);
        if (!alive.length) {
          e.eyes = []; e.eyeT = EYE_EVERY;
          this.banner(L('阵眼尽破', 'All Array Eyes Destroyed'), '#7fffa0', 1600);
        } else if (e.eyeLeft! <= 0) {
          for (const x of alive) { x.dead = true; x.label?.destroy(); x.label = undefined; this.burst(x.x, x.y, 0xd060d0, 12, 60); }
          e.eyes = []; e.eyeT = EYE_EVERY;
          e.hp = Math.min(e.mhp, e.hp + e.mhp * EYE_HEAL);
          this.banner(L(`阵眼未破 · ${e.def.name} 回复元气`, `Array eyes survived · ${e.def.name} recovers`), '#ff4d5e', 2000);
          this.addFx({ kind: 'flashRing', x: e.x, y: e.y, r: 80, life: 0.6, ml: 0.6, color: 0xd060d0 });
          this.ring(e, 24, 0);
          this.snd('boss');
        }
      } else {
        e.eyeT! -= dt;
        if (e.eyeT! <= 0 && !busy) this.openEyes(e, p);
      }
    }
    if (e.noheal) {
      e.noheal.x = e.x; e.noheal.y = e.y; e.noheal.life = 1;
      if (!this.hazards.includes(e.noheal)) this.hazards.push(e.noheal);
      for (const h of this.heroes) if ((h.x - e.x) ** 2 + ((h.y - e.y) * 1.25) ** 2 < NOHEAL_R * NOHEAL_R) h.noHeal = true;
    }
    if (has('frenzy') && e.age >= FRENZY_AT) {
      if (e.frT === 0) this.banner(L(`${e.def.name} 狂暴 · 天怒将至`, `${e.def.name} goes berserk · Heaven's wrath approaches`), '#ff4d5e', 2000);
      e.frT! -= dt;
      if (e.frT! <= 0) { e.frT = frenzyGap(e.age); this.ring(e, frenzyCount(e.age), R() * TAU); this.snd('zap'); }
    }
  }

  /** 一圈弹幕；场上弹幕太多时少放一些 */
  private ring(e: Enemy, n: number, off: number): void {
    const room = Math.max(0, 160 - this.bullets.length);
    const k = Math.min(n, room);
    for (let i = 0; i < k; i++) this.shoot(e.x, e.y, off + (i * TAU) / n, 50, e.dmg * 0.5, 'ebolt');
  }

  /** 破罡天罚：每人身边一个金色安全圈，天罚落下时圈外的人挨一记无视护盾的重击 */
  private tianfa(e: Enemy): void {
    this.banner(L('破罡天罚 · 躲进金圈！', 'Shieldbreaker Judgment · Get in the golden circle!'), '#ffe14a', 2000);
    this.snd('boss');
    for (const h of this.alive()) {
      const a = R() * TAU, d = 55 + R() * 35;
      this.hazards.push({ kind: 'safe', x: h.x + Math.cos(a) * d, y: h.y + Math.sin(a) * d, r: SAFE_R, delay: TIANFA_WARN, life: 0, dmg: 0, tick: 0 });
    }
    this.hazards.push({ kind: 'doom', x: e.x, y: e.y, r: 0, delay: TIANFA_WARN, life: 0, dmg: 0, tick: 0 });
  }

  private openEyes(e: Enemy, p: Hero): void {
    e.eyes = [];
    e.eyeLeft = EYE_TIME;
    const off = R() * TAU;
    for (let i = 0; i < EYE_N; i++) {
      const a = off + (i * TAU) / EYE_N, d = 80 + R() * 30;
      const x = this.spawn('eye', 0, 0, { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d });
      x.hp = x.mhp = e.mhp * EYE_HP;
      x.label = this.add.text(0, 0, `${L('阵眼', 'Eye')} ${EYE_TIME}`, { fontFamily: 'system-ui, sans-serif', fontSize: '8px', color: '#ffd0ff', stroke: '#000000', strokeThickness: 2 })
        .setOrigin(0.5, 1).setResolution(6).setDepth(1e6 - 1);
      e.eyes.push(x);
      this.addFx({ kind: 'pillar', x: x.x, y: x.y, r: 10, life: 0.7, ml: 0.7, color: 0xd060d0 });
    }
    this.banner(L(`${e.def.name} 布下阵眼 · ${EYE_TIME} 秒内打掉`, `${e.def.name} sets array eyes · Destroy them within ${EYE_TIME}s`), '#d060d0', 2200);
    this.snd('boss');
  }

  // ---------------------------------------------------------------- bosses
  private bossAI(e: Enemy, p: Hero, dt: number, nx: number, ny: number, l: number, vx: number, vy: number): [number, number] {
    e.age += dt;
    e.stT -= dt;
    e.armorT -= dt;
    if (!e.enraged && e.age > 100) {
      e.enraged = true;
      e.dmg *= 1.5;
      e.spd *= 1.3;
      this.banner(L(`${e.def.name} 狂怒了`, `${e.def.name} is enraged`), '#ff4d5e', 1800);
    }
    e.sigT = (e.sigT ?? 9) - dt;
    if (e.sigT <= 0 && !(e.invulnT && e.invulnT > 0)) { e.sigT = e.enraged ? 10 : 14; this.bossSkill(e, p); }
    if (e.mech) this.bossMech(e, p, dt);
    switch (e.bossDef!.id) {
      case 'bloodDemon': {
        if (e.st === 0 && e.stT <= 0) { e.st = 1; e.stT = 0.8; }
        else if (e.st === 1) {
          vx = vy = 0;
          if (e.stT <= 0) { e.st = 2; e.stT = 0.6; e.cdx = nx; e.cdy = ny; this.snd('dash'); this.shake(150, 0.004); }
        } else if (e.st === 2) {
          vx = e.cdx * 160; vy = e.cdy * 160;
          e.poolT -= dt;
          if (e.poolT <= 0) { e.poolT = 0.12; this.hazards.push({ kind: 'pool', x: e.x, y: e.y, r: 14, delay: 0, life: 6, dmg: e.dmg * 0.4, tick: 0 }); }
          if (e.stT <= 0) { e.st = 0; e.stT = 2.2 + R() * 1.5; }
        }
        break;
      }
      case 'fox': {
        if (e.stT <= 0) {
          e.stT = e.enraged ? 1.8 : 2.6;
          const n = 14, off = R() * TAU;
          for (let i = 3; i < n; i++) this.shoot(e.x, e.y, off + (i * TAU) / n, 46, e.dmg * 0.6, 'foxfire');
          this.snd('zap');
        }
        if (!e.cloned && e.hp < e.mhp * 0.5) {
          e.cloned = true;
          for (let i = 0; i < 2; i++) {
            const c = this.spawn('wolf', 1, 0, { x: e.x + (i ? 20 : -20), y: e.y }, 0.4);
            c.def = { ...e.def, name: L('狐妖分身', 'Fox Clone') };
            c.img.setTexture('fox0').setScale(0.5);
            c.hh = e.hh;
            c.r = 7;
          }
          this.toast(L('九尾妖狐分出了分身', 'The Nine-Tailed Fox splits off a clone'));
        }
        if (l < 50) { vx = -vx * 0.5; vy = -vy * 0.5; }
        break;
      }
      case 'roc': {
        if (e.stT <= 0) {
          e.stT = e.enraged ? 1.6 : 2.4;
          const n = e.enraged ? 6 : 4;
          // in co-op it takes turns striking at each player
          const tg = this.alive()[(e.age * 7) % this.alive().length | 0] ?? p;
          for (let i = 0; i < n; i++) {
            const a = R() * TAU, d = i === 0 ? 0 : 20 + R() * 40;
            this.hazards.push({ kind: 'strike', x: tg.x + Math.cos(a) * d, y: tg.y + Math.sin(a) * d, r: 15, delay: 0.9 + i * 0.12, life: 0, dmg: e.dmg, tick: 0 });
          }
        }
        // circle the player at mid range
        const ang = Math.atan2(-ny, -nx) + dt * 0.8;
        const want = 70;
        vx = (p.x + Math.cos(ang) * want - e.x) * 2;
        vy = (p.y + Math.sin(ang) * want - e.y) * 2;
        const sp = Math.hypot(vx, vy), mx = e.spd * 1.5;
        if (sp > mx) { vx *= mx / sp; vy *= mx / sp; }
        break;
      }
      case 'stoneGeneral': {
        if (e.st === 0 && e.stT <= 0) {
          e.st = 1;
          e.stT = 1.3;
          this.hazards.push({ kind: 'slam', x: e.x, y: e.y, r: 62, delay: 1.3, life: 0, dmg: e.dmg * 1.4, tick: 0, follow: e });
        } else if (e.st === 1) {
          vx = vy = 0;
          if (e.stT <= 0) {
            e.st = 0;
            e.stT = e.enraged ? 4 : 5.5;
            e.armorT = 4;
            this.shake(300, 0.012);
            this.addFx({ kind: 'ring', x: e.x, y: e.y, r: 62, life: 0.4, ml: 0.4, color: 0xc0c8d6 });
            this.toast(L('玄甲天将破甲了，快输出！', 'The Heavenly General\'s armor is broken. Strike now!'), 1800);
          }
        }
        break;
      }
      case 'taotie': {
        // 张口吸气：把人往嘴边拖，附近的灵气珠被它吞掉回血；吸完扑咬一口
        if (e.belly?.length && e.belly.every((b) => !(b.w.seal && b.w.seal > 0))) this.spitSkills(e, false);
        if (e.st === 0 && e.stT <= 0) {
          e.st = 1;
          e.stT = 1.8;
          e.gulp = 0;
          this.pull = { e, t: 1.8 };
          this.addFx({ kind: 'vortex', x: e.x, y: e.y, r: 100, life: 1.8, ml: 1.8, color: 0x9a6ad0 });
          this.snd('dash');
        } else if (e.st === 1) {
          vx = vy = 0;
          for (const g of this.gems) {
            if (g.dead || g.pull) continue;
            const gx = e.x - g.x, gy = e.y - g.y, d = Math.hypot(gx, gy) || 1;
            if (d > 110) continue;
            if (d < e.r + 4) {
              g.dead = true;
              // 每颗回 0.1%，一口最多回 2%
              const add = Math.min(e.mhp * 0.001, e.mhp * 0.02 - (e.gulp ?? 0));
              if (add > 0) { e.hp = Math.min(e.mhp, e.hp + add); e.gulp = (e.gulp ?? 0) + add; }
            }
            else { g.x += (gx / d) * 90 * dt; g.y += (gy / d) * 90 * dt; }
          }
          if (e.stT <= 0) { e.st = 2; e.stT = 0.45; e.cdx = nx; e.cdy = ny; this.snd('dash'); this.shake(120, 0.004); }
        } else if (e.st === 2) {
          vx = e.cdx * 150; vy = e.cdy * 150;
          if (e.stT <= 0) { e.st = 0; e.stT = e.enraged ? 3 : 4.5; }
        }
        break;
      }
      case 'zhulong': {
        // 在中距离盘旋，定时朝一名玩家喷出三道烛火；狂怒后身后拖着火
        if (e.stT <= 0) {
          e.stT = e.enraged ? 2.2 : 3.2;
          const al = this.alive(), tg = al[(e.age * 5) % al.length | 0] ?? p;
          const a0 = Math.atan2(tg.y - e.y, tg.x - e.x);
          for (let i = -1; i <= 1; i++) this.hazards.push({ kind: 'beam', x: e.x, y: e.y, r: 8, delay: 0.9, life: 0, dmg: e.dmg, tick: 0, ang: a0 + i * 0.32, len: 210 });
          this.snd('zap');
        }
        const ang = Math.atan2(-ny, -nx) - dt * 0.6, want = 90 + Math.sin(e.age) * 20;
        vx = (p.x + Math.cos(ang) * want - e.x) * 2;
        vy = (p.y + Math.sin(ang) * want - e.y) * 2;
        const sp = Math.hypot(vx, vy), mx = e.spd * 1.4;
        if (sp > mx) { vx *= mx / sp; vy *= mx / sp; }
        e.poolT -= dt;
        if (e.enraged && e.poolT <= 0) { e.poolT = 0.35; this.hazards.push({ kind: 'ember', x: e.x, y: e.y, r: 10, delay: 0, life: 3, dmg: e.dmg * 0.3, tick: 0 }); }
        break;
      }
      case 'painter': {
        // 泼墨瞬移到玩家身侧，再一笔扫过：墨痕落下后沿线留墨
        if (e.stT <= 0) {
          e.stT = e.enraged ? 2.6 : 3.6;
          const al = this.alive(), tg = al[(e.age * 3) % al.length | 0] ?? p;
          this.addFx({ kind: 'ink', x: e.x, y: e.y, r: 20, life: 0.6, ml: 0.6, color: 0x1a1a28 });
          const a = R() * TAU;
          e.x = tg.x + Math.cos(a) * 90;
          e.y = tg.y + Math.sin(a) * 70;
          this.addFx({ kind: 'ink', x: e.x, y: e.y, r: 24, life: 0.7, ml: 0.7, color: 0x1a1a28 });
          const ang2 = Math.atan2(tg.y - e.y, tg.x - e.x);
          this.hazards.push({ kind: 'beam', x: e.x, y: e.y, r: 9, delay: 1.0, life: 0, dmg: e.dmg, tick: 0, ang: ang2, len: 200, ink: true });
          this.snd('dash');
        }
        vx *= 0.6; vy *= 0.6;
        break;
      }
    }
    return [vx, vy];
  }

  /** 饕餮吞天：每位玩家被吞掉一门等级最高的功法 15 秒 */
  private devour(e: Enemy): void {
    const belly: { h: Hero; w: SkillRt }[] = [];
    for (const h of this.alive()) {
      const cand = h.skills.filter((s) => !(s.seal && s.seal > 0));
      if (!cand.length) continue;
      const w = cand.reduce((a, b) => (b.l > a.l ? b : a));
      w.seal = 15;
      belly.push({ h, w });
      this.addFx({ kind: 'beam', x: h.x, y: h.y, r: 4, life: 0.6, ml: 0.6, color: 0x9a6ad0, pts: [[e.x, e.y]] });
      this.burst(h.x, h.y, 0xc8a0ff, 10, 60);
      this.toast(L(`「${skillDef(w.id).name}」被饕餮吞进肚里！狠狠打它就能逼它吐出来`, `Taotie swallowed "${skillDef(w.id).name}"! Hit it hard to make it spit it out`), 3400, h);
    }
    if (!belly.length) return;
    e.belly = belly;
    e.bellyDmg = 0;
    e.label?.destroy();
    e.label = this.add.text(0, 0, L('腹中：', 'In belly: ') + belly.map((b) => skillDef(b.w.id).name).join(SEP), { fontFamily: 'system-ui, sans-serif', fontSize: '8px', color: '#e0c8ff', stroke: '#000000', strokeThickness: 2 })
      .setOrigin(0.5, 1).setResolution(6).setDepth(1e6 - 1);
  }

  /** 吐出腹中功法；forced 表示是被打出来的，吐出的功法 8 秒内威力 ×1.5 */
  private spitSkills(e: Enemy, forced: boolean): void {
    for (const { h, w } of e.belly ?? []) {
      w.seal = 0;
      if (!forced) continue;
      w.boost = 8;
      w.cd = 0;
      this.toast(L(`饕餮吐出了「${skillDef(w.id).name}」，8 秒内威力大增！`, `Taotie spat out "${skillDef(w.id).name}"! It's empowered for 8s`), 2600, h);
      this.addFx({ kind: 'flashRing', x: h.x, y: h.y, r: 30, life: 0.4, ml: 0.4, color: 0xffe14a });
    }
    if (forced) { this.burst(e.x, e.y, 0xc8a0ff, 24, 100); this.snd('chest'); }
    e.belly = [];
    e.label?.destroy();
    e.label = undefined;
  }

  /** 烛龙入夜：所有人只看得见身边一圈；0 表示立刻天亮 */
  private night(sec: number): void {
    this.nightT = sec;
    this.nightMax = Math.max(1, sec);
    this.emberT = 0.5;
    this.ev(['nt', sec]);
  }

  /** 入夜期间，每个人 3 秒前走过的位置燃起烛火 */
  private tickNight(dt: number): void {
    if (this.nightT <= 0) return;
    this.nightT -= dt;
    this.emberT -= dt;
    if (this.emberT > 0) return;
    this.emberT = 0.25;
    for (const h of this.alive()) {
      const old = h.trail[0];
      if (old && h.trail.length >= 12) this.hazards.push({ kind: 'ember', x: old[0], y: old[1], r: 10, delay: 0.5, life: 3, dmg: this.nightDmg, tick: 0 });
    }
  }

  /** Boss 出场：光柱落下、震开身边小怪，每个人的镜头朝它看一眼 */
  private bossIntro(e: Enemy): void {
    const c = hex(e.def.color);
    this.addFx({ kind: 'pillar', x: e.x, y: e.y, r: 16, life: 1, ml: 1, color: c });
    this.addFx({ kind: 'flashRing', x: e.x, y: e.y, r: 70, life: 0.6, ml: 0.6, color: c });
    this.burst(e.x, e.y, c, 24, 110);
    this.query(e.x, e.y, 80, (o) => {
      if (o.boss) return;
      const dx = o.x - e.x, dy = o.y - e.y, l = Math.hypot(dx, dy) || 1;
      o.kx += (dx / l) * 220; o.ky += (dy / l) * 220;
    });
    this.lookAt(e.x, e.y);
    this.ev(['bz', Math.round(e.x), Math.round(e.y)]);
  }

  private lookTw: Phaser.Tweens.Tween | null = null;
  /** 镜头朝 (x, y) 偏过去一会儿再回到自己身上；只动本机镜头 */
  private lookAt(x: number, y: number): void {
    const cam = this.cameras.main, p = this.me;
    const mx = cam.width / view.k / 2 - 40, my = cam.height / view.k / 2 - 30;
    const tx = Math.max(-mx, Math.min(mx, (x - p.x) * 0.5)), ty = Math.max(-my, Math.min(my, (y - p.y) * 0.5));
    this.lookTw?.stop();
    const o = { k: 0 };
    this.lookTw = this.tweens.add({
      targets: o, k: 1, duration: 380, ease: 'Sine.easeOut', yoyo: true, hold: 700,
      onUpdate: () => { this.look = { x: tx * o.k, y: ty * o.k }; },
      onComplete: () => { this.look = { x: 0, y: 0 }; },
      onStop: () => { this.look = { x: 0, y: 0 }; },
    });
  }

  /** 活着的 Boss：位置、颜色、名字 */
  private bossMarks(): [number, number, number, string, number][] {
    // 颜色太深的（画中仙是墨色）换成印章红，箭头和字才看得清
    const mark = (c: number) => (((c >> 16) & 255) + ((c >> 8) & 255) + (c & 255) < 270 ? 0xe04848 : c);
    return this.enemies.filter((e) => e.boss && !e.dead).map((e) => [Math.round(e.x), Math.round(e.y - e.lift), mark(hex(e.def.color)), e.def.name, Math.round(e.hh)]);
  }

  private bossTags: Phaser.GameObjects.Text[] = [];
  /** Boss 标记：画面里是脚下光晕和头顶跳动的箭头；画面外是贴着屏幕边的大箭头和距离 */
  private drawBossMarks(u: Phaser.GameObjects.Graphics, o: Phaser.GameObjects.Graphics): void {
    const marks = this.state === 'ready' ? [] : this.role === 'guest' ? this.gHead?.bp ?? [] : this.bossMarks();
    const v = this.cameras.main.worldView, now = this.time.now / 1000, p = this.me;
    marks.forEach(([x, y, c, name, hh = 9], i) => {
      let tag = this.bossTags[i];
      if (!tag) {
        tag = this.add.text(0, 0, '', { fontFamily: 'system-ui, sans-serif', fontSize: '8px', color: '#ffffff', stroke: '#000000', strokeThickness: 2 })
          .setOrigin(0.5).setResolution(6).setDepth(1e6 + 2);
        this.bossTags[i] = tag;
      }
      const pulse = 0.5 + 0.5 * Math.sin(now * 5);
      if (v.contains(x, y)) {
        tag.setVisible(false);
        // 脚下光圈：深色底边 + 本色亮边，雪地、草地上都看得清
        const fy = y + hh - 1, w = 40 + 5 * pulse, h = 16 + 2 * pulse;
        u.fillStyle(c, 0.22 + 0.1 * pulse).fillEllipse(x, fy, w, h);
        u.lineStyle(4, 0x000000, 0.28).strokeEllipse(x, fy, w, h);
        u.lineStyle(2, c, 0.9).strokeEllipse(x, fy, w, h);
        // 头顶跳动的箭头
        const ty = y - hh - 5 - 3 * Math.abs(Math.sin(now * 4));
        o.fillStyle(0x000000, 0.7).fillTriangle(x - 7, ty - 8, x + 7, ty - 8, x, ty + 1);
        o.fillStyle(c, 1).fillTriangle(x - 5, ty - 7, x + 5, ty - 7, x, ty - 1);
        return;
      }
      // 箭头沿一个椭圆贴边走：避开顶部的血条、计时，四角的按钮和功法栏
      const cx = v.centerX, cy = v.centerY + 12, dx = x - cx, dy = y - cy;
      const rx = v.width / 2 - 24, ry = v.height / 2 - 42;
      const k = 1 / Math.max(1e-6, Math.hypot(dx / rx, dy / ry));
      const ax = cx + dx * k, ay = cy + dy * k, a = Math.atan2(dy, dx);
      const pt = (r: number, t: number) => [ax + Math.cos(a + t) * r, ay + Math.sin(a + t) * r];
      const s = 1 + 0.15 * pulse;
      const [x1, y1] = pt(13 * s, 0), [x2, y2] = pt(9 * s, 2.3), [x3, y3] = pt(9 * s, -2.3);
      o.fillStyle(0x000000, 0.55).fillCircle(ax, ay, 9);
      o.fillStyle(0x000000, 0.55).fillTriangle(x1 + 1, y1 + 1, x2 + 1, y2 + 1, x3 + 1, y3 + 1);
      o.fillStyle(c, 1).fillTriangle(x1, y1, x2, y2, x3, y3);
      o.lineStyle(1, 0x000000, 0.8).strokeTriangle(x1, y1, x2, y2, x3, y3);
      o.lineStyle(3, 0x000000, 0.5).strokeCircle(ax, ay, 8);
      o.lineStyle(2, c, 0.95).strokeCircle(ax, ay, 8);
      const dist = Math.round(Math.hypot(x - p.x, y - p.y) / 10);
      const inX = ax - Math.cos(a) * 24, inY = ay - Math.sin(a) * 16;
      tag.setVisible(true).setText(`${name.startsWith(GUARD) ? name.slice(GUARD.length) : name} ${L(`${dist}丈`, `${dist}m`)}`).setColor('#' + c.toString(16).padStart(6, '0')).setPosition(snap(inX), snap(inY));
    });
    for (let i = marks.length; i < this.bossTags.length; i++) this.bossTags[i].setVisible(false);
  }

  private shoot(x: number, y: number, ang: number, speed: number, dmg: number, tex: 'ebolt' | 'foxfire'): void {
    const img = this.pool.get(tex + '0').setDepth(1e5 - 1).setScale(1.4);
    this.bullets.push({ img, x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, life: 5, dmg, tex });
  }

  private updateHazards(dt: number): void {
    const heroes = this.alive();
    for (const h of this.hazards) {
      if (h.d0 === undefined) h.d0 = h.delay;
      if (h.follow && !h.follow.dead && h.delay > 0) { h.x = h.follow.x; h.y = h.follow.y; }
      if (h.kind === 'zone') continue;
      if (h.kind === 'frost' || h.kind === 'noheal') { h.life -= dt; continue; }
      if (h.kind === 'safe') { h.delay -= dt; if (h.delay <= 0) h.life = -1; continue; }
      if (h.kind === 'doom') {
        h.delay -= dt;
        if (h.delay <= 0) {
          h.life = -1;
          const safes = this.hazards.filter((z) => z.kind === 'safe');
          for (const p of heroes) {
            const ok = safes.some((z) => (p.x - z.x) ** 2 + ((p.y - z.y) * 1.25) ** 2 < (z.r + 3) ** 2);
            if (ok) this.addFx({ kind: 'flashRing', x: p.x, y: p.y, r: 26, life: 0.4, ml: 0.4, color: 0xffe14a });
            else this.hurtTrue(p, p.mhp * TIANFA_DMG);
          }
          this.flash(260, 255, 80, 80);
          this.shake(400, 0.014);
          this.snd('strike');
        }
        continue;
      }
      if (h.kind === 'scroll') {
        // 江山入画：墨圈越收越小，圈外的留白每 0.5 秒伤一次
        if (h.delay > 0) { h.delay -= dt; continue; }
        h.life -= dt;
        h.r = Math.max(44, h.len! * (0.4 + (0.6 * h.life) / SCROLL_LIFE));
        h.tick -= dt;
        if (h.tick <= 0) {
          h.tick = 0.5;
          for (const p of h.who ? [h.who] : heroes) if (!p.down && (p.x - h.x) ** 2 + ((p.y - h.y) * 1.25) ** 2 > h.r * h.r) this.hurtPlayer(p, h.dmg);
        }
        continue;
      }
      const inside = (p: { x: number; y: number }) => {
        if (h.kind !== 'beam') return (h.x - p.x) ** 2 + ((h.y - p.y) * 1.25) ** 2 < h.r * h.r;
        const ux = Math.cos(h.ang!), uy = Math.sin(h.ang!), px = p.x - h.x, py = p.y - h.y;
        const along = px * ux + py * uy;
        return along > 0 && along < h.len! && Math.abs(px * uy - py * ux) < h.r;
      };
      if (h.delay > 0) {
        h.delay -= dt;
        if (h.delay <= 0 && !LINGER.has(h.kind)) {
          for (const p of heroes) {
            if (inside(p)) { const safe = p.cb.inv > 0; this.hurtPlayer(p, h.dmg, false, true); if (!safe && this.event?.kind === 'thunder' && h.kind === 'strike') this.event.hits++; }
            else { const from = this.combat.leftFrom(p); if (from && inside(from)) this.combat.just(p); }
          }
          if (h.kind === 'beam') {
            this.addFx({ kind: 'ring', x: h.x, y: h.y, r: 20, life: 0.3, ml: 0.3, color: h.ink ? 0x1a1a28 : 0xff3050 });
            h.life = 0.3; h.delay = 0;
            this.snd('zap');
            if (h.ink) for (let i = 1; i <= 5; i++) this.hazards.push({ kind: 'ink', x: h.x + Math.cos(h.ang!) * h.len! * (i / 5.5), y: h.y + Math.sin(h.ang!) * h.len! * (i / 5.5), r: 13, delay: 0, life: 5, dmg: h.dmg * 0.3, tick: 0.3 });
            continue;
          }
          if (h.kind === 'strike') {
            const pts: number[][] = [];
            let cx = h.x;
            for (let yy = h.y - 90; yy < h.y; yy += 10) { pts.push([cx, yy]); cx += (R() - 0.5) * 10; }
            pts.push([h.x, h.y]);
            this.addFx({ kind: 'strike', x: h.x, y: h.y, r: h.r, life: 0.2, ml: 0.2, color: 0x8ad8ff, pts });
            this.snd('strike');
          } else this.snd('boom');
          h.life = -1;
        }
      } else if (h.kind === 'beam') {
        h.life -= dt;
      } else if (LINGER.has(h.kind)) {
        h.life -= dt;
        h.tick -= dt;
        if (h.tick <= 0) {
          const hit = heroes.filter(inside);
          if (hit.length) { h.tick = 0.5; for (const p of hit) this.hurtPlayer(p, h.dmg); }
        }
      }
    }
    this.hazards = this.hazards.filter((h) => h.delay > 0 || h.life > 0 || h.kind === 'zone');

    for (const b of this.bullets) {
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.img.setPosition(snap(b.x), snap(b.y));
      for (const p of heroes) if ((b.x - p.x) ** 2 + (b.y - p.y) ** 2 < 25) { this.hurtPlayer(p, b.dmg, false, true); if (p.cb.inv <= 0) b.life = 0; break; }
      if (b.life <= 0) this.pool.put(b.img);
    }
    this.bullets = this.bullets.filter((b) => b.life > 0);
  }

  // ---------------------------------------------------------------- damage
  private hurt(e: Enemy, base: number, src: Src): void {
    if (e.dead) return;
    if (e.invulnT && e.invulnT > 0) { e.flash = 0.04; return; }
    if (e.beast !== undefined && e.beast > 0) return;
    const h = src.by, S = h.S;
    let m = S.might * soulMight(h), rm = 1;
    for (const t of src.tags) { m *= S.school[t]; rm *= e.resist[t] ?? 1; }
    if (e.boss || e.elite) m *= S.eliteM;
    if (e.vuln && e.vuln > 0) m *= 1.25;
    if (h.dg.has('beishui') && h.hp < h.mhp * 0.4) m *= 1.5;
    if (e === this.xinmo && e.age > XINMO_WEAK.at) m *= 1 + (e.age - XINMO_WEAK.at) / XINMO_WEAK.per;
    if (e.bossDef?.id === 'stoneGeneral' && e.armorT <= 0) rm *= 0.2;
    const crit = R() < S.crit;
    let d = Math.max(1, Math.round(base * m * rm * (0.9 + R() * 0.2) * (crit ? S.critM : 1)));
    let col = crit ? 0xffe14a : rm > 1.01 ? 0xff8a3d : rm < 0.99 ? 0xa0a8b8 : 0xffffff;
    if (e.shield > 0) {
      e.shield -= d;
      d = Math.max(1, Math.round(d * 0.3));
      col = 0x8ad8ff;
      if (e.shield <= 0) { e.label?.setText(e.label.text.replace(AFFIXES.shield.name, L('盾破', 'Shield broken'))); this.burst(e.x, e.y, 0x8ad8ff, 16, 80); }
    }
    if (e.beast !== undefined) d = Math.max(1, Math.round(d * 0.25));
    const dealt = Math.min(d, Math.max(0, e.hp));
    h.winCur += dealt;
    h.dmgTotal += dealt;
    const tg = src.tags.length ? src.tags : ['other'];
    for (const t of tg) h.dmgSchool[t] = (h.dmgSchool[t] ?? 0) + dealt / tg.length;
    e.hp -= d;
    if (e.belly?.length) {
      e.bellyDmg = (e.bellyDmg ?? 0) + d;
      if (e.bellyDmg >= e.mhp * 0.12) this.spitSkills(e, true);
    }
    if (e.boss && !e.phased && e.hp > 0 && e.hp < e.mhp * 0.5) this.bossPhase(e);
    if (e.affixes.includes('berserk') && !e.berserk && e.hp < e.mhp * 0.5) { e.berserk = true; e.dmg *= 1.5; }
    e.flash = 0.08;
    if (!e.boss && src.kb) {
      const dx = e.x - src.x, dy = e.y - src.y, l = Math.hypot(dx, dy) || 1, f = (src.kb * 60) / (e.elite ? 3 : 1);
      e.kx += (dx / l) * f;
      e.ky += (dy / l) * f;
    }
    this.number(e.x + (R() - 0.5) * 6, e.y - e.hh - 2, d, col, crit || !!src.heavy);
    this.snd(crit ? 'crit' : 'hit');
    if (!src.noProc) {
      if (crit && h.tier.thunder >= 3) this.strike(h, e.x, e.y, 14, base * 0.6);
      else if (src.tags.includes('sword') && h.duals.has('thunderSword') && R() < 0.15) this.strike(h, e.x, e.y, 12, base * 0.8);
      if (crit && h.meta.hero === 'tianshi' && R() < 0.25) this.strike(h, e.x, e.y, 14, base * 0.7);
      if (crit && h.dg.has('jianyi') && this.t > h.jyT) {
        h.jyT = this.t + 0.12;
        const a = Math.atan2(e.y - src.y, e.x - src.x);
        for (const s of [-1, 1]) this.qiBolt(h, e.x, e.y, a + s * 1.2, Math.max(base, 10 + 4 * this.team.level) * 0.6, 3);
      }
    }
    if (e.hp <= 0) this.kill(e, src);
  }

  private kill(e: Enemy, src: Src): void {
    e.dead = true;
    this.kills++;
    if (e === this.xinmo) this.xinmoSlain(e);
    this.dgKill(src.by, e);
    if (!e.boss && !e.elite && e.beast === undefined) {
      // 天道压制：记下它死在离玩家多远的地方（相对画面大小）
      const n = this.nearestHero(e.x, e.y), v = this.viewOf(n);
      this.daoAcc.sum += Math.min(1.2, Math.hypot(e.x - n.x, e.y - n.y) / (Math.hypot(v.width, v.height) / 2));
      this.daoAcc.n++;
    }
    const h = src.by;
    h.heat = Math.min(60, h.heat + 1);
    this.karmaKill(h, e);
    h.ult = Math.min(this.ultNeed(h), h.ult + (e.boss ? 40 : e.elite ? 8 : 1));
    if (e.boss || e.elite) for (const o of this.heroes) if (o !== h) o.ult = Math.min(this.ultNeed(o), o.ult + (e.boss ? 40 : 8));
    this.burst(e.x, e.y, hex(e.def.color), e.boss ? 60 : e.elite ? 24 : 7, e.boss ? 120 : 60);
    this.snd('die');
    const v = e.xp * (1 + Math.min(this.t, 600) / 300) * this.forms.xpAt(e.x, e.y);
    if (!this.trial) this.dropGem(e.x, e.y, v); // 试炼靠过关奖励成长，不捡灵气
    if (h.S.steal) this.heal(h, e.elite || e.boss ? 8 * h.S.steal : 0.4 * h.S.steal, 1.5 * h.S.steal);
    this.pillPity++;
    if (e.treasure) {
      this.dropItem('chest', e.x, e.y, true);
      this.dropItem('chest', e.x + 10, e.y, false);
      this.bonusStones += 40;
      this.banner(L('擒获寻宝灵鼠 · 灵石 +40', 'Treasure Rat caught · Spirit stones +40'), '#f0c060', 2000);
      if (this.event?.kind === 'rat') this.event.done = true;
    }
    if (e.elite || e.boss) { this.dropItem('chest', e.x, e.y, e.boss); this.dropItem('pill', e.x + 8, e.y); }
    else if (R() < 0.015 * (1 + 0.2 * lv(h.meta, 'pill')) || (this.pillPity >= 180 && !this.trial)) { this.pillPity = 0; this.dropItem('pill', e.x, e.y); }
    else if (!this.trial && R() < 0.0025) this.dropItem('orb', e.x, e.y);
    if (e.elite && e.affixes.length && R() < SOUL_DROP) this.dropSoul(e);
    this.seize.onKill(h, e.x, e.y);
    if (h.tier.fire >= 3 && src.tags.includes('fire') && !src.noProc) this.explode(h, e.x, e.y, 18, 8 + 2 * this.team.level, true);
    e.label?.destroy();
    e.label = undefined;
    // 火狻猊在引爆前被斩杀：引信熄灭
    if (e.fuse) { const f = e.fuse; this.hazards = this.hazards.filter((z) => z !== f); e.fuse = undefined; }
    if (e.frost) { e.frost.life = 0; e.frost = undefined; }
    if (e.affixes.includes('bomb')) this.hazards.push({ kind: 'slam', x: e.x, y: e.y, r: 44, delay: 1.0, life: 0, dmg: e.dmg * 1.2, tick: 0 });
    if (e.affixes.includes('split')) {
      const key = Object.keys(ENEMIES).find((k) => ENEMIES[k] === e.def) ?? 'wolf';
      for (let i = 0; i < 3; i++) this.spawn(key, 0, 0, { x: e.x + (R() - 0.5) * 16, y: e.y + (R() - 0.5) * 16 }, 3);
    }
    if (e.boss) {
      if (e.belly?.length) this.spitSkills(e, true);
      for (const x of e.eyes ?? []) if (!x.dead) { x.dead = true; x.label?.destroy(); x.label = undefined; }
      if (e.bossDef?.id === 'zhulong') this.night(0);
      // 碎成光点、一道光柱冲天
      this.addFx({ kind: 'pillar', x: e.x, y: e.y, r: 18, life: 1.1, ml: 1.1, color: hex(e.def.color) });
      this.addFx({ kind: 'flashRing', x: e.x, y: e.y, r: 70, life: 0.6, ml: 0.6, color: 0xfff0a0 });
      this.addFx({ kind: 'flashRing', x: e.x, y: e.y, r: 120, life: 0.9, ml: 0.9, color: hex(e.def.color) });
      this.stop = 0.25;
      this.shake(500, 0.015);
      this.flash(300, 255, 220, 160);
      this.hazards = this.hazards.filter((z) => z.kind === 'pool' || z.kind === 'zone');
      this.bossKills++;
      this.banner(L(`斩杀 ${e.def.name}`, `${e.def.name} slain`), '#f0c060');
      this.offerBossMove(e);
      if (e.guardian) this.onClear();
      if (!this.enemies.some((o) => o !== e && o.boss && !o.dead)) this.music(this.map.id);
      this.snd('realm');
    } else if (e.elite) {
      this.stop = 0.06;
      this.shake(150, 0.006);
    }
  }

  /** contact: 妖怪贴身。后期贴身伤害的无敌时间很短，被围住时每只都能打到你。seen: 看得见、躲得开的招式。返回这一下是否落到了人身上（含被护盾、闪避吃掉） */
  private hurtPlayer(p: Hero, dmg: number, contact = false, seen = false): boolean {
    // 闪避途中什么都打不到；躲开的若是看得见的招式（弹幕、落点、冲撞），算完美闪避
    if (p.cb.inv > 0 && !p.down && this.state === 'play') { if (seen) this.combat.just(p); return false; }
    if (p.inv > 0 || p.down || this.state !== 'play' || DEBUG) return false;
    const ci = contact ? contactInv(this.pow, this.jie) : 0.6;
    if (p.S.dodge && R() < p.S.dodge) {
      p.inv = Math.min(0.5, ci);
      this.addFx({ kind: 'flashRing', x: p.x, y: p.y, r: 16, life: 0.25, ml: 0.25, color: 0xc8a8ff });
      this.burst(p.x, p.y, 0xc8a8ff, 5, 40);
      this.recoil(p);
      return true;
    }
    if (p.shieldN > 0) {
      p.shieldN--;
      p.inv = Math.min(0.5, ci);
      this.addFx({ kind: 'flashRing', x: p.x, y: p.y, r: 22, life: 0.3, ml: 0.3, color: 0x8ad8ff });
      this.snd('zap', p);
      this.recoil(p);
      return true;
    }
    const still = p.dg.has('budong') && p.med.still > 0.4 ? 0.6 : 1;
    const d = Math.max(1, Math.round((dmg - p.S.armor) * (1 - p.S.dr) * still));
    if (sitting(p.med)) this.toast(L('入定被打断', 'Meditation interrupted'), 1200, p);
    medHit(p.med);
    p.hp -= d;
    this.trial?.hurt();
    // 重击给完整的无敌时间；后期被围时的小伤只给很短的无敌，顿帧和震屏也不每下都放
    p.inv = d >= p.mhp * HEAVY_HIT ? 0.6 : ci;
    if (Math.abs(this.t - p.hurtFx) > 0.3) {
      p.hurtFx = this.t;
      this.stop = 0.05;
      this.shake(140, 0.008, p);
      this.snd('hurt', p);
      this.buzz(40, p);
    }
    this.number(p.x, p.y - 26, d, 0xff4d5e, false, true);
    this.burst(p.x, p.y, 0xff4d5e, 8, 50);
    if (p.tier.body >= 3) this.shockwave(p, p.x, p.y, 40, 10 + 3 * this.team.level, 3, ['body'], true);
    else if (p.meta.hero === 'wuseng') this.shockwave(p, p.x, p.y, 34, 6 + 2 * this.team.level, 2.5, ['body'], true);
    if (p.hp <= 0) this.onFall(p);
    return true;
  }

  /** 破罡：无视无敌、护盾和闪避的伤害（天罚） */
  private hurtTrue(p: Hero, dmg: number): void {
    if (p.down || this.state !== 'play' || DEBUG) return;
    const d = Math.round(dmg);
    if (sitting(p.med)) this.toast(L('入定被打断', 'Meditation interrupted'), 1200, p);
    medHit(p.med);
    p.hp -= d;
    this.trial?.hurt();
    p.inv = 0.6;
    this.stop = 0.12;
    this.shake(320, 0.016, p);
    this.snd('hurt', p);
    this.number(p.x, p.y - 26, d, 0xff4d5e, true, true);
    this.burst(p.x, p.y, 0xff4d5e, 16, 80);
    if (p.hp <= 0) this.onFall(p);
  }

  /** 气血归零：涅槃、续命、倒地或结束 */
  private onFall(p: Hero): void {
    if (p.S.rebirth && p.rebirthT <= 0) {
      const l = p.S.rebirth;
      p.rebirthT = 150 - 15 * l;
      p.hp = p.mhp * (0.2 + 0.1 * l);
      p.inv = 2;
      this.banner(L('涅槃 · 浴火重生', 'Nirvana · Reborn from the Flames'), '#ff8a3d', 2200, p);
      this.addFx({ kind: 'pillar', x: p.x, y: p.y, r: 16, life: 0.9, ml: 0.9, color: 0xff8a3d });
      this.explode(p, p.x, p.y, 70, 60 + 12 * this.team.level, true);
      this.snd('ult', p);
      return;
    }
    if (p.revives > 0) {
      p.revives--;
      p.hp = p.mhp * 0.6;
      p.inv = 2.5;
      this.banner(L('续命 · 浴火重生', 'Extended Life · Reborn'), '#ff8a9a', 2200, p);
      this.snd('ult');
      this.shockwave(p, p.x, p.y, 120, 200 + 20 * this.team.level, 30, ['body'], true);
      for (const b of this.bullets) b.life = 0;
      this.hazards = this.hazards.filter((z) => z.kind === 'zone');
    } else if (this.alive().length > 1) {
      p.down = true;
      p.hp = 0;
      p.reviveT = 0;
      p.inv = 0;
      this.banner(p.idx === 0 ? L('房主倒下了！靠近 3 秒扶起', 'The host is down! Stand close for 3s to revive') : L('队友倒下了！靠近 3 秒扶起', 'Your partner is down! Stand close for 3s to revive'), '#ff8a9a', 2600);
      this.burst(p.x, p.y, 0xe8eef5, 30, 100);
    } else this.gameOver(false);
  }

  // ---------------------------------------------------------------- effects that deal damage
  private strike(by: Hero, x: number, y: number, r: number, dmg: number): void {
    const pts: number[][] = [];
    let cx = x + (R() - 0.5) * 10;
    for (let yy = y - 90; yy < y; yy += 10) { pts.push([cx, yy]); cx += (R() - 0.5) * 10; }
    pts.push([x, y]);
    this.addFx({ kind: 'strike', x, y, r, life: 0.2, ml: 0.2, color: 0xc8b0ff, pts });
    this.query(x, y, r, (e) => this.hurt(e, dmg, { by, tags: ['thunder'], x, y, kb: 0.6, noProc: true }));
    this.burst(x, y, 0xe0d0ff, 6, 60);
    this.snd('strike');
  }

  private explode(by: Hero, x: number, y: number, r: number, dmg: number, noProc = false): void {
    this.addFx({ kind: 'boom', x, y, r, life: 0.3, ml: 0.3, color: 0xff8a3d });
    this.query(x, y, r, (e) => this.hurt(e, dmg, { by, tags: ['fire'], x, y, kb: 2, noProc }));
    this.burst(x, y, 0xff8a3d, 14, 90);
    this.burst(x, y, 0xfff0a0, 6, 50);
    this.shake(90, 0.003, by);
    this.snd('boom');
    if (by.duals.has('thunderFire') && !noProc) {
      const first = this.nearest(x, y, r + 30);
      if (first) this.chain(by, first, x, y, 3, dmg * 0.4, true);
    }
  }

  private chain(by: Hero, first: Enemy, x: number, y: number, jumps: number, dmg: number, noProc = false): void {
    const hit = new Set<Enemy>();
    const pts: number[][] = [[x, y]];
    let cur: Enemy | null = first;
    for (let i = 0; i <= jumps && cur; i++) {
      hit.add(cur);
      pts.push([cur.x, cur.y]);
      this.hurt(cur, dmg, { by, tags: ['thunder'], x: cur.x, y: cur.y, kb: 0.3, noProc });
      const c: Enemy = cur;
      cur = null;
      let bd = 60 * 60;
      this.query(c.x, c.y, 60, (e) => {
        if (hit.has(e)) return;
        const d = (e.x - c.x) ** 2 + (e.y - c.y) ** 2;
        if (d < bd) { bd = d; cur = e; }
      });
    }
    this.addFx({ kind: 'bolt', x, y, r: 0, life: 0.16, ml: 0.16, color: 0xb48cff, pts });
    this.snd('zap');
  }

  private shockwave(by: Hero, x: number, y: number, r: number, dmg: number, kb: number, tags: School[], noProc = false): void {
    this.addFx({ kind: 'ring', x, y, r, life: 0.3, ml: 0.3, color: 0xf0d080 });
    this.query(x, y, r, (e) => this.hurt(e, dmg, { by, tags, x, y, kb, noProc }));
  }

  private fireQi(by: Hero, x: number, y: number, ang: number, dmg: number, pierce: number, noProc = false): void {
    const img = this.pool.get('qi0').setRotation(ang);
    this.projs.push({ kind: 'qi', img, x, y, vx: Math.cos(ang) * 230, vy: Math.sin(ang) * 230, life: 0.9, dmg, pierce, hit: new Set(), tags: ['sword'], tx: 0, ty: 0, r: 4, noProc, by });
  }

  // ---------------------------------------------------------------- skills
  /** 插旗布阵模块需要的几个回调 */
  private makeFormations(): Formations<Enemy> {
    const byIdx = (i: number) => this.heroes.find((h) => h.idx === i) ?? this.heroes[0];
    return new Formations<Enemy>({
      img: (tex) => this.pool.get(tex),
      free: (i) => this.pool.put(i),
      heroes: () => this.heroes.map((h): FormHero => {
        const w = h.skills.find((s) => s.id === FLAG_SKILL);
        const st = w ? this.skillStats(FLAG_SKILL, w.l, w.evo) : null;
        return { idx: h.idx, x: h.x, y: h.y, down: h.down, lv: w?.l ?? 0, evo: !!w?.evo, dmg: st?.dmg ?? 0, cnt: st?.cnt ?? 0, dur: (st?.dur ?? 0) * (h.tier.array >= 2 ? 1.2 : 1), area: h.S.area };
      }),
      query: (x, y, r, cb) => this.query(x, y, r, cb),
      hit: (i, e, dmg, x, y) => this.hurt(e, dmg, { by: byIdx(i), tags: ['array'], x, y, kb: 0.3 }),
      say: (text, _c, i) => this.toast(text, 2200, byIdx(i)),
      sfx: (name, i) => this.snd(name, byIdx(i)),
      ring: (x, y, r, color) => this.addFx({ kind: 'ring', x, y, r, life: 0.6, ml: 0.6, color }),
    });
  }

  private skillStats(id: string, l: number, evo = false): Stats {
    const s = skillDef(id).stats(l);
    return evo && awakenOf(id) ? awakenOf(id)!.mod(s) : s;
  }

  private addSkill(h: Hero, id: string): void {
    h.skills.push({ id, l: 1, cd: 0.3, a: 0, orbs: [], tick: 0, fz: parseFused(id) ?? undefined, ext: 0 });
  }

  private updateSkills(p: Hero, dt: number): void {
    const S = p.S, T = p.tier;
    for (const w of p.skills) {
      if (w.seal && w.seal > 0) {
        // 被饕餮吞下：这门功法暂时不发动，绕身飞剑也收起来
        w.seal -= dt;
        if (w.orbs.length) { for (const o of w.orbs) this.pool.put(o); w.orbs = []; }
        continue;
      }
      const st = this.skillStats(w.id, w.l, w.evo);
      if (w.boost && w.boost > 0) { w.boost -= dt; st.dmg = (st.dmg ?? 0) * 1.5; }
      w.cd -= p.syT > 0 ? dt * 2 : dt;
      switch (w.id) {
        case 'flyingSword': {
          const n = Math.min(16, (st.cnt ?? 2) + S.multi + (T.sword >= 1 ? 1 : 0));
          while (w.orbs.length < n) w.orbs.push(this.pool.get('sword0'));
          while (w.orbs.length > n) this.pool.put(w.orbs.pop()!);
          w.a += dt * (st.spin ?? 3);
          const r = (st.r ?? 26) * S.area;
          w.orbs.forEach((img, i) => {
            const ang = w.a + (i * TAU) / n;
            const x = p.x + Math.cos(ang) * r, y = p.y + Math.sin(ang) * r * 0.8;
            img.setPosition(snap(x), snap(y)).setRotation(ang + Math.PI).setDepth(y);
            this.query(x, y, 4, (e) => {
              if (e.orbitCd > 0) return;
              e.orbitCd = 0.3;
              this.hurt(e, st.dmg!, { by: p, tags: ['sword'], x: p.x, y: p.y, kb: 1 });
            });
          });
          break;
        }
        case 'swordQi': {
          if (w.cd > 0) break;
          const tg = this.nearest(p.x, p.y, 170);
          if (!tg) break;
          w.cd = st.cd! * S.cd;
          const n = Math.min(20, st.cnt! + S.multi + (T.sword >= 1 ? 1 : 0));
          const a0 = Math.atan2(tg.y - p.y, tg.x - p.x);
          for (let i = 0; i < n; i++) this.fireQi(p, p.x, p.y, a0 + (i - (n - 1) / 2) * 0.16, st.dmg!, st.pierce!);
          this.snd('qi');
          break;
        }
        case 'palmThunder': {
          if (w.cd > 0) break;
          const tg = this.nearest(p.x, p.y, 140);
          if (!tg) break;
          w.cd = st.cd! * S.cd;
          this.chain(p, tg, p.x, p.y - 4, st.jumps! + (T.thunder >= 1 ? 2 : 0), st.dmg!);
          break;
        }
        case 'thunderTalisman': {
          if (w.cd > 0) break;
          w.cd = st.cd! * S.cd;
          const n = st.cnt! + Math.floor(S.multi / 2);
          for (let i = 0; i < n; i++) {
            const tg = this.randomVisible(p);
            if (tg) this.time.delayedCall(i * 90, () => this.strike(p, tg.x, tg.y, st.r! * S.area, st.dmg!));
          }
          break;
        }
        case 'samadhiFire': {
          if (w.cd > 0) break;
          w.cd = st.cd! * S.cd;
          const n = st.cnt! + Math.floor(S.multi / 2);
          for (let i = 0; i < n; i++) {
            const tg = this.randomVisible(p);
            const tx = tg ? tg.x : p.x + (R() - 0.5) * 120, ty = tg ? tg.y : p.y + (R() - 0.5) * 80;
            const a = Math.atan2(ty - p.y, tx - p.x);
            const img = this.pool.get('fireball0');
            this.projs.push({ kind: 'fire', img, x: p.x, y: p.y, vx: Math.cos(a) * 170, vy: Math.sin(a) * 170, life: 3, dmg: st.dmg!, pierce: 0, hit: new Set(), tags: ['fire'], tx, ty, r: st.r! * S.area * S.fireArea, by: p });
          }
          break;
        }
        case 'fireLotus': {
          w.tick -= dt;
          w.a += dt;
          if (w.tick > 0) break;
          w.tick = 0.45;
          const r = st.r! * S.area * S.fireArea;
          this.query(p.x, p.y, r, (e) => this.hurt(e, st.dmg!, { by: p, tags: ['fire'], x: p.x, y: p.y, kb: 0.2 }));
          break;
        }
        case 'vajraFist': {
          if (w.cd > 0) break;
          if (!this.nearest(p.x, p.y, st.r! * S.area + 10)) break;
          w.cd = st.cd! * S.cd;
          this.shockwave(p, p.x, p.y, st.r! * S.area, st.dmg!, 2.6, ['body']);
          this.shake(80, 0.004, p);
          this.snd('boom');
          if (p.duals.has('swordBody')) for (let i = 0; i < 8; i++) this.fireQi(p, p.x, p.y, (i * TAU) / 8, st.dmg! * 0.6, 3, true);
          break;
        }
        case 'swordRain': {
          if (w.cd > 0) break;
          const tg = this.randomVisible(p);
          if (!tg) break;
          w.cd = st.cd! * S.cd;
          const n = Math.min(16, st.cnt! + S.multi + (T.sword >= 1 ? 1 : 0));
          for (let i = 0; i < n; i++) {
            const a = R() * TAU, d = R() * 28;
            this.rainSword(p, null, tg.x + Math.cos(a) * d, tg.y + Math.sin(a) * d * 0.8, st.dmg!, st.r! * S.area, i * 0.06, 1);
          }
          this.snd('qi');
          break;
        }
        case 'thunderOrb': {
          if (w.cd > 0) break;
          if (!this.nearest(p.x, p.y, 160)) break;
          w.cd = st.cd! * S.cd;
          const n = st.cnt! + Math.floor(S.multi / 2);
          for (let i = 0; i < n; i++) this.spawnOrb(p, w, st.dur! * (T.array >= 2 ? 1.2 : 1), (i * TAU) / n);
          this.snd('zap');
          break;
        }
        case 'shadowStep':
          this.trailCast(p, w, st);
          break;
        case 'bloodNova':
        case 'goldenBell': {
          if (w.cd > 0) break;
          if (!this.nearest(p.x, p.y, st.r! * S.area)) break;
          w.cd = st.cd! * S.cd;
          this.pathSkill(p, w.id, st);
          break;
        }
        default:
          if (w.fz) this.castFused(p, w, st, dt);
      }
    }
    this.updatePatches(p, dt);
    if (T.sword >= 3) {
      p.swordStormT -= dt;
      if (p.swordStormT <= 0) {
        p.swordStormT = 6;
        for (let i = 0; i < 24; i++) this.fireQi(p, p.x, p.y, (i * TAU) / 24, 12 + 2.5 * this.team.level, 4, true);
        this.snd('ult');
      }
    }
  }

  // ---------------------------------------------------------------- 自创功法（功法拼接）
  // 起手决定「从哪儿、怎么命中」，每次命中都交给 fusedImpact；行气决定命中怎么传开，收势决定命中处留下什么。
  private fusedTags(w: SkillRt): School[] { return SKILLS[w.fz!.cast].tags; }

  private castFused(p: Hero, w: SkillRt, st: Stats, dt: number): void {
    const f = w.fz!, S = p.S, T = p.tier;
    const fs = st as Stats & { er: number; fr: number };
    w.ext = Math.max(0, (w.ext ?? 0) - dt);
    switch (CAST[f.cast].kind) {
      case 'orbit': {
        const n = Math.min(14, (st.cnt ?? 2) + S.multi + (T.sword >= 1 ? 1 : 0));
        while (w.orbs.length < n) w.orbs.push(this.pool.get('sword0'));
        while (w.orbs.length > n) this.pool.put(w.orbs.pop()!);
        w.a += dt * (st.spin ?? 3) * 0.9;
        const r = (st.r ?? 26) * S.area * 1.1;
        w.orbs.forEach((img, i) => {
          const ang = w.a + (i * TAU) / n;
          const x = p.x + Math.cos(ang) * r, y = p.y + Math.sin(ang) * r * 0.8;
          img.setPosition(snap(x), snap(y)).setRotation(ang + Math.PI).setDepth(y).setTint(0xffd0a0);
          this.query(x, y, 4, (e) => {
            if (e.orbitCd > 0) return;
            e.orbitCd = 0.3;
            // 飞剑碰得太频繁：行气和收势每 0.35 秒最多发动一次，其余只是普通一斩
            if (w.ext! > 0) { this.hurt(e, st.dmg!, { by: p, tags: this.fusedTags(w), x: p.x, y: p.y, kb: 1 }); return; }
            w.ext = 0.35;
            this.fusedImpact(p, w, fs, e, e.x, e.y, 1, Math.atan2(e.y - p.y, e.x - p.x));
          });
        });
        break;
      }
      case 'shot': {
        if (w.cd > 0) break;
        const tg = this.nearest(p.x, p.y, 170);
        if (!tg) break;
        w.cd = st.cd! * S.cd;
        const n = Math.min(12, st.cnt! + S.multi);
        const a0 = Math.atan2(tg.y - p.y, tg.x - p.x);
        for (let i = 0; i < n; i++) {
          const ang = a0 + (i - (n - 1) / 2) * 0.16;
          const img = this.pool.get('qi0').setRotation(ang).setTint(0xffe0a0);
          const pierce = FLOW[f.flow].kind === 'pierce' ? 1 + st.pierce! : 1;
          this.projs.push({ kind: 'fz', rt: w, img, x: p.x, y: p.y, vx: Math.cos(ang) * 230, vy: Math.sin(ang) * 230, life: 0.9, dmg: st.dmg!, pierce, hit: new Set(), tags: this.fusedTags(w), tx: 0, ty: 0, r: 4, by: p });
        }
        this.snd('qi');
        break;
      }
      case 'palm': {
        if (w.cd > 0) break;
        const tg = this.nearest(p.x, p.y, 140);
        if (!tg) break;
        w.cd = st.cd! * S.cd;
        this.addFx({ kind: 'bolt', x: p.x, y: p.y, r: 0, life: 0.14, ml: 0.14, color: 0xffd080, pts: [[p.x, p.y - 4], [tg.x, tg.y]] });
        // 单体起手，补一点伤害
        this.fusedImpact(p, w, fs, tg, tg.x, tg.y, 1.3, Math.atan2(tg.y - p.y, tg.x - p.x));
        this.snd('zap');
        break;
      }
      case 'sky': {
        if (w.cd > 0) break;
        w.cd = st.cd! * S.cd;
        const n = (st.cnt ?? 1) + Math.floor(S.multi / 2);
        for (let i = 0; i < n; i++) {
          const tg = this.randomVisible(p);
          if (!tg) continue;
          this.time.delayedCall(i * 90, () => {
            if (this.state === 'over') return;
            const x = tg.x, y = tg.y;
            this.addFx({ kind: 'strike', x, y, r: 6, life: 0.18, ml: 0.18, color: 0xffe0a0, pts: [[x, y - 90], [x + (R() - 0.5) * 8, y - 45], [x, y]] });
            this.fusedImpact(p, w, fs, tg.dead ? null : tg, x, y, 1, -Math.PI / 2 + (R() - 0.5));
          });
        }
        break;
      }
      case 'lob': {
        if (w.cd > 0) break;
        w.cd = st.cd! * S.cd;
        const n = (st.cnt ?? 1) + Math.floor(S.multi / 2);
        for (let i = 0; i < n; i++) {
          const tg = this.randomVisible(p);
          const tx = tg ? tg.x : p.x + (R() - 0.5) * 120, ty = tg ? tg.y : p.y + (R() - 0.5) * 80;
          const a = Math.atan2(ty - p.y, tx - p.x);
          const img = this.pool.get('fireball0').setTint(0xffe0a0);
          this.projs.push({ kind: 'fz', lob: true, rt: w, img, x: p.x, y: p.y, vx: Math.cos(a) * 170, vy: Math.sin(a) * 170, life: 3, dmg: st.dmg!, pierce: 0, hit: new Set(), tags: this.fusedTags(w), tx, ty, r: 0, by: p });
        }
        break;
      }
      case 'aura': {
        // 和火莲一样每 0.45 秒灼烧身边所有妖怪；每 0.9 秒挑两只发动行气与收势
        w.tick -= dt;
        w.a += dt;
        if (w.tick > 0) break;
        w.tick = 0.45;
        const r = (st.r ?? 30) * S.area * S.fireArea;
        const hits: Enemy[] = [];
        this.query(p.x, p.y, r, (e) => { hits.push(e); this.hurt(e, st.dmg!, { by: p, tags: this.fusedTags(w), x: p.x, y: p.y, kb: 0.2 }); });
        if (w.ext! > 0 || !hits.length) break;
        w.ext = 0.9;
        for (let i = 0; i < 2 && hits.length; i++) {
          const e = hits.splice((R() * hits.length) | 0, 1)[0];
          if (!e.dead) this.fusedImpact(p, w, fs, e, e.x, e.y, 1.5, Math.atan2(e.y - p.y, e.x - p.x));
        }
        break;
      }
      case 'nova': {
        if (w.cd > 0) break;
        const r = (st.r ?? 30) * S.area;
        if (!this.nearest(p.x, p.y, r + 10)) break;
        w.cd = st.cd! * S.cd;
        this.addFx({ kind: 'ring', x: p.x, y: p.y, r, life: 0.3, ml: 0.3, color: 0xffd080 });
        const hits: Enemy[] = [];
        this.query(p.x, p.y, r, (e) => hits.push(e));
        hits.sort((a, b) => (a.x - p.x) ** 2 + (a.y - p.y) ** 2 - ((b.x - p.x) ** 2 + (b.y - p.y) ** 2));
        hits.forEach((e, i) => {
          if (i < 2) this.fusedImpact(p, w, fs, e, e.x, e.y, 1, Math.atan2(e.y - p.y, e.x - p.x));
          else this.hurt(e, st.dmg! * 0.6, { by: p, tags: this.fusedTags(w), x: p.x, y: p.y, kb: 2 });
        });
        this.shake(60, 0.003, p);
        this.snd('boom');
        break;
      }
      case 'rain': {
        if (w.cd > 0) break;
        const tg = this.randomVisible(p);
        if (!tg) break;
        w.cd = st.cd! * S.cd;
        // 每柄剑都发动行气与收势，所以比原版少落几柄
        const n = Math.min(6, Math.ceil((st.cnt ?? 3) / 2) + Math.floor(S.multi / 2));
        for (let i = 0; i < n; i++) {
          const a = R() * TAU, d = R() * 26;
          this.rainSword(p, w, tg.x + Math.cos(a) * d, tg.y + Math.sin(a) * d * 0.8, st.dmg!, (st.r ?? 12) * S.area, i * 0.07, 0.8);
        }
        this.snd('qi');
        break;
      }
      case 'drift': {
        if (w.cd > 0) break;
        if (!this.nearest(p.x, p.y, 160)) break;
        w.cd = st.cd! * S.cd;
        const n = (st.cnt ?? 1) + Math.floor(S.multi / 3);
        for (let i = 0; i < n; i++) this.spawnOrb(p, w, st.dur ?? 3, (i * TAU) / n);
        this.snd('zap');
        break;
      }
      case 'trail':
        this.trailCast(p, w, st);
        break;
    }
  }

  /** 一次命中：先按行气打出伤害并传开，再在命中处发动收势。e 为空表示落在空地上。 */
  private fusedImpact(p: Hero, w: SkillRt, st: Stats & { er: number; fr: number }, e: Enemy | null, x: number, y: number, mul: number, ang: number, fromProj = false): void {
    const f = w.fz!, tags = this.fusedTags(w), dmg = st.dmg! * mul;
    const hitAt = (t: Enemy | null, d: number) => { if (t && !t.dead) this.hurt(t, d, { by: p, tags, x: t.x - Math.cos(ang) * 4, y: t.y - Math.sin(ang) * 4, kb: 1 }); };
    switch (FLOW[f.flow].kind) {
      case 'land': {
        // 蓄势落下：红圈预警，0.35 秒后落地，伤害和收势范围更大
        this.addFx({ kind: 'ring', x, y, r: Math.max(10, st.er * 1.3), life: 0.35, ml: 0.35, color: 0xffd080 });
        this.time.delayedCall(350, () => {
          if (this.state === 'over') return;
          this.query(x, y, 12, (t) => hitAt(t, dmg * 1.2));
          this.fusedEnd(p, w, st, e && !e.dead ? e : null, x, y, mul, 1.3);
        });
        return;
      }
      case 'area': {
        this.addFx({ kind: 'ring', x, y, r: st.fr, life: 0.25, ml: 0.25, color: 0xf0d080 });
        this.query(x, y, st.fr, (t) => hitAt(t, dmg * 0.8));
        if (!e) this.fusedEnd(p, w, st, null, x, y, mul, 1);
        else this.fusedEnd(p, w, st, e, x, y, mul, 1);
        return;
      }
      case 'magnet': {
        // 摄引：先把周围妖怪吸过来，再打、再收势，收势就能吃到一整团
        this.addFx({ kind: 'vortex', x, y, r: st.fr, life: 0.4, ml: 0.4, color: 0xb48cff });
        this.query(x, y, st.fr, (t) => { if (!t.boss) { t.x += (x - t.x) * 0.55; t.y += (y - t.y) * 0.55; } });
        hitAt(e, dmg);
        this.fusedEnd(p, w, st, e, x, y, mul, 1);
        return;
      }
      default:
        hitAt(e, dmg);
        this.fusedEnd(p, w, st, e, x, y, mul, 1);
    }
    switch (FLOW[f.flow].kind) {
      case 'twin':
        this.time.delayedCall(300, () => {
          if (this.state === 'over') return;
          this.addFx({ kind: 'ring', x, y, r: 8, life: 0.2, ml: 0.2, color: 0x4fd6e0 });
          hitAt(e, dmg * 0.7);
          this.fusedEnd(p, w, st, e && !e.dead ? e : null, x, y, mul * 0.7, 1);
        });
        break;
      case 'pierce':
        // 投射物自己会穿透；其他起手在命中后贯穿出一道剑气
        if (!fromProj) this.fireQi(p, x, y, ang, dmg * 0.6, st.pierce ?? 2, true);
        break;
      case 'bounce': {
        if (!e) break;
        const hit = new Set<Enemy>([e]);
        const pts: number[][] = [[x, y]];
        let cur: Enemy | null = e;
        for (let i = 0; i < (st.jumps ?? 2) && cur; i++) {
          const nx = this.nearest(cur.x, cur.y, 60, hit);
          if (!nx) break;
          hit.add(nx);
          pts.push([nx.x, nx.y]);
          hitAt(nx, dmg * 0.7);
          this.fusedEnd(p, w, st, nx.dead ? null : nx, nx.x, nx.y, mul * 0.35, 0.8);
          cur = nx;
        }
        if (pts.length > 1) { this.addFx({ kind: 'bolt', x, y, r: 0, life: 0.16, ml: 0.16, color: 0xb48cff, pts }); this.snd('zap'); }
        break;
      }
      case 'split':
        for (let i = 0; i < 3; i++) this.fireQi(p, x, y, ang + (i - 1) * 0.7, dmg * 0.45, 1, true);
        this.burst(x, y, 0xff8a3d, 6, 60);
        break;
      case 'scatter':
        for (let i = 0; i < 2; i++) {
          const t = this.nearest(x + (R() - 0.5) * 50, y + (R() - 0.5) * 40, 50, e ? new Set([e]) : undefined);
          const tx = t ? t.x : x + (R() - 0.5) * 50, ty = t ? t.y : y + (R() - 0.5) * 40;
          this.rainSword(p, w, tx, ty, dmg * 0.5, 8, 0.12 + i * 0.08, mul * 0.5, true);
        }
        break;
      case 'fork': {
        const ox = -Math.sin(ang) * 26, oy = Math.cos(ang) * 26;
        for (const sg of [1, -1]) {
          const fx = x + ox * sg, fy = y + oy * sg * 0.8;
          this.time.delayedCall(140, () => {
            if (this.state === 'over') return;
            this.addFx({ kind: 'ring', x: fx, y: fy, r: 12, life: 0.25, ml: 0.25, color: 0xa080ff });
            const t = this.nearest(fx, fy, 16);
            hitAt(t, dmg * 0.5);
            this.fusedEnd(p, w, st, t, fx, fy, mul * 0.5, 0.8);
          });
        }
        break;
      }
      case 'dot':
        if (!e) break;
        for (let i = 1; i <= 3; i++) {
          this.time.delayedCall(i * 500, () => {
            if (this.state === 'over' || e.dead) return;
            this.hurt(e, dmg * 0.3, { by: p, tags: ['fire'], x: e.x, y: e.y, noProc: true });
            this.burst(e.x, e.y, 0xff8a3d, 3, 30);
          });
        }
        break;
    }
  }

  /** 收势。rm 是收势范围倍率（蓄势落下更大，弹跳时更小） */
  private fusedEnd(p: Hero, w: SkillRt, st: Stats & { er: number; fr: number }, e: Enemy | null, x: number, y: number, mul: number, rm: number): void {
    const dmg = st.dmg! * mul, r = st.er * rm * p.S.area;
    switch (END[w.fz!.end].kind) {
      case 'cross':
        this.time.delayedCall(220, () => {
          if (this.state === 'over') return;
          const a0 = R() * TAU;
          for (let i = 0; i < 4; i++) this.fireQi(p, x, y, a0 + (i * TAU) / 4, dmg * 0.4, 1, true);
        });
        break;
      case 'execute':
        if (!e || e.dead) break;
        if (!e.boss && !e.elite && e.hp < e.mhp * 0.18) {
          this.burst(e.x, e.y, 0x4fd6e0, 8, 80);
          this.hurt(e, e.hp * 4 + 10, { by: p, tags: ['sword'], x, y, kb: 1, noProc: true });
        } else this.hurt(e, dmg * 0.4, { by: p, tags: ['sword'], x, y, noProc: true });
        break;
      case 'zap': {
        const first = this.nearest(x, y, 60, e ? new Set([e]) : undefined);
        if (first) this.chain(p, first, x, y, 1, dmg * 0.5, true);
        break;
      }
      case 'bolt':
        this.strike(p, x, y, r, dmg * 0.6);
        break;
      case 'blast':
        this.explode(p, x, y, r * p.S.fireArea, dmg * 0.8, true);
        break;
      case 'lotus': {
        const mine = this.patches.filter((z) => z.by === p);
        if (mine.length >= 10) { const old = mine[0]; old.life = 0; }
        this.patches.push({ by: p, x, y, r: r * p.S.fireArea, life: 2, tick: 0, dmg: dmg * 0.2 });
        this.addFx({ kind: 'boom', x, y, r: r * p.S.fireArea, life: 0.3, ml: 0.3, color: 0xff6a5a });
        break;
      }
      case 'quake':
        this.shockwave(p, x, y, r, dmg * 0.6, 2.6, ['body'], true);
        break;
      case 'pin':
        if (!e || e.dead) break;
        if (e.boss) { e.cc = Math.max(e.cc ?? 0, 0.8); e.ccK = 0.5; }
        else e.stun = Math.max(e.stun ?? 0, 0.8);
        this.addFx({ kind: 'ring', x: e.x, y: e.y, r: 7, life: 0.3, ml: 0.3, color: 0x4fd6e0 });
        break;
      case 'shock':
        this.addFx({ kind: 'ring', x, y, r: Math.max(10, r), life: 0.3, ml: 0.3, color: 0xb48cff });
        this.query(x, y, Math.max(10, r), (t) => { t.vuln = 2; t.cc = Math.max(t.cc ?? 0, 2); t.ccK = Math.min(t.ccK ?? 1, 0.6); });
        break;
      case 'mend':
        this.heal(p, 0.6 + 0.05 * this.team.level, 3);
        if (R() < 0.5) this.particle(p.x, p.y - 4, 0x7fffa0, (R() - 0.5) * 20, -30, 0.5);
        break;
    }
  }

  // ---------------------------------------------------------------- 新功法：天剑雨 / 紫霄雷珠 / 疾影步
  /** 一柄从天而降的剑。rt 为空是原版天剑雨，否则落地按自创功法发动 */
  private rainSword(by: Hero, rt: SkillRt | null, tx: number, ty: number, dmg: number, r: number, delay: number, mul: number, noFlow = false): void {
    const img = this.pool.get('sword0').setRotation(Math.PI - 0.18).setDepth(ty + 100).setScale(noFlow ? 0.8 : 1.1);
    if (rt) img.setTint(0xffe0a0);
    const h = 90 + delay * 380;
    this.projs.push({ kind: 'rain', img, x: tx - h * 0.18, y: ty - h, vx: 0.18 * 380, vy: 380, life: 3, dmg, pierce: 0, hit: new Set(), tags: ['sword', 'array'], tx, ty, r, by, rt: rt ?? undefined, mul, noFlow });
  }

  private rainLand(pr: Proj): void {
    const { tx: x, ty: y, by } = pr;
    if (pr.rt) {
      const w = pr.rt, st = this.skillStats(w.id, w.l) as Stats & { er: number; fr: number };
      const e = this.nearest(x, y, pr.r + 4);
      if (pr.noFlow) {
        if (e) this.hurt(e, pr.dmg, { by, tags: this.fusedTags(w), x, y: y - 6, kb: 0.5 });
        this.fusedEnd(by, w, st, e, x, y, pr.mul ?? 0.5, 0.7);
      } else this.fusedImpact(by, w, st, e, x, y, pr.mul ?? 1, Math.PI / 2);
    } else this.query(x, y, pr.r, (e) => this.hurt(e, pr.dmg, { by, tags: pr.tags, x, y: y - 6, kb: 0.5 }));
    this.addFx({ kind: 'ring', x, y, r: pr.r, life: 0.22, ml: 0.22, color: pr.rt ? 0xffe0a0 : 0x4fd6e0 });
    if (R() < 0.5) this.burst(x, y, 0xe8ffff, 3, 40);
  }

  private spawnOrb(by: Hero, w: SkillRt, life: number, a: number): void {
    if (this.torbs.filter((o) => o.by === by).length >= 8) return;
    const img = this.pool.get('torb0').setDepth(1e5 - 2).setScale(1.2);
    if (w.fz) img.setTint(0xffe0a0);
    this.torbs.push({ by, w, img, x: by.x + Math.cos(a) * 10, y: by.y + Math.sin(a) * 8 - 6, life, tick: 0.15, ext: 0 });
  }

  /** 雷珠缓缓飘向最近的妖怪；每 0.35 秒电击身边最多 3 只；自创版每 0.7 秒挑一只发动行气与收势 */
  private updateOrbs(dt: number): void {
    if (!this.torbs.length) return;
    for (const o of this.torbs) {
      o.life -= dt;
      const tg = this.nearest(o.x, o.y, 160);
      if (tg) {
        const dx = tg.x - o.x, dy = tg.y - o.y, d = Math.hypot(dx, dy) || 1;
        if (d > 8) { o.x += (dx / d) * 36 * dt; o.y += (dy / d) * 36 * dt; }
      }
      o.img.setTexture('torb' + (Math.floor(this.t * 14 + o.x) % 4)).setPosition(snap(o.x), snap(o.y + Math.sin(this.t * 5 + o.x) * 2));
      o.tick -= dt;
      o.ext -= dt;
      if (o.tick > 0 || o.life <= 0) continue;
      o.tick = 0.35;
      const st = this.skillStats(o.w.id, o.w.l, o.w.evo), by = o.by;
      const r = (st.r ?? 36) * by.S.area;
      const hits: Enemy[] = [];
      this.query(o.x, o.y, r, (e) => { if (hits.length < 3) hits.push(e); });
      if (!hits.length) continue;
      const tags: School[] = o.w.fz ? this.fusedTags(o.w) : ['thunder'];
      for (const e of hits) {
        this.addFx({ kind: 'bolt', x: o.x, y: o.y, r: 0, life: 0.12, ml: 0.12, color: 0xb48cff, pts: [[o.x, o.y], [(o.x + e.x) / 2 + (R() - 0.5) * 8, (o.y + e.y) / 2 + (R() - 0.5) * 8], [e.x, e.y]] });
        this.hurt(e, st.dmg! * (o.w.fz ? 0.5 : 1), { by, tags, x: o.x, y: o.y, kb: 0.2 });
      }
      if (o.w.fz && o.ext <= 0) {
        o.ext = 0.7;
        const e = hits[0];
        if (!e.dead) this.fusedImpact(by, o.w, st as Stats & { er: number; fr: number }, e, e.x, e.y, 1, Math.atan2(e.y - o.y, e.x - o.x));
      }
      this.snd('zap');
    }
    if (this.torbs.some((o) => o.life <= 0)) this.torbs = this.torbs.filter((o) => { if (o.life <= 0) { this.burst(o.x, o.y, 0xb48cff, 5, 50); this.pool.put(o.img); } return o.life > 0; });
  }

  /** 疾影步：每走一段路留下一道残影；站定不动不留影 */
  private trailCast(p: Hero, w: SkillRt, st: Stats): void {
    if (w.lx === undefined || w.ly === undefined) { w.lx = p.x; w.ly = p.y; }
    const d = Math.hypot(p.x - w.lx, p.y - w.ly);
    w.lx = p.x; w.ly = p.y;
    w.dist = (w.dist ?? 0) + Math.min(d, 20);
    if (w.cd > 0 || w.dist < 26) return;
    w.cd = st.cd! * p.S.cd;
    w.dist = 0;
    if (this.shades.filter((s) => s.by === p).length >= 12) return;
    const img = this.pool.get(this.heroTex(p)).setTint(w.fz ? 0xffd0a0 : 0xa080ff).setAlpha(0.6).setScale(BODY).setFlipX(p.face < 0).setDepth(p.y + 7);
    img.setPosition(snap(p.x), snap(p.y) - HERO_LIFT);
    this.shades.push({ by: p, w, img, x: p.x, y: p.y, t: 0.55, mul: 1 });
  }

  private updateShades(dt: number): void {
    if (!this.shades.length) return;
    for (const s of this.shades) {
      s.t -= dt;
      s.img.setAlpha(Math.max(0.15, s.t));
      if (s.t > 0) continue;
      this.pool.put(s.img);
      const w = s.w, by = s.by;
      if (by.down) continue;
      const st = this.skillStats(w.id, w.l, w.evo);
      if (w.boost && w.boost > 0) st.dmg = (st.dmg ?? 0) * 1.5;
      const r = (st.r ?? 26) * by.S.area;
      this.burst(s.x, s.y, w.fz ? 0xffd0a0 : 0xa080ff, 6, 60);
      if (w.fz) {
        const e = this.nearest(s.x, s.y, r);
        this.fusedImpact(by, w, st as Stats & { er: number; fr: number }, e, e ? e.x : s.x, e ? e.y : s.y, s.mul, e ? Math.atan2(e.y - s.y, e.x - s.x) : R() * TAU);
      } else {
        this.addFx({ kind: 'ring', x: s.x, y: s.y, r, life: 0.3, ml: 0.3, color: 0xa080ff });
        this.query(s.x, s.y, r, (e) => this.hurt(e, st.dmg!, { by, tags: ['body'], x: s.x, y: s.y, kb: 1.6 }));
      }
    }
    this.shades = this.shades.filter((s) => s.t > 0);
  }

  private updatePatches(p: Hero, dt: number): void {
    if (!this.patches.length) return;
    for (const z of this.patches) {
      if (z.by !== p) continue;
      z.life -= dt;
      z.tick -= dt;
      if (z.tick > 0 || z.life <= 0) continue;
      z.tick = 0.45;
      this.addFx({ kind: 'ring', x: z.x, y: z.y, r: z.r, life: 0.45, ml: 0.45, color: 0xff6a5a });
      this.burst(z.x, z.y, 0xff8a3d, 3, 30);
      this.query(z.x, z.y, z.r, (e) => this.hurt(e, z.dmg, { by: p, tags: ['fire'], x: z.x, y: z.y, kb: 0.1, noProc: true }));
    }
    if (this.patches.some((z) => z.life <= 0)) this.patches = this.patches.filter((z) => z.life > 0);
  }

  /** 脚下莲台的半径和转角，给画面用：原版火莲或以莲台起手的自创功法，取大的那个 */
  private lotusOf(h: Hero): [number, number] {
    let r = 0, a = 0;
    for (const s of h.skills) {
      if (s.id !== 'fireLotus' && !(s.fz && CAST[s.fz.cast].kind === 'aura')) continue;
      const v = this.skillStats(s.id, s.l, s.evo).r! * h.S.area * h.S.fireArea;
      if (v > r) { r = v; a = s.a; }
    }
    return [Math.round(r), a];
  }

  private updateProjs(dt: number): void {
    for (const pr of this.projs) {
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.img.setPosition(snap(pr.x), snap(pr.y)).setDepth(pr.y + 100);
      if (pr.kind === 'qi') {
        this.query(pr.x, pr.y, pr.r, (e) => {
          if (pr.pierce <= 0 || pr.hit.has(e)) return;
          pr.hit.add(e);
          pr.pierce--;
          this.hurt(e, pr.dmg, { by: pr.by, tags: pr.tags, x: pr.x - pr.vx * 0.05, y: pr.y - pr.vy * 0.05, kb: 1, noProc: pr.noProc });
          pr.onHit?.(e);
        });
        if (pr.pierce <= 0) pr.life = 0;
      } else if (pr.kind === 'rain') {
        pr.img.setDepth(pr.ty + 100);
        if (pr.y >= pr.ty) { pr.life = 0; this.rainLand(pr); }
      } else if (pr.kind === 'fz') {
        const w = pr.rt!, st = this.skillStats(w.id, w.l) as Stats & { er: number; fr: number };
        if (pr.lob) {
          pr.img.setRotation(pr.img.rotation + dt * 10);
          if ((pr.tx - pr.x) ** 2 + (pr.ty - pr.y) ** 2 < 25) {
            pr.life = 0;
            this.fusedImpact(pr.by, w, st, this.nearest(pr.tx, pr.ty, 14), pr.tx, pr.ty, 1, Math.atan2(pr.vy, pr.vx));
          }
        } else {
          this.query(pr.x, pr.y, pr.r, (e) => {
            if (pr.pierce <= 0 || pr.hit.has(e)) return;
            pr.hit.add(e);
            pr.pierce--;
            this.fusedImpact(pr.by, w, st, e, e.x, e.y, 1, Math.atan2(pr.vy, pr.vx), true);
          });
          if (pr.pierce <= 0) pr.life = 0;
        }
      } else {
        pr.img.setRotation(pr.img.rotation + dt * 10);
        if (R() < 0.5) this.particle(pr.x, pr.y, 0xff8a3d, (R() - 0.5) * 20, (R() - 0.5) * 20, 0.3);
        if ((pr.tx - pr.x) ** 2 + (pr.ty - pr.y) ** 2 < 25) { this.explode(pr.by, pr.tx, pr.ty, pr.r, pr.dmg); pr.life = 0; }
      }
    }
  }

  // ---------------------------------------------------------------- 因果业力
  /** 往一个人的因果轴上加一笔；soft 时普通斩妖只能把业力推到 KARMA.killFloor */
  private karmaAdd(h: Hero, d: number, why = '', soft = false): void {
    const k = h.karma, before = k.v;
    const turned = addKarma(k, d, soft);
    if (why) this.toast(`${why} · ${d < 0 ? L('业力', 'Sin') : L('功德', 'Merit')} +${Math.abs(d)}`, 2200, h);
    if (!k.blessed && k.v >= KARMA.blessAt) {
      k.blessed = true;
      h.revives++;
      this.banner(L('功德深厚 · 得一次续命', 'Great Merit · One extra life'), '#ffe080', 2200, h);
    }
    if (turned) this.karmaTurn(h, turned);
    else if (Math.floor(before / 10) !== Math.floor(k.v / 10)) this.recalc(h, true);
  }

  /** 业力或功德到头：入魔或证道，送上专属功法，神通换成血祭或佛光 */
  private karmaTurn(h: Hero, path: Path): void {
    const demon = path === -1;
    this.banner(demon ? L('入魔 · 魔焰滔天', 'Fallen to Demonhood · Demonic Flames Rage') : L('证道 · 佛光普照', 'Dao Attained · Buddha Light Shines'), PATH_COLOR[path], 3000, h);
    this.toast(demon ? L('伤害 +25%，领悟魔功「血煞魔光」，神通化为「血祭」', 'Damage +25%. You learn the demonic art "Blood Fiend Light", and your divine ability becomes "Blood Rite"') : L('常驻金光护体、回复提升，领悟「天罡金钟」，神通化为「佛光」', 'A permanent golden shield and better healing. You learn "Heavenly Golden Bell", and your divine ability becomes "Buddha Light"'), 4500, h);
    if (this.mine(h)) this.flash(400, demon ? 200 : 255, demon ? 20 : 230, demon ? 40 : 150);
    this.snd('realm', h);
    this.burst(h.x, h.y, demon ? 0xff3050 : 0xffe080, 40, 120);
    const id = pathSkillOf(path);
    if (id && !h.skills.some((s) => s.id === id)) this.addSkill(h, id);
    h.hp = h.mhp;
    this.recalc(h, true);
    h.shieldN = h.S.shieldMax;
    this.refreshInventory(h);
  }

  private karmaKill(h: Hero, e: Enemy): void {
    if (e.beast !== undefined) {
      h.karma.slain++;
      this.dropItem('chest', e.x, e.y);
      this.karmaAdd(h, KARMA.beastKill, L(`误杀${e.def.name}`, `Killed a ${e.def.name}`));
    } else if (e.hunter) this.karmaAdd(h, KARMA.hunter, L('斩杀正道剑修', 'Slew a righteous swordsman'));
    else if (e.boss) this.karmaAdd(h, KARMA.boss, L('斩妖除魔', 'Vanquished evil'));
    else this.karmaAdd(h, e.elite ? KARMA.elite : KARMA.kill, '', true);
  }

  /** 灵兽出没、正道追兵、放生进度、道途光效 */
  private karmaTick(dt: number): void {
    this.beastT -= dt;
    if (this.beastT <= 0) {
      this.beastT = KARMA.beastEvery;
      if (!this.enemies.some((e) => !e.dead && e.beast !== undefined)) this.spawnBeast();
    }
    this.hunterT -= dt;
    if (this.hunterT <= 0) {
      this.hunterT = KARMA.hunterEvery;
      for (const h of this.alive()) if (h.karma.v <= KARMA.hunterAt) this.spawnHunters(h);
    }
    for (const e of this.enemies) {
      if (e.dead || e.beast === undefined) continue;
      e.life = (e.life ?? 0) - dt;
      let near: Hero | null = null, bd = KARMA.freeR ** 2;
      for (const h of this.alive()) {
        const d = (h.x - e.x) ** 2 + (h.y - e.y) ** 2;
        if (d < bd) { bd = d; near = h; }
      }
      e.beast = near ? e.beast + dt / KARMA.freeTime : Math.max(0, e.beast - dt / KARMA.freeTime / 2);
      e.label?.setText(beastLabel(e.def.name, Math.min(1, e.beast)));
      if (near && e.beast >= 1) {
        e.dead = true;
        near.karma.freed++;
        near.hp = Math.min(near.mhp, near.hp + near.mhp * 0.2);
        this.addFx({ kind: 'ring', x: e.x, y: e.y, r: 30, life: 0.5, ml: 0.5, color: 0xffe080 });
        this.burst(e.x, e.y, 0xffe080, 24, 80);
        this.karmaAdd(near, KARMA.beastFree, L(`放生${e.def.name}`, `Freed a ${e.def.name}`));
        this.snd('level', near);
      } else if (e.life <= 0) {
        e.dead = true;
        this.burst(e.x, e.y, 0xffffff, 12, 50);
        this.toast(L(`${e.def.name}离去了`, `The ${e.def.name} wandered off`), 1600);
      }
      if (e.dead) { e.label?.destroy(); e.label = undefined; }
    }
    for (const h of this.heroes)
      if (h.karma.path && !h.down && R() < dt * 14)
        this.particle(h.x + (R() - 0.5) * 14, h.y + 4, h.karma.path < 0 ? 0xff3050 : 0xffe080, (R() - 0.5) * 6, -18 - R() * 10, 0.7);
  }

  private spawnBeast(): void {
    const alive = this.alive();
    const h = alive[(R() * alive.length) | 0] ?? this.me;
    const v = this.viewOf(h), a = R() * TAU;
    const key = BEASTS[(R() * BEASTS.length) | 0];
    const e = this.spawn(key, 0, a, { x: h.x + Math.cos(a) * v.width * 0.3, y: h.y + Math.sin(a) * v.height * 0.3 }, 5, h);
    e.beast = 0;
    e.life = KARMA.beastLife;
    e.label = this.add.text(e.x, e.y, beastLabel(e.def.name, 0), { fontFamily: 'system-ui, sans-serif', fontSize: '8px', color: '#ffe080', stroke: '#000000', strokeThickness: 2 })
      .setOrigin(0.5, 1).setResolution(6).setDepth(1e6 - 1);
    this.toast(L(`${e.def.name}误入战场 · 靠近它待一会儿可放生积功德，杀之积业力`, `A ${e.def.name} strayed onto the battlefield · stay near it to free it for merit; killing it brings sin`), 3800);
    this.snd('chest');
  }

  private spawnHunters(h: Hero): void {
    const n = h.karma.v <= -75 || h.karma.path === -1 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const e = this.spawn('hunter', 1, R() * TAU, undefined, 0.6, h);
      e.hunter = true;
      e.label?.setText(L(`正道·${e.label.text}`, `Righteous · ${e.label.text}`));
    }
    this.banner(L('正道追兵 · 替天行道', 'Righteous Pursuers · Justice for Heaven'), '#8ad8ff', 2000, h);
    this.snd('boss', h);
  }

  private beastAI(e: Enemy, _dt: number): [number, number] {
    return beastMove(this.t, e.ph, (e.beast ?? 0) > 0, e.spd);
  }

  /** 专属功法：血煞魔光（伤害并吸血）、天罡金钟（伤害、定身、震散弹幕） */
  private pathSkill(p: Hero, id: string, st: Stats): void {
    const r = st.r! * p.S.area;
    if (id === 'bloodNova') {
      this.addFx({ kind: 'ring', x: p.x, y: p.y, r, life: 0.35, ml: 0.35, color: 0xff3050 });
      this.burst(p.x, p.y, 0xff3050, 14, 90);
      let n = 0;
      this.query(p.x, p.y, r, (e) => { if (e.beast !== undefined) return; n++; this.hurt(e, st.dmg!, { by: p, tags: ['body', 'fire'], x: p.x, y: p.y, kb: 1.2 }); });
      p.hp = Math.min(p.mhp, p.hp + Math.min(NOVA_HEAL.cap, n * NOVA_HEAL.per));
      this.snd('boom');
    } else {
      this.addFx({ kind: 'ring', x: p.x, y: p.y, r, life: 0.45, ml: 0.45, color: 0xffe080 });
      this.burst(p.x, p.y, 0xffe080, 12, 70);
      this.query(p.x, p.y, r, (e) => {
        if (e.beast !== undefined) return;
        this.hurt(e, st.dmg!, { by: p, tags: ['body', 'array'], x: p.x, y: p.y, kb: 2 });
        if (!e.boss) e.stun = BELL_STUN;
      });
      for (const b of this.bullets) if ((b.x - p.x) ** 2 + (b.y - p.y) ** 2 < r * r) b.life = 0;
      this.snd('zap');
    }
  }

  /** 入魔后神通为血祭（耗血换伤害，斩杀回血），证道后为佛光（全屏定身、清弹幕、回血回盾） */
  private pathUlt(p: Hero): void {
    const demon = p.karma.path === -1;
    const who = this.heroes.length > 1 ? (p.idx === 0 ? L('房主 · ', 'Host · ') : L('队友 · ', 'Partner · ')) : '';
    this.banner(who + (demon ? L('血祭 · 万魂归一', 'Blood Rite · Ten Thousand Souls as One') : L('佛光 · 普度众生', 'Buddha Light · Salvation for All')), PATH_COLOR[p.karma.path], 1800);
    this.flash(300, 255, demon ? 40 : 230, demon ? 60 : 150);
    this.snd('ult');
    const v = this.viewOf(p);
    this.addFx({ kind: 'flashRing', x: p.x, y: p.y, r: Math.max(v.width, v.height), life: 0.6, ml: 0.6, color: demon ? 0xff3050 : 0xffe080 });
    if (demon) {
      const cost = Math.floor(p.hp * 0.2);
      p.hp -= cost;
      this.number(p.x, p.y - 26, cost, 0xff4d5e, false, true);
    }
    const dmg = (30 + 8 * this.team.level) * (demon ? 3 : 2);
    let killed = 0;
    for (const e of this.enemies) {
      if (e.dead || e.beast !== undefined || !v.contains(e.x, e.y)) continue;
      this.hurt(e, dmg, { by: p, tags: [], x: p.x, y: p.y, kb: demon ? 1 : 3, noProc: true });
      if (e.dead) killed++;
      else if (!demon && !e.boss) e.stun = 2.5;
    }
    if (demon) p.hp = Math.min(p.mhp, p.hp + Math.min(p.mhp * 0.4, killed * 2));
    else {
      p.hp = Math.min(p.mhp, p.hp + p.mhp * 0.3);
      p.shieldN = p.S.shieldMax;
      for (const b of this.bullets) b.life = 0;
      this.hazards = this.hazards.filter((z) => z.kind === 'zone');
    }
  }

  // ---------------------------------------------------------------- pickups
  private dropGem(x: number, y: number, v: number): void {
    if (this.gems.length > 350) {
      const g = this.gems[(R() * this.gems.length) | 0];
      g.v += v;
      return;
    }
    const tierIdx = v < 3 ? 0 : v < 12 ? 1 : v < 50 ? 2 : 3;
    const img = this.pool.get(`gem${tierIdx}0`).setDepth(-1000);
    this.gems.push({ img, x: x + (R() - 0.5) * 4, y: y + (R() - 0.5) * 4, v, pull: false, sp: 30 });
  }

  private dropItem(kind: Item['kind'], x: number, y: number, big = false): void {
    const img = this.pool.get(`${kind}0`).setDepth(-900);
    if (big) img.setScale(1.5);
    this.items.push({ kind, img, x, y, big });
  }

  private updatePickups(dt: number): void {
    const heroes = this.alive();
    if (!heroes.length) return;
    for (const g of this.gems) {
      const p = heroes.length > 1 ? this.nearestHero(g.x, g.y) : heroes[0];
      const dx = p.x - g.x, dy = p.y - g.y, d = Math.hypot(dx, dy) || 1;
      if (g.pull || d < 24 * p.S.mag) {
        g.pull = true;
        g.sp += dt * 520;
        g.x += (dx / d) * Math.min(d, g.sp * dt);
        g.y += (dy / d) * Math.min(d, g.sp * dt);
        if (d < 6) { g.dead = true; this.gainXp(p, g.v); }
      }
      g.img.setPosition(snap(g.x), snap(g.y + Math.sin(this.t * 4 + g.x) * 1));
    }
    for (const it of this.items) {
      const p = heroes.length > 1 ? this.nearestHero(it.x, it.y) : heroes[0];
      const dx = p.x - it.x, dy = p.y - it.y, d = Math.hypot(dx, dy) || 1;
      if (d < 24 * p.S.mag * 0.6) { it.x += (dx / d) * 90 * dt; it.y += (dy / d) * 90 * dt; }
      it.img.setPosition(snap(it.x), snap(it.y + Math.sin(this.t * 3) * 1.5));
      if (d < 9) { it.dead = true; this.collect(p, it); }
    }
  }

  private collect(p: Hero, it: Item): void {
    if (it.kind === 'pill') {
      const h = p.mhp * 0.3 * (1 + 0.25 * lv(p.meta, 'pill')) * lh.pill(this.lh);
      p.hp = Math.min(p.mhp, p.hp + h);
      this.number(p.x, p.y - 34, Math.round(h), 0x7fffa0, false, true);
      this.toast(L('服下回春丹，恢复生命', 'Took a rejuvenation pill and recovered HP'), 2600, p);
      this.snd('level', p);
    } else if (it.kind === 'soul' && it.aff) {
      p.seizeQ.push({ kind: 'soul', id: it.aff });
      this.addFx({ kind: 'flashRing', x: it.x, y: it.y, r: 24, life: 0.35, ml: 0.35, color: 0xe8d0ff });
      this.snd('chest', p);
    } else if (it.kind === 'orb') {
      for (const g of this.gems) g.pull = true;
      this.toast(L('聚灵珠：吸取全场灵气', 'Qi-gathering pearl: all qi on the field drawn in'));
      this.snd('chest');
    } else {
      const n = it.big ? 3 : 1;
      const got: string[] = [];
      for (let i = 0; i < n; i++) {
        const opts = this.rollOptions(p, 1, true);
        if (!opts.length) break;
        got.push(this.applyOption(p, opts[0]));
      }
      this.flash(200, 255, 230, 160);
      this.burst(it.x, it.y, 0xf0c060, 30, 110);
      this.toast((this.heroes.length > 1 ? (p.idx === 0 ? L('房主得宝箱：', 'Host\'s chest: ') : L('队友得宝箱：', 'Partner\'s chest: ')) : L('宝箱：', 'Chest: ')) + got.join(SEP));
      this.snd('chest');
    }
  }

  /** spirit goes into one shared pool: the realm rises for both players, each then picks for their own build */
  private gainXp(by: Hero, v: number): void {
    if (this.trial) return;
    const L = this.team;
    L.xp += v * by.S.xpMul * (DEBUG ? 5 : 1);
    if (v) this.snd('pick', by);
    while (L.xp >= L.next) {
      // 瓶颈：大境界前经验卡住，斩了心魔才能突破
      if (isGate(L.level + 1) && this.gate < L.level + 1) {
        L.xp = L.next;
        if (!this.xinmo || this.xinmo.dead) this.summonXinmo();
        break;
      }
      L.xp -= L.next;
      L.level++;
      L.next = xpNeed(L.level);
      for (const h of this.heroes) { h.pending++; if (!h.down) h.hp = Math.min(h.mhp, h.hp + h.mhp * 0.04); }
      if (L.level % 10 === 0) { this.breakthrough(); if (isGate(L.level)) for (const h of this.heroes) h.dgQ++; }
      else {
        for (const p of this.alive()) {
          this.addFx({ kind: 'flashRing', x: p.x, y: p.y, r: 50, life: 0.4, ml: 0.4, color: 0x8affd0 });
          this.query(p.x, p.y, 50, (e) => { if (!e.boss) { const dx = e.x - p.x, dy = e.y - p.y, l = Math.hypot(dx, dy) || 1; e.kx += (dx / l) * 160; e.ky += (dy / l) * 160; } });
        }
        this.snd('level');
      }
    }
  }

  private breakthrough(): void {
    this.banner(L(`突破 · ${majorRealm(this.team.level)}`, `Breakthrough · ${majorRealm(this.team.level)}`), '#f0c060', 2600);
    for (const h of this.heroes) if (!h.down) h.hp = h.mhp;
    for (const h of this.heroes) if (this.fuseSources(h).length >= 2) h.fuse = 1;
    this.flash(400, 200, 240, 255);
    this.shake(300, 0.01);
    this.stop = 0.15;
    const hit = new Set<Enemy>();
    for (const p of this.alive()) {
      const v = this.viewOf(p);
      this.addFx({ kind: 'flashRing', x: p.x, y: p.y, r: Math.max(v.width, v.height), life: 0.6, ml: 0.6, color: 0xf0c060 });
      for (const e of this.enemies) if (!e.dead && !hit.has(e) && v.contains(e.x, e.y)) { hit.add(e); this.hurt(e, 30 + 10 * this.team.level, { by: p, tags: [], x: p.x, y: p.y, kb: 3, noProc: true }); }
    }
    this.snd('realm');
  }

  // ---------------------------------------------------------------- ultimate
  private ultNeed(h: Hero): number { return Math.min(320, 100 + 25 * h.ultUses); }

  private castUlt(p: Hero): void {
    if (this.role === 'guest') { if (this.state === 'play') this.link?.send({ t: 'ult' }); return; }
    if (this.state !== 'play' || p.down || p.ult < this.ultNeed(p)) return;
    p.ult = 0;
    p.ultUses++;
    if (p.karma.path) { this.pathUlt(p); return; }
    this.banner(this.heroes.length > 1 ? (p.idx === 0 ? L('房主 · 万剑归宗', 'Host · Myriad Swords Return') : L('队友 · 万剑归宗', 'Partner · Myriad Swords Return')) : L('神通 · 万剑归宗', 'Divine · Myriad Swords Return'), '#4fd6e0', 1600);
    this.flash(250, 160, 240, 255);
    this.snd('ult');
    const dmg = 30 + 8 * this.team.level;
    for (let i = 0; i < 40; i++) {
      this.time.delayedCall(i * 22, () => {
        if (this.state === 'over') return;
        const tg = this.randomVisible(p);
        const v = this.viewOf(p);
        const tx = tg ? tg.x : v.x + R() * v.width, ty = tg ? tg.y : v.y + R() * v.height;
        const img = this.pool.get('sword0').setRotation(Math.PI).setScale(2).setDepth(1e5).setPosition(tx, ty - 80);
        this.tweens.add({
          targets: img, y: ty, duration: 120, ease: 'Quad.easeIn',
          onComplete: () => {
            this.pool.put(img);
            this.addFx({ kind: 'ring', x: tx, y: ty, r: 16, life: 0.2, ml: 0.2, color: 0x4fd6e0 });
            this.burst(tx, ty, 0x4fd6e0, 6, 70);
            this.query(tx, ty, 16, (e) => this.hurt(e, dmg, { by: p, tags: ['sword'], x: tx, y: ty, kb: 2, noProc: true }));
            this.shake(40, 0.003, p);
          },
        });
      });
    }
  }

  // ---------------------------------------------------------------- level up & build
  private rollOptions(h: Hero, n: number, ownedOnly = false): Opt[] {
    const owned = new Set<School>();
    for (const s of h.skills) skillDef(s.id).tags.forEach((t) => owned.add(t));
    for (const id of h.passives.keys()) PASSIVES[id].tags.forEach((t) => owned.add(t));
    const syn = (tags: School[]) => (tags.some((t) => owned.has(t)) ? 1.6 : 1);
    const pool: { kind: 'skill' | 'passive' | 'awaken'; id: string; w: number }[] = [];
    for (const id of Object.keys(SKILLS)) {
      if (!skillAllowed(id, h.karma)) continue;
      const have = h.skills.some((s) => s.id === id);
      const cur = h.skills.find((s) => s.id === id);
      if (cur && cur.l >= SKILL_MAX) {
        const aw = awakenOf(id);
        if (!cur.evo && aw && h.passives.has(aw.passive)) pool.push({ kind: 'awaken', id, w: 8 });
      } else if (have) pool.push({ kind: 'skill', id, w: 2 });
      else if (!ownedOnly && h.skills.filter((s) => !s.fz).length < MAX_SKILLS) pool.push({ kind: 'skill', id, w: 3 * syn(SKILLS[id].tags) });
    }
    for (const s of h.skills) if (s.fz && s.l < SKILL_MAX) pool.push({ kind: 'skill', id: s.id, w: 2.5 });
    for (const id of Object.keys(PASSIVES)) {
      if (h.passives.has(id)) { if (h.passives.get(id)! < PASSIVE_MAX) pool.push({ kind: 'passive', id, w: 1.5 }); }
      else if (!ownedOnly && h.passives.size < MAX_PASSIVES) pool.push({ kind: 'passive', id, w: 2 * syn(PASSIVES[id].tags) });
    }
    const out: Opt[] = [];
    while (out.length < n && pool.length) {
      let r = pool.reduce((s, o) => s + o.w, 0) * R();
      const i = pool.findIndex((o) => (r -= o.w) <= 0);
      const [o] = pool.splice(i < 0 ? 0 : i, 1);
      out.push({ kind: o.kind, id: o.id });
    }
    for (const k of ['insight', 'heal', 'stone'] as const) if (out.length < n) out.push({ kind: k, id: k });
    if (this.t > 240 && !this.trial && this.curse < 5 && out.length >= 3 && R() < 0.18) out[out.length - 1] = { kind: 'curse', id: 'curse' };
    return out;
  }

  private synergyHint(h: Hero, tags: School[]): { text: string; strong: boolean } | undefined {
    if (!tags.length) return undefined;
    const after = { ...h.tier };
    const msgs: string[] = [];
    for (const t of tags) {
      const n = h.counts[t] + 1;
      const i = TIER_AT.indexOf(n);
      if (i >= 0) { msgs.push(L(`${SCHOOLS[t].name}共鸣 ${n}：${SCHOOLS[t].tiers[i]}`, `${SCHOOLS[t].name} Resonance ${n}: ${SCHOOLS[t].tiers[i]}`)); after[t] = i + 1; }
    }
    for (const d of DUALS) if (!h.duals.has(d.id) && after[d.need[0]] >= 1 && after[d.need[1]] >= 1) msgs.push(L(`双修·${d.name}：${d.desc}`, `Dual Path · ${d.name}: ${d.desc}`));
    if (msgs.length) return { text: L('选它会激活 ', 'Activates ') + msgs.join(L('；', '; ')), strong: true };
    const prog = tags.map((t) => {
      const n = h.counts[t] + 1, next = TIER_AT.find((x) => x > n);
      return next ? `${SCHOOLS[t].name} ${n}/${next}` : `${SCHOOLS[t].name} ${n}`;
    });
    return { text: L('流派进度 ', 'School progress: ') + prog.join(L('，', ', ')), strong: false };
  }

  private describe(h: Hero, o: Opt): CardOption {
    if (o.kind === 'daoguo') { const d = daoguoById(o.id)!; return { icon: d.icon, name: d.name, tags: [], level: L('道果', 'Dao Fruit'), isNew: true, desc: d.desc, hint: { text: d.hint, strong: false } }; }
    if (o.kind === 'insight') return { icon: 'insight', name: L('悟道', 'Insight'), tags: [], level: L(`第 ${h.insight + 1} 次`, `#${h.insight + 1}`), isNew: false, desc: L('所有伤害 +3%，可无限叠加', 'All damage +3%, stacks without limit') };
    if (o.kind === 'curse') return { icon: 'bloodRiver', name: L('心魔誓约', 'Heart Demon Oath'), tags: [], level: L(`第 ${this.curse + 1} 誓`, `Oath ${this.curse + 1}`), isNew: true, desc: L('全队：妖魔气血与伤害 +15%，本局灵石 +25%，刷新次数 +1，业力 +10', 'Whole team: demon HP and damage +15%, spirit stones this run +25%, +1 reroll, sin +10'), hint: { text: L('高风险高回报，影响全队', 'High risk, high reward. Affects the whole team'), strong: true } };
    if (o.kind === 'heal') return { icon: 'pill', name: L('服丹调息', 'Pill & Rest'), tags: [], level: '', isNew: false, desc: L('气血回满，护盾回满', 'Fully restore HP and shields') };
    if (o.kind === 'stone') return { icon: 'stone', name: L('拾得灵石', 'Found Spirit Stones'), tags: [], level: '', isNew: false, desc: L('本局结算额外 +25 灵石', '+25 extra spirit stones at the end of this run') };
    if (o.kind === 'awaken') {
      const aw = awakenOf(o.id)!;
      return { icon: o.id, name: `${L('觉醒', 'Awaken')} · ${aw.name}`, tags: SKILLS[o.id].tags, level: `${SKILLS[o.id].name} + ${PASSIVES[aw.passive].name}`, isNew: true, desc: aw.desc, hint: { text: L('技能满级后的质变，一局只有一次', 'A transformation for a maxed technique; once per run'), strong: true } };
    }
    if (o.kind === 'skill') {
      const def = skillDef(o.id);
      const cur = h.skills.find((s) => s.id === o.id);
      if (!cur) {
        const s = def.stats(1);
        return { icon: o.id, name: def.name, tags: def.tags, level: L('新功法', 'New technique'), isNew: true, hint: this.synergyHint(h, def.tags), desc: L(`${def.desc}。伤害 ${Math.round(s.dmg!)}${s.cd ? `，冷却 ${s.cd.toFixed(1)}s` : ''}`, `${def.desc}. Damage ${Math.round(s.dmg!)}${s.cd ? `, cooldown ${s.cd.toFixed(1)}s` : ''}`) };
      }
      const a = def.stats(cur.l), b = def.stats(cur.l + 1);
      const fmt = (k: StatKey, v: number) => (k === 'cd' ? v.toFixed(2) + 's' : k === 'dur' ? v.toFixed(1) + 's' : String(Math.round(v)));
      const diffs = (Object.keys(STAT_LABEL) as StatKey[])
        .filter((k) => a[k] !== undefined && fmt(k, a[k]!) !== fmt(k, b[k]!))
        .map((k) => `${STAT_LABEL[k]} ${fmt(k, a[k]!)} → ${fmt(k, b[k]!)}`);
      return { icon: skillIcon(o.id), name: def.name, tags: def.tags, level: `Lv ${cur.l} → ${cur.l + 1}`, isNew: false, desc: (isFused(o.id) ? L('自创功法。', 'Created technique. ') : '') + diffs.join(L('，', ', ')) };
    }
    const def = PASSIVES[o.id];
    const l = h.passives.get(o.id) ?? 0;
    return { icon: o.id, name: def.name, tags: def.tags, level: l ? `Lv ${l} → ${l + 1}` : L('新心法', 'New art'), isNew: !l, desc: def.desc(l + 1), hint: l ? undefined : this.synergyHint(h, def.tags) };
  }

  private applyOption(h: Hero, o: Opt): string {
    let label: string;
    if (o.kind === 'daoguo') {
      const d = daoguoById(o.id)!;
      h.dg.add(d.id);
      this.banner(`${L('道果', 'Dao Fruit')} · ${d.name}`, '#f0c060', 2200);
      this.refreshInventory(h);
      return d.name;
    }
    if (o.kind === 'seize') {
      const offer = h.seizeQ[0];
      label = applySeize(h, offer, o.id as SeizeAction);
      if (label) this.banner(`${L('夺取', 'Seized')} · ${label}`, '#ff8ad0', 2200, h);
      else this.bonusStones += SKIP_STONES;
    }
    else if (o.kind === 'insight') { h.insight++; label = L('悟道', 'Insight'); }
    else if (o.kind === 'curse') { this.curse++; for (const x of this.heroes) x.rerolls++; label = L('心魔誓约', 'Heart Demon Oath'); this.banner(L(`心魔誓约 · 第 ${this.curse} 誓`, `Heart Demon Oath · ${this.curse}`), '#c050f0', 2000); for (const x of this.heroes) this.karmaAdd(x, KARMA.curse); }
    else if (o.kind === 'heal') { h.hp = h.mhp; h.shieldN = h.S.shieldMax; label = L('服丹调息', 'Pill & Rest'); }
    else if (o.kind === 'stone') { this.bonusStones += 25; label = L('灵石 +25', 'Spirit stones +25'); }
    else if (o.kind === 'awaken') {
      const cur = h.skills.find((s) => s.id === o.id)!;
      cur.evo = true;
      label = `${L('觉醒', 'Awaken')} · ${awakenOf(o.id)!.name}`;
      this.banner(label, '#f0c060', 2400, h);
    }
    else if (o.kind === 'skill') {
      const cur = h.skills.find((s) => s.id === o.id);
      if (cur) cur.l++;
      else this.addSkill(h, o.id);
      label = `${skillDef(o.id).name} Lv${cur ? cur.l : 1}`;
    } else {
      const l = (h.passives.get(o.id) ?? 0) + 1;
      h.passives.set(o.id, l);
      label = `${PASSIVES[o.id].name} Lv${l}`;
    }
    this.recalc(h);
    this.refreshInventory(h);
    return label;
  }

  // ---------------------------------------------------------------- 功法拼接：突破时自创功法
  /** 能拆段的原有功法（自创功法不能再拆） */
  private fuseSources(h: Hero): SkillRt[] { return h.skills.filter((s) => !s.fz && canFuseFrom(s.id)); }

  private offerFuse(h: Hero): void {
    h.fuseOpen = true;
    const fused = h.skills.filter((s) => s.fz);
    const offer: FuseOffer = {
      title: L(`突破 · ${majorRealm(this.team.level)} · 自创功法`, `Breakthrough · ${majorRealm(this.team.level)} · Create a Technique`),
      skills: this.fuseSources(h).map((s) => [s.id, s.l]),
      owned: fused.map((s) => s.id),
      replace: fused.length >= MAX_FUSED ? skillDef(fused[0].id).name : null,
    };
    if (h.remote) {
      if (this.link?.peer) this.link.send({ t: 'fuse', offer });
      else this.doFuse(h, null);
      return;
    }
    hud.showFusion(offer, (f) => { sfx('click'); this.doFuse(h, f); });
  }

  /** f 为空表示「暂不参悟」，换一次悟道 */
  private doFuse(h: Hero, f: Fused | null): void {
    if (!h.fuseOpen) return;
    h.fuseOpen = false;
    h.fuse = 0;
    const own = (id: string) => h.skills.find((s) => s.id === id && !s.fz);
    const ok = f && validFusion(f) && fusedSources(f).every(own) && !h.skills.some((s) => s.id === fusedId(f));
    if (!f || !ok) {
      h.insight++;
      this.toast(L('暂不参悟，心有所得：悟道 +1', 'You hold off, but gain something anyway: Insight +1'), 2600, h);
      this.recalc(h, true);
    } else {
      const src = fusedSources(f).map((id) => own(id)!);
      const lvl = Math.max(1, Math.floor(src.reduce((a, s) => a + s.l, 0) / src.length));
      for (const s of src) s.l = Math.max(1, s.l - 1);
      const fused = h.skills.filter((s) => s.fz);
      if (fused.length >= MAX_FUSED) {
        const old = fused[0];
        for (const o of old.orbs) this.pool.put(o);
        h.skills.splice(h.skills.indexOf(old), 1);
      }
      const id = fusedId(f);
      this.addSkill(h, id);
      h.skills[h.skills.length - 1].l = lvl;
      this.banner(`${L('自创', 'Created')} · ${fusedName(f)}`, '#f0c060', 2600, h);
      this.flash(250, 255, 230, 160);
      this.snd('realm', h);
      this.recalc(h);
      this.refreshInventory(h);
    }
    this.afterPick(h);
  }

  /** everyone picks at once; the run resumes when both players are done */
  private openLevelUp(): void {
    this.state = 'menu';
    clearInput();
    for (const h of this.heroes) if (this.owes(h) && !h.opts && !h.fuseOpen) this.offerPick(h);
  }

  /** a hero still has a level-up or a seize offer to answer */
  private owes(h: Hero): boolean { return h.pending > 0 || h.seizeQ.length > 0 || h.fuse > 0 || h.dgQ > 0; }

  private offerPick(h: Hero, reroll = false): void {
    if (h.fuse > 0) { this.offerFuse(h); return; }
    if (h.seizeQ.length) { this.offerSeize(h); return; }
    if (h.dgQ > 0) { this.offerDaoguo(h); return; }
    if (!h.opts || reroll) h.opts = this.rollOptions(h, 3);
    const title = this.trial ? `${this.trial.label} · ${L('选功法', 'Choose an upgrade')}${h.pending > 1 ? L(`（还有 ${h.pending} 次）`, ` (${h.pending} left)`) : ''}` : h.med.queued > 0 ? L(`打坐顿悟 · 第 ${h.med.done - h.med.queued + 1} 次`, `Meditation Epiphany · #${h.med.done - h.med.queued + 1}`) : `${L('境界提升', 'Realm Up')} · ${realmName(this.team.level - h.pending + 1 + h.med.queued)}`;
    const opts = h.opts.map((o) => this.describe(h, o));
    const duals = [...h.duals].map((id) => DUALS.find((d) => d.id === id)!.name);
    if (h.remote) {
      if (this.link?.peer) this.link.send({ t: 'lvl', title, opts, rerolls: h.rerolls, counts: h.counts, duals });
      else this.autoPick(h);
      return;
    }
    hud.showLevelUp(title, opts, h.rerolls, h.counts, duals,
      (i) => { sfx('click'); this.pick(h, i); },
      () => {
        if (h.rerolls <= 0) return;
        h.rerolls--;
        sfx('click');
        this.offerPick(h, true);
      });
  }

  private pick(h: Hero, i: number): void {
    const o = h.opts?.[i] ?? h.opts?.[0];
    if (!o) return;
    this.applyOption(h, o);
    h.opts = null;
    if (o.kind === 'seize') h.seizeQ.shift();
    else if (o.kind === 'daoguo') h.dgQ--;
    else { h.pending--; if (h.med.queued > 0) h.med.queued--; }
    this.afterPick(h);
  }

  private afterPick(h: Hero): void {
    if (this.owes(h)) { this.offerPick(h); return; }
    if (this.heroes.every((x) => !this.owes(x))) {
      if (this.state === 'menu') this.state = 'play';
      this.saveRun();
    } else if (!h.remote) hud.toast(L('等待队友选择功法…', 'Waiting for your partner to choose…'), 2500);
    else this.link?.send({ t: 'wait' });
  }

  // ---------------------------------------------------------------- 夺取神通
  /** Boss 倒下：慢放片刻，然后每位玩家各得一次夺取机会 */
  private offerBossMove(e: Enemy): void {
    const id = e.bossDef?.id;
    if (!id) return;
    this.slowT = 0.6;
    if (this.trial?.s.mode === 'rush' && this.trial.s.f >= RUSH_BOSSES) return; // 最后一战，夺了也用不上
    this.time.delayedCall(900, () => {
      if (this.state === 'over' || this.state === 'ready') return;
      this.banner(`${L('夺其神通', 'Seize Its Ability')} · ${MOVES[id].name}`, '#ff8ad0', 1800);
      for (const h of this.heroes) h.seizeQ.push({ kind: 'move', id });
    });
  }

  private dropSoul(e: Enemy): void {
    const has = e.affixes.filter((a) => SOULS[a]);
    if (!has.length) return;
    const aff = has[(R() * has.length) | 0];
    const img = this.pool.get('soul0').setDepth(-900).setScale(1.4).setTint(hex(AFFIXES[aff].color));
    this.items.push({ kind: 'soul', img, x: e.x + 12, y: e.y, big: false, aff });
    this.toast(L(`${e.def.name}遗下${SOULS[aff].name}，拾取可夺其词缀`, `${e.def.name} left behind a ${SOULS[aff].name}. Pick it up to seize its affix`), 2600);
  }

  private offerSeize(h: Hero): void {
    const offer = h.seizeQ[0];
    h.opts = seizeActions(h, offer).map((a) => ({ kind: 'seize', id: a }));
    const opts = h.opts.map((o) => describeSeize(h, offer, o.id as SeizeAction));
    const title = offer.kind === 'move' ? `${L('夺其神通', 'Seize Its Ability')} · ${MOVES[offer.id as MoveId].boss}` : `${L('夺其精魄', 'Seize Its Essence')} · ${SOULS[offer.id].name}`;
    const duals = [...h.duals].map((id) => DUALS.find((d) => d.id === id)!.name);
    if (h.remote) {
      if (this.link?.peer) this.link.send({ t: 'lvl', title, opts, rerolls: -1, counts: h.counts, duals });
      else this.autoPick(h);
      return;
    }
    hud.showLevelUp(title, opts, -1, h.counts, duals, (i) => { sfx('click'); this.pick(h, i); }, () => {});
  }

  /** answer every open choice with the first option (partner offline) */
  private autoPick(h: Hero): void {
    while (this.owes(h)) {
      // 没人回答的自创机会：按「暂不参悟」处理
      if (h.fuse > 0) { h.fuse = 0; h.fuseOpen = false; h.insight++; this.recalc(h, true); continue; }
      if (!h.opts && h.dgQ > 0 && !h.seizeQ.length) h.opts = this.daoguoOpts(h);
      if (!h.opts) h.opts = h.seizeQ.length ? seizeActions(h, h.seizeQ[0]).map((a) => ({ kind: 'seize', id: a })) : this.rollOptions(h, 3);
      this.pick(h, 0);
    }
  }

  private recalc(h: Hero, silent = false): void {
    const P = (id: string) => h.passives.get(id) ?? 0;
    const counts = zeroSchools();
    for (const s of h.skills) for (const t of skillDef(s.id).tags) counts[t]++;
    for (const id of h.passives.keys()) for (const t of PASSIVES[id].tags) counts[t]++;
    const tier = {} as Tiers;
    for (const s of SCHOOL_ORDER) tier[s] = TIER_AT.filter((n) => counts[s] >= n).length;
    const duals = new Set(DUALS.filter((d) => tier[d.need[0]] >= 1 && tier[d.need[1]] >= 1).map((d) => d.id));

    if (!silent) {
      const msgs: string[] = [];
      for (const s of SCHOOL_ORDER) if (tier[s] > h.tier[s]) msgs.push(L(`${SCHOOLS[s].name}共鸣 ${TIER_AT[tier[s] - 1]}：${SCHOOLS[s].tiers[tier[s] - 1]}`, `${SCHOOLS[s].name} Resonance ${TIER_AT[tier[s] - 1]}: ${SCHOOLS[s].tiers[tier[s] - 1]}`));
      for (const d of DUALS) if (duals.has(d.id) && !h.duals.has(d.id)) msgs.push(L(`双修·${d.name}：${d.desc}`, `Dual Path · ${d.name}: ${d.desc}`));
      if (msgs.length) { this.toast(msgs.join(L('　', ' · ')), 3600, h); this.snd('chest', h); }
    }
    h.counts = counts;
    h.tier = tier;
    h.duals = duals;

    const S = h.S;
    S.might = (1 + 0.1 * P('swordHeart')) * (1 + 0.03 * h.insight);
    const crit = 0.05 + 0.06 * P('thunderRoot') + 0.03 * P('heavenEye') + (tier.thunder >= 2 ? 0.1 : 0);
    S.crit = Math.min(0.6, crit);
    S.critM = 1.8 + 0.1 * P('thunderRoot') + Math.max(0, crit - 0.6) * 1.5;
    S.area = (1 + 0.1 * P('fireHeart')) * (tier.array >= 3 ? 1.15 : 1);
    S.spd = 1 + Math.min(1, 0.08 * P('windStep'));
    S.mag = (1 + 0.3 * P('gatherQi')) * (tier.array >= 2 ? 1.5 : 1);
    S.xpMul = 1 + 0.05 * P('gatherQi');
    S.cd = Math.max(0.3, 0.92 ** P('cycle')) * (tier.array >= 1 ? 0.9 : 1) * (tier.array >= 3 ? 0.85 : 1);
    S.multi = P('splitLight');
    S.armor = tier.body >= 2 ? 3 : 0;
    S.regen = 0.4 * P('immortalBody');
    S.fireArea = tier.fire >= 1 ? 1.2 : 1;
    S.school = { sword: tier.sword >= 2 ? 1.25 : 1, thunder: tier.thunder >= 2 ? 1.25 : 1, fire: tier.fire >= 2 ? 1.3 : 1, body: 1, array: 1 };
    const M = (id: string) => lv(h.meta, id);
    S.might *= 1 + 0.06 * M('might');
    S.spd *= 1 + 0.04 * M('spd');
    S.mag *= 1 + 0.2 * M('mag');
    S.xpMul *= 1 + 0.08 * M('xp');
    S.armor += M('armor');
    S.regen += 0.4 * M('regen') + 0.3 * P('turtle') + (tier.body >= 1 ? 0.5 : 0);
    S.dr = Math.min(0.3, 0.06 * P('turtle'));
    S.steal = P('bloodRiver');
    S.eliteM = 1 + 0.12 * P('heavenEye');
    S.dodge = Math.min(0.4, 0.08 * P('mirageStep'));
    S.rebirth = P('phoenixBlood');
    S.shieldMax = Math.ceil(P('gangQi') / 2) + M('guard');
    S.shieldCd = P('gangQi') ? Math.max(4, 10 - 1.2 * P('gangQi')) : 12;
    applySouls(S, h.souls);
    const K = karmaMods(h.karma);
    S.might *= K.might;
    S.xpMul *= K.xpMul;
    S.regen += K.regen;
    S.shieldMax += K.shield;
    // 角色天赋与周天
    const hero = h.meta.hero, zt = 1 + ZT_STEP * (h.meta.zt ?? 0);
    if (hero === 'jianke') S.multi += 1;
    if (hero === 'douli') S.might *= 1.15;
    if (hero === 'baifa') { S.xpMul *= 1.15; S.regen += 0.5; }
    if (hero === 'tianshi') S.crit = Math.min(0.75, S.crit + 0.15);
    if (hero === 'wuseng') { S.spd *= 0.9; S.mag *= 0.7; }
    S.might *= zt;
    // 防数值膨胀：通用伤害倍率超过 ×2.5 的部分开平方（流派、觉醒、克制这些质变不受影响）
    if (S.might > MIGHT_SOFT) S.might = MIGHT_SOFT * Math.sqrt(S.might / MIGHT_SOFT);
    const heroHp = hero === 'tianshi' ? 0.75 : hero === 'wuseng' ? 1.5 : 1;
    const mhp = Math.round((100 + 25 * P('immortalBody')) * (tier.body >= 1 ? 1.2 : 1) * (1 + 0.1 * M('body')) * heroHp * zt);
    h.hp += Math.max(0, mhp - h.mhp);
    h.mhp = mhp;
    h.hp = Math.min(h.hp, mhp);
  }

  private buildLists(h: Hero): { skills: BuildItem[]; passives: BuildItem[] } {
    return {
      skills: [
        ...h.skills.map((s) => ({ id: s.id, name: skillDef(s.id).name, level: s.l })),
        ...h.seized.map((s) => ({ id: `seize-${s.id}`, name: `${L('夺·', 'Seized: ')}${MOVES[s.id].name}`, level: s.l })),
      ],
      passives: [
        ...[...h.passives].map(([id, l]) => ({ id, name: PASSIVES[id].name, level: l })),
        ...[...h.souls].map(([id, l]) => ({ id: `soul-${id}`, name: `${L('夺·', 'Seized: ')}${SOULS[id].name}`, level: l })),
        ...[...h.dg].map((id) => ({ id: daoguoById(id)!.icon, name: daoguoById(id)!.name, level: 1 })),
      ],
    };
  }

  private refreshInventory(h: Hero): void {
    const b = this.buildLists(h);
    const items = [...b.skills, ...b.passives];
    if (!h.remote) hud.inventory(items);
    else this.ev(['i', items], h);
  }

  private togglePause(): void {
    if (this.role === 'guest') { if (this.state === 'play') this.link?.send({ t: 'pause' }); return; }
    const dualNames = (h: Hero) => [...h.duals].map((id) => DUALS.find((d) => d.id === id)!.name);
    if (this.state === 'play') {
      this.saveRun();
      this.state = 'pause';
      duckMusic(true);
      clearInput();
      const b = this.buildLists(this.me);
      hud.showPause(b.skills, b.passives, this.me.counts, dualNames(this.me),
        () => this.resume(),
        () => this.gameOver(true));
      const g = this.guest();
      if (g && this.link?.peer) this.link.send({ t: 'pause', build: { ...this.buildLists(g), counts: g.counts, duals: dualNames(g) } });
    } else if (this.state === 'pause') {
      hud.hidePause();
      this.resume();
    }
  }

  private resume(): void {
    this.state = 'play';
    duckMusic(false);
    if (this.guest()) this.link?.send({ t: 'resume' });
  }

  private onClear(): void {
    this.cleared = true;
    this.clearBonus = Math.round(150 * this.map.tier);
    const first = !this.meta.cleared.includes(this.map.id);
    if (first && !DEBUG) { this.meta.cleared.push(this.map.id); saveMeta(this.meta); }
    // 轮回境：这一档第一次通关，记下来并发首通奖励（下一档随之解锁）
    let lhNote = '';
    if (this.lh && this.lh > (this.meta.lunhui[this.map.id] ?? 0)) {
      const b = lunhuiFirstBonus(this.lh, this.map.tier);
      this.clearBonus += b;
      if (!DEBUG) { this.meta.lunhui[this.map.id] = this.lh; saveMeta(this.meta); }
      lhNote = L(`首通轮回 ${ROMAN[this.lh]}，另得 ${b} 灵石${this.lh < LUNHUI.length ? `，轮回 ${ROMAN[this.lh + 1]} 已解锁` : ''}。`,
        `First clear of Samsara ${ROMAN[this.lh]}: ${b} more spirit stones${this.lh < LUNHUI.length ? `, and Samsara ${ROMAN[this.lh + 1]} is unlocked` : ''}. `);
    }
    const next = MAPS.find((m) => m.need === this.map.id);
    const show = () => {
      if (this.state !== 'play') { this.time.delayedCall(500, show); return; }
      this.state = 'menu';
      clearInput();
      if (this.guest()) this.toast(L('通关！房主正在选择继续无尽还是凯旋下山', 'Cleared! The host is choosing between endless mode and returning in triumph'), 4000, this.guest());
      hud.showClear(this.map.name + (this.lh ? L(`（轮回 ${ROMAN[this.lh]}）`, ` (Samsara ${ROMAN[this.lh]})`) : ''), first && next ? next.name : '', this.clearBonus, lhNote,
        () => { this.state = 'play'; },
        () => this.gameOver(true));
    };
    this.time.delayedCall(1800, show);
  }

  private gameOver(quit: boolean): void {
    this.state = 'over';
    this.clearRun();
    this.music(null);
    if (!quit) {
      this.shake(400, 0.015);
      for (const h of this.heroes) { this.burst(h.x, h.y, 0xe8eef5, 40, 120); h.img.setVisible(false); }
    }
    const trialRows = this.trial ? this.settleTrial(this.trial.s, this.trial.done) : [];
    const got = DEBUG ? 0 : settle(this.meta, this.t, this.kills, this.bossKills, (this.trial ? 1 : this.map.tier) * lunhuiStoneMul(this.lh) * (1 + 0.25 * this.jie) * (1 + 0.25 * this.curse) * stoneMul(this.me.karma), this.clearBonus + this.bonusStones);
    const realm = realmName(this.team.level);
    try {
      const b = JSON.parse(localStorage.getItem(BEST_KEY) || 'null');
      if (!this.trial && (!b || this.t > b.time)) localStorage.setItem(BEST_KEY, JSON.stringify({ time: this.t, realm, kills: this.kills }));
    } catch { /* storage unavailable */ }
    const title = quit ? (this.cleared ? L('凯旋下山', 'Triumphant Return') : L('下山歇息', 'Resting Below the Mountain')) : L('身死道消', 'Fallen');
    const rows = (h: Hero): [string, string][] => [
      [L('地图', 'Map'), this.trial ? `${this.map.name} · ${TRIAL_NAME[this.trial.s.mode]}` : this.map.name + (this.cleared ? L('（已通关）', ' (cleared)') : '')],
      ...trialRows,
      [L('角色', 'Character'), heroById(h.meta.hero).name],
      ...(this.daoPeak > 1.5 ? [[L('天道压制', "Heaven's Balance"), L(`最高 ×${this.daoPeak.toFixed(1)}`, `peak ×${this.daoPeak.toFixed(1)}`)] as [string, string]] : []),
      ...(this.lh ? [[L('轮回境', 'Samsara'), L(`${ROMAN[this.lh]}（灵石 ×${lunhuiStoneMul(this.lh).toFixed(1)}）`, `${ROMAN[this.lh]} (stones ×${lunhuiStoneMul(this.lh).toFixed(1)})`)] as [string, string]] : []),
      [L('坚持时间', 'Time survived'), this.fmtTime(this.t)],
      ...(this.trial ? [] : [[L('境界', 'Realm'), realm] as [string, string]]),
      [L('斩妖', 'Demons slain'), String(this.kills)],
      [L('斩杀 Boss', 'Bosses slain'), String(this.bossKills)],
      ...(this.jie || this.curse ? [[L('劫数 / 心魔', 'Tribulation / Oaths'), L(`${this.jie} 重 / ${this.curse} 誓`, `${this.jie} / ${this.curse}`)] as [string, string]] : []),
      [L('因果', 'Karma'), karmaSummary(h.karma)],
      [L('功法', 'Techniques'), h.skills.map((s) => (s.evo ? awakenOf(s.id)!.name : `${skillDef(s.id).name} ${s.l}`)).join(SEP) || NONE],
      ...(h.seized.length || h.souls.size ? [[L('夺取神通', 'Seized'), [...h.seized.map((s) => `${MOVES[s.id].name} ${s.l}`), ...[...h.souls].map(([id, l]) => `${SOULS[id].name} ${l}`)].join(SEP)] as [string, string]] : []),
      [L('总伤害', 'Total damage'), fmtNum(Math.round(h.dmgTotal))],
      [L('峰值 DPS', 'Peak DPS'), fmtNum(Math.round(h.peakDps))],
      [L('伤害构成', 'Damage by school'), Object.entries(h.dmgSchool).sort((a, b) => b[1] - a[1]).filter(([, v]) => v > h.dmgTotal * 0.02)
        .map(([k, v]) => `${k === 'other' ? L('其他', 'Other') : SCHOOLS[k as School].name} ${Math.round((100 * v) / Math.max(1, h.dmgTotal))}%`).join(SEP) || NONE],
    ];
    this.saveHistory(rows(this.me));
    const g = this.guest();
    if (g && this.link?.peer) {
      this.sendSnap();
      this.link.send({ t: 'over', title, kills: this.kills, bossKills: this.bossKills, tier: this.map.tier * lunhuiStoneMul(this.lh) * (1 + 0.25 * this.jie) * (1 + 0.25 * this.curse) * stoneMul(g.karma), bonus: this.clearBonus + this.bonusStones, rows: rows(g), time: this.t });
    }
    const mine: [string, string][] = [...rows(this.me), [L('灵石', 'Spirit Stones'), L(`+${got}（共 ${this.meta.stones}）`, `+${got} (total ${this.meta.stones})`)]];
    this.time.delayedCall(quit ? 0 : 700, () => hud.showGameOver(title, mine, () => this.restart(), () => hud.showSect(this.meta, 'ov-over', () => {}), () => this.restart(true), this.trial ? L(`再入轮回：重新挑战${TRIAL_NAME[this.trial.s.mode]}`, `Go Again: another ${TRIAL_NAME[this.trial.s.mode]} run`) : L(`再入轮回：仍在「${this.map.name}」`, `Go Again: stays on ${this.map.name}`)));
  }

  private saveHistory(rows: [string, string][]): void {
    try {
      const list = JSON.parse(localStorage.getItem(HIST_KEY) || '[]') as unknown[];
      list.unshift({ at: new Date().toISOString(), peakDps: Math.round(this.me.peakDps), rows });
      localStorage.setItem(HIST_KEY, JSON.stringify(list.slice(0, 20)));
    } catch { /* storage unavailable */ }
  }

  /** home: back to the start screen (map picker, sect, co-op lobby) instead of straight into a new run */
  private restart(home = false): void {
    this.clearRun();
    hud.tracker(null);
    hud.boss(false);
    if (!home) { this.registry.set('autostart', true); if (this.trial) this.registry.set('trial', this.trial.s.mode); }
    this.scene.restart();
  }

  // ---------------------------------------------------------------- visuals
  private particle(x: number, y: number, color: number, vx: number, vy: number, life: number): void {
    if (this.parts.length > (isLite() ? 120 : 700)) return;
    const img = this.pool.get('px', true).setTint(color).setDepth(1e5).setScale(R() < 0.3 ? 1 : 0.5);
    this.parts.push({ img, x, y, vx, vy, life, ml: life });
  }

  private burst(x: number, y: number, color: number, n: number, speed: number): void {
    if (this.role === 'host' && !this.gPrefs.lite) this.ev(['p', Math.round(x), Math.round(y), color, n, speed], { x, y });
    n = Math.ceil(n * fxScale());
    for (let i = 0; i < n; i++) {
      const a = R() * TAU, s = speed * (0.3 + R() * 0.7);
      this.particle(x, y, R() < 0.25 ? 0xffffff : color, Math.cos(a) * s, Math.sin(a) * s, 0.3 + R() * 0.3);
    }
  }

  private heal(p: Hero, v: number, capPerSec: number): void {
    if (p.noHeal) return;
    v *= healMul(this.jie);
    const h = Math.min(v, Math.max(0, capPerSec - p.stealAcc), p.mhp - p.hp);
    if (h <= 0 || p.down) return;
    p.stealAcc += h;
    p.hp += h;
  }

  /** self: a hero's own hp change, still shown when damage numbers are set to crits only */
  private number(x: number, y: number, n: number, color: number, big: boolean, self = false): void {
    if (this.role === 'host' && showNum(this.gPrefs.nums, big, self)) this.ev(['n', Math.round(x), Math.round(y), n, color, big, self], { x, y });
    if (!showNum(settings.nums, big, self)) return;
    if (this.nums.length > (fxLevel() ? 40 : 70) && !big) return;
    const t = this.numPool.pop() ?? this.add.bitmapText(0, 0, 'font', '').setOrigin(0.5).setFontSize(7).setLetterSpacing(-1);
    t.setText(fmtNum(n)).setTint(color).setScale(big ? 2 : 1).setVisible(true).setAlpha(1).setDepth(1e6 + 1).setPosition(snap(x), snap(y));
    this.nums.push({ t, x, y, life: big ? 0.8 : 0.6 });
  }

  // Decorations are placed by hashing 64-unit world cells, so the endless map is stable and needs no storage.
  private scenery(dt: number): void {
    const v = this.cameras.main.worldView, C = 64, M = 76;
    const x0 = Math.floor((v.x - M) / C), x1 = Math.floor((v.right + M) / C), y0 = Math.floor((v.y - M) / C), y1 = Math.floor((v.bottom + M) / C);
    const seen = new Set<number>();
    for (let cx = x0; cx <= x1; cx++)
      for (let cy = y0; cy <= y1; cy++) {
        const k = this.key(cx, cy);
        seen.add(k);
        if (this.props.has(k)) continue;
        if (Math.abs(cx) <= 1 && Math.abs(cy) <= 1) { this.props.set(k, null as unknown as Img); continue; }
        // groves, clearings and landmarks come from the run's seed, so every run's ground differs
        // 擂台里面清空，不让竹子、石头挡住妖怪和落点
        const inArena = this.trial && Math.hypot((cx + 0.5) * C, ((cy + 0.5) * C) / KY) < ARENA + 75;
        const kind = inArena ? null : this.stage.pick(cx, cy, C);
        if (!kind) { this.props.set(k, null as unknown as Img); continue; }
        const ox = this.stage.h(cy, cx + 7) * (C - 16) + 8, oy = this.stage.h(cx + 3, cy - 5) * (C - 16) + 8;
        const img = this.pool.get(this.stage.tex(kind) + '0', true).setOrigin(0.5, 1).setPosition(cx * C + ox, cy * C + oy);
        img.setDepth(FLAT.has(kind) ? -3000 : cy * C + oy).setFlipX(hash(cx * 3, cy) < 0.5);
        this.props.set(k, img);
        this.stage.onProp(k, kind, img);
      }
    for (const [k, img] of this.props) if (!seen.has(k)) { if (img) this.pool.put(img.setOrigin(0.5)); this.stage.offProp(k); this.props.delete(k); }

    const g = this.role === 'guest' ? this.gHead : null;
    this.stage.update(dt, {
      t: this.t,
      heroes: g ? g.heroes.filter((h) => h[4] < 0).map((h) => ({ x: h[0], y: h[1] })) : this.alive(),
      level: g ? g.hud[4] : this.team.level,
      boss: g ? !!g.boss : this.enemies.some((e) => e.boss && !e.dead),
      play: this.state === 'play',
    });
    // lava burns
    if (this.map.hazard === 'lava' && this.state === 'play' && this.role !== 'guest') {
      for (const p of this.alive()) {
        p.lavaT -= dt;
        for (const img of this.props.values()) {
          if (!img || img.texture.key !== 'lava0') continue;
          const dx = (p.x - img.x) / 18, dy = (p.y - (img.y - 12)) / 8;
          if (dx * dx + dy * dy < 1 && p.lavaT <= 0) {
            p.lavaT = 0.5;
            this.hurtPlayer(p, 6 + this.pow / 40);
            this.burst(p.x, p.y + 4, 0xff6a2a, 6, 30);
          }
        }
      }
    }
  }

  private draw(dt: number): void {
    const u = this.under, o = this.over;
    u.clear();
    o.clear();
    this.vfx.begin();
    const p = this.me;
    drawAuras(this.vfx, this.light, this.pool.live.size ? this.pool.live : this.entImgs(), dt);

    // 护体罡气
    if (this.role !== 'guest')
      for (const h of this.heroes)
        for (let i = 0; i < h.shieldN; i++) {
          const r = 11 + i * 3, a = 0.45 + 0.15 * Math.sin(this.time.now / 200 + i);
          this.vfx.put('fx-ring', h.x, h.y, r * 2.7, r * 2.9, 0x8ad8ff, a);
        }
    // fire lotus auras: [x, y, radius, angle, reviveProgress]
    const auras = this.role === 'guest'
      ? this.gLotus.map((a, i) => (i === this.gHead?.hud[10] ? [this.me.x, this.me.y, a[2], a[3], a[4]] : a))
      : this.heroes.map((h) => {
        const [lr, la] = this.lotusOf(h);
        return [h.x, h.y, lr, la, h.down ? h.reviveT / REVIVE_TIME : -1];
      });
    for (const [hx, hy, r, la, rev] of auras) {
      if (r > 0 && rev < 0) {
        drawLotus(this.vfx, this.light, hx, hy + 2, r, la);
      }
      // downed partner: revive circle and progress arc
      if (rev >= 0) {
        this.vfx.circle('fx-lotus', hx, hy + 4, 27, 0x7fffa0, 0.8, this.time.now / 2500);
        this.light.add(hx, hy, 60, 0x60ff90, 0.5);
        o.lineStyle(2, 0x7fffa0, 0.95).beginPath();
        o.arc(hx, hy - 14, 7, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.02, rev), false);
        o.strokePath();
      }
    }
    // 插旗布阵：旗链和阵面
    drawFormations(this.vfx, this.light, this.role === 'guest' ? this.gForms : this.forms.net(), this.time.now / 1000);
    // 打坐：脚下莲印、头顶顿悟进度
    const tnow = this.time.now / 1000;
    const puff = (x: number, y: number, c: number, vx: number, vy: number, l: number) => this.particle(x, y, c, vx, vy, l);
    if (this.role === 'guest') this.gLotus.forEach((a, i) => {
      const me = i === this.gHead?.hud[10];
      if (a.length > 7 && a[4] < 0) drawMed(this.vfx, this.light, o, me ? this.me.x : a[0], me ? this.me.y : a[1], a[5], a[6], a[7], tnow, puff);
    });
    else for (const h of this.heroes) if (!h.down) { const [f, st, rt] = medRow(h.med); drawMed(this.vfx, this.light, o, h.x, h.y, f, st, rt, tnow, puff); }
    // 身上的剑光、火苗、雷屑
    const av = this.viewOf(p), minor = !isLite() && perf.level === 0;
    const aura = (img: Img) => {
      if (img.alpha < 0.56 && img.tintTopLeft !== 0xffffff && heroRing(img.texture.key)) return; // 冲刺残影
      if (Math.abs(img.x - av.centerX) < av.width / 2 + 30 && Math.abs(img.y - av.centerY) < av.height / 2 + 30) drawAura(img, dt, fxScale(), minor, puff, (x, y, r, c, a) => this.light.add(x, y, r, c, a));
      const ring = heroRing(img.texture.key);
      if (ring && Math.abs(img.rotation) < 1) this.vfx.put('fx-ring', snap(img.x), snap(img.y) + HERO_LIFT + HERO_FOOT, 35, 16, ring, 0.85, { depth: UNDER }); // 主角脚下的光环，混战里一眼找到自己
    };
    if (this.role === 'guest') for (const e of this.ents.values()) aura(e.img);
    else {
      for (const h of this.heroes) if (!h.down) aura(h.img);
      for (const e of this.enemies) if (!e.dead) aura(e.img);
    }
    // 拖着攻击键或鼠标瞄准时，脚下一道指向
    if (p.act.mode === 2 && p.act.aim !== null && !p.down && this.state === 'play') {
      const a = p.act.aim, c = artOf(p.meta.hero).color;
      this.vfx.put('fx-tail', p.x + Math.cos(a) * 46, p.y + Math.sin(a) * 46, 34, 9, c, 0.55, { rot: a, depth: UNDER, ox: 0.9 });
    }
    if (this.trial && this.state !== 'ready') {
      this.trial.draw(this.vfx, this.light, u, o, this.time.now / 1000);
      const v = this.cameras.main.worldView;
      this.darkRing(u, 0, 0, ARENA + 3, ARENA + 3 + Math.hypot(v.width, v.height) * 1.3, 0x120c22, 0.5, KY); // 结界外暗下去
    }
    drawHazards(this.vfx, this.light, o, this.hazards, this.time.now / 1000, p, this.viewOf(p));
    // magnet hint & boss telegraph
    for (const e of this.enemies) {
      if (e.boss && e.st === 1 && e.tgt) drawCharge(this.vfx, e.x, e.y, e.tgt.x, e.tgt.y, this.time.now / 1000);
    }
    for (const [x1, y1, x2, y2] of this.role === 'guest' ? this.gTele : []) drawCharge(this.vfx, x1, y1, x2, y2, this.time.now / 1000);

    for (const f of this.fx) { f.life -= dt; drawFx(this.vfx, this.light, f); }
    this.fx = this.fx.filter((f) => f.life > 0);

    for (const pt of this.parts) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.92;
      pt.vy *= 0.92;
      pt.img.setPosition(snap(pt.x), snap(pt.y)).setAlpha(Math.min(1, (pt.life / pt.ml) * 2));
      if (pt.life <= 0) this.pool.put(pt.img);
    }
    this.parts = this.parts.filter((pt) => pt.life > 0);

    for (const n of this.nums) {
      n.life -= dt;
      n.y -= dt * 22;
      n.t.setPosition(snap(n.x), snap(n.y)).setAlpha(Math.min(1, n.life * 4));
      if (n.life <= 0) { n.t.setVisible(false); this.numPool.push(n.t); }
    }
    this.nums = this.nums.filter((n) => n.life > 0);

    // partner: name tag over them, arrow at the screen edge while they are off screen
    const mates = this.role === 'guest'
      ? (this.gHead?.heroes ?? []).filter((_, i) => i !== this.gHead!.hud[10])
      : this.heroes.filter((h) => h !== this.me).map((h) => [h.x, h.y]);
    if (mates.length && this.state !== 'ready') {
      const v = this.cameras.main.worldView;
      const [mx, my] = mates[0];
      if (!this.mateTag) {
        this.mateTag = this.add.text(0, 0, this.role === 'guest' ? L('房主', 'Host') : L('队友', 'Partner'), { fontFamily: 'system-ui, sans-serif', fontSize: '8px', color: '#c8f0ff', stroke: '#000000', strokeThickness: 2 })
          .setOrigin(0.5, 1).setResolution(6).setDepth(1e6 - 1);
      }
      const inside = v.contains(mx, my);
      this.mateTag.setVisible(inside).setPosition(snap(mx), snap(my - 33));
      if (!inside) {
        const cx = v.centerX, cy = v.centerY, dx = mx - cx, dy = my - cy;
        const k = Math.min((v.width / 2 - 10) / Math.abs(dx || 1e-6), (v.height / 2 - 10) / Math.abs(dy || 1e-6));
        const ax = cx + dx * k, ay = cy + dy * k, a = Math.atan2(dy, dx);
        const pt = (r: number, t: number) => [ax + Math.cos(a + t) * r, ay + Math.sin(a + t) * r];
        const [x1, y1] = pt(7, 0), [x2, y2] = pt(5, 2.4), [x3, y3] = pt(5, -2.4);
        o.fillStyle(0x000000, 0.5).fillTriangle(x1 + 1, y1 + 1, x2 + 1, y2 + 1, x3 + 1, y3 + 1);
        o.fillStyle(0x8ad8ff, 0.95).fillTriangle(x1, y1, x2, y2, x3, y3);
      }
    } else this.mateTag?.setVisible(false);

    // 烛龙入夜：只看得见身边一圈
    if (this.role === 'guest' && this.nightT > 0) this.nightT -= dt;
    if (this.nightT > 0 && this.state !== 'over') {
      const k = Math.min(1, this.nightT / 0.6, (this.nightMax - this.nightT) / 0.6);
      const v = this.cameras.main.worldView, R0 = 66, far = Math.hypot(v.width, v.height);
      this.darkRing(o, p.x, p.y, R0 + 16, far, 0x140a24, 0.8 * k);
      for (let i = 0; i < 4; i++) this.darkRing(o, p.x, p.y, R0 + i * 4, R0 + i * 4 + 4, 0x140a24, 0.16 * (i + 1) * k);
      o.lineStyle(1, 0xffb060, 0.35 * k).strokeCircle(p.x, p.y, R0 - 1);
    }
    // Boss 标记画在入夜暗角之上，天黑也找得到它
    this.drawBossMarks(u, o);
    // 连杀剑意：杀得够快，画面四周亮起金色剑意
    const heat = this.role === 'guest' ? this.gHead?.hud[13] ?? 0 : p.heat;
    if (this.state === 'play' && heat >= 30 && !fxLevel()) {
      const v = this.cameras.main.worldView, k = Math.min(1, (heat - 30) / 25), pulse = 0.5 + 0.5 * Math.sin(this.time.now / 120);
      this.vfx.put('fx-vignette', v.centerX, v.centerY, v.width + 32, v.height + 32, 0xffc030, (0.3 + 0.25 * pulse) * k + 0.1, { add: true });
    }
    // low health: the edges pulse red
    if (this.state === 'play' && p.hp < p.mhp * 0.3 && !p.down) {
      const v = this.cameras.main.worldView;
      this.vfx.put('fx-vignette', v.centerX, v.centerY, v.width + 32, v.height + 32, 0xff1828, 0.5 + 0.22 * Math.sin(this.t * 8));
    }
    this.vfx.end();
    this.light.render(this.cameras.main.worldView, !isLite());
  }

  /** a co-op guest's sprites: they come from snapshots, not from its own pool list */
  private *entImgs(): Generator<Img> { for (const e of this.ents.values()) yield e.img; }

  /** 圆环：r0 到 r1 之间填满。粗描边在 WebGL 下接缝会漏线，所以用三角形拼 */
  private darkRing(g: Phaser.GameObjects.Graphics, x: number, y: number, r0: number, r1: number, color: number, alpha: number, ky = 1): void {
    const n = 40;
    g.fillStyle(color, alpha);
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n, b = ((i + 1) * TAU) / n;
      const c0 = Math.cos(a), s0 = Math.sin(a) * ky, c1 = Math.cos(b), s1 = Math.sin(b) * ky;
      g.fillTriangle(x + c0 * r0, y + s0 * r0, x + c0 * r1, y + s0 * r1, x + c1 * r1, y + s1 * r1);
      g.fillTriangle(x + c0 * r0, y + s0 * r0, x + c1 * r1, y + s1 * r1, x + c1 * r0, y + s1 * r0);
    }
  }

  private cleanup(): void {
    if (this.enemies.some((e) => e.dead)) {
      this.enemies = this.enemies.filter((e) => { if (e.dead) { this.pool.put(e.img); this.pool.put(e.shadow); } return !e.dead; });
    }
    if (this.projs.some((x) => x.life <= 0)) {
      this.projs = this.projs.filter((x) => { if (x.life <= 0) this.pool.put(x.img); return x.life > 0; });
    }
    if (this.gems.some((g) => g.dead)) this.gems = this.gems.filter((g) => { if (g.dead) this.pool.put(g.img); return !g.dead; });
    if (this.items.some((i) => i.dead)) this.items = this.items.filter((i) => { if (i.dead) this.pool.put(i.img); return !i.dead; });
  }
}
