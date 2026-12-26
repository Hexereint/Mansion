// The inventory: Tab opens it, the game goes on behind it. Pointing and clicking takes a thing in hand, a light in the right one and
// anything else in the left (or puts away what a hand holds), G drops it. The arrow keys and Enter do the same.
const I = (d, x = '') => `<svg viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${d}</g>${x}</svg>`;
const ICON = {
  torch: I('<path d="M6 20h22v8H6zM28 20l6-5h6v18h-6l-6-5M14 20v-3h6v3"/>'),
  phone: I('<rect x="15" y="6" width="18" height="36" rx="3"/><path d="M15 12h18M15 35h18M22 38.500h4"/>'),
  match: I('<path d="M12 38 32 14"/>', '<ellipse cx="33.500" cy="12" rx="3" ry="4.200" transform="rotate(40 33.500 12)" fill="#a8412f"/>'),
  matches: I('<path d="M8 18h32v14H8zM8 28h32M14 18v-4h26l0 4"/>'),
  candle: I('<path d="M19 20h10v20H19zM24 20v-5M14 40h20"/>', '<path d="M24 5c3 4 3.500 6 0 9-3.500-3-3-5 0-9z" fill="#c9a35c"/>'),
  holder: I('<path d="M10 32h26c0 5-5 7-13 7s-13-2-13-7zM19 32v-9h8v9"/><circle cx="40" cy="33" r="4"/>'),
  battery: I('<rect x="9" y="14" width="12" height="25" rx="1.500"/><path d="M13 14v-3h4v3M9 21h12"/><rect x="27" y="14" width="12" height="25" rx="1.500"/><path d="M31 14v-3h4v3M27 21h12"/>'),
  glow: I('<rect x="20" y="13" width="8" height="28" rx="4" fill="#3f8f4c" fill-opacity=".55"/><path d="M20 19h8M24 13V9"/><circle cx="24" cy="7.500" r="2"/>'),
  letter: I('<path d="M7 13h34v23H7zM7 13l17 13 17-13"/>', '<circle cx="24" cy="26.500" r="3" fill="#8c2f2a"/>'),
  note: I('<path d="M10 9l27-2 2 31-14 1-3-2-11 2zM15 17l17-1M15 23l18-1M16 29l11-1"/>'),
  key: I('<circle cx="14" cy="24" r="7"/><path d="M21 24h20M35 24v6M40 24v5"/>'),
};
const NAME = { torch: 'Torch', phone: 'Phone', match: 'Matches', candle: 'Candle', holder: 'Candle holder', battery: 'Batteries', glow: 'Glow stick', letter: 'Letter', note: 'Note' };
const mm = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
import { NOTES } from '../world/notes.js';
export class Bag {
  constructor(g) { this.g = g; this.open = false; const e = this.el = document.createElement('div'); e.className = 'bag'; e.innerHTML = '<div class="hands"></div><div class="tiles"></div><p></p>'; g.ui.root.appendChild(e); [this.hands, this.tiles, this.foot] = e.children; this.cur = document.createElement('i'); this.cur.className = 'bagcur'; g.ui.root.appendChild(this.cur); this.x = this.y = 0; this.i = 0; this.sig = ''; }
  show(v) { if (this.open === v) return; this.open = v; this.el.classList.toggle('on', v); this.cur.classList.remove('on'); if (v) { if (this.g.gear.phoneUp) this.g.gear.stow('L'); this.sig = ''; this.fill(); const r = this.tiles.getBoundingClientRect(); this.x = r.left + 46; this.y = r.top + 46; this.i = 2; this.n0 = this.g.input.cn; this.free = false; this.mark(); this.g.ui.help('', 0); } }
  note(e) {
    const g = this.g, S = g.S, T = g.C.torch, c = S.charge; if (e.k === 'torch') return T.kind === 'crank' ? c > .75 ? 'fully wound' : c > .4 ? 'half wound' : c > .1 ? 'running down' : 'nearly out' : c > .75 ? 'strong' : c > .4 ? 'good' : c > T.lowAt ? 'fading' : c > 0 ? 'nearly out' : 'dead'; if (e.k === 'phone') return `${S.photos.length} photo${S.photos.length === 1 ? '' : 's'}`; if (e.k === 'note') return NOTES.find(n => n.id === e.id).rows[0] + ' …'; if (e.k === 'candle') return mm(e.t) + (e.holder ? ', in a holder' : ''); if (e.k === 'match' && e.t < g.bal.match.burn) return `${Math.ceil(e.t)} s left`; return ''; }
  name(e) { return e.k === 'key' ? e.name : e.k === 'note' && e.id === 'diary' ? 'Page' : e.k === 'match' && e.t < this.g.bal.match.burn ? 'Used match' : NAME[e.k]; }
  // what is shown, in order: right hand, left hand, then the pockets
  fill() {
    const G = this.g.gear, S = this.g.S, list = [{ hand: 'R', it: S.R }, { hand: 'L', it: S.L }, ...G.pockets().map(e => ({ e }))]; const html = q => { const e = q.it ?? q.e; return `<b class="${q.it?.lit || q.it?.k === 'torch' && S.torchOn ? 'lit' : ''}">${e ? ICON[e.k] : ''}${q.e?.n > 1 ? `<u>${q.e.n}</u>` : ''}</b><span>${e ? this.name(e) : 'Empty'}</span><small>${q.hand ? (q.hand === 'R' ? 'right hand' : 'left hand') : ''}${q.hand && e && this.note(e) ? ' · ' : ''}${e ? this.note(e) : ''}</small>`; };
    this.list = list; const h = list.map(html), sig = h.join('|'); if (sig === this.sig) return; this.sig = sig; this.hands.innerHTML = h.slice(0, 2).map(t => `<div class="it">${t}</div>`).join(''); this.tiles.innerHTML = h.slice(2).map(t => `<div class="it">${t}</div>`).join('') || '<em>Nothing in your pockets</em>'; this.cells = [...this.el.querySelectorAll('.it')]; this.i = Math.min(this.i, list.length - 1); this.mark(); this.boxes = null;
  }
  mark() { this.cells?.forEach((c, i) => c.classList.toggle('sel', i === this.i)); const q = this.list?.[this.i], e = q?.it ?? q?.e; this.foot.textContent = !e ? 'Tab: close' : `${q.hand ? 'Click: put it away' : q.e?.k === 'phone' ? 'Click: look at it' : q.e?.k === 'note' ? 'Click: read it' : 'Click: take it in hand'}${q.e?.k === 'note' ? '' : ' · G: drop it'}${q.e?.k === 'match' && !q.e.used ? ' (a box)' : ''} · Tab: close`; }
  // the pointer belongs to the game, so the inventory draws one of its own
  update(I) {
    if (I.pressed('Tab')) { this.show(!this.open); I.hit.delete('Tab'); } if (!this.open) return; this.fill(); const G = this.g.gear, W = this.g.vw, H = this.g.vh;
    if (I.locked) { if (I.dx || I.dy) { this.x = Math.max(0, Math.min(W, this.x + I.dx)); this.y = Math.max(0, Math.min(H, this.y + I.dy)); this.free = true; this.over(); } } else if (I.cn !== this.n0) { this.n0 = I.cn; this.x = I.cx; this.y = I.cy; this.free = true; this.over(); } this.cur.style.transform = `translate(${this.x}px,${this.y}px)`; this.cur.classList.toggle('on', !!(this.free && I.locked)); I.dx = I.dy = 0;
    const per = Math.max(1, Math.floor(this.tiles.clientWidth / (this.cells[2]?.offsetWidth || 1e3))), n = this.list.length, go = d => { this.i = Math.max(0, Math.min(n - 1, this.i + d)); this.free = false; this.mark(); }; if (I.pressed('ArrowRight')) go(1); if (I.pressed('ArrowLeft')) go(-1); if (I.pressed('ArrowDown')) this.i < 2 ? (this.i = 1, go(1)) : go(per); if (I.pressed('ArrowUp')) this.i >= 2 && this.i - per < 2 ? (this.i = 0, go(0)) : go(-per); for (const k of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) { I.k.delete(k); I.hit.delete(k); }
    const click = I.pressed('Mouse0'), act = click && this.over() || I.pressed('Enter', 'KeyE'), q = this.list[this.i]; if (act && q) { if (q.e) { G.pick(q.e); this.sig = ''; if (!this.open) { for (const k of ['Mouse0', 'KeyE', 'Enter']) I.hit.delete(k); return; } } else if (q.it && !G.swap && !G.cranking) { G.stow(q.hand); this.g.S.back = 0; this.g.audio.play('pick', null, .4); } this.fill(); } else if (I.pressed('KeyG') && q && !G.swap && !G.cranking) { if (q.e) G.dropFrom(q.e); else if (q.it) G.drop(q.hand); this.fill(); }
    for (const k of ['Mouse0', 'Mouse2', 'KeyG', 'KeyE', 'Enter']) I.hit.delete(k);
  }
  over() { this.boxes ??= this.cells.map(c => c.getBoundingClientRect()); const i = this.boxes.findIndex(r => this.x >= r.left && this.x <= r.right && this.y >= r.top && this.y <= r.bottom); if (i >= 0 && i !== this.i) { this.i = i; this.mark(); } return i >= 0; }
}
