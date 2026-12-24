// Debug mode, for trying things out: up up down down left right left right A B brings up its menu, in play, when paused or on the
// title. From then on Settings has a button for it. None of it is written down anywhere, so a refresh takes it all away.
const CODE = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyA', 'KeyB'];
const TOGGLES = { fast: 'Faster, never tired', lights: 'House lights on', torch: 'Torch never runs down', safe: 'No death' };
export class Debug {
  constructor(g) {
    this.g = g; this.known = false; this.fast = this.lights = this.torch = this.safe = false; this.got = []; this.want = false;
    addEventListener('keydown', e => { if (e.repeat || e.target.matches?.('input,select')) return; this.got.push(e.code); if (this.got.length > CODE.length) this.got.shift(); if (this.got.length === CODE.length && this.got.every((c, i) => c === CODE[i])) { this.got = []; this.known = this.want = true; } });
  }
  // the menu waits until there is a moment to stop the game at
  update() { const g = this.g; if (!this.want || !['foot', 'drive', 'title'].includes(g.mode)) return; this.want = false; if (g.mode === 'title') return this.menu(() => g.title()); if (!g.paused) g.pause(); this.menu(() => g.unpause(), 'Back to the game'); }
  get speed() { return this.fast ? this.g.bal.debug.speed : 1; }
  // everything that can be picked up: [name, what it is]
  items() {
    const g = this.g, B = g.bal, S = g.S, o = [['Batteries', { k: 'battery' }], [`Box of ${B.match.perBox} matches`, { k: 'matches', n: B.match.perBox }], ['Candle', { k: 'candle', t: B.candle.burn }], ['Candle holder', { k: 'holder' }], ['Glow stick', { k: 'glow' }], ['Letter', { k: 'letter' }], ...B.pickups.keys.map(q => [q.name, { k: 'key', name: q.name }])];
    for (const [k, n] of [['torch', 'Torch'], ['phone', 'Phone']]) if ((k === 'torch' || g.C.phone) && !g.gear.count(k)) o.push([n, { k }]); return o;
  }
  give(i) { const g = this.g, q = this.items()[i]; if (!q) return ''; const [n, it] = q; if (it.k === 'key' && g.gear.hasKey(it.name)) return `You already have the ${n.toLowerCase()}.`; g.gear.keep({ ...it }); g.gear.fit(); g.audio.play('pick', null, .5); return `${n}: in your pockets now.`; }
  set(k, v) { const g = this.g; this[k] = v; if (k === 'lights') g.house?.light(v); if (k === 'torch' && v) { g.S.charge = 1; g.lowSaid = false; } if (k === 'fast') { g.player.wind = 1; g.player.spent = false; } }
  menu(back, word = 'Back') {
    const g = this.g, m = g.ui.menu, play = g.mode !== 'title'; m.classList.add('on'); const L = this.items();
    m.innerHTML = `<div class="in dbg"><h2>Debug mode</h2>${Object.entries(TOGGLES).map(([k, t]) => `<label>${t}<input type="checkbox" id="dbg-${k}" ${this[k] ? 'checked' : ''}></label>`).join('')}${play ? `<label>Spawn an item<select id="dbg-item">${L.map(([n], i) => `<option value="${i}">${n}</option>`).join('')}</select></label><button data-a="give"><b>Give it to me</b></button>` : ''}<p class="note" role="status">${play ? '&nbsp;' : 'Items can be spawned once a game has begun.'}</p><button data-a="back"><b>${word}</b></button><p class="note">Also in Settings, until you refresh the page. A refresh turns all of this off.</p></div>`;
    for (const k in TOGGLES) m.querySelector('#dbg-' + k).onchange = e => this.set(k, e.target.checked); const b = m.querySelector('[data-a=give]'); if (b) b.onclick = () => { m.querySelector('[role=status]').textContent = this.give(+m.querySelector('#dbg-item').value); }; m.querySelector('[data-a=back]').onclick = back;
  }
}
