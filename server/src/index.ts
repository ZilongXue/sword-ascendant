// Co-op room relay for Sword Ascendant.
// One Durable Object per 4-letter room code. It holds at most one host and one guest
// WebSocket and forwards every message from one to the other unchanged; the host's
// browser runs the game. Control messages from this server are JSON with t = "sys".
import { DurableObject } from 'cloudflare:workers';
import { telemetry, Telemetry, type TelemetryEnv } from './telemetry';

export { Telemetry };

interface Env extends TelemetryEnv { ROOM: DurableObjectNamespace<Room>; ASSETS: Fetcher }
type Role = 'host' | 'guest';
interface Tag { role: Role; token: string }

const CODE = /^[A-Z2-9]{4}$/;

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const m = url.pathname.match(/^\/room\/([A-Za-z0-9]{4})$/);
    if (!m) {
      const t = await telemetry(req, env, url);
      if (t) return t;
      if (url.pathname === '/health') return new Response('sword-ascendant co-op relay', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
      return env.ASSETS.fetch(req);
    }
    const code = m[1].toUpperCase();
    if (!CODE.test(code)) return new Response('bad code', { status: 400 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
    return env.ROOM.get(env.ROOM.idFromName(code)).fetch(req);
  },
};

const sys = (o: Record<string, unknown>) => JSON.stringify({ t: 'sys', ...o });

export class Room extends DurableObject<Env> {
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const role = url.searchParams.get('role') as Role;
    const token = (url.searchParams.get('token') || '').slice(0, 64);
    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    this.ctx.acceptWebSocket(server, [role]);
    const refuse = (why: string) => {
      server.send(sys({ ev: 'err', why }));
      server.close(4000, why);
      return new Response(null, { status: 101, webSocket: client });
    };
    if (role !== 'host' && role !== 'guest') return refuse('role');
    if (!token) return refuse('token');
    const other: Role = role === 'host' ? 'guest' : 'host';
    for (const ws of this.ctx.getWebSockets(role)) {
      if (ws === server) continue;
      const t = ws.deserializeAttachment() as Tag | null;
      if (!t) continue;
      if (t.token !== token) return refuse(role === 'host' ? 'taken' : 'full');
      ws.close(4001, 'replaced'); // same player reconnecting
    }
    const peers = this.ctx.getWebSockets(other).filter((p) => this.roleOf(p));
    if (role === 'guest' && !peers.length) return refuse('noroom');
    server.serializeAttachment({ role, token } satisfies Tag);
    server.send(sys({ ev: 'joined', peer: peers.length > 0 }));
    for (const p of peers) p.send(sys({ ev: 'peer-joined' }));
    return new Response(null, { status: 101, webSocket: client });
  }

  private roleOf(ws: WebSocket): Role | null {
    return (ws.deserializeAttachment() as Tag | null)?.role ?? null;
  }

  async webSocketMessage(ws: WebSocket, msg: string | ArrayBuffer): Promise<void> {
    const role = this.roleOf(ws);
    if (!role) return;
    if (msg === 'ping') { ws.send('pong'); return; }
    for (const p of this.ctx.getWebSockets(role === 'host' ? 'guest' : 'host')) {
      if (!this.roleOf(p)) continue;
      try { p.send(msg); } catch { /* peer gone */ }
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    this.left(ws);
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    this.left(ws);
  }

  private left(ws: WebSocket): void {
    const role = this.roleOf(ws);
    if (!role) return;
    ws.serializeAttachment(null);
    // Another socket of the same role (a reconnect) means the player is still here.
    if (this.ctx.getWebSockets(role).some((o) => o !== ws && this.roleOf(o) === role)) return;
    for (const p of this.ctx.getWebSockets(role === 'host' ? 'guest' : 'host')) {
      try { p.send(sys({ ev: 'peer-left' })); } catch { /* gone */ }
    }
  }
}
