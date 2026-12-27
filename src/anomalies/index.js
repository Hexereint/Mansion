// The anomalies of the mansion. Each lives in a file of its own; this is what the rest of the game talks to:
//   game.anomalies.list            [{id, n, name, where}] in the order of the roster
//   game.anomalies.trigger(id)     take the player to a good spot and start that one from its beginning. true if it could
//   game.anomalies.kill(id, from)  the player dies and wakes at the last save. Does nothing while game.debug?.safe is set
import * as THREE from 'three';
import { Heart } from './heart.js';
import { Kit } from './kit.js';
import balance from '../../data/balance.json';
import { G } from '../gfx/light.js';
import { LV } from '../world/plan.js';
import { clamp, damp } from '../core/util.js';
import { Sleeper } from './sleeper.js';
import { RedGirl } from './redgirl.js';
import { Footsteps } from './footsteps.js';
import { Peripheral } from './peripheral.js';
import { Rocking } from './rocking.js';
import { Faces } from './faces.js';
import { Mannequin } from './mannequin.js';
import { Dinner } from './dinner.js';
import { Bath } from './bath.js';
import { Telephone } from './telephone.js';
import { NextDoor } from './nextdoor.js';
import { Frame } from './frame.js';
import { Behind } from './behind.js';
import { Oil } from './oil.js';
import { Potter } from './potter.js';
import { Silhouette } from './silhouette.js';
import { RudeDoor } from './rudedoor.js';
import { Maid, Utensils } from './maid.js';
import { DejaVu } from './dejavu.js';
import { HandOutside } from './outside.js';
import { MeadowDream } from './meadow.js';
import { Presence } from './presence.js';
const ALL = [Sleeper, RedGirl, Footsteps, Peripheral, Rocking, Faces, Mannequin, Dinner, Bath, Telephone, NextDoor, Frame, Behind, Oil, Potter, Silhouette, RudeDoor, Maid, Utensils, DejaVu, HandOutside, Presence, MeadowDream];
const V = new THREE.Vector3();
export class Anomalies {
  constructor(g) { this.g = g; this.kit = new Kit(g); this.all = ALL.map(C => new C(this)); this.by = Object.fromEntries(this.all.map(a => [a.id, a])); this.list = this.all.map(({ id, n, name, where }) => ({ id, n, name, where })); this.figures = [...new Set(this.all.flatMap(a => a.figures || []))]; this.last = -999; this.err = {}; this.heart = new Heart(this); }
  LV = LV; get v() { return balance.anomalies; }
  // a new game, or waking at the last save: nothing in the house remembers
  reset() { this.dying = null; this.busy = null; this.kit.hush(); this.heart.reset(); this.last = this.g.time; for (const a of this.all) a.reset(); }
  // things that come and go take turns, with a while between them
  turn(a) { if (this.busy && this.busy !== a || this.g.time - this.last < this.v.between) return false; this.busy = a; return true; }
  over(a) { if (this.busy === a) { this.busy = null; this.last = this.g.time; } }
  // what the player has to say about it. The Coward screams at whatever he sees, once for each of them; the Rationalist has an
  // explanation, and gives each of his only once. n: what he says
  saw(a, n) { const g = this.g, s = a.s; if (n) g.say(n, { once: true }); this.heart.start(a); if (s.told) return; if (g.say('seen:anomaly', { gap: this.v.scream })) s.told = 1; }
  // something moved by itself
  moved(n, a) { this.heart.start(a); if (n) this.g.say(n, { once: true }); this.g.say('seen:poltergeist', { gap: this.v.scream }); }
  update(dt) {
    const g = this.g, H = g.house, P = g.player; if (g.mode !== 'foot' || !H?.active || g.paused) return; if (this.dying) { this.heart.update(dt); return this.die(dt); }
    if (P.space && !this.asked) { this.asked = 1; this.kit.sounds(); this.kit.all(this.figures); for (const a of this.all) a.load?.(); }
    if (H.meadow.holds(P.p.x, P.p.z, P.p.y)) return; this.kit.look(); this.still = P.speed < .15 ? (this.still || 0) + dt : 0;
    for (const a of this.all) try { a.update(dt, P); } catch (e) { if (!this.err[a.id]) { this.err[a.id] = 1; console.error(`anomaly ${a.id}: ${e.stack || e.message}`); } }
    this.heart.update(dt);
  }
  // again: from the debug menu, where a first meeting plays as such
  trigger(id, again) { const a = this.by[id], g = this.g; if (!a || !g.house?.active || g.mode !== 'foot') return false; this.dying = null; if (this.busy && this.busy !== a) { this.busy.reset(); this.busy = null; } this.last = -999; a.s.told = 0; a.reset(true); return !!(again && a.again ? a.again() : a.trigger()); }
  go(x, z, f, yaw = 0, pitch = 0) { const g = this.g, P = g.player; P.put(x, z, LV[f], yaw); P.pitch = pitch; P.space = g.house.idAt(x, z, LV[f] + .1); g.house.enter(P, -1); g.house.stale = 1; P.camera(0); return true; }
  // from: {p: () => Vector3 the eyes are pulled to, time, down: how far they sink, end: sound, look: how fast they turn}
  kill(id, from = {}) { const g = this.g; if (g.debug?.safe || this.dying || g.mode !== 'foot') return false; this.dying = { id, t: 0, time: 1.2, look: 9, down: 0, ...from, at: g.player.p.clone(), y: 0 }; this.deaths = (this.deaths || 0) + 1; g.bag.show(false); return true; }
  // the torch in the player's hand turns to what has them
  shine(p, dt) { const t = this.g.gear; if (!(t.k > .05) || !t.M || t.M.half > 90) return; V.copy(p).sub(t.pos).normalize(); t.dir.lerp(V, 1 - Math.exp(-14 * dt)).normalize(); G.uTD.value.copy(t.dir); const d = t.pos.distanceTo(p), near = q => t.M.near + Math.min(1, q / 6) * (1 - t.M.near); G.uTC.value.multiplyScalar(near(d) / near(t.reachD ?? 6) * clamp(d / 1.6, .28, 1)); /* so close, it would only dazzle */ this.g.pipe.aim(t.pos, t.dir, t.M.half, 0, t.M.reach); }
  die(dt) {
    const D = this.dying, g = this.g, P = g.player; D.t += dt; const k = clamp(D.t / D.time); P.p.copy(D.at); P.vel.set(0, 0, 0); P.speed = 0; this.kit.look(); const a = this.by[D.id]; a.dying?.(dt, k, D);
    if (D.p) { V.copy(D.p()).sub(g.camera.position); const yaw = Math.atan2(-V.x, -V.z), pit = Math.atan2(V.y, Math.hypot(V.x, V.z)); let q = (yaw - P.yaw) % (Math.PI * 2); if (q > Math.PI) q -= Math.PI * 2; if (q < -Math.PI) q += Math.PI * 2; P.yaw += q * (1 - Math.exp(-D.look * dt)); P.pitch = damp(P.pitch, clamp(pit, -1.4, 1.4), D.look, dt); }
    P.lift = D.down * k * k; P.camera(0); if (D.p) this.shine(D.p(), dt); if (k < 1) return;
    g.mode = 'black'; g.fade = g.fadeT = 1; g.audio.mute([], .3); g.after(this.v.wakeAfter, () => { this.dying = null; g.restore(true); });
  }
}
