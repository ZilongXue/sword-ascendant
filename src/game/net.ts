// Co-op link: one WebSocket to the room relay (server/). The host's browser runs the
// game; the guest sends input and draws the host's snapshots.
export type Role = 'host' | 'guest';
export type Msg = Record<string, unknown> & { t: string };

// the relay deployed from server/; VITE_COOP_SERVER or ?server= override it
const DEFAULT_SERVER = 'wss://sword-ascendant-coop.xiaowo-nest.workers.dev';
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

export class Link {
  peer = false;
  /** guest's hello, kept by the host across restarts */
  hello: Record<string, unknown> | null = null;
  private ws: WebSocket | null = null;
  private token = Math.random().toString(36).slice(2) + Date.now().toString(36);
  private closed = false;
  private retryUntil = 0;
  private ping = 0;
  private h: LinkEvents = {};

  constructor(readonly role: Role, public code: string) {}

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
        if (e.data === 'pong') return;
        let m: Msg;
        try { m = JSON.parse(e.data); } catch { return; }
        if (m.t === 'sys') {
          if (m.ev === 'joined') {
            settled = true;
            this.retryUntil = 0;
            this.setPeer(!!m.peer);
            this.h.state?.('online');
            resolve();
          } else if (m.ev === 'err') {
            settled = true;
            this.closed = true;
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
      this.ping = window.setInterval(() => { if (ws.readyState === 1) ws.send('ping'); }, 20000);
    });
  }

  private setPeer(here: boolean): void {
    if (this.peer === here) return;
    this.peer = here;
    this.h.peer?.(here);
  }

  private reconnect(): void {
    if (!this.retryUntil) {
      this.retryUntil = Date.now() + 30000;
      this.h.state?.('reconnecting');
    }
    if (Date.now() > this.retryUntil) {
      this.closed = true;
      this.h.state?.('lost');
      return;
    }
    setTimeout(() => {
      if (this.closed) return;
      this.connect().catch((e: Error) => {
        if (e.message !== 'net') { this.closed = true; this.h.state?.('lost'); }
      });
    }, 1500);
  }

  get open(): boolean { return this.ws?.readyState === 1; }

  send(m: Msg): void {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m));
  }

  /** false while offline or while snapshots are piling up behind a slow connection */
  get canSend(): boolean { return this.ws?.readyState === 1 && this.ws.bufferedAmount < 256 * 1024; }

  sendBin(b: ArrayBuffer): void {
    if (this.ws?.readyState === 1) this.ws.send(b);
  }

  close(): void {
    this.closed = true;
    clearInterval(this.ping);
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
