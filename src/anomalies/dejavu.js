// The Deja Vu. Whoever has got out over the rail stands on the road, and there is somebody at the car: themselves, doing what they did
// when the car had just died, until they go in among the trees. Nothing it does is real, and it never looks round.
import * as THREE from 'three';
import { Anomaly } from './anomaly.js';
import { Ghost } from '../game/ghost.js';
import { heightAt, roadD, pathAt, PATHLINE, GAP, CLIMB } from '../world/ground.js';
import { clamp, lerp } from '../core/util.js';
const STEP = .2, F = 5, RUN = 1, LOW = 2, TORCH = 4, LANTERN = 8, V = new THREE.Vector3(), wrap = a => { a %= Math.PI * 2; return a > Math.PI ? a - Math.PI * 2 : a < -Math.PI ? a + Math.PI * 2 : a; };
export class DejaVu extends Anomaly {
  id = 'dejavu'; n = 19; name = 'The Deja Vu'; where = 'The road, after the climb over the barrier';
  // ---- what is written down, once in a game: from getting out of the car until the trees, a few times a second.
  // s.r: five whole numbers for each moment: x, z, where the eyes point (two), and what is going on. s.e: [moment, what was done at the car]
  reset() { this.on = null; this.wait = 0; this.ghost?.hide(); if (this.lamp) { this.lamp.on = false; this.lamp.y = -99; } this.g.player && (this.g.player.hold = 0); this.acc = 0; }
  mark(what) { const s = this.s; if (s.r && !s.end) s.e.push([(s.n0 || 0) + s.r.length / F, what]); }
  record(dt, P) {
    const g = this.g, S = g.S, s = this.s, { x, z } = P.p; if (s.end || S.flags.over || P.space) return; if (!s.r) { if (S.carLeft == null || Math.abs(roadD(x, z)) > 5) return; s.r = []; s.e = []; s.n0 = 0; this.acc = STEP; }
    const n = s.r.length, gone = z < 122.3 && Math.abs(x - GAP.x) < 4, jump = n && Math.hypot(x - s.r[n - F] / 100, z - s.r[n - F + 1] / 100) > 5; if (jump) { s.end = 1; return; }
    if ((this.acc += dt) >= STEP || gone) { this.acc = Math.max(0, this.acc - STEP); const yaw = n ? s.r[n - F + 2] / 100 + wrap(P.yaw - s.r[n - F + 2] / 100) : P.yaw; s.r.push(...[x, z, yaw, P.pitch].map(q => Math.round(q * 100)), (P.running ? RUN : 0) | (P.crouch ? LOW : 0) | (g.gear.k > .3 || S.torchOn ? TORCH : 0) | (S.lantern && g.C.lantern ? LANTERN : 0)); const most = Math.ceil(this.v.most / STEP); while (s.r.length / F > most) { s.r.splice(0, F); s.n0++; } if (s.e.length) s.e = s.e.filter(e => e[0] >= s.n0); }
    if (gone) { s.end = 1; g.save(true); }
  }
  // ---- the figure. It is made while its owner is still on the way up to the road
  fetch() { const g = this.g, id = g.S.id; if (this.ghost?.c.id === id) return; if (this.asked === id) return; this.asked = id; this.ghost?.hide(); this.ghost = null; g.body.twin(id).then(c => { if (this.asked === id) this.ghost = new Ghost(g, c); }).catch(e => { this.asked = null; console.warn('No figure for the road: ' + e.message); this.lost = 1; }); }
  // what it is going to do: moments {x, z, yaw, pitch, f} STEP apart, and {t, what}
  plan() {
    const s = this.s, r = s.r || [], g = this.g, c = g.car.group, at = (x, z) => V.set(x, 0, z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, c.rotation.y).add(c.position), M = []; for (let i = 0; i < r.length; i += F) M.push({ x: r[i] / 100, z: r[i + 1] / 100, yaw: r[i + 2] / 100, pitch: r[i + 3] / 100, f: r[i + 4] });
    if (M.length >= 4 && s.end) { const cut = Math.max(0, M.length - Math.round(this.v.play / STEP)); return { kind: 'recorded', M: M.slice(cut), E: s.e.map(([i, what]) => ({ t: (i - s.n0 - cut) * STEP, what })).filter(e => e.t >= 0) }; }
    // no record: it stands at the car for a while, looks at it, and goes
    const T = []; let p = at(-1.75, .1).clone(), yaw = Math.atan2(p.x - c.position.x, p.z - c.position.z), here = { x: p.x, z: p.z }; const f = TORCH; for (let i = 0; i < this.v.stands / STEP; i++) T.push({ ...here, yaw: yaw + (i > 8 ? .5 * Math.sin(i * .22) : 0), pitch: -.12, f }); let y = yaw;
    for (const [lx, lz] of [[-1.75, 1.7], [-.7, 3.4], [1.0, 3.5], [1.9, 1.2], [1.8, -3.2]] /* round the back of the car, where it can be seen from the rail */) { const q = at(lx, lz).clone(); const d = Math.hypot(q.x - here.x, q.z - here.z), n = Math.max(1, Math.round(d / (1.9 * STEP))), a = Math.atan2(here.x - q.x, here.z - q.z), o = { ...here }; for (let i = 1; i <= n; i++) { y += wrap(a - y) * .45; T.push({ x: lerp(o.x, q.x, i / n), z: lerp(o.z, q.z, i / n), yaw: y, pitch: -.1, f }); } here = { x: q.x, z: q.z }; }
    return { kind: 'made up', M: T, E: [] };
  }
  begin() { if (this.on) return; this.g.player.hold = .25; this.fetch(); this.on = { t: 0, all: 0, shown: false, plan: this.plan(), i: 0, d: 0 }; }
  // it stands there already when the head comes up from the climb
  ready() { this.begin(); this.on.held = true; }
  finish() { const g = this.g; this.on = null; this.ghost?.hide(); g.player.hold = 0; this.s.done = 1; this.s.kind = this.kind; if (g.S.flags.over) { g.setObj('car'); g.save(true); } }
  target(what) { const c = this.g.car.group; if (what === 'boot') return new THREE.Vector3(0, .92, 2.3).applyMatrix4(c.matrixWorld); V.set(this.ghost.x, this.ghost.y, this.ghost.z); c.worldToLocal(V); return new THREE.Vector3(V.x < 0 ? -.93 : .93, .92, .35).applyMatrix4(c.matrixWorld); }
  act(what) {
    const g = this.g, A = g.audio, o = this.on, p = this.target(what), v = .5; o.reach = { p, until: o.t + (what === 'boot' ? 1.7 : 1.2), low: what === 'boot' }; if (what === 'try') A.play('starter', p, v); else if (what === 'fail') { o.reach = null; A.play('cough', p, v); } else { A.play('carOpen', p, v); g.after(.9, () => this.on === o && A.play('carDoor', p, v)); } if (what === 'boot') o.glow = o.t + 1.0; // a glow stick of its own, no more real than the rest of it
  }
  // so far off the torch in the player's hand no longer reaches: this is what it would show of the figure if it did
  shine() { const g = this.g, G = this.ghost, on = !!this.on?.shown && !!G, L = this.lamp ??= g.lamps.add({ x: 0, y: -99, z: 0, color: 0xfff2e0, power: 0, range: 6, space: 0, on: false, prio: 14, shadow: false, soft: true }); L.on = on; if (!on) { L.y = -99; return; } const P = g.player.p, x = P.x - G.x, z = P.z - G.z, l = Math.hypot(x, z) || 1; L.x = G.x + x / l * 2.0; L.z = G.z + z / l * 2.0; L.y = G.y + 1.75; L.power = this.v.light * clamp(l / 9); }
  sight() { return !!this.on?.shown; }
  update(dt, P) { this.tick(dt, P); if (this.on || this.lamp?.on) this.shine(); }
  tick(dt, P) {
    const g = this.g, S = g.S; this.record(dt, P); if (!P.space && P.p.x > 22 && P.p.z > 85 && !S.flags.over || S.flags.over && !this.s.done) this.fetch(); if (S.flags.over && !this.s.done && !this.on && !P.space && !g.climb && Math.abs(roadD(P.p.x, P.p.z)) < 5) this.begin();
    const o = this.on; if (!o) return; if (o.held && g.climb) { if (this.ghost && !o.shown) this.show(o); if (o.shown) this.ghost.update(dt, this.want(o, o.plan.M[0])); return; } o.held = false;
    // whatever goes wrong, this is how long it can take. The hold on the feet runs out by itself when nothing renews it
    if ((o.all += dt) > this.v.limit || !this.ghost && (this.lost || o.all > this.v.patience)) { this.lost = 0; return this.finish(); } P.hold = .25; if (!this.ghost) return; if (!o.shown) this.show(o);
    if (o.t > 1.2 && !o.saw) { o.saw = 1; this.A.saw(this); }
    o.t += dt; const M = o.plan.M, len = (M.length - 1) * STEP; for (const e of o.plan.E) if (!e.did && o.t >= e.t) { e.did = 1; this.act(e.what); }
    if (o.t < len) { const u = o.t / STEP, i = Math.floor(u), k = u - i, m = j => M[clamp(i + j, 0, M.length - 1)], [a, b, c, d] = [m(-1), m(0), m(1), m(2)], cr = n => .5 * (2 * b[n] + (c[n] - a[n]) * k + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * k * k + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * k * k * k); return this.ghost.update(dt, this.want(o, { x: cr('x'), z: cr('z'), yaw: lerp(b.yaw, c.yaw, k), pitch: lerp(b.pitch, c.pitch, k), f: k < .5 ? b.f : c.f })); }
    // and on into the trees, down the path, by itself
    const G = this.ghost; if (!o.pos) { const e = M[M.length - 1], b = M[Math.max(0, M.length - 6)]; o.pos = { x: e.x, z: e.z, yaw: e.yaw, pitch: e.pitch, f: e.f & ~LOW }; o.sp = clamp(Math.hypot(e.x - b.x, e.z - b.z) / (5 * STEP), 1.9, 3.6); if (e.f & LOW) o.sp = 1.9; }
    const q = o.pos, w = pathAt(q.x, q.z); let j = 0; while (j < PATHLINE.length - 2 && (PATHLINE[j][1] > q.z - 1.6 || Math.hypot(PATHLINE[j][0] - q.x, PATHLINE[j][1] - q.z) < 1.6)) j++; const tx = PATHLINE[j][0], tz = PATHLINE[j][1], a = Math.atan2(q.x - tx, q.z - tz); q.yaw += wrap(a - q.yaw) * (1 - Math.exp(-5 * dt)); q.pitch += (-.1 - q.pitch) * dt * 3; q.x -= Math.sin(q.yaw) * o.sp * dt; q.z -= Math.cos(q.yaw) * o.sp * dt; o.d += o.sp * dt; G.update(dt, this.want(o, q)); if (o.d > this.v.gone && w.d < 3 || o.d > this.v.gone * 1.6) this.finish();
  }
  show(o) { const M = o.plan.M[0]; o.shown = true; this.kind = o.plan.kind; this.ghost.put(M); this.ghost.landed = (sp, run) => { const g = this.g, G = this.ghost, d = Math.hypot(G.x - g.player.p.x, G.z - g.player.p.z); if (d < 26) g.audio.step(Math.abs(roadD(G.x, G.z)) < 4 ? 'asphalt' : 'dirt', (run ? .8 : .55) / (1 + d * .22)); }; }
  want(o, m) { const R = o.reach && o.t < o.reach.until ? o.reach : null; return { x: m.x, z: m.z, yaw: m.yaw, pitch: m.pitch, run: !!(m.f & RUN), crouch: !!(m.f & LOW), torch: !!(m.f & TORCH), lantern: !!(m.f & LANTERN), reach: R, glow: o.glow && o.t > o.glow && o.t < o.glow + 2.2 }; }
  trigger() { const g = this.g, P = g.player, c = g.car.group.position; if (!g.drive.stopped) g.drive.parked(); this.s.r && (this.s.end = 1); g.S.flags.over = 1; this.s.done = 0; P.put(CLIMB.x, CLIMB.to, heightAt(CLIMB.x, CLIMB.to), Math.atan2(CLIMB.x - c.x, CLIMB.to - c.z)); P.space = 0; g.house.enter(P, -1); g.house.stale = 1; P.camera(0); this.lost = 0; this.begin(); return true; }
}
