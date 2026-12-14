// 中英双语。每处文字就地写两份：L('中文', 'English')。语言在载入时定下，切换语言会刷新页面，
// 所以数据表里的名字也可以在模块加载时直接用 L()。

export type Lang = 'zh' | 'en';
const KEY = 'sa-lang';

function detect(): Lang {
  try {
    const s = localStorage.getItem(KEY);
    if (s === 'zh' || s === 'en') return s;
  } catch { /* storage unavailable */ }
  const langs = navigator.languages?.length ? navigator.languages : [navigator.language || 'zh'];
  return /^zh\b/i.test(langs[0]) ? 'zh' : 'en';
}

export const LANG: Lang = detect();
export const EN = LANG === 'en';

/** 当前语言的文字 */
export const L = (zh: string, en: string): string => (EN ? en : zh);

/** 列表分隔符 */
export const SEP = EN ? ', ' : '、';

/** 记住选择并刷新页面 */
export function setLang(l: Lang): void {
  if (l === LANG) return;
  try { localStorage.setItem(KEY, l); } catch { /* storage unavailable */ }
  location.reload();
}

/**
 * index.html 里的静态文字：英文写在 data-en（textContent）、data-en-aria（aria-label）、data-en-html（innerHTML）上，
 * 英文模式下启动时换上去。
 */
export function applyStatic(root: ParentNode = document): void {
  document.documentElement.lang = EN ? 'en' : 'zh-CN';
  document.documentElement.classList.toggle('lang-en', EN);
  if (!EN) return;
  document.title = 'Sword Ascendant';
  for (const el of root.querySelectorAll<HTMLElement>('[data-en]')) el.textContent = el.dataset.en!;
  for (const el of root.querySelectorAll<HTMLElement>('[data-en-html]')) el.innerHTML = el.dataset.enHtml!;
  for (const el of root.querySelectorAll<HTMLElement>('[data-en-aria]')) el.setAttribute('aria-label', el.dataset.enAria!);
}
