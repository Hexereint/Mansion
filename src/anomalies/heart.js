// The heart of whoever is looking. It races when the Coward sees one of them, beats low and soft in the Stranger, and the Rationalist
// never hears his. As long as the thing is in sight it stays; afterwards it slows down and dies away.
// Only what makes the Coward scream does it: whatever hopes to go unnoticed must not be given away by it.
import { clamp, lerp } from '../core/util.js';
export class Heart {
  constructor(A) { this.A = A; this.g = A.g; this.reset(); }
  reset() { this.k = 0; this.hold = 0; this.next = 0; this.tk = 0; this.known = new Set(); this.inView = false; }
  get v() { return this.g.C.heart; } // its values in data/balance.json; the Rationalist has none
  // something was seen (a), or moved by itself where there is nothing left to look at
  start(a) { const v = this.v; if (!v) return; if (a) this.known.add(a); if (this.k < .02) this.next = v.after; this.hold = Math.max(this.hold, v.hold); }
  looking() { const K = this.A.kit; for (const a of this.A.all) { if (!this.known.has(a) && !a.s.told) continue; const q = a.sight(); if (q && (q === true || K.sees(q, .05, .07))) return true; } return false; }
  update(dt) {
    const v = this.v, g = this.g; if (!v) { this.k = 0; return; } if ((this.tk -= dt) <= 0) { this.tk = .2; this.inView = this.A.dying ? true : this.looking(); } this.hold -= dt;
    if (this.inView || this.hold > 0) this.k = Math.min(1, this.k + dt / .8); else this.k = Math.max(0, this.k - dt / v.fade); if (this.k <= 0) { this.next = 0; return; }
    if ((this.next -= dt) > 0) return; this.next = 60 / lerp(v.calm, v.rate, clamp(this.k)); g.audio.heart(v.loud * this.k ** 1.3, v.dull); this.beats = (this.beats || 0) + 1;
  }
}
