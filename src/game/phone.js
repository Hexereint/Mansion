// The Rationalist's phone. Raised, it is before the face and the mouse is a finger on its glass: click, or drag to swipe. A swipe up, or
// the right button, goes back to the home screen. Only the camera leaves the mouse to the eyes, because it has to be aimed.
import { clamp, damp, noise } from '../core/util.js';
export const TRACKS = ['Slow Trains', 'Small Hours', 'Low Tide'];
const W = 512, H = 960, TOP = 64, PIC = 720, FONT = '-apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
export const APPS = [{ id: 'camera', name: 'Camera', x: 106, y: 420 }, { id: 'gallery', name: 'Photos', x: 256, y: 420 }, { id: 'music', name: 'Music', x: 406, y: 420 }];
const ICON = 104;
export class Phone {
  constructor(gear) { this.gear = gear; this.g = gear.g; this.app = 'home'; this.x = W / 2; this.y = H * .62; this.at = 0; this.off = 0; this.wait = 0; this.held = null; }
  get photos() { return this.g.S.photos ??= []; }
  open() { this.app = 'home'; this.x = W / 2; this.y = H * .62; this.held = null; this.off = 0; this.wait = 0; this.zoom = 0; this.g.hint('screen', 'Mouse: move your finger · Click: tap · Drag: swipe'); }
  home() { if (this.app === 'home') return; this.app = 'home'; this.zoom = 0; this.held = null; this.off = 0; this.g.audio.play('beep', null, .4); }
  start(id) { this.app = id; this.zoom = 0; this.held = null; this.g.audio.play('beep', null, .6); if (id === 'gallery') this.at = Math.max(0, this.photos.length - 1); if (id === 'camera') this.g.hint('camera', 'Click: take a photo · Right click: back'); }
  update(dt, I) {
    this.zoom = damp(this.zoom ?? 1, 1, 14, dt); if (I.pressed('Mouse2')) { this.home(); I.dx = I.dy = 0; return; }
    if (this.app === 'camera') { if (I.pressed('Mouse0') && this.gear.sh.L.k > .9 && !this.snap) { this.snap = true; this.g.audio.play('shutter'); } return; }
    // everything else on it is worked with a finger, and the head keeps still
    const k = 1.15; this.x = clamp(this.x + I.dx * k, 6, W - 6); this.y = clamp(this.y + I.dy * k, 6, H - 6); I.dx = I.dy = 0;
    if (I.pressed('Mouse0')) this.held = { x: this.x, y: this.y, t: 0 };
    const h = this.held; if (h) { h.t += dt; const dx = this.x - h.x, dy = this.y - h.y; if (this.app === 'gallery' && Math.abs(dx) > 8) this.off = dx; if (!I.down('Mouse0')) { this.held = null; this.release(h, dx, dy); } } else this.off = damp(this.off, 0, 12, dt);
  }
  release(h, dx, dy) {
    const A = this.g.audio, n = this.photos.length; if (Math.hypot(dx, dy) < 26) return this.tap(h.x, h.y);
    if (dy < -90 && -dy > Math.abs(dx)) return this.home(); if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy)) return;
    if (this.app === 'gallery') { const to = clamp(this.at - Math.sign(dx), 0, Math.max(0, n - 1)); if (to !== this.at) { this.off += (to - this.at) * W; this.at = to; } } else if (this.app === 'music') { this.play((this.track ?? 0) - Math.sign(dx)); A.play('beep', null, .4); }
  }
  tap(x, y) {
    if (y > H - 50) return this.home();
    if (this.app === 'home') { const a = APPS.find(a => Math.abs(x - a.x) < 72 && y > a.y - 66 && y < a.y + 96); if (a) this.start(a.id); return; }
    if (this.app === 'gallery') { if (x < 130) this.release(0, 200, 0); else if (x > W - 130) this.release(0, -200, 0); return; }
    if (this.app === 'music' && y > 700 && y < 880) { this.g.audio.play('beep', null, .4); if (x < 190) this.play((this.track ?? 0) - 1); else if (x > 322) this.play((this.track ?? -1) + 1); else this.play(this.track == null ? this.last ?? 0 : null); }
  }
  play(i) { if (i != null) { i = (i % 3 + 3) % 3; this.last = i; } this.track = i; this.g.audio.music(i); }
  // `canvas` is what the eye sees: the viewfinder shows the middle of it
  draw(dt, canvas) {
    const cam = this.app === 'camera'; if ((this.wait -= dt) > 0 && !this.snap) return; this.wait = cam ? 1 / this.g.bal.phone.fps : 1 / 40;
    const c = this.gear.phoneCv.getContext('2d'), mid = (t, x, y, f, s) => { c.font = `${f} ${FONT}`; c.fillStyle = s; c.textAlign = 'center'; c.fillText(t, x, y); }, rr = (x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#07090a'; c.fillRect(0, 0, W, H);
    if (this.app === 'home') {
      const q = c.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#101c22'); q.addColorStop(.55, '#20343a'); q.addColorStop(1, '#0c1214'); c.fillStyle = q; c.fillRect(0, 0, W, H);
      c.fillStyle = '#0a1114'; for (let l = 0; l < 2; l++) { c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 8) c.lineTo(x, 690 + l * 90 - noise(x * .012 + l * 9, l) * 70 - (x / 8 % 3) * 7); c.lineTo(W, H); c.fill(); c.fillStyle = '#070b0d'; }
      mid(this.g.clock(), W / 2, 226, '200 108px', '#eef2ee'); for (const a of APPS) this.icon(c, a, rr, mid);
    } else {
      c.save(); const z = .86 + .14 * this.zoom; c.translate(W / 2, H / 2); c.scale(z, z); c.translate(-W / 2, -H / 2);
      if (cam) this.camera(c, canvas); else if (this.app === 'gallery') this.gallery(c, mid); else this.music(c, rr, mid); c.restore();
    }
    c.font = `24px ${FONT}`; c.fillStyle = '#c3ccc8'; c.textAlign = 'left'; c.fillText('No service', 26, 42); c.textAlign = 'right'; if (this.app !== 'home') c.fillText(this.g.clock(), W - 74, 42);
    c.strokeStyle = '#c3ccc8'; c.lineWidth = 2; rr(W - 60, 24, 34, 18, 4); c.stroke(); c.fillRect(W - 57, 27, 15, 12); c.fillRect(W - 24, 29, 3, 8);
    c.fillStyle = 'rgba(230,236,232,.75)'; rr(W / 2 - 74, H - 24, 148, 7, 4); c.fill();
    if (!cam) { const d = this.held; c.beginPath(); c.arc(this.x, this.y, d ? 19 : 23, 0, 7); c.fillStyle = d ? 'rgba(255,255,255,.62)' : 'rgba(255,255,255,.30)'; c.fill(); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.85)'; c.stroke(); }
    this.gear.phoneTex.needsUpdate = true;
  }
  icon(c, a, rr, mid) {
    const x = a.x - ICON / 2, y = a.y - ICON / 2, over = Math.abs(this.x - a.x) < 72 && this.y > a.y - 66 && this.y < a.y + 96, L = (w = 6) => { c.lineWidth = w; c.strokeStyle = '#eef2ee'; c.fillStyle = '#eef2ee'; };
    c.fillStyle = { camera: '#4a5458', gallery: '#5d6f4c', music: '#7a4a3c' }[a.id]; rr(x, y, ICON, ICON, 24); c.fill(); if (over) { c.fillStyle = 'rgba(255,255,255,.16)'; c.fill(); }
    if (a.id === 'camera') { L(); rr(a.x - 32, a.y - 20, 64, 46, 9); c.stroke(); c.fillRect(a.x - 13, a.y - 31, 26, 11); c.beginPath(); c.arc(a.x, a.y + 3, 13, 0, 7); c.stroke(); }
    else if (a.id === 'gallery') { L(); rr(a.x - 31, a.y - 26, 62, 52, 7); c.stroke(); c.beginPath(); c.arc(a.x + 13, a.y - 10, 6, 0, 7); c.fill(); c.beginPath(); c.moveTo(a.x - 27, a.y + 22); c.lineTo(a.x - 8, a.y - 6); c.lineTo(a.x + 6, a.y + 11); c.lineTo(a.x + 14, a.y + 3); c.lineTo(a.x + 27, a.y + 22); c.fill(); }
    else { L(); c.beginPath(); c.arc(a.x - 17, a.y + 21, 10, 0, 7); c.arc(a.x + 20, a.y + 14, 10, 0, 7); c.fill(); c.beginPath(); c.moveTo(a.x - 10, a.y + 21); c.lineTo(a.x - 10, a.y - 21); c.lineTo(a.x + 27, a.y - 28); c.lineTo(a.x + 27, a.y + 14); c.stroke(); }
    mid(a.name, a.x, a.y + 86, '25px', '#dfe6e2');
  }
  camera(c, canvas) {
    const a = canvas.width, b = canvas.height, h = b * .72, w = h * W / PIC; c.drawImage(canvas, (a - w) / 2, (b - h) / 2, w, h, 0, TOP, W, PIC);
    if (this.snap) { this.snap = false; const p = document.createElement('canvas'), L = this.photos; p.width = 256; p.height = 360; p.getContext('2d').drawImage(this.gear.phoneCv, 0, TOP, W, PIC, 0, 0, 256, 360); L.push(p); if (L.length > 12) L.shift(); c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(0, TOP, W, PIC); this.wait = .09; }
    c.strokeStyle = '#dfe6e2'; c.lineWidth = 5; c.beginPath(); c.arc(W / 2, 860, 44, 0, 7); c.stroke(); c.fillStyle = '#dfe6e2'; c.beginPath(); c.arc(W / 2, 860, 34, 0, 7); c.fill(); const l = this.photos.at(-1); if (l) c.drawImage(l, 34, 814, 66, 92);
  }
  gallery(c, mid) {
    const L = this.photos; if (!L.length) return mid('No photos', W / 2, 470, '30px', '#7a8480');
    for (let d = -1; d <= 1; d++) { const p = L[this.at + d]; if (p) c.drawImage(p, d * W + this.off, TOP + 20, W, PIC); } mid(`${this.at + 1} / ${L.length}`, W / 2, 866, '26px', '#9aa4a0');
  }
  music(c, rr, mid) {
    const on = this.track != null, n = this.track ?? this.last ?? 0; c.fillStyle = '#1b2925'; rr(86, 130, 340, 340, 18); c.fill(); c.fillStyle = '#7fae98'; for (let i = 0; i < 20; i++) { const h = on ? 20 + noise(this.gear.t * 4 + i, i) * 200 : 6; c.fillRect(108 + i * 15, 300 - h / 2, 6, h); }
    mid(TRACKS[n], W / 2, 560, '40px', '#eef2ee'); mid(on ? 'Playing · saved on this phone' : 'Saved on this phone', W / 2, 606, '24px', '#7a8480'); c.fillStyle = '#eef2ee'; const y = 790, tri = (x, s) => { c.beginPath(); c.moveTo(x + 20 * s, y); c.lineTo(x - 14 * s, y - 22); c.lineTo(x - 14 * s, y + 22); c.fill(); c.fillRect(x + (s > 0 ? 20 : -26), y - 22, 6, 44); };
    tri(122, -1); tri(390, 1); if (on) { c.fillRect(W / 2 - 24, y - 34, 16, 68); c.fillRect(W / 2 + 8, y - 34, 16, 68); } else { c.beginPath(); c.moveTo(W / 2 + 36, y); c.lineTo(W / 2 - 24, y - 36); c.lineTo(W / 2 - 24, y + 36); c.fill(); }
  }
}
