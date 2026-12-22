// Places a recipe's furniture in a room: against walls, clear of doors and windows, with a way through.
import { PROP, HUNG, ITEM } from './props.js';
import { SILL } from './plan.js';
const hit = (a, b, m = 0) => a[0] < b[2] + m && a[2] > b[0] - m && a[1] < b[3] + m && a[3] > b[1] - m;
export const parse = s => { const [n, k] = s.split(':'); return { n, k }; };
const SIDE = [{ ry: 0 }, { ry: Math.PI }, { ry: Math.PI / 2 }, { ry: -Math.PI / 2 }]; // north, south, west, east
const rectOf = (r, s, u, w, d, off = .02) => s === 0 ? [u - w / 2, r[1] + off, u + w / 2, r[1] + d + off] : s === 1 ? [u - w / 2, r[3] - d - off, u + w / 2, r[3] - off] : s === 2 ? [r[0] + off, u - w / 2, r[0] + d + off, u + w / 2] : [r[2] - d - off, u - w / 2, r[2] - off, u + w / 2];
const front = (q, s, m) => s === 0 ? [q[0], q[1], q[2], q[3] + m] : s === 1 ? [q[0], q[1] - m, q[2], q[3]] : s === 2 ? [q[0], q[1], q[2] + m, q[3]] : [q[0] - m, q[1], q[2], q[3]];
export class Room {
  // r = [x0,z0,x1,z1] inner faces; open = [{side,a,b,door,swingIn}]
  constructor(r, y, h, open, R, b, c) { this.r = r; this.y = y; this.h = h; this.R = R; this.b = b; this.c = c; this.items = []; this.zones = []; this.hung = [[], [], [], []]; this.boxes = []; for (const o of open) { if (o.door) { const m = (o.a + o.b) / 2; this.zones.push(rectOf(r, o.side, m, o.b - o.a + .5, 1.1, 0)); this.hung[o.side].push([o.a - .15, o.b + .15]); } else this.hung[o.side].push([o.a - .2, o.b + .2, 1]); } }
  at(x, z, ry, f, y = this.y) { this.b.push(x, y, z, ry); f(this.b); this.b.pop(); }
  collide(q, h) { this.boxes.push([q[0], q[1], q[2], q[3], this.y, this.y + h]); }
  wall(spec, jitter = 0) {
    const { n, k } = parse(spec), P = PROP[n]; if (!P) return false; const [w, d, h, f, o = {}] = P, r = this.r, R = this.R; const W = r[2] - r[0], D = r[3] - r[1]; const len = s => s < 2 ? W : D, dep = s => s < 2 ? D : W; const order = [0, 1, 2, 3].filter(s => w <= len(s) - .04 && d <= dep(s) - .75).sort((a, b) => (o.bed || o.fire ? len(a) - len(b) : 0) || R() - .5);
    for (const s of order) {
      const lo = (s < 2 ? r[0] : r[1]) + w / 2 + .02, hi = (s < 2 ? r[2] : r[3]) - w / 2 - .02; const c = []; const N = Math.max(1, Math.floor((hi - lo) / .14)); for (let i = 0; i <= N; i++) c.push(lo + (hi - lo) * i / N); const mid = (lo + hi) / 2, corner = R.chance(.75); c.sort((a, b) => o.fire ? Math.abs(a - mid) - Math.abs(b - mid) : corner ? Math.abs(b - mid) - Math.abs(a - mid) : R() - .5);
      for (const u of c) { const q = rectOf(r, s, u, w, d), fr = front(q, s, d > 1.2 ? .15 : .42); if (this.zones.some(z => hit(q, z)) || this.items.some(i => hit(fr, i.q, -.005) || hit(q, i.fr, -.005))) continue; if (this.hung[s].some(z => z[2] ? (!(o.low) && h > SILL && u - w / 2 < z[1] && u + w / 2 > z[0]) : false)) continue;
        this.items.push({ q, fr, n }); if (h > 1.15 || o.bed) this.hung[s].push([u - w / 2, u + w / 2, 2]); if (o.c !== 0) this.collide(q, h); const x = s < 2 ? u : s === 2 ? r[0] + .02 : r[2] - .02, z = s === 0 ? r[1] + .02 : s === 1 ? r[3] - .02 : u; this.at(x, z, SIDE[s].ry + (jitter ? R.range(-jitter, jitter) : 0), b => f(b, R, this.c, k)); return true; }
    } return false;
  }
  middle(spec) {
    const { n, k } = parse(spec), P = PROP[n]; if (!P) return false; const [w, d, h, f, o = {}] = P, r = this.r, R = this.R; const cx = (r[0] + r[2]) / 2, cz = (r[1] + r[3]) / 2; const T = []; for (let i = 0; i < 70; i++) { const g = i / 70; T.push([cx + R.range(-1, 1) * (r[2] - r[0]) * .46 * g, cz + R.range(-1, 1) * (r[3] - r[1]) * .46 * g]); }
    for (const [x, z] of T) { const turn = (r[2] - r[0] < r[3] - r[1]) !== (w < d) && Math.abs(w - d) > .2; const a = turn ? w > d ? d : w : w, q = turn ? [x - d / 2, z - w / 2, x + d / 2, z + w / 2] : [x - w / 2, z - d / 2, x + w / 2, z + d / 2]; const chairs = n === 'dining' || n === 'cardtable' || n === 'chess'; const gap = chairs ? .36 : .5; if (q[0] < r[0] + gap || q[1] < r[1] + gap || q[2] > r[2] - gap || q[3] > r[3] - gap) continue; if (this.zones.some(e => hit(q, e)) || this.items.some(i => hit(q, i.q, gap))) continue; this.items.push({ q, fr: q, n }); this.collide(q, h); const ry = turn ? Math.PI / 2 : 0, back = -d / 2; this.at(x + Math.sin(ry) * back, z + Math.cos(ry) * back, ry, b => f(b, R, this.c, k)); return true; } return false;
  }
  hang(spec, y = 1.62) {
    const { n, k } = parse(spec), P = HUNG[n]; if (!P) return false; const [w, f] = P, r = this.r, R = this.R; const order = [0, 1, 2, 3].sort(() => R() - .5); for (const s of order) { const lo = (s < 2 ? r[0] : r[1]) + w / 2 + .1, hi = (s < 2 ? r[2] : r[3]) - w / 2 - .1; if (hi < lo) continue; for (let t = 0; t < 14; t++) { const u = t ? R.range(lo, hi) : (lo + hi) / 2; if (this.hung[s].some(z => u - w / 2 < z[1] + .06 && u + w / 2 > z[0] - .06)) continue; this.hung[s].push([u - w / 2, u + w / 2, 2]); const x = s < 2 ? u : s === 2 ? r[0] + .004 : r[2] - .004, z = s === 0 ? r[1] + .004 : s === 1 ? r[3] - .004 : u; this.at(x, z, SIDE[s].ry, b => f(b, R, this.c, k), this.y + y); return true; } } return false;
  }
  loose(spec) {
    const { n, k } = parse(spec), r = this.r, R = this.R; if (n !== 'i') return this.wall(spec, .25); const I = ITEM[k === 'relic' ? 'curio' : k]; if (!I) return false; for (let t = 0; t < 24; t++) { const x = R.range(r[0] + .25, r[2] - .25), z = R.range(r[1] + .25, r[3] - .25), q = [x - .17, z - .17, x + .17, z + .17]; if (this.zones.some(e => hit(q, e, -.2)) || this.items.some(i => hit(q, i.q))) continue; this.items.push({ q, fr: q, n: 'i' }); this.at(x, z, R() * 6.283, b => I(b, R, .4, this.c)); return true; } return false;
  }
  // keep adding ordinary things until the walls are properly used
  crowd(rec) { const r = this.r, W = r[2] - r[0], D = r[3] - r[1], per = 2 * (W + D); const used = () => this.items.reduce((a, i) => a + (i.n === 'i' ? 0 : Math.max(i.q[2] - i.q[0], i.q[3] - i.q[1])), 0); const once = /fireplace|bed|poster|piano|^tv|altar|lamp|phone|bath|toilet|stove|loom|press|horse|dollhouse|projector|clock|basin|telescope|gramophone|billiard|safe|pew/; const pool = rec.wall.filter(w => !once.test(w)).concat(['chair', 'cartons', 'crates', 'suitcases']); let fail = 0, i = 0; while (used() < per * .5 && fail < 5 && i < 14) { if (!this.wall(pool[i % pool.length])) fail++; i++; } const n = Math.min(5, Math.floor(W * D / 5)); for (let k = 0; k < n && rec.loose.length; k++) this.loose(rec.loose[k % rec.loose.length]); }
  furnish(rec) { const miss = []; for (const s of rec.wall) if (!this.wall(s)) miss.push(s); for (const s of rec.mid) if (!this.middle(s)) miss.push(s); for (const s of rec.hung) if (!this.hang(s)) miss.push(s); for (const s of rec.loose) if (!this.loose(s)) miss.push(s); return miss; }
}
