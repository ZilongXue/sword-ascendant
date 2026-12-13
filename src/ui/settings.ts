import './settings.css';
import { DEVICE_ID, perf, setSetting, settings } from '../game/perf';

// 设置面板：伤害飘字、简约模式、自动降级、震屏、性能诊断，以及复制诊断日志。

const $ = (id: string) => document.getElementById(id)!;

type Row = { key: keyof typeof settings; name: string; hint: string; opts: [string, string | boolean][] };
const ROWS: Row[] = [
  { key: 'nums', name: '伤害飘字', hint: '「仅暴击」只显示暴击和自己的掉血/回血，数字少很多。', opts: [['全部', 'all'], ['仅暴击', 'crit'], ['关闭', 'off']] },
  { key: 'lite', name: '简约模式', hint: '关掉天气、雾、光晕、小动物、震屏，粒子大幅减少。手机卡顿时建议打开。', opts: [['关', false], ['开', true]] },
  { key: 'auto', name: '自动降级', hint: '帧率持续偏低时自动减少特效。', opts: [['关', false], ['开', true]] },
  { key: 'shake', name: '震屏', hint: '受击、Boss 技能时的镜头抖动。', opts: [['关', false], ['开', true]] },
  { key: 'diag', name: '性能诊断', hint: `左上角显示帧率、各部分耗时、物体数量和联机延迟；打开期间每 30 秒把这些性能数据（不含个人信息）自动上报给开发者。诊断编号 ${DEVICE_ID}`, opts: [['关', false], ['开', true]] },
];

function render(): void {
  $('set-rows').innerHTML = ROWS.map((r) => `<div class="set-row"><b>${r.name}</b><div class="seg">${r.opts
    .map(([label, v], i) => `<button data-k="${r.key}" data-i="${i}" class="${settings[r.key] === v ? 'sel' : ''}">${label}</button>`).join('')}</div><small>${r.hint}</small></div>`).join('');
  for (const b of $('set-rows').querySelectorAll<HTMLButtonElement>('button')) {
    b.onclick = () => {
      const row = ROWS.find((r) => r.key === b.dataset.k)!;
      const v = row.opts[Number(b.dataset.i)][1];
      setSetting(row.key, v as never);
      render();
    };
  }
  const lvl = perf.level;
  $('set-note').textContent = lvl && !settings.lite ? `检测到帧率偏低，已自动降级特效（${lvl === 1 ? '减少粒子和震屏' : '等同简约模式'}）。` : '';
}

async function copy(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
  const ta = $('set-log') as HTMLTextAreaElement;
  ta.hidden = false;
  ta.value = text;
  ta.focus();
  ta.select();
  try { return document.execCommand('copy'); } catch { return false; }
}

export function openSettings(): void {
  render();
  ($('set-log') as HTMLTextAreaElement).hidden = true;
  $('ov-settings').classList.add('on');
}

export function setupSettings(): void {
  for (const b of document.querySelectorAll<HTMLElement>('.btn-settings')) b.onclick = (e) => { e.stopPropagation(); openSettings(); };
  $('btn-set-close').onclick = () => $('ov-settings').classList.remove('on');
  $('btn-set-copy').onclick = async () => {
    const text = perf.report();
    if (settings.diag) perf.upload();
    const ok = await copy(text);
    const ta = $('set-log') as HTMLTextAreaElement;
    ta.hidden = false;
    ta.value = text;
    $('set-note').textContent = ok ? `日志已复制，粘贴到微信发给开发者即可（诊断编号 ${DEVICE_ID}）。` : '复制失败：请长按下面的文本框全选复制。';
  };
}

