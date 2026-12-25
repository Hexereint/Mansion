// What others left behind: three scraps by the same frightened hand, and a page out of an old diary (data/notes.json). They lie in the
// same places in every game and stay there, so that they can be read again. Reading stops nothing: the paper is held up before the
// player, the house goes on behind it, and it is put down at a key, a click or a few steps, or as soon as something happens to them.
import * as THREE from 'three';
import data from '../../data/notes.json';
import { Geo } from '../gfx/geo.js';
import { MAT } from '../gfx/material.js';
import { LV } from './plan.js';
export const NOTES = data.notes;
export class Notes {
  constructor(H) { this.H = H; this.g = H.g; this.done = new Set(); this.open = null; const e = this.el = document.createElement('div'); e.className = 'paper'; e.innerHTML = '<img alt=""><small></small>'; this.g.ui.root.appendChild(e); [this.img, this.foot] = e.children; }
  built(s) { for (const n of NOTES) if (!this.done.has(n) && (s.hall ? 'hall' : s.name) === n.in.slice(2) && s.f === +n.in[0]) this.place(n, s); }
  place(n, s) {
    this.done.add(n); const [x, h, z] = n.at, y = LV[s.f] + h, [w, d] = n.size, b = new Geo(s.id), rise = (u, v) => .0006 + .010 * Math.pow(Math.max(0, u - .55), 2) + .012 * Math.pow(Math.max(0, .4 - v), 2); b.push(x, y, z, n.ry); b.mat('nt_' + n.id); /* it doesn't lie quite flat: two corners stand up a little */
    const N = 6, P = n.out, ids = []; for (let r = 0; r <= N; r++) ids.push(P.map(([u, v]) => { const a = .5 + (u - .5) * r / N, c = .5 + (v - .5) * r / N; return b.v((a - .5) * w, rise(a, c), (c - .5) * d, 0, 1, 0, a, c); })); for (let r = 0; r < N; r++) for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length; b.tri(ids[r + 1][j], ids[r + 1][i], ids[r][i]); if (r) b.tri(ids[r + 1][j], ids[r][i], ids[r][j]); } b.pop();
    const m = b.mesh(MAT.dbl); m.updateMatrixWorld(); s.g.add(m); n.mesh = m; this.H.T.push({ sp: [s.id], p: new THREE.Vector3(x, y + .02, z), r: 2.1, a: .8, note: n.id, label: n.label, act: () => this.read(n) });
  }
  // the last one that was found, held up again. For those who have no phone it is what Q does
  again() { const S = this.g.S, id = S.lastNote ?? Object.keys(S.read || {}).at(-1), n = NOTES.find(n => n.id === id); if (n) this.read(n); return !!n; }
  read(n) { const g = this.g; if (this.open === n) return; const first = !Object.keys(g.S.read ??= {}).length; this.open = n; g.S.read[n.id] = 1; g.S.lastNote = n.id; this.img.src = `t/nt_${n.id}_c.webp`; this.img.alt = n.text; this.img.style.clipPath = `polygon(${n.out.map(([u, v]) => `${(u * 100).toFixed(1)}% ${(v * 100).toFixed(1)}%`).join()})`; this.foot.textContent = first ? 'E: put it back' + (g.C.phone ? '' : ' · Q: read it again later') : ''; this.el.classList.add('on'); this.at = g.player.p.clone(); g.audio.play('pick', null, .35); }
  close(quiet) { if (!this.open) return; this.open = null; this.el.classList.remove('on'); if (!quiet) this.g.audio.play('pick', null, .2); }
  // before the player's own keys are looked at. The key that puts it down does nothing else
  update(I) {
    if (!this.open) return; const g = this.g; if (g.mode !== 'foot' || g.anomalies.dying || g.climb || !g.house.active) return this.close(true);
    for (const k of ['KeyE', 'Mouse0', 'Enter', 'Space', 'KeyG', 'KeyQ', 'Tab']) if (I.pressed(k)) { this.close(); I.hit.delete(k); return; }
    if (g.player.p.distanceTo(this.at) > .6 || g.player.running) this.close();
  }
}
