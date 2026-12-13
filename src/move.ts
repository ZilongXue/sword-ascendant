// The game lives at game.hizilo.com (github.io and workers.dev are unreliable in mainland China).
// Visitors of the old github.io address are sent there with their saves (sect, best, run) in the
// URL fragment, which never leaves the browser; the new address imports them once.
export const HOME = 'https://game.hizilo.com/';
const PREFIX = 'sword-ascendant';
const META = 'sword-ascendant-meta-v1';

const saves = (): Record<string, string> => {
  const out: Record<string, string> = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (k.startsWith(PREFIX)) out[k] = localStorage.getItem(k)!;
    }
  } catch { /* storage unavailable */ }
  return out;
};
const total = (raw: string | null | undefined) => {
  try { return Number((JSON.parse(raw || 'null') as { total?: number } | null)?.total ?? -1); } catch { return -1; }
};

/** true when this page is leaving for the new address and must not start the game */
export function moveOrImport(): boolean {
  const q = new URLSearchParams(location.search);
  if (location.hostname === 'zilongxue.github.io' && !q.has('stay') && !q.has('debug')) {
    const data = saves();
    const frag = Object.keys(data).length ? '#import=' + btoa(unescape(encodeURIComponent(JSON.stringify(data)))) : '';
    // an icon installed from the old address opens here outside its own scope, so Chrome shows it
    // with a black title bar; tell the new page so it can ask for a reinstall
    const app = ['fullscreen', 'standalone', 'minimal-ui'].some((m) => matchMedia(`(display-mode: ${m})`).matches);
    if (app) q.set('oldapp', '1');
    const qs = q.toString();
    location.replace(HOME + (qs ? '?' + qs : '') + frag);
    return true;
  }
  if (location.hash.startsWith('#import=')) {
    try {
      const data = JSON.parse(decodeURIComponent(escape(atob(location.hash.slice(8))))) as Record<string, string>;
      // keep whichever sect has earned more, so a second visit never overwrites newer progress
      if (total(data[META]) > total(localStorage.getItem(META))) {
        for (const [k, v] of Object.entries(data)) if (k.startsWith(PREFIX)) localStorage.setItem(k, v);
      }
    } catch { /* bad fragment: ignore */ }
    history.replaceState(null, '', location.pathname + location.search);
  }
  return false;
}
