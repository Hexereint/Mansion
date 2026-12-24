const $ = (t, c, p, h = '') => { const e = document.createElement(t); if (c) e.className = c; e.innerHTML = h; p.appendChild(e); return e; };
export class UI {
  constructor(root) {
    this.root = root; this.sub = $('div', 'sub', root); this.obj = $('div', 'obj', root); this.mark = $('div', 'mark', root, '<i></i><b></b>'); this.dot = $('div', 'dot', root); this.hint = $('div', 'hint', root); this.card = $('div', 'card', root); this.menu = $('div', 'menu', root); this.q = []; this.t = 0;
    for (const e of [this.sub, this.obj]) e.setAttribute('aria-live', 'polite');
  }
  // go: called as the line appears
  say(text, dur, go) { this.q.push([text, dur ?? 1.7 + text.length * .055, go]); }
  clear() { this.q = []; this.t = this.gap = 0; this.hush?.(); this.sub.classList.remove('on'); }
  get talking() { return this.t > 0 || this.q.length > 0; }
  objective(t) { if (this.o === t) return; this.o = t; this.obj.classList.remove('on'); if (t) setTimeout(() => { if (this.o === t) { this.obj.textContent = t; this.obj.classList.add('on'); this.ot = 9; } }, 700); }
  help(html, dur = 7) { this.hint.innerHTML = html; this.hint.classList.toggle('on', !!html); this.ht = dur; }
  big(lines, dur) { this.card.innerHTML = lines.map(l => `<p>${l}</p>`).join(''); this.card.classList.toggle('on', lines.length > 0); if (dur) setTimeout(() => this.card.classList.remove('on'), dur * 1000); }
  marker(p, label) { this.mark.classList.toggle('on', !!p); if (p) { this.mark.style.transform = `translate(${p.x}px,${p.y}px)`; if (this.ml !== label) { this.ml = label; this.mark.lastChild.textContent = label || ''; } } }
  update(dt) { if (this.t > 0) { this.t -= dt; if (this.t <= 0) { this.sub.classList.remove('on'); this.gap = .25; } } else if ((this.gap = (this.gap || 0) - dt) <= 0 && this.q.length) { const [s, d, go] = this.q.shift(); if (s) { this.sub.textContent = s; this.sub.classList.add('on'); } this.t = d; go?.(); } if (this.ot > 0 && (this.ot -= dt) <= 0) this.obj.classList.add('dim'); else if (this.ot > 0) this.obj.classList.remove('dim'); if (this.ht > 0 && (this.ht -= dt) <= 0) this.hint.classList.remove('on'); }
}
