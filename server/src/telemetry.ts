// Performance telemetry: while a player has 性能诊断 switched on, the game posts a small JSON
// report every 30 s (frame times, object counts, device / renderer, effect settings, co-op
// latency). Nothing personal is kept: no IP, no account, only a random device and session id.
// One Durable Object holds everything in SQLite; reports older than 30 days are dropped.
import { DurableObject } from 'cloudflare:workers';

export interface TelemetryEnv { TELEMETRY: DurableObjectNamespace<Telemetry>; TELEMETRY_KEY?: string }

const MAX_BYTES = 24 * 1024;
const ID = /^[a-z0-9]{6,24}$/;
const KEEP_MS = 30 * 24 * 3600 * 1000;
const MAX_ROWS = 200_000;
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'POST, GET, OPTIONS', 'access-control-allow-headers': 'content-type, authorization' };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...CORS } });

/** /telemetry routes of the Worker; null when the path is not ours */
export async function telemetry(req: Request, env: TelemetryEnv, url: URL): Promise<Response | null> {
  if (url.pathname !== '/telemetry' && !url.pathname.startsWith('/telemetry/')) return null;
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  const stub = env.TELEMETRY.get(env.TELEMETRY.idFromName('all'));
  if (req.method === 'POST' && url.pathname === '/telemetry') {
    const len = Number(req.headers.get('content-length') || 0);
    if (len > MAX_BYTES) return json({ ok: false, why: 'size' }, 413);
    const body = await req.text();
    if (body.length > MAX_BYTES) return json({ ok: false, why: 'size' }, 413);
    let r: Record<string, unknown>;
    try { r = JSON.parse(body); } catch { return json({ ok: false, why: 'json' }, 400); }
    if (typeof r.dev !== 'string' || !ID.test(r.dev) || typeof r.sid !== 'string' || !ID.test(r.sid)) return json({ ok: false, why: 'id' }, 400);
    const ok = await stub.put(r.dev, r.sid, body, req.headers.get('cf-ipcountry') || '');
    return json({ ok }, ok ? 200 : 429);
  }
  if (req.method === 'GET') {
    // reading needs the secret set with `wrangler secret put TELEMETRY_KEY`
    const key = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '') || url.searchParams.get('key') || '';
    if (!env.TELEMETRY_KEY) return json({ ok: false, why: 'TELEMETRY_KEY not set' }, 503);
    if (key !== env.TELEMETRY_KEY) return json({ ok: false, why: 'key' }, 401);
    const limit = Math.min(500, Math.max(1, Number(url.searchParams.get('limit')) || 50));
    if (url.pathname === '/telemetry/devices') return json(await stub.devices(limit));
    const dev = url.searchParams.get('dev') || '', sid = url.searchParams.get('sid') || '';
    return json(await stub.reports(ID.test(dev) ? dev : '', ID.test(sid) ? sid : '', Number(url.searchParams.get('since')) || 0, limit));
  }
  return json({ ok: false }, 405);
}

export class Telemetry extends DurableObject<TelemetryEnv> {
  /** per-device timestamps of recent reports, for rate limiting (memory only) */
  private recent = new Map<string, number[]>();
  private pruned = 0;

  constructor(ctx: DurableObjectState, env: TelemetryEnv) {
    super(ctx, env);
    ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS r (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, dev TEXT NOT NULL, sid TEXT NOT NULL, cc TEXT, body TEXT NOT NULL)`);
    ctx.storage.sql.exec(`CREATE INDEX IF NOT EXISTS r_dev ON r (dev, at)`);
  }

  /** false when this device sent too much lately: 1 report per 10 s, 40 per 10 minutes */
  async put(dev: string, sid: string, body: string, cc: string): Promise<boolean> {
    const now = Date.now();
    const t = (this.recent.get(dev) ?? []).filter((x) => now - x < 600_000);
    if (t.length >= 40 || (t.length && now - t[t.length - 1] < 10_000)) return false;
    t.push(now);
    this.recent.set(dev, t);
    if (this.recent.size > 5000) this.recent.clear();
    this.ctx.storage.sql.exec(`INSERT INTO r (at, dev, sid, cc, body) VALUES (?, ?, ?, ?, ?)`, now, dev, sid, cc.slice(0, 2), body);
    if (now - this.pruned > 3600_000) {
      this.pruned = now;
      this.ctx.storage.sql.exec(`DELETE FROM r WHERE at < ?`, now - KEEP_MS);
      this.ctx.storage.sql.exec(`DELETE FROM r WHERE id <= (SELECT MAX(id) FROM r) - ?`, MAX_ROWS);
    }
    return true;
  }

  async devices(limit: number): Promise<unknown[]> {
    return this.ctx.storage.sql.exec(
      `SELECT dev, COUNT(*) AS reports, COUNT(DISTINCT sid) AS sessions, MIN(at) AS first, MAX(at) AS last, MAX(cc) AS cc,
        (SELECT json_extract(body, '$.ua') FROM r r2 WHERE r2.dev = r.dev ORDER BY id DESC LIMIT 1) AS ua,
        (SELECT json_extract(body, '$.gpu') FROM r r2 WHERE r2.dev = r.dev ORDER BY id DESC LIMIT 1) AS gpu,
        ROUND(AVG(json_extract(body, '$.fps')), 1) AS fps
       FROM r GROUP BY dev ORDER BY last DESC LIMIT ?`, limit).toArray();
  }

  async reports(dev: string, sid: string, since: number, limit: number): Promise<unknown[]> {
    const rows = this.ctx.storage.sql.exec(
      `SELECT at, dev, sid, cc, body FROM r WHERE (? = '' OR dev = ?) AND (? = '' OR sid = ?) AND at >= ? ORDER BY id DESC LIMIT ?`,
      dev, dev, sid, sid, since, limit).toArray();
    return rows.map((x) => ({ ...x, body: JSON.parse(String(x.body)) }));
  }
}
