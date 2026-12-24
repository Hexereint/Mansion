export class Input {
  constructor(el) {
    this.el = el; this.k = new Set(); this.hit = new Set(); this.dx = this.dy = 0; this.locked = false; this.drag = false; this.wheel = 0; this.enabled = true;
    addEventListener('keydown', e => { if (e.target.matches?.('input')) return; if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (!e.repeat) { this.k.add(e.code); this.hit.add(e.code); } });
    addEventListener('keyup', e => this.k.delete(e.code)); addEventListener('blur', () => { this.k.clear(); this.drag = false; });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === el; this.onlock?.(this.locked); });
    el.addEventListener('mousedown', e => { if (!this.enabled) return; if (!this.locked) { this.drag = true; this.px = e.clientX; this.py = e.clientY; if (!this.noLock) this.lock(); } this.hit.add('Mouse' + e.button); this.k.add('Mouse' + e.button); });
    addEventListener('mouseup', e => { this.drag = false; this.k.delete('Mouse' + e.button); });
    addEventListener('mousemove', e => { this.cx = e.clientX; this.cy = e.clientY; this.cn = (this.cn || 0) + 1; if (this.locked) { if (Math.abs(e.movementX) < 400) { this.dx += e.movementX; this.dy += e.movementY; } } else if (this.drag) { this.dx += (e.clientX - this.px) * 1.6; this.dy += (e.clientY - this.py) * 1.6; this.px = e.clientX; this.py = e.clientY; } });
    addEventListener('wheel', e => { this.wheel += Math.sign(e.deltaY); }, { passive: true }); addEventListener('contextmenu', e => { if (e.target === el) e.preventDefault(); });
  }
  async lock() { try { const p = this.el.requestPointerLock?.(); if (p?.then) await p; } catch { this.noLock = true; } }
  down(...c) { return this.enabled && c.some(x => this.k.has(x)); }
  pressed(...c) { return this.enabled && c.some(x => this.hit.has(x)); }
  axis(a, b) { return (this.down(...b) ? 1 : 0) - (this.down(...a) ? 1 : 0); }
  end() { this.hit.clear(); this.dx = this.dy = 0; this.wheel = 0; }
}
