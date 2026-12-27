// 8. The Mannequin. It stands beside a sewing machine and never moves while it is looked at. Every time the player looks away it
// has changed: how it stands, and where. In the end it stands right beside the door, with its arms out. From its first move on, coming
// close to it without keeping it in sight is deadly. Wherever it stands, there is a way past it: whoever watches it gets out.
import { Anomaly } from './anomaly.js';
import { v3 } from './kit.js';
import { find, inHouse } from './spots.js';
import { clamp, smooth } from '../core/util.js';
const STEP = .1, BODY = .16, ROOM = .3; // ROOM: half as wide as the way that is left past it, a little more than the player
const POSES = ['sew', 'listen', 'hip', 'offer', 'block'];
export class Mannequin extends Anomaly {
  id = 'mannequin'; n = 8; name = 'The Mannequin'; where = 'Sewing room, floor 2'; figures = ['mannequin'];
  constructor(A) { super(A); this.r = this.room('Sewing room', 2); this.reset(); }
  reset() { this.st = 'still'; this.i = 0; this.seen = false; this.out = 0; this.t = 0; if (this.way) this.stand(0); }
  // the places it takes one after the other: beside the machine, three on the way, and in front of the door
  plan() {
    const r = this.r, y = r.y, K = this.kit, d = this.door(r.id)[0], ok = (x, z, q = .3) => x > r.x0 + .2 && x < r.x1 - .2 && z > r.z0 + .2 && z < r.z1 - .2 && K.free(x, z, y, q), G = this.ground(d); let a = null;
    for (const s of find('sewing', r.id).sort((p, q) => Math.hypot(q.x - d.x, q.z - d.z) - Math.hypot(p.x - d.x, p.z - d.z))) for (const [x, z] of [[.86, .4], [-.86, .4], [.95, .7], [-.95, .7], [1.05, .95], [-1.05, .95]]) { const p = inHouse(s, x, 0, z); if (!a && ok(p.x, p.z, .24) && this.past(G, p)) a = { x: p.x, z: p.z, yaw: Math.atan2(s.x + Math.sin(s.ry) * .3 - p.x, s.z + Math.cos(s.ry) * .3 - p.z) }; }
    if (!a) return null; const L = []; for (let u = .30; u <= 1.0; u += .08) for (let v = .4; v <= 1.5; v += .08) for (const s of [-1, 1]) L.push({ x: d.x + u, z: d.z + s * v, q: Math.hypot(u - .5, v) }); const b = L.sort((p, q) => p.q - q.q).find(q => ok(q.x, q.z, .22) && this.swings(d, q) && this.past(G, q)); if (!b) return null;
    this.way = [a]; for (const k of [.3, .55, .78]) { let best = null; const cx = a.x + (b.x - a.x) * k, cz = a.z + (b.z - a.z) * k; for (let x = r.x0 + .5; x < r.x1 - .4; x += .2) for (let z = r.z0 + .5; z < r.z1 - .4; z += .2) { const q = Math.hypot(x - cx, z - cz); if (q < 1.6 && (!best || q < best.q) && ok(x, z, .34) && this.past(G, { x, z })) best = { x, z, q }; } if (best) this.way.push(best); } this.way.push({ x: b.x, z: b.z, yaw: Math.PI / 2 }); return this.way;
  }
  // ---- there is always a way past it. The floor of the room in small squares: where somebody can stand, without the mannequin and with the
  // door wide open. from: the square before the door, to which everything has to lead
  ground(d) {
    const r = this.r, H = this.H, nx = Math.round((r.x1 - r.x0) / STEP), nz = Math.round((r.z1 - r.z0) / STEP), on = this.box?.off(), ok = new Uint8Array(nx * nz), X = i => r.x0 + (i + .5) * STEP, Z = j => r.z0 + (j + .5) * STEP; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = X(i), z = Z(j); if (this.kit.free(x, z, r.y, ROOM - .02) && !H.loose.blocks(x, z, r.y) && H.leafGap(d, 1, x, z) > ROOM - .02) ok[j * nx + i] = 1; } if (on) this.box.set(this.w.x, this.w.z, BODY);
    let from = -1, m = .5; for (let k = 0; k < nx * nz; k++) if (ok[k]) { const q = Math.hypot(X(k % nx) - d.x - .4, Z(k / nx | 0) - d.z); if (q < m) { m = q; from = k; } } const G = { nx, nz, ok, X, Z, from }; G.all = this.reach(G, null); return G;
  }
  reach(G, w) { const { nx, nz, ok, X, Z } = G, on = new Uint8Array(nx * nz), far = k => !w || Math.hypot(Math.max(0, Math.abs(X(k % nx) - w.x) - BODY), Math.max(0, Math.abs(Z(k / nx | 0) - w.z) - BODY)) > ROOM - .02; if (G.from < 0 || !far(G.from)) return on; const Q = [G.from]; on[G.from] = 1; for (const k of Q) { const i = k % nx, j = k / nx | 0; for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) { const q = b * nx + a; if (a < 0 || b < 0 || a >= nx || b >= nz || on[q] || !ok[q] || !far(q)) continue; on[q] = 1; Q.push(q); } } return on; }
  // with it standing at w, can one still get to the door from everywhere, but for where it stands itself?
  past(G, w) { const on = this.reach(G, w); if (G.from < 0 || !on[G.from]) return false; for (let k = 0; k < on.length; k++) if (G.all[k] && !on[k] && Math.hypot(G.X(k % G.nx) - w.x, G.Z(k / G.nx | 0) - w.z) > BODY * 1.42 + ROOM + STEP) return false; return true; }
  // it is not in the way of the door itself
  swings(d, w) { for (let k = 0; k <= 1; k += .1) if (this.H.leafGap(d, k, w.x, w.z) < .30) return false; return true; }
  stand(i) { this.i = i; const w = this.way[i], last = i === this.way.length - 1, p = this.p, yaw = i ? Math.atan2(p.x - w.x, p.z - w.z) : w.yaw; this.w = w; this.name_ = last ? 'block' : POSES[i % 4]; this.box?.set(w.x, w.z, BODY); if (this.fig) { this.fig.pose(this.name_).put(w.x, this.r.y, w.z, last ? clampTo(yaw, w.yaw, .5) : yaw, this.r.id); if (i) { const y = this.fig.yaw; let q = yaw - y; q = Math.atan2(Math.sin(q), Math.cos(q)); this.fig.bend('head', 0, clamp(q, -.6, .6), i % 2 ? .12 : -.1); } } this.seen = false; this.out = 0; }
  get atDoor() { return this.way && this.i === this.way.length - 1; }
  update(dt, P) {
    const H = this.H, r = this.r, on = H.vis.has(r.id) && this.built(r.id); if (!on) { this.fig?.show(false); if (this.way && this.i && !this.near(r, 14)) this.reset(); return; }
    if (!this.way) { if (!this.plan()) { this.way = null; return; } this.box = this.kit.solid(r.x0, r.z0, r.x1, r.z1, r.y, 1.7); } if (!this.fig) { if (!(this.fig = this.kit.spawn('mannequin'))) return; this.stand(this.i); } this.fig.show(); if (this.st === 'strike') { this.t += dt; if (!this.A.dying && this.t > 1.5) this.reset(); return; }
    const v = this.v, w = this.w, d = Math.hypot(P.p.x - w.x, P.p.z - w.z), body = this.kit.body({ x: w.x, y: r.y, z: w.z }, 1.7), look = this.kit.watched(body), inside = P.space === r.id; if (look) { if (this.atDoor && !this.s.told && this.kit.sees(body)) this.A.saw(this); this.seen = true; this.out = 0; return; } this.out += dt;
    if (this.i && d < v.strike && this.out > v.blink && this.kit.clear(this.kit.eye, body[2], .3)) return this.strike(); // too close, and not looking
    if (!inside || !this.seen || this.out < v.pause || d < v.strike) return; // it moves only after it has been seen where it is
    if (this.atDoor) { if (this.out < v.tires || d < v.leave) return; for (const i of [1, 2, 0, 3]) { this.move(i); if (!this.atDoor) return; } return; } this.move(this.i + 1);
  }
  // nobody may be standing where it goes
  move(i) { const w = this.way[i]; if (Math.hypot(this.p.x - w.x, this.p.z - w.z) < this.v.strike + .5) { if (i < this.way.length - 1 && i > this.i) return this.move(i + 1); return; } if (this.kit.framed(v3(w.x, this.r.y + 1, w.z), .9) && this.kit.lit(v3(w.x, this.r.y + 1, w.z)) > .004) return; if (i && !this.past(this.ground(this.door(this.r.id)[0]), w)) { if (i < this.way.length - 1 && i > this.i) return this.move(i + 1); return; } /* something has been pushed about since */ this.stand(i); this.kit.play('joint', v3(w.x, this.r.y + 1.2, w.z), .4, { ref: 1.4 }); this.kit.play('scrape', v3(w.x, this.r.y + .1, w.z), .35, { ref: 1.4 }); }
  strike() { this.st = 'strike'; this.t = 0; const f = this.fig, p = this.p; this.from = { x: this.w.x, z: this.w.z }; this.kit.play('joint', f.p, .9, { ref: 2 }); this.g.after(.18, () => this.kit.play('swipe', f.p, 1.1, { ref: 2 })); this.g.shake(.3); if (!this.A.kill(this.id, { time: this.v.killTime, look: 9, p: () => this.fig.at('head', this._h ??= v3()) })) this.t = 0; }
  dying(dt, k) { // it is upon whoever looked away
    const f = this.fig, p = this.p, w = this.from, dx = w.x - p.x, dz = w.z - p.z, l = Math.hypot(dx, dz) || 1, q = smooth(0, .4, k), R = l + (this.v.reach - l) * q, tilt = Math.sin(this.g.time * 39) * .03; f.toward('attack', 11, dt); f.put(p.x + dx / l * R, this.r.y, p.z + dz / l * R, Math.atan2(-dx, -dz)); f.swing('head', .1, tilt, .32 * q); f.show().shadow(k < .25);
  }
  sight() { return this.w && this.fig && this.H.vis.has(this.r.id) && this.kit.body({ x: this.w.x, y: this.r.y, z: this.w.z }, 1.7); }
  trigger() { const H = this.H, r = this.r; H.furnish(H.S(r.id)); this.way = null; if (!this.plan()) return false; this.box ??= this.kit.solid(r.x0, r.z0, r.x1, r.z1, r.y, 1.7); this.fig ??= this.kit.spawn('mannequin'); this.fig?.shadow(true); this.stand(0); const a = this.way[0]; let b = null; for (let x = r.x0 + 1.2; x < r.x1 - .5; x += .3) for (let z = r.z0 + .5; z < r.z1 - .4; z += .3) { const d = Math.hypot(x - a.x, z - a.z); if (d > 2.6 && d < 4.5 && this.kit.free(x, z, r.y, .34) && this.kit.clear(v3(x, r.y + 1.6, z), v3(a.x, r.y + 1.1, a.z), .3)) { const s = Math.abs(d - 3.2) + (x > a.x ? .4 : 0); if (!b || s < b.s) b = { x, z, s }; } } if (!b) return false; return this.go(b.x, b.z, 2, Math.atan2(b.x - a.x, b.z - a.z), -.12); }
}
const clampTo = (a, m, w) => { const q = Math.atan2(Math.sin(a - m), Math.cos(a - m)); return m + clamp(q, -w, w); };
