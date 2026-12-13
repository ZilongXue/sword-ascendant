// Snapshot stream, host -> guest. The relay is a WebSocket (reliable and ordered), so the host
// remembers what the guest already has and each snapshot only carries:
//   removed ids, full records for new or restyled sprites, and small moves for the rest.
// A JSON header (HUD numbers, events) goes in front.
import type Phaser from 'phaser';

type Img = Phaser.GameObjects.Image;
export interface Rec { id: number; tex: number; x: number; y: number; rot: number; scale: number; flip: boolean; fill: boolean; tint: number; alpha: number; depth: number }
export interface Move { id: number; dx: number; dy: number; rot: number }

const te = new TextEncoder(), td = new TextDecoder();
const TAU = Math.PI * 2;
const DEPTHS = [-10000, -5000, -1000, -900, 99999, 100000];
const clamp16 = (v: number) => Math.max(-32768, Math.min(32767, v));
const q8 = (r: number) => { r %= TAU; if (r < 0) r += TAU; return Math.round((r / TAU) * 256) & 255; };

interface Known { x: number; y: number; r: number; style: string }

export class SnapWriter {
  private known = new Map<number, Known>();

  reset(): void { this.known.clear(); }

  encode(head: object, imgs: Img[], ids: WeakMap<Img, number>, tex: Map<string, number>, ax: number, ay: number): ArrayBuffer {
    const h = te.encode(JSON.stringify(head));
    const buf = new ArrayBuffer(4 + h.length + 8 + imgs.length * 22 + this.known.size * 2);
    const dv = new DataView(buf);
    dv.setUint32(0, h.length);
    new Uint8Array(buf, 4, h.length).set(h);
    const seen = new Set<number>();
    const full: [number, Img, number, number, number][] = [], move: [number, number, number][] = [], moveR: [number, number, number, number][] = [];
    for (const i of imgs) {
      const id = ids.get(i);
      if (id === undefined) continue;
      seen.add(id);
      const x = Math.round(i.x), y = Math.round(i.y), r = q8(i.rotation);
      const tinted = i.isTinted;
      const d = Math.round(i.depth);
      const dd = d - y;
      const dc = DEPTHS.indexOf(d);
      const depthMode = dd >= -128 && dd <= 127 ? 1 : dc >= 0 ? 2 : 0;
      const style = `${i.texture.key}|${Math.round(i.scaleX * 16)}|${+i.flipX}|${tinted ? (i.tintFill ? 'F' : 'T') + i.tintTopLeft : ''}|${i.alpha < 0.99 ? Math.round(i.alpha * 255) : ''}|${depthMode === 1 ? 'y' + dd : depthMode === 2 ? 'c' + dc : 'a' + d}`;
      const k = this.known.get(id);
      if (!k || k.style !== style || Math.abs(x - k.x) > 127 || Math.abs(y - k.y) > 127) {
        full.push([id, i, x, y, r]);
        this.known.set(id, { x, y, r, style });
      } else if (x !== k.x || y !== k.y || r !== k.r) {
        if (r !== k.r) moveR.push([id, x - k.x, y - k.y, r]);
        else move.push([id, x - k.x, y - k.y]);
        k.x = x; k.y = y; k.r = r;
      }
    }
    const gone: number[] = [];
    for (const id of this.known.keys()) if (!seen.has(id)) gone.push(id);
    for (const id of gone) this.known.delete(id);

    let o = 4 + h.length;
    dv.setUint16(o, gone.length); o += 2;
    for (const id of gone) { dv.setUint16(o, id); o += 2; }
    dv.setUint16(o, full.length); o += 2;
    for (const [id, i, x, y, r] of full) {
      dv.setUint16(o, id);
      dv.setUint16(o + 2, tex.get(i.texture.key) ?? 0);
      dv.setInt16(o + 4, clamp16(x - ax));
      dv.setInt16(o + 6, clamp16(y - ay));
      dv.setUint8(o + 8, r);
      dv.setUint8(o + 9, Math.min(255, Math.round(i.scaleX * 16)));
      const tinted = i.isTinted, a = i.alpha < 0.99;
      const d = Math.round(i.depth), dd = d - y, dc = DEPTHS.indexOf(d);
      const mode = dd >= -128 && dd <= 127 ? 1 : dc >= 0 ? 2 : 0;
      dv.setUint8(o + 10, (i.flipX ? 1 : 0) | (tinted && i.tintFill ? 2 : 0) | (tinted ? 4 : 0) | (a ? 8 : 0) | (mode << 4));
      o += 11;
      if (tinted) {
        const c = i.tintTopLeft;
        dv.setUint8(o, (c >> 16) & 255); dv.setUint8(o + 1, (c >> 8) & 255); dv.setUint8(o + 2, c & 255);
        o += 3;
      }
      if (a) dv.setUint8(o++, Math.round(i.alpha * 255));
      if (mode === 1) dv.setInt8(o++, dd);
      else if (mode === 2) dv.setUint8(o++, dc);
      else { dv.setInt32(o, d); o += 4; }
    }
    dv.setUint16(o, move.length); o += 2;
    for (const [id, dx, dy] of move) { dv.setUint16(o, id); dv.setInt8(o + 2, dx); dv.setInt8(o + 3, dy); o += 4; }
    dv.setUint16(o, moveR.length); o += 2;
    for (const [id, dx, dy, r] of moveR) { dv.setUint16(o, id); dv.setInt8(o + 2, dx); dv.setInt8(o + 3, dy); dv.setUint8(o + 4, r); o += 5; }
    return buf.slice(0, o);
  }
}

