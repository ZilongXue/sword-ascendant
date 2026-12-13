import { perf } from './perf';

// Co-op link: one WebSocket to the room relay (server/). The host's browser runs the
// game; the guest sends input and draws the host's snapshots.
export type Role = 'host' | 'guest';
export type Msg = Record<string, unknown> & { t: string };

// the relay deployed from server/; VITE_COOP_SERVER or ?server= override it
const DEFAULT_SERVER = 'wss://coop.hizilo.com';
const env = (import.meta as unknown as { env: Record<string, string | undefined> }).env;
export const COOP_SERVER = (new URLSearchParams(location.search).get('server') || env.VITE_COOP_SERVER || DEFAULT_SERVER).replace(/\/+$/, '');
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export interface LinkEvents {
  msg?: (m: Msg) => void;
  bin?: (b: ArrayBuffer) => void;
  /** peer: the other player joined or left. state: our own connection. */
  peer?: (here: boolean) => void;
  state?: (s: 'online' | 'reconnecting' | 'lost') => void;
}

/** the room this device is in, kept so that a reload or a trip to another app can return to it */
const ROOM_KEY = 'sa-coop-room';
const ROOM_TTL = 3 * 3600 * 1000;
export interface SavedRoom { role: Role; code: string; token: string; at: number }
export function savedRoom(): SavedRoom | null {
  try {
    const r = JSON.parse(localStorage.getItem(ROOM_KEY) || 'null') as SavedRoom | null;
    return r && Date.now() - r.at < ROOM_TTL ? r : null;
  } catch { return null; }
}
function saveRoom(r: SavedRoom | null): void {
  try { if (r) localStorage.setItem(ROOM_KEY, JSON.stringify(r)); else localStorage.removeItem(ROOM_KEY); } catch { /* storage unavailable */ }
}

export class Link {
  peer = false;
  /** guest's hello, kept by the host across restarts */
  hello: Record<string, unknown> | null = null;
  private ws: WebSocket | null = null;
  readonly token: string;
  private closed = false;
  private reconnecting = false;
  private retryT = 0;
  private backoff = 1000;
  private ping = 0;
  /** when the last ping went out, to time the relay round trip */
  private pingAt = 0;
  private pingN = 0;
  private h: LinkEvents = {};
  private wake = () => { if (this.reconnecting && !this.ws && !document.hidden) this.retryNow(); };

  constructor(readonly role: Role, public code: string, token?: string) {
    this.token = token || Math.random().toString(36).slice(2) + Date.now().toString(36);
    addEventListener('online', this.wake);
    document.addEventListener('visibilitychange', this.wake);
  }

  static newCode(): string {
    let s = '';
    for (let i = 0; i < 4; i++) s += CODE_CHARS[(Math.random() * CODE_CHARS.length) | 0];
    return s;
  }

  on(h: LinkEvents): void { this.h = h; }

  /** Resolves once the relay accepted us; rejects with 'taken' | 'full' | 'noroom' | 'net'. */
  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      let settled = false;
      const url = `${COOP_SERVER.replace(/^http/, 'ws')}/room/${this.code}?role=${this.role}&token=${this.token}`;
      let ws: WebSocket;
      try { ws = new WebSocket(url); } catch { reject(new Error('net')); return; }
      ws.binaryType = 'arraybuffer';
      this.ws = ws;
      ws.onmessage = (e) => {
        if (typeof e.data !== 'string') { this.h.bin?.(e.data as ArrayBuffer); return; }
        if (e.data === 'pong') { if (this.pingAt) perf.pong(performance.now() - this.pingAt); this.pingAt = 0; return; }
        let m: Msg;
        try { m = JSON.parse(e.data); } catch { return; }
        if (m.t === 'sys') {
          if (m.ev === 'joined') {
            settled = true;
            this.backoff = 1000;
            saveRoom({ role: this.role, code: this.code, token: this.token, at: Date.now() });
            this.setPeer(!!m.peer);
            if (this.reconnecting) { this.reconnecting = false; this.h.state?.('online'); }
            resolve();
          } else if (m.ev === 'err') {
            settled = true;
            reject(new Error(String(m.why)));
          } else if (m.ev === 'peer-joined') this.setPeer(true);
          else if (m.ev === 'peer-left') this.setPeer(false);
          return;
        }
        this.h.msg?.(m);
      };
      ws.onclose = () => {
        clearInterval(this.ping);
        if (this.ws !== ws) return;
        this.ws = null;
        if (!settled) { settled = true; reject(new Error('net')); }
        if (!this.closed) this.reconnect();
      };
      clearInterval(this.ping);
      // a ping every 3 s times the round trip to the relay (shown in the performance panel);
      // every 7th one also keeps the saved room fresh
      this.ping = window.setInterval(() => {
        if (ws.readyState !== 1) return;
        this.pingAt = performance.now();
        ws.send('ping');
        if (++this.pingN % 7) return;
        const r = savedRoom();
        if (r && r.code === this.code) saveRoom({ ...r, at: Date.now() });
      }, 3000);
    });
  }

  private setPeer(here: boolean): void {
    if (this.peer === here) return;
    this.peer = here;
    this.h.peer?.(here);
  }

  /** Keep trying for as long as the page is open: phones drop sockets whenever the app is in the background. */
  private reconnect(): void {
    if (!this.reconnecting) {
      this.reconnecting = true;
      this.h.state?.('reconnecting');
    }
    clearTimeout(this.retryT);
    this.retryT = window.setTimeout(() => this.retryNow(), this.backoff);
    this.backoff = Math.min(10000, this.backoff * 2);
  }

  private retryNow(): void {
    clearTimeout(this.retryT);
    if (this.closed || this.ws) return;
    this.connect().catch((e: Error) => {
      // the host may be away too; a guest keeps waiting for them
      if (e.message === 'net' || (e.message === 'noroom' && this.role === 'guest')) { if (!this.ws) this.reconnect(); return; }
      this.closed = true;
      saveRoom(null);
      this.h.state?.('lost');
    });
  }

  get open(): boolean { return this.ws?.readyState === 1; }

  /** false while offline or while snapshots are piling up behind a slow connection */
  get canSend(): boolean { return this.ws?.readyState === 1 && this.ws.bufferedAmount < 256 * 1024; }

  send(m: Msg): void {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m));
  }

  sendBin(b: ArrayBuffer): void {
    if (this.ws?.readyState === 1) this.ws.send(b);
  }

  /** leave for good: forget the room */
  close(): void {
    this.closed = true;
    saveRoom(null);
    clearInterval(this.ping);
    clearTimeout(this.retryT);
    removeEventListener('online', this.wake);
    document.removeEventListener('visibilitychange', this.wake);
    this.ws?.close();
    this.ws = null;
  }
}

let current: Link | null = null;
export const getLink = () => current;
export function setLink(l: Link | null): void {
  if (current && current !== l) current.close();
  current = l;
}
