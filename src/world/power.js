// The electricity. A large lever in the electrical room on the half floor turns it on, and there is not much of it: some stretches of
// some corridors and three rooms in ten, dim, and now and then it fails for a moment. Which ones is settled by the seed of the game,
// so that it stays the same however often a switch is tried. Where an anomaly has its place it stays dark (data/balance.json, power).
// Every ride of the lift trips the six light breakers beside the board, one for each floor: then all of it is out until they are set again.
import * as THREE from 'three';
import { Geo } from '../gfx/geo.js';
import { MAT } from '../gfx/material.js';
import { clamp, damp, hash, noise } from '../core/util.js';
import { LV, LOUNGE, sid, KIT } from './plan.js';
import { switchId } from './switches.js';
import { keyFlat, keyId } from './keys.js';
import { lower } from './supply.js';
export const ROOM = '1.5:Electrical room';
const odds = (seed, id) => hash(seed + '/light/' + id + '#') / 4294967296;
export class Power {
  constructor(H) { this.H = H; this.g = H.g; this.v = H.g.bal.power; this.key = H.g.bal.pickups.extra.find(q => q.opens === ROOM); this.k = 0; }
  get on() { return !!this.g.S?.flags?.power; } // the lever is down
  get tripped() { return !!this.g.S?.flags?.tripped; } // the light breakers are out: the lift does that
  get live() { return this.on && !this.tripped; }
  never(id) { return this.v.never.includes(id); }
  // may the lights of this room come on in this game? Nobody can tell before the lever has been pulled, and then it no longer changes
  works(s) { const id = switchId(s); return s.key === ROOM || !s.stair && !this.never(id) && odds(this.g.S.seed, id) < this.v.room; }
  // the corridors are lit in stretches, lamp by lamp
  stretch(l) { const s = l.home; if (this.never(switchId(s)) || this.v.dark.some(([id, x, z]) => id === switchId(s) && Math.hypot(l.x - x, l.z - z) < this.v.keep) || s.f === 2 && l.x > LOUNGE.x0 - 1 && l.x < LOUNGE.x1 + 1 && l.z > LOUNGE.z0 - 1 && l.z < LOUNGE.z1 + 1) return false; return odds(this.g.S.seed, `${s.id}:${l.x.toFixed(1)},${l.z.toFixed(1)}`) < this.v.hall; }
  // a room waits for its switch; the corridors and the electrical room come on by themselves, and there the switch turns them off
  lit(l) { const s = l.home; if (!this.live || l.moon || l.candle || !l.full) return false; if (l.tv) return l === this.tv?.l; const up = !!this.g.S.lights?.[switchId(s)]; return s.hall ? !up && this.stretch(l) : s.key === ROOM ? !up : up && this.works(s); }
  apply(s) { const H = this.H; for (const l of s.lamps) { if (l.moon || l.candle) continue; const on = !H.allOn && this.lit(l); l.weak = on && !l.tv ? this.v.level : 0; H.wake(l, on || H.allOn && !l.broken); if (!on && !H.allOn && l.manual) { l.power = l.full; l.on = true; } } if (this.tv && s === this.tv.s) this.tv.m.visible = this.live; this.g.lamps.tick = 0; this.g.lamps.dirty(); }
  all() { for (const s of this.H.sp.values()) this.apply(s); for (const p of this.parts?.pilots ?? []) p.emissiveIntensity = this.on && (p.red ? this.tripped : this.live) ? 1.1 : 0; }
  reset() { this.k = this.on ? 1 : 0; this.j = this.tripped ? 1 : 0; this.pose(); this.all(); if (this.key3 || this.H.S(sid(0, KIT))?.built) this.place(); }
  pull() {
    const g = this.g, S = g.S, H = this.H; if (this.busy) return; this.busy = 1; const v = !this.on, p = this.parts.at; this.want = v ? 1 : 0; g.audio.play('drawerOpen', p, 1);
    g.after(.38, () => { this.busy = 0; if (v) S.flags.power = 1; else delete S.flags.power; this.all(); g.audio.play('thud', p, .9); g.audio.play('relay', p, 1); g.shake(.06); if (v) { for (const t of [.12, .3, .42, .75]) g.after(t, () => g.audio.play('relay', p, .7)); if (!S.flags['save:power']) { S.flags['save:power'] = 1; g.after(.6, () => { if (g.mode === 'foot') g.save(); }); } } H.stale = 1; });
  }
  // The lift is setting off, and that is more than the light breakers bear: they fall, and every lamp in the house goes out. The lever and
  // the switches stay as they are, so that whoever sets the breakers again has the same rooms lit as before. p: where it is heard from
  trip(p) {
    const g = this.g, S = g.S, H = this.H; let lit = this.live; for (const s of H.sp.values()) for (const l of s.lamps) if (l.manual) { l.manual = false; lit = true; } if (!lit) return false;
    if (this.on) S.flags.tripped = 1; this.all(); H.stale = 1; g.audio.play('relay', p, 1); g.audio.play('thud', p, .8); for (const t of [.1, .22]) g.after(t, () => g.audio.play('relay', p, .6)); this.trips = (this.trips || 0) + 1; return true;
  }
  // all six are pushed up again, one after the other
  mend() {
    const g = this.g, p = this.parts.brk.at; if (this.mending || !this.tripped) return; this.mending = 1; for (let i = 0; i < 6; i++) g.after(.08 + i * .09, () => g.audio.play('relay', p, .8));
    g.after(.62, () => { this.mending = 0; delete g.S.flags.tripped; this.all(); g.audio.play('thud', p, .6); this.H.stale = 1; });
  }
  pose() {
    const P = this.parts; if (!P) return; P.lever.rotation.x = .42 + 2.05 * this.k; P.lever.updateMatrixWorld(true); const n = 6; P.brk.levers.forEach((m, i) => { const k = clamp(this.j * (n + 1) / 2 - (n - 1 - i) * .5); m.rotation.x = -.62 + 1.24 * k; m.updateMatrixWorld(true); }); P.brk.flags.forEach(m => { m.visible = this.j > .5; });
  }
  update(dt) {
    const P = this.parts; if (!P) return; const w = this.busy ? this.want : this.on ? 1 : 0; if (this.k !== w) { this.k = damp(this.k, w, 9, dt); if (Math.abs(this.k - w) < .004) this.k = w; this.pose(); } const j = this.tripped && !this.mending ? 1 : 0; this.j ??= j; if (this.j !== j) { this.j = clamp(this.j + Math.sign(j - this.j) * dt * (j ? 6 : 1.75)); this.pose(); }
    if (!this.H.vis.has(P.s.id)) return; const t = this.g.time; P.needles.forEach((n, i) => { const to = this.live ? [.35, -.1, .15][i] + (noise(t * 1.7, i * 7) - .5) * .22 : -.95; n.k = damp(n.k ?? -.95, to, 5, dt); n.rotation.z = -n.k; n.updateMatrixWorld(true); });
  }
  // the key: in plain sight on one of the work tables in the Central kitchen, a different one each game
  place() {
    const H = this.H, s = H.S(sid(0, KIT)), L = s.tops, S = this.g.S, q = L[Math.floor(odds(S.seed, 'key') * L.length)], n = this.key.name; if (this.key3) { this.key3.removeFromParent(); this.key3.geometry?.dispose(); H.T.splice(H.T.indexOf(this.T), 1); }
    const b = new Geo(s.id); b.push(q[0], q[1], q[2], q[3]); keyFlat(b, n); b.pop(); const m = this.key3 = b.mesh(MAT.std); m.updateMatrixWorld(); s.g.add(m); const ok = () => !S0().taken[keyId(n)], S0 = () => this.g.S; m.visible = ok(); (s.picks ??= []).splice(0, s.picks.length, ...s.picks.filter(p => !p.power), { m, ok, power: 1 });
    H.T.push(this.T = { sp: [s.id], p: new THREE.Vector3(q[0], q[1] + .02, q[2]), r: 2, a: .8, power: 1, on: ok, label: 'Take the ' + lower(n), act: () => { H.takeKey(n); m.visible = false; } });
  }
  built(s) { if (s.id === sid(0, KIT)) this.place(); this.apply(s); }
}
