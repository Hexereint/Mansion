// What others left behind: scraps by the same frightened hand, and a page out of an old diary (data/notes.json). They lie in the same
// places in every game, three of them stuck in the grilles their writer locked. Whoever takes one keeps it, whatever happens to them
// after that, and can read it again out of the inventory. Reading stops nothing: the paper is held up before the player, the house goes
// on behind it, and it is put away at a key, a click or a few steps, or as soon as something happens to them.
import * as THREE from 'three';
import data from '../../data/notes.json';
import { Geo } from '../gfx/geo.js';
import { MAT } from '../gfx/material.js';
import { LV } from './plan.js';
export const NOTES = data.notes;
export class Notes {
  constructor(H) { this.H = H; this.g = H.g; this.done = new Set(); this.open = null; const e = this.el = document.createElement('div'); e.className = 'paper'; e.innerHTML = '<img alt=""><small></small>'; this.g.ui.root.appendChild(e); [this.img, this.foot] = e.children; const p = this.wall = document.createElement('div'); p.className = 'paper bolted'; p.innerHTML = '<div><img alt=""><i></i></div>'; this.g.ui.root.appendChild(p); }
  built(s) { for (const n of NOTES) if (n.in && !this.done.has(n) && (s.hall ? 'hall' : s.name) === n.in.slice(2) && s.f === +n.in[0]) this.place(n, s); }
  place(n, s) {
    this.done.add(n); const [x, h, z] = n.at, y = LV[s.f] + h, b = new Geo(s.id); b.push(x, y, z, n.ry); this.sheet(b, n); b.pop(); const m = b.mesh(MAT.dbl); m.updateMatrixWorld(); s.g.add(m); this.entry(n, m, s.id, new THREE.Vector3(x, y + .02, z));
  }
  // stuck between the bars of a grille beside its lock, with the words towards those who are locked out. It moves when the grille does
  gate(e, s, id) {
    const n = NOTES.find(n => n.gate === e.id); if (!n) return; this.done.add(n); const b = new Geo(id), out = -s.dir, [w, d] = n.size; b.push(out * .030, 1.36, -e.d * .07, out * Math.PI / 2, Math.PI / 2, 0); this.sheet(b, n); b.pop(); b.mat('steel', 0x8a8880); for (const [y, k] of [[1.36 + d * .36, .004], [1.36 - d * .30, -.003]]) b.path([[-out * .020, y, -.012], [out * .024, y + k, -.013], [out * .034, y, -.002], [out * .034, y - k, .012 - e.d * .02]], .0011, 5);
    const m = b.mesh(MAT.dbl, { dynamic: true }); e.lock.add(m); this.entry(n, m, id, e.note = new THREE.Vector3(e.p.x + out * .035, LV[e.f] + 1.36, e.p.z), 1.9);
  }
  entry(n, m, sp, p, r = 2.1) { n.mesh = m; this.H.T.push({ sp: [sp], p, r, a: .8, note: n.id, on: () => !this.has(n.id), label: n.label, act: () => this.take(n) }); this.show(n); }
  has(id) { return !!this.g.S?.notes?.includes(id); }
  show(n) { if (n.mesh) n.mesh.visible = !this.has(n.id); }
  reset() { this.close(true); for (const n of NOTES) this.show(n); }
  // kept from now on: also in the save there is, so that neither a death nor a reload puts it back
  take(n) { const g = this.g; (g.S.notes ??= []).push(n.id); g.keepNotes(); this.show(n); g.lamps.dirty(); this.read(n); }
  sheet(b, n) {
    const [w, d] = n.size, rise = (u, v) => .0006 + .010 * Math.pow(Math.max(0, u - .55), 2) + .012 * Math.pow(Math.max(0, .4 - v), 2); b.mat('nt_' + n.id); /* it doesn't lie quite flat: two corners stand up a little */
    const N = 6, P = n.out, ids = []; for (let r = 0; r <= N; r++) ids.push(P.map(([u, v]) => { const a = .5 + (u - .5) * r / N, c = .5 + (v - .5) * r / N; return b.v((a - .5) * w, rise(a, c), (c - .5) * d, 0, 1, 0, a, c); })); for (let r = 0; r < N; r++) for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length; b.tri(ids[r + 1][j], ids[r + 1][i], ids[r][i]); if (r) b.tri(ids[r + 1][j], ids[r][i], ids[r][j]); }
  }
  // the last one that was found, held up again. For those who have no phone it is what Q does
  again() { const S = this.g.S, id = S.lastNote ?? Object.keys(S.read || {}).at(-1), n = NOTES.find(n => n.id === id); if (n) this.read(n); return !!n; }
  read(n) { const g = this.g; if (this.open === n) return; const first = !Object.keys(g.S.read ??= {}).length; this.open = n; g.S.read[n.id] = 1; g.S.lastNote = n.id; this.img.src = `t/nt_${n.id}_c.webp`; this.img.alt = n.text; this.img.style.clipPath = `polygon(${n.out.map(([u, v]) => `${(u * 100).toFixed(1)}% ${(v * 100).toFixed(1)}%`).join()})`; this.foot.textContent = first ? 'E: put it away' : ''; this.el.classList.add('on'); this.at = g.player.p.clone(); g.audio.play('pick', null, .35); }
  // what hangs on a wall is only looked at from closer by: it goes into no inventory and no save
  look(p) { if (this.open === p) return; this.close(true); this.open = p; const [i, o] = this.wall.firstChild.children; i.src = `t/pl_${p.f}_c.webp`; i.alt = `Floor plan, floor ${p.f + 1}`; for (const [k, v] of [['left', p.at[0]], ['top', p.at[1]]]) o.style[k] = `calc(14px + (100% - 28px) * ${v + .5})`; this.wall.classList.add('on'); this.at = this.g.player.p.clone(); }
  close(quiet) { if (!this.open) return; const wall = this.open.stair; this.open = null; this.el.classList.remove('on'); this.wall.classList.remove('on'); if (wall) return; if (!quiet) this.g.audio.play('pick', null, .2); }
  // before the player's own keys are looked at. The key that puts it down does nothing else
  update(I) {
    if (!this.open) return; const g = this.g; if (g.mode !== 'foot' || g.anomalies.dying || g.climb || !g.house.active) return this.close(true);
    for (const k of ['KeyE', 'Mouse0', 'Enter', 'Space', 'KeyG', 'KeyQ', 'Tab']) if (I.pressed(k)) { this.close(); I.hit.delete(k); return; }
    if (g.player.p.distanceTo(this.at) > .6 || g.player.running) this.close();
  }
}
