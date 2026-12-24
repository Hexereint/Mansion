// The car: "Executive Sedan" by vinish.dev, CC BY 4.0 (docs/CAR.md), turned by tools/bake/car.py from art/car/executive-sedan.glb into
// points per material, and put into batches of modelling here so it gets the same surfaces, dusk and torchlight as everything else.
const get = (s, T) => { const u = Uint8Array.from(atob(s), c => c.charCodeAt(0)); return new T(u.buffer); };
export const CAR = { data: null, async load(base) { this.data = (await (await fetch(base + 'car.json')).json()).map(q => ({ part: q.part, kind: q.kind, p: get(q.p, Int16Array), n: get(q.n, Int8Array), u: q.u && get(q.u, Uint16Array), i: get(q.i, Uint16Array) })); } };
// what each of the model's materials is made of here
const M = {
  Paint_Blue: ['car_paint', 0x152637], Gap: ['plain', 0x050505], Arch: ['plain', 0x0d0d0e], Under: ['plain', 0x202122], Seal: ['plain', 0x0a0a0b], Plastic: ['plain', 0x242628], Piano: ['glaze', 0x0a0b0c], Wiper: ['plain', 0x0b0c0c], Handle_Cup: ['plain', 0x0d0e10], Frit: ['plain', 0x060707], Chrome: ['chrome', 0xffffff], Dark: ['plain', 0x0c0d0d],
  Lens_Red: ['glaze', 0x6a0c0a], Lamp_Black: ['plain', 0x0c0d0e], Lamp_Wall: ['plain', 0x1b1d20], Lamp_RedDark: ['glaze', 0x3a0808], LED_Red: ['glaze', 0x9a1410], Lamp_Amber: ['glaze', 0xb06010], Reflector: ['glaze', 0x6a0c0a], Grille_Frame: ['plain', 0x0c0d0e], Mirror_Case: ['plain', 0x101213], Plate: ['car_plate', 0xffffff], Plate_Back: ['metal', 0x8a8c8e],
  Trim: ['car_skin', 0x363a40], Skin: ['car_skin', 0x40444a], Carpet: ['cloth', 0x2a2c2e], Headliner: ['linen', 0xa09a88], Seat: ['car_skin', 0x4a4038], Seat_Insert: ['car_skin', 0x584c42], Wood: ['wood_dark', 0xc09070], Screen_Edge: ['glaze', 0x060707], Speaker: ['plain', 0x2a2c30], Belt: ['cloth', 0x1a1b1d], Belt_Red: ['plain', 0x8a1410], Pedal: ['metal', 0x909294],
  Alloy: ['metal', 0xc4c8cc], Alloy_Dark: ['metal', 0x505458], Cap: ['glaze', 0x1a1c1f], Disc: ['metal', 0x808488], Tyre: ['plain', 0x1b1b1b], Tread_Car: ['plain', 0x171717], Sidewall: ['plain', 0x1d1d1d],
};
// part: body, tyre or wheel (the steering wheel). kinds: only these of its materials, in whatever is set already; otherwise all of those above
export function carPart(b, part, kinds) {
  for (const q of CAR.data) { if (q.part !== part || !(kinds ? kinds.includes(q.kind) : M[q.kind])) continue; if (!kinds) b.mat(...(part === 'wheel' && q.kind === 'Chrome' ? ['plain', 0x33363a] : M[q.kind])); const from = b.nv, s = 1 / b.tile;
    for (let i = 0; i < q.p.length / 3; i++) { const x = q.p[i * 3] / 1e4, y = q.p[i * 3 + 1] / 1e4, z = q.p[i * 3 + 2] / 1e4, a = q.n[i * 3] / 127, c = q.n[i * 3 + 1] / 127, d = q.n[i * 3 + 2] / 127, A = Math.abs(a), C = Math.abs(c), D = Math.abs(d), [u, v] = q.u ? [q.u[i * 2] / 65535, q.u[i * 2 + 1] / 65535] : C > A && C > D ? [x * s, z * s] : A > D ? [z * s, y * s] : [x * s, y * s]; b.v(x, y, z, a, c, d, u, v); }
    // the model's screen in the middle of the dash is left out: this car has no map
    const gone = k => q.kind === 'Screen_Edge' && Math.abs(q.p[k * 3]) < 1600; for (let t = 0; t < q.i.length; t += 3) if (!gone(q.i[t])) b.i.push(from + q.i[t], from + q.i[t + 1], from + q.i[t + 2]); }
  return b;
}