export function decodeSnap<H>(buf: ArrayBuffer): { head: H; gone: number[]; full: Rec[]; moves: Move[] } {
  const dv = new DataView(buf);
  const hl = dv.getUint32(0);
  const head = JSON.parse(td.decode(new Uint8Array(buf, 4, hl))) as H & { ax: number; ay: number };
  let o = 4 + hl;
  const gone: number[] = [];
  for (let n = dv.getUint16(o), k = (o += 2, 0); k < n; k++) { gone.push(dv.getUint16(o)); o += 2; }
  const full: Rec[] = [];
  for (let n = dv.getUint16(o), k = (o += 2, 0); k < n; k++) {
    const f = dv.getUint8(o + 10);
    const r: Rec = {
      id: dv.getUint16(o), tex: dv.getUint16(o + 2), x: dv.getInt16(o + 4) + head.ax, y: dv.getInt16(o + 6) + head.ay,
      rot: (dv.getUint8(o + 8) / 256) * TAU, scale: dv.getUint8(o + 9) / 16, flip: !!(f & 1), fill: !!(f & 2), tint: -1, alpha: 1, depth: 0,
    };
    o += 11;
    if (f & 4) { r.tint = (dv.getUint8(o) << 16) | (dv.getUint8(o + 1) << 8) | dv.getUint8(o + 2); o += 3; }
    if (f & 8) r.alpha = dv.getUint8(o++) / 255;
    const mode = (f >> 4) & 3;
    if (mode === 1) r.depth = r.y + dv.getInt8(o++);
    else if (mode === 2) r.depth = DEPTHS[dv.getUint8(o++)];
    else { r.depth = dv.getInt32(o); o += 4; }
    full.push(r);
  }
  const moves: Move[] = [];
  for (let n = dv.getUint16(o), k = (o += 2, 0); k < n; k++) { moves.push({ id: dv.getUint16(o), dx: dv.getInt8(o + 2), dy: dv.getInt8(o + 3), rot: -1 }); o += 4; }
  for (let n = dv.getUint16(o), k = (o += 2, 0); k < n; k++) { moves.push({ id: dv.getUint16(o), dx: dv.getInt8(o + 2), dy: dv.getInt8(o + 3), rot: (dv.getUint8(o + 4) / 256) * TAU }); o += 5; }
  return { head, gone, full, moves };
}
