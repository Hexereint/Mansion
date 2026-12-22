// Turns the vector floor plans (docs/floorplans.dc.html) into data/layout.json.
// 40 plan units = 1 metre (a drawn door leaf is 42 units). Origin = centre of the
// house, +x east, +z south, so the front door sits at z = +19.
import fs from 'node:fs';
const U = 40, CX = 735, CY = 870;
const src = fs.readFileSync(new URL('../docs/floorplans.dc.html', import.meta.url), 'utf8');
const svgs = src.match(/<svg[\s\S]*?<\/svg>/g).slice(1, 7);
const ids = ['1', '1.5', '2', '3', '4', '5'];
const X = v => +((v - CX) / U).toFixed(3), Z = v => +((v - CY) / U).toFixed(3);
const attr = (s, n) => (s.match(new RegExp(`(?:^|\\s)${n}="([^"]*)"`)) || [])[1];

function parse(svg) {
  const out = []; const stack = [{ dx: 0, dy: 0, name: null, gid: 0 }]; let gid = 0;
  for (const m of svg.matchAll(/<(\/?)(g|rect|path|circle|text)\b([^>]*?)(\/?)>([^<]*)/g)) {
    const [, close, tag, a, self, txt] = m; const top = stack[stack.length - 1];
    if (tag === 'g') {
      if (close) { stack.pop(); continue; }
      const t = (attr(a, 'transform') || '').match(/translate\(([-\d.]+)[ ,]+([-\d.]+)\)/);
      const dx = t ? +t[1] : 0, dy = t ? +t[2] : 0;
      if (!self) stack.push({ dx: top.dx + dx, dy: top.dy + dy, name: attr(a, 'data-name') || top.name, gid: ++gid, own: !!t });
      continue;
    }
    if (close) continue;
    out.push({ tag, a, txt: txt.trim(), ...top });
  }
  return out;
}
// polygon of H/V commands -> points
function hvPoly(d) {
  let x = 0, y = 0; const p = [];
  for (const [, c, n] of d.matchAll(/([MHVZ])([-\d. ]*)/g)) {
    if (c === 'M') [x, y] = n.trim().split(/\s+/).map(Number); else if (c === 'H') x = +n; else if (c === 'V') y = +n; else break;
    p.push([X(x), Z(y)]);
  }
  return p;
}
function furnitureType(els) {
  const s = els.map(e => e.a).join('|');
  if (/#50574f/.test(s)) return 'piano';
  if (/#bb9787/.test(s)) return 'fireplace';
  if (/#b5ccca/.test(s)) return 'bed';
  if (/rx="10"/.test(s) && /#f4f2ea/.test(s)) return 'bath';
  if (/M18 14V34/.test(s)) return 'shelving';
  if (/M35 10V38/.test(s)) return 'wardrobe';
  if (/M35 16V40/.test(s)) return 'sofa';
  if (/x="18" y="4" width="36"/.test(s)) return 'armchair';
  if (/width="62" height="28"/.test(s)) return 'table';
  return 'desk';
}
const floors = svgs.map((svg, fi) => {
  const E = parse(svg); const rooms = [], doors = [], windows = [], furniture = [], texts = [], flags = [], routes = [];
  let kitchen = null; const seenW = new Set(); const doorG = new Map(), furnG = new Map();
  for (const e of E) {
    const inMaze = /Flower maze|Statue/.test(e.name || ''); if (inMaze) continue;
    const sw = attr(e.a, 'stroke-width'), fill = attr(e.a, 'fill');
    if (/door/i.test(e.name || '')) { if (!doorG.has(e.gid)) doorG.set(e.gid, []); doorG.get(e.gid).push(e); continue; }
    if (e.own && attr(e.a, 'stroke-width') !== '6' && !(e.tag === 'text')) { if (!furnG.has(e.gid)) furnG.set(e.gid, []); furnG.get(e.gid).push(e); continue; }
    if (e.tag === 'rect' && sw === '6') {
      const x = +attr(e.a, 'x') + e.dx, y = +attr(e.a, 'y') + e.dy, w = +attr(e.a, 'width'), h = +attr(e.a, 'height');
      rooms.push({ name: '', note: '', x0: X(x), z0: Z(y), x1: X(x + w), z1: Z(y + h), stair: /#ddd3bc|#c9c6bd/.test(fill), boarded: fill === '#c9c6bd', _: [x, y, w, h] });
    } else if (e.tag === 'text') { const x = +attr(e.a, 'x') + e.dx, y = +attr(e.a, 'y') + e.dy; if (!isNaN(x)) texts.push({ x, y, t: e.txt.replace(/&#39;|&apos;/g, "'"), red: fill === '#a8322a', size: +attr(e.a, 'font-size') });
    } else if (e.tag === 'path') {
      const d = attr(e.a, 'd');
      if (sw === '13') { const n = d.match(/-?[\d.]+/g).map(Number); const k = n.join(); if (!seenW.has(k)) { seenW.add(k); windows.push(n[0] === n[2] ? { axis: 'z', at: X(n[0]), a: Z(Math.min(n[1], n[3])), b: Z(Math.max(n[1], n[3])) } : { axis: 'x', at: Z(n[1]), a: X(Math.min(n[0], n[2])), b: X(Math.max(n[0], n[2])) }); } }
      if (e.name === 'Central kitchen area') kitchen = hvPoly(d);
      if (attr(e.a, 'data-name') === 'Central kitchen area') kitchen = hvPoly(d);
    }
  }
  for (const r of rooms) {
    const [x, y, w, h] = r._; delete r._;
    const ts = texts.filter(t => t.x > x && t.x < x + w && t.y > y && t.y < y + h).sort((a, b) => a.y - b.y);
    const main = ts.filter(t => !t.red && !/^(up|arrive|boarded|to upper floors|gate to floor 3)$/.test(t.t));
    r.name = main.map(t => t.t).join(' '); r.note = ts.filter(t => !main.includes(t)).map(t => t.t).join(' ');
  }
  for (const g of doorG.values()) {
    const ds = g.filter(e => e.tag === 'path').map(e => ({ d: attr(e.a, 'd'), sw: attr(e.a, 'stroke-width'), col: attr(e.a, 'stroke'), dx: e.dx, dy: e.dy }));
    const gap = ds.find(p => /#faf8f2/.test(p.col)); if (!gap) continue;
    const mv = gap.d.match(/M([-\d.]+) ([-\d.]+)([HV])([-\d.]+)/); let [x, y] = [+mv[1] + gap.dx, +mv[2] + gap.dy]; const horiz = mv[3] === 'H'; const end = +mv[4] + (horiz ? gap.dx : gap.dy);
    const a = horiz ? x : y, b = end; const dbl = Math.abs(b - a) > 60;
    const leaf = ds.find(p => p !== gap && /^M[-\d.]+ [-\d.]+[HV]/.test(p.d)); const lm = leaf.d.match(/M([-\d.]+) ([-\d.]+)([HV])([-\d.]+)/);
    const hx = +lm[1] + leaf.dx, hy = +lm[2] + leaf.dy, tip = +lm[4] + (lm[3] === 'H' ? leaf.dx : leaf.dy);
    const o = { axis: horiz ? 'x' : 'z', at: horiz ? Z(y) : X(x), a: horiz ? X(Math.min(a, b)) : Z(Math.min(a, b)), b: horiz ? X(Math.max(a, b)) : Z(Math.max(a, b)), double: dbl };
    o.hinge = (horiz ? hx : hy) <= Math.min(a, b) + 1 ? 'a' : 'b';      // which end carries the hinge
    o.swing = Math.sign(horiz ? tip - hy : tip - hx);                     // side the leaf opens to
    o.outside = /#4a8a8c/.test(ds.map(p => p.col).join());
    doors.push(o);
  }
  for (const g of furnG.values()) furniture.push({ type: furnitureType(g), x: X(g[0].dx + 35), z: Z(g[0].dy + 24) });
  return { id: ids[fi], rooms, kitchen, doors, windows, furniture };
});
// labyrinth hedges: arcs flattened to segments
const mz = svgs[0].match(/<path d="(M827\.0[^"]*)"/)[1]; const hedges = [];
for (const [, x0, y0, arc, r, x1, y1] of mz.matchAll(/M([-\d.]+) ([-\d.]+)(A([\d.]+) [\d.]+ 0 0 1 |L)([-\d.]+) ([-\d.]+)/g)) {
  if (!r) { hedges.push([X(+x0), Z(+y0), X(+x1), Z(+y1)]); continue; }
  const a0 = Math.atan2(+y0 + 455, +x0 - 735); let a1 = Math.atan2(+y1 + 455, +x1 - 735); if (a1 < a0) a1 += Math.PI * 2;
  const n = Math.max(1, Math.round(+r * (a1 - a0) / 70)); for (let i = 0; i < n; i++) { const p = a0 + (a1 - a0) * i / n, q = a0 + (a1 - a0) * (i + 1) / n; hedges.push([735 + r * Math.cos(p), -455 + r * Math.sin(p), 735 + r * Math.cos(q), -455 + r * Math.sin(q)].map((v, k) => k % 2 ? Z(v) : X(v))); }
}
const layout = {
  source: 'docs/floorplans.dc.html', metresPerUnit: 1 / U,
  building: { x0: X(-28), z0: Z(107), x1: X(1498), z1: Z(1633) },
  greenhouses: [{ x0: X(-171), x1: X(-28), z0: Z(107), z1: Z(1633) }, { x0: X(1498), x1: X(1641), z0: Z(107), z1: Z(1633) }],
  grandStairs: { x0: X(642), z0: Z(1037), x1: X(840), z1: Z(1309) },
  lounge: { floor: '2', x0: X(430), z0: Z(1290), x1: X(1040), z1: Z(1500) },
  labyrinth: { x0: X(-28), z0: Z(-1036), x1: X(1498), z1: Z(99), cx: 0, cz: Z(-455), r: 550 / U, hedges },
  autosaves: [], floors
};
fs.writeFileSync(new URL('../data/layout.json', import.meta.url), JSON.stringify(layout));
for (const f of floors) console.log(f.id, 'rooms', f.rooms.length, 'doors', f.doors.length, 'windows', f.windows.length, 'furn', f.furniture.length, f.rooms.filter(r => !r.name).length, 'unnamed', JSON.stringify(f.rooms.filter(r => r.stair || r.note).map(r => [r.name, r.note, r.boarded])));
console.log('hedges', hedges.length, floors[0].kitchen?.length, JSON.stringify(floors[0].doors.filter(d => d.double || d.outside)));
