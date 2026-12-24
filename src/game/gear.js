// Everything the three characters carry: torches, matches, phone, and the hands that hold them.
import * as THREE from 'three';
import { Geo } from '../gfx/geo.js';
import { MAT, U } from '../gfx/material.js';
import { G, idx } from '../gfx/light.js';
import { clamp, damp, lerp, noise, smooth } from '../core/util.js';
import { torch } from '../gfx/torches.js';
import { itemGeo, showKey, ITEMS } from './items.js';
import { NAMES } from '../world/loose.js';
import { hand, sleeve, digit, grip, carry, pinch } from '../gfx/hand.js';
// what the hands in view need to match
export const SPECS = {
  rationalist: { skin: 0xcaa38a, coat: 0xb9aa88, coatT: 'fabric', cuff: 0xc4b595 },
  stranger: { skin: 0x9a7a66, coat: 0x56544a, coatT: 'fabric', cuff: 0x232427 },
  coward: { skin: 0xd9b9a6, coat: 0x7c4b51, coatT: 'fabric', cuff: 0x3b3a3d }
};
const DEPTH = 'if(uAOn>-.5) gl_Position.z=gl_Position.z*.08-gl_Position.w*.92;';
const V = new THREE.Vector3();
const HAND = { match: -.170, candle: -.205, holder: -.215, glow: -.165, dish: -.215, battery: -.185, letter: -.180, key: -.180, w: { rationalist: .044, stranger: .046, coward: .040 } }; // how high each thing is held, and how thick the sleeve is
export class Gear {
  constructor(game) {
    this.g = game; this.pos = new THREE.Vector3(); this.cookies(); this.dir = new THREE.Vector3(0, 0, -1); this.vm = new THREE.Group(); game.camera.add(this.vm); game.scene.add(game.camera);
    this.t = 0;
    this.src = {}; for (const k of ['L', 'R']) this.src[k] = game.lamps.add({ x: 0, y: -99, z: 0, color: 0xffa24a, power: 0, range: 4, space: 0, on: false, candle: true, prio: 4 }); this.reachD = 4;
    this.phoneCv = document.createElement('canvas'); this.phoneCv.width = 256; this.phoneCv.height = 480; this.phoneTex = new THREE.CanvasTexture(this.phoneCv); this.phoneTex.colorSpace = THREE.SRGBColorSpace;
  }
  cookies() { const mk = f => { const c = document.createElement('canvas'); c.width = c.height = 256; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
    const H = this.headMap = mk(g => { g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); g.globalCompositeOperation = 'lighter'; for (const [x, y, rx, ry, a] of [[100, 142, 64, 26, .75], [156, 142, 64, 26, .75], [128, 150, 118, 44, .5], [128, 168, 124, 70, .22]]) { g.save(); g.translate(x, y); g.scale(rx, ry); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); } }); H.colorSpace = THREE.NoColorSpace; H.minFilter = THREE.LinearFilter; H.generateMipmaps = false; G.tHead.value = H; }
  equip(id) {
    this.id = id; const C = this.C = this.g.bal.characters[id], S = SPECS[id]; this.vm.clear(); this.crank = this.left = null; this.prof(); const mat = MAT.std;
    const cuffs = (b, w) => { if (id === 'rationalist') { b.mat('fabric', S.cuff); b.lathe(0, -.016, 0, [[.030, .012], [.031, .001], [.034, 0], [.0365, .003], [.038, .03]], 26); } if (id === 'coward') { b.mat(S.coatT, S.cuff); b.lathe(0, -.006, 0, [[w * .74, .012], [w * .80, 0], [w * .93, .004], [w * .97, .016], [w * .92, .026]], 26); } };
    // right hand with torch: built along -z
    const RX = -Math.PI / 2 + (id === 'rationalist' ? .13 : .03), R = this.right = new THREE.Group(), b = new Geo(-1); b.push(.215, -.222, -.42, .05, RX); const limb = (O, q, w) => { const x = [q[1], -q[0], 0], m = Math.hypot(...x), X = x.map(v => v / m), Z = [X[1] * q[2] - X[2] * q[1], X[2] * q[0] - X[0] * q[2], X[0] * q[1] - X[1] * q[0]]; b.frame(O, X, q, Z); cuffs(b, w); sleeve(b, w, .5, S.coatT, S.coat, 2); b.pop(); };
    if (id === 'rationalist') { const h = carry(b, -.016, .0140, S.skin); const d = [h.dir[0] + .02, h.dir[1], h.dir[2] - .16], l = Math.hypot(...d); limb(h.at.map((v, e) => v + h.dir[e] * .006), d.map(v => v / l), .0385); } else { const [at, r, curl] = { stranger: [.0, .026, .64], coward: [-.015, .0160, .80] }[id], { O, Y, elbow: q } = grip(b, at, r, curl, S.skin); b.mat('skin', S.skin); b.ball(...[0, 1, 2].map(e => O[e] + Y[e] * .010), .0245, 16); limb([0, 1, 2].map(e => O[e] + Y[e] * .012 + q[e] * .018), q, id === 'coward' ? .041 : .046); } b.pop();
    const T = (f) => { b.push(.215, -.222, -.42, .05, RX); f(); b.pop(); };
    // the torch itself: handle or barrel in the hand, light end forward
    const AT = { rationalist: [0, 0, 0, Math.PI], stranger: [0, .060, 0, 2.1], coward: [0, .012, 0, Math.PI] }[id], put = f => T(() => { b.push(...AT); f(b); b.pop(); }), only = f => { const q = new Geo(-1); q.push(.215, -.222, -.42, .05, RX); q.push(...AT); f(q); q.pop(); q.pop(); return q; };
    put(b => torch(b, id, 'body', [3, 5, 7, 'beam', 'bulb', 'lantern'])); R.add(this.vmesh(b, mat, { lamp: id === 'rationalist' && this.tubeLight(RX) }));
    this.lens = MAT.glow(); R.add(this.lensM = this.vmesh(only(q => torch(q, id, 'body', ['beam', 'bulb'], { glow: true, out: .0004 })), this.lens));
    if (id === 'rationalist') { this.tube = MAT.glow(); R.add(this.tubeM = this.vmesh(only(q => torch(q, id, 'body', ['lantern'], { glow: true, out: .0004 })), this.tube)); } this.vm.add(R);
    if (id === 'stranger') { // the winding lever folds into the back of the torch and snaps out when it is needed
      const F = new THREE.Group(), g = (o, k, x, y, z) => { const e = new THREE.Group(), q = new Geo(-1); e.position.set(x, y, z); torch(q, id, k, [3, 5, 7]); e.add(this.vmesh(q, mat, { free: 1 })); o.add(e); return e; }; F.matrixAutoUpdate = false; const e = THREE.Euler, m = (x, y, z, ry, rx) => new THREE.Matrix4().makeRotationFromEuler(new e(rx, ry, 0, 'YXZ')).setPosition(x, y, z); F.matrix.copy(m(.215, -.222, -.42, .05, RX)).multiply(m(...AT, 0)); R.add(F);
      this.crank = g(F, 'crank', 0, .0132, -.0176); this.lever = g(this.crank, 'lever', 0, 0, -.00616); this.knob = g(this.lever, 'knob', 0, -.044, .00187); this.lev = 0;
      const lh = this.left = new THREE.Group(), q = new Geo(-1); pinch(q, [-.004, .002, 0], [-.62, -.52, .72], S.skin, () => { cuffs(q, .048); sleeve(q, .048, .5, S.coatT, S.coat, 5); }); lh.add(this.vmesh(q, mat, { free: 1 })); lh.visible = false; this.vm.add(lh); }
    if (id === 'rationalist') { const lh = this.left = new THREE.Group(), q = new Geo(-1); q.mat('fabric', S.coat); q.tube([-.118, -.262, -.392], [-.21, -.52, -.24], .033, .05, 10); q.mat('linen', S.cuff); q.tube([-.1165, -.255, -.393], [-.121, -.268, -.389], .031, .031, 10); q.mat('skin', S.skin); q.tube([-.112, -.222, -.398], [-.12, -.262, -.391], .029, .025, 16, { caps: true }); q.push(-.106, -.192, -.400); q.ball(0, 0, 0, .037, 20, 1.2, .40); q.pop(); for (let i = 0; i < 4; i++) { const y = -.207 + i * .0195, r = [.0074, .0084, .0088, .0084][i], o = [-.004, 0, .001, -.002][i]; digit(q, [[-.098, y - .004, -.401], [-.069 + o * .4, y, -.3935], [-.0605 + o * .4, y + .002, -.377], [-.0705 + o, y + .003, -.3672]], r, r * .82, [[.3, 0, -1], [.75, 0, .75]], S.skin); } digit(q, [[-.128, -.228, -.396], [-.1475, -.200, -.388], [-.1505, -.172, -.374], [-.1405, -.150, -.3655]], .0112, .0088, [[-1, 0, .1], [-.55, 0, .9]], S.skin); q.mat('plain', 0x101113); q.box(-.105, -.215, -.375, .076, .155, .009, { b: .004 }); lh.add(this.vmesh(q, mat, { free: 1 })); const sm = new THREE.MeshBasicMaterial({ map: this.phoneTex, fog: false }); sm.onBeforeCompile = sh => { sh.uniforms.uAOn = G.uAOn; sh.vertexShader = 'uniform float uAOn;\n' + sh.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n' + DEPTH); }; const s = this.screen = new THREE.Mesh(new THREE.PlaneGeometry(.069, .1294), sm); s.position.set(-.105, -.1375, -.3695); lh.add(s); lh.visible = false; this.vm.add(lh); }
    // a hand for each thing that can be held; the right one is the left one mirrored
    { const flames = this.flames = { L: {}, R: {} }, put = (mirror, side) => { const o = this['h' + side] = new THREE.Group(); o.visible = false; o.scale.x = mirror; let H0 = null; for (const k of ITEMS) { const e = new THREE.Group(), src = this.items?.[k]; e.position.set(-.155, HAND[k], -.47); e.visible = false; if (src) { e.userData = src.userData; const f = e.userData; for (const c of src.children) if (c !== f.body && !c.userData.fl) e.add(c.clone()); if (f.body) { const b = f.body.clone(); e.add(b); e.userData = { ...f, body: b }; } } else { if (H0) e.add(H0.clone()); else { const q = new Geo(-1); pinch(q, [0, 0, 0], [-.42, -.62, .72], S.skin, () => { cuffs(q, HAND.w[id]); sleeve(q, HAND.w[id], .5, S.coatT, S.coat, 5); }); e.add(H0 = this.vmesh(q, mat, { free: 1 })); } itemGeo(e, k, (q, m = mat) => this.vmesh(q, m, { free: 1 })); } if (e.userData.body) { const f = flames[side][k] = this.flameMesh(); f.userData.fl = 1; e.add(f); } o.add(e); o.userData[k] = e; } this.vm.add(o); return o; };
      this.items = null; const L = put(1, 'L'); this.items = L.userData; put(-1, 'R'); this.items = null; }
    this.app = 'camera'; this.lh = 0; this.sh = { L: { k: 0, v: null }, R: { k: 0, v: null } }; this.swap = this.free = this.touch = this.steady = this.hit = 0;
  }
  vmesh(b, m, o = {}) { return b.mesh(m, { held: true, dynamic: true, cast: false, dbl: true, def: m.glow && !o.free ? { EMIT: 1 } : o.free ? { FREE: 1 } : undefined, lamp: o.lamp }); }
  // points on the frosted tube, for working out what its light reaches on the hand and the torch
  tubeLight(rx) { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, .05, 0, 'YXZ')).setPosition(.215, -.222, -.42), p = new THREE.Vector3(), q = new THREE.Vector3(); this.tubeAt = new THREE.Vector3(0, -.040, -.0955).applyMatrix4(m); return { area: 2 * Math.PI * .042 * .092, at: (u, v) => { const a = u * 6.28319; q.set(Math.sin(a), 0, Math.cos(a)); p.copy(q).multiplyScalar(.0424).add(V.set(0, -.085 + v * .092, -.0955)); return [p.clone().applyMatrix4(m).toArray(), q.clone().transformDirection(m).toArray()]; } }; }
  // brightness across the beam, from the middle out
  prof() { const C = this.C, M = this.g.S?.lantern && C.lantern ? C.lantern : C.torch, S = M.shape; this.M = M; const t = this.pt0 ??= (() => { const t = new THREE.DataTexture(new Uint16Array(1024), 256, 1, THREE.RGBAFormat, THREE.HalfFloatType); /* finer than bytes: close to something pale the edge of the light would fall off in steps */ t.minFilter = t.magFilter = THREE.LinearFilter; return G.tProf.value = t; })(), a = t.image.data; for (let i = 0; i < 256; i++) { const x = i / 255; let k = 0; while (k < S.length - 2 && x > S[k + 1][0]) k++; const f = clamp((x - S[k][0]) / (S[k + 1][0] - S[k][0])), v = lerp(S[k][1], S[k + 1][1], f * f * (3 - 2 * f)); a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = THREE.DataUtils.toHalfFloat(v); a[i * 4 + 3] = 15360; } t.needsUpdate = true; G.uTMax.value = M.half * Math.PI / 180; G.uTReach.value = M.reach; }
  flameMesh() { const m = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uAOn: G.uAOn, k: { value: 1 } }, vertexShader: `varying vec2 u; uniform float uTime,uAOn; void main(){ u=uv; vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.); p.xy+=position.xy; p.x+=sin(uTime*11.)*.0035*uv.y*uv.y; gl_Position=projectionMatrix*p; ${DEPTH} }`, fragmentShader: 'varying vec2 u; uniform float k; void main(){ vec2 p=vec2((u.x-.5)*2.,u.y); float w=.75*pow(1.-p.y,.6)*smoothstep(-.05,.28,p.y); float a=smoothstep(w,w*.35,abs(p.x)); vec3 c=mix(vec3(3.2,1.1,.18),vec3(3.6,2.7,1.3),a*smoothstep(.0,.5,1.-p.y)); c=mix(c,vec3(.2,.4,1.4),smoothstep(.2,.0,p.y)); gl_FragColor=vec4(c*a*k,1.); }' }); const e = new THREE.Mesh(new THREE.PlaneGeometry(.018, .040).translate(0, .016, 0), m); e.frustumCulled = false; return e; }
  // ---- per-frame
  update(dt, inp, P) {
    this.t += dt; const S = this.g.S, C = this.C, T = C.torch, A = this.g.audio; const foot = this.g.mode === 'foot'; this.vm.visible = foot; let slow = 1; this.cranking = false;
    if (foot) {
      if (this.free > 0) this.free -= dt; this.steady = Math.max(0, this.steady - dt); this.hit = Math.max(0, this.hit - dt * 3.2);
      const busy = this.swap || this.free > 0, held = this.side('torch');
      if (!this.g.bag?.open) {
        if (!busy && inp.pressed('KeyQ')) { const l = S.L; S.L = S.R; S.R = l; if (S.L || S.R) A.play('pick', null, .35); this.fit(); }
        if (!busy && inp.pressed('KeyF')) this.drop(S.R ? 'R' : 'L');
        if (!busy && inp.pressed('Mouse0')) this.click();
        if (S.R?.k === 'phone' && inp.pressed('Mouse2')) this.nextApp();
        else if (held && inp.pressed('Mouse2') && !busy) { if (C.lantern) { S.lantern = !S.lantern; A.play('click'); this.prof(); } else if (T.kind !== 'crank') this.smack(); }
        // winding takes both hands: what the other one holds is put away first
        if (T.kind === 'crank' && held && S.R?.k !== 'phone' && inp.down('Mouse2') && S.charge < 1) { slow = T.crankSpeed; if (this.clearHand(held)) { this.cranking = true; const o = S.charge; S.charge = Math.min(1, S.charge + dt / T.refill); this.ck = (this.ck || 0) + dt; if (this.ck > .16) { this.ck = 0; A.play('crank', null, .8); } if (S.charge >= 1 && o < 1) A.play('click'); } }
        if (T.kind === 'battery' && inp.pressed('KeyR') && !busy) { if (!this.count('battery')) this.g.ui.help('No spare batteries', 2); else if (S.charge >= .98) this.g.ui.help('These batteries are still fresh', 2); else if (!held && !S.have.torch) this.g.ui.help('The torch is not here', 2); else { if (!held) this.hold(this.pull({ k: 'torch' })); this.clearHand(this.side('torch')); this.swap = 1.7; A.play('click'); } }
      }
      if (this.swap) { this.swap -= dt; if (this.swap <= 0) { this.swap = 0; S.spares--; S.charge = 1; S.torchOn = true; A.play('click'); this.g.lowSaid = false; } }
      this.handsFull(dt, inp, P);
      if (S.torchOn && !this.cranking && !this.swap && this.side('torch') && S.charge > 0) { if (!this.g.debug.torch) S.charge = Math.max(0, S.charge - dt / T.charge); if (S.charge < T.lowAt && !this.g.lowSaid) { this.g.lowSaid = true; this.g.say('battery_low'); } if (!S.charge) { A.play('click', null, .5); this.g.say('battery_out'); } }
    }
    else for (const s of ['L', 'R']) { const q = this.src[s]; q.on = false; q.power = q.level = 0; }
    // beam
    const ts = this.side('torch'), up = ts && this.sh[ts].v === 'torch' && this.sh[ts].k > .85, on = foot && S.torchOn && !this.cranking && !this.swap && up && S.charge > 0; if (this.M !== (S.lantern && C.lantern ? C.lantern : T)) this.prof(); let k = on ? 1 : 0; const low = clamp(S.charge / T.lowAt); if (on) { const f = (T.flicker + (1 - low) * .5) * (this.steady > 0 ? .12 + .88 * smooth(5, 0, this.steady) : 1) + this.hit * .9; const n = noise(this.t * 14, 2), m = noise(this.t * .9, 7), q = noise(this.t * 31, 4); k = lerp(.5, 1, low) * (1 - f * .22 * n); if (f > .1 && m > .74) { k *= q > .5 ? 1 : .12; if (q > .5 !== this.lq) { this.lq = q > .5; if (Math.random() < .3) A.play('flick', null, .7); } } }
    this.k = damp(this.k || 0, k, 34, dt); const cam = this.g.camera, L = this.g.bal.look, on1 = this.k > .004; let half, mode, reach, tint = this.tint ??= new THREE.Color();
    if (foot) {
      const M = this.M, tr = this.g.tremble || 0; mode = M.half > 90 ? 1 : 0; half = M.half; reach = M.reach; const want = V.set(0, 0, -1).applyQuaternion(cam.quaternion); want.x += (noise(this.t * 9, 1) - .5) * .05 * tr; want.y += (noise(this.t * 9, 3) - .5) * .05 * tr - .035; this.dir.lerp(want, 1 - Math.exp(-11 * dt)).normalize(); this.tx = damp(this.tx ?? .17, ts === 'L' ? -.17 : .17, 12, dt); this.pos.set(this.tx, -.19, -.12).applyQuaternion(cam.quaternion).add(cam.position); if (this.g.cut) this.dir.copy(want).normalize();
      // how far off the thing in front is: the hand eases the beam off a wall at arm's length
      const H = this.g.house, ins = P.space > 0, hit = (x, y, z) => ins && H ? H.hits(x, z, P.p.y, .05) : P.solid(x, z, P.p.y); let hd = 9; for (let q = .5; q < 9; q += .3) { const x = cam.position.x + this.dir.x * q, y = cam.position.y + this.dir.y * q, z = cam.position.z + this.dir.z * q; if (y < P.p.y + .05 || ins && y > P.p.y + 2.8 || hit(x, y, z)) { hd = q; break; } } this.reachD = damp(this.reachD, hd, 12, dt);
      const near = mode ? 1 : Math.min(1, M.near + this.reachD / 6 * (1 - M.near)); tint.set(M.color); G.uTC.value.copy(tint).multiplyScalar(on1 ? M.power * this.k * near : 0); G.uTReach.value = reach;
      const fd = mode ? .2 : Math.min(this.reachD * .5, 2.5); G.uFC.value.copy(tint).multiplyScalar(M.power * this.k * L.outdoorFill * (mode ? 9 : 1)); G.uFP.value.set(cam.position.x + this.dir.x * fd, cam.position.y + this.dir.y * fd, cam.position.z + this.dir.z * fd, 3.4);
      this.dark = damp(this.dark ?? 0, this.k > .05 || this.match ? 0 : S.L?.k === 'glow' || S.R?.k === 'glow' ? .6 : 1, this.k > .05 ? 6 : .9, dt); G.uHeld.value = idx(P.space || 0); G.uHandC.value.copy(tint); G.uHandK.value = mode ? 0 : L.hand * this.k * Math.sqrt(M.power / 250) / (1 + this.reachD * this.reachD * .10); G.uLanC.value.copy(tint).multiplyScalar(this.id === 'rationalist' ? L.handLantern * this.k * (mode ? 1 : .012) : 0); if (this.tubeAt) G.uLanP.value.copy(this.tubeAt).applyMatrix4(this.right.matrixWorld); this.lens.emissiveIntensity = mode ? .02 : .02 + this.k * 14; this.lensM.visible = !mode && this.k > .03; if (this.tube) { this.tube.emissiveIntensity = mode ? this.k * 5 : 0; this.tubeM.visible = !!mode && this.k > .03; }
    } else { // headlamps
      const c = this.g.car.group, k = this.g.mode === 'title' ? .35 : this.g.mode === 'drive' ? this.g.drive.head ?? 1 : 0; mode = 2; half = 34; reach = 95; this.pos.set(0, .80, -2.42).applyMatrix4(c.matrixWorld); this.dir.set(.2, .1, -22).applyMatrix4(c.matrixWorld).sub(this.pos).normalize(); G.uTReach.value = reach; tint.set(0xfff0d8); G.uTC.value.copy(tint).multiplyScalar(k * 95); G.uFC.value.copy(tint).multiplyScalar(k * .05); G.uFP.value.copy(this.pos).addScaledVector(this.dir, 5); G.uFP.value.w = 7; G.uHandK.value = 0; this.dark = 0;
    }
    G.uTP.value.copy(this.pos); G.uTD.value.copy(this.dir); this.lit = foot ? on1 : G.uTC.value.r > 0; if (this.lit) this.g.pipe.aim(this.pos, this.dir, half, mode, reach); if (foot) this.hands(dt, P); return slow;
  }
  // ---- what the two hands hold: S.L and S.R are { k: 'torch' | 'phone' | 'match' | 'candle' | 'glow' | …, t: seconds left, lit }, or nothing.
  // The right hand is the one that is used first. What is not in a hand is in a pocket, and only counted there; what has been
  // dropped lies in S.out until somebody takes it.
  get L() { return this.g.S.L; } get R() { return this.g.S.R; }
  get match() { const S = this.g.S; return S.L?.lit ? S.L : S.R?.lit ? S.R : null; }
  side(k) { const S = this.g.S; return S.R?.k === k ? 'R' : S.L?.k === k ? 'L' : null; }
  full(k) { return k === 'match' ? this.g.bal.match.burn : this.g.bal.candle.burn; }
  long(it) { const B = this.g.bal; return it.k === 'match' ? .25 + .75 * clamp(it.t / B.match.burn) : it.k === 'candle' ? Math.max(.03, it.t / B.candle.burn) : 1; }
  bright(it) { return Math.min(1, (it.born ?? 1) * 3) * clamp(it.t / 1.2, .25, 1); }
  // S.holders is how many there are in all, apart from an empty one in a hand. The first goes to the right hand's candle
  fit() { const S = this.g.S, r = S.R?.k === 'candle', l = S.L?.k === 'candle'; for (const [a, b] of ['LR', 'RL']) if (S[a]?.k === 'candle' && S[b]?.k === 'holder') { S[b] = null; S.holders++; } if (r) S.R.holder = S.holders > 0; if (l) S.L.holder = S.holders > (r ? 1 : 0); }
  // how many of something there are, in pockets and hands together
  count(k) { const S = this.g.S, h = [S.L, S.R].filter(q => q?.k === k).length; return h + ({ battery: S.spares, match: S.matches + S.sticks.length, candle: S.candles + S.stubs.length, glow: S.glow, letter: S.letters, torch: S.have.torch, phone: S.have.phone, holder: S.holders }[k] ?? 0); }
  hasKey(n) { const S = this.g.S; return S.keys.includes(n) || S.L?.name === n || S.R?.name === n; }
  // what is in the pockets, one line for each sort of thing: { k, n, t }
  pockets() {
    const S = this.g.S, o = []; if (S.have.torch) o.push({ k: 'torch', n: 1 }); if (S.have.phone) o.push({ k: 'phone', n: 1 }); if (S.matches) o.push({ k: 'match', n: S.matches, t: this.full('match') }); for (const t of [...S.sticks].sort((a, b) => b - a)) o.push({ k: 'match', n: 1, t, used: 1 });
    if (S.candles) o.push({ k: 'candle', n: S.candles, t: this.full('candle') }); for (const t of [...S.stubs].sort((a, b) => b - a)) o.push({ k: 'candle', n: 1, t, used: 1 }); const spare = S.holders - [S.L, S.R].filter(q => q?.k === 'candle' && q.holder).length; if (spare > 0) o.push({ k: 'holder', n: spare });
    if (S.spares) o.push({ k: 'battery', n: S.spares }); if (S.glow) o.push({ k: 'glow', n: S.glow }); if (S.letters) o.push({ k: 'letter', n: S.letters }); for (const name of S.keys) o.push({ k: 'key', n: 1, name }); return o;
  }
  // take one of a sort out of the pocket
  pull(e) {
    const S = this.g.S, k = e.k, it = { k }; if (k === 'torch' || k === 'phone') S.have[k] = 0; else if (k === 'match' || k === 'candle') { const L = k === 'match' ? S.sticks : S.stubs; if (e.used) { L.splice(L.indexOf(e.t), 1); it.t = e.t; } else { k === 'match' ? S.matches-- : S.candles--; it.t = this.full(k); } it.lit = 0; }
    else if (k === 'key') { S.keys.splice(S.keys.indexOf(e.name), 1); it.name = e.name; } else S[{ battery: 'spares', holder: 'holders', glow: 'glow', letter: 'letters' }[k]]--; if (k === 'glow') it.t = 1; return it;
  }
  // and put one in
  keep(it) {
    const S = this.g.S, k = it.k; if (k === 'torch' || k === 'phone') S.have[k] = 1; else if (k === 'matches') S.matches += it.n; else if (k === 'match' || k === 'candle') { if (it.t >= this.full(k)) k === 'match' ? S.matches++ : S.candles++; else if (it.t > 0) (k === 'match' ? S.sticks : S.stubs).push(it.t); }
    else if (k === 'key') S.keys.push(it.name); else S[{ battery: 'spares', holder: 'holders', glow: 'glow', letter: 'letters' }[k]]++; }
  // putting something away puts it out and stops its time; it has to be lit again
  stow(side, quiet) { const S = this.g.S, it = S[side]; if (!it) return; S[side] = null; if (it.lit && !quiet) this.g.audio.play('puff', null, .7); this.keep(it); this.fit(); }
  // into the right hand. What was there moves to the left one, and if both were full, the one that goes with the new thing stays
  hold(it) {
    const S = this.g.S, fire = it.k === 'match' || it.k === 'candle'; if (S.R && S.L) { const want = it.k === 'match' ? ['candle'] : it.k === 'candle' ? ['match', 'candle'] : ['torch'], good = s => { const q = S[s], i = want.indexOf(q.k); return i < 0 ? (q.k === 'torch' ? .5 : 0) : 3 - i + (q.lit ? 1 : 0); }, out = good('R') >= good('L') ? 'L' : 'R'; if (S[out].k === 'torch' && fire) S.back = 1; this.stow(out); }
    if (S.R) S.L = S.R; S.R = it; this.touch = 0; this.fit(); return it;
  }
  // a torch that was pocketed to make room for a flame comes back when the hand is free again
  again() { const S = this.g.S; if (!S.back || !S.have.torch) return; const s = !S.R ? 'R' : !S.L ? 'L' : null; if (s) { S[s] = this.pull({ k: 'torch' }); S.back = 0; } }
  // chosen in the inventory
  pick(e) {
    const g = this.g; if (this.swap || this.cranking) return; if (e.k === 'torch') g.S.back = 0; this.hold(this.pull(e)); g.audio.play('pick', null, .5);
    const T = this.C.torch; g.ui.help({ torch: 'Left click: on, off' + (this.C.lantern ? ' · Right click: beam or lantern' : T.kind === 'crank' ? ' · Hold right click: wind it' : ' · Right click: give it a smack'), match: 'Left click: strike it, or put it out', candle: 'Left click: light it with a match, or put it out', phone: 'Left click: photograph · Right click: gallery, music', holder: 'It holds a candle, and saves your fingers', battery: 'R: put them in the torch' }[e.k] ?? 'F: drop it', 4);
  }
  // left click: the right hand first, and the left one if the right has nothing to do
  click() { const S = this.g.S; for (const s of ['R', 'L']) if (S[s] && this.useHeld(S[s], s)) return; }
  useHeld(it, s) {
    const g = this.g, S = g.S, A = g.audio, o = s === 'R' ? 'L' : 'R';
    if (it.k === 'torch') { S.torchOn = !S.torchOn; A.play('click'); if (S.torchOn && S.charge <= 0) g.say('battery_out', { gap: 20 }); return true; }
    if (it.k === 'phone') { if (this.app === 'camera') { if (this.sh[s].k > .9) { this.snap = true; A.play('shutter'); } } else if (this.app === 'gallery') { const n = S.photos?.length || 1; this.gi = ((this.gi ?? n) - 1 + n) % n; } else { this.track = this.track == null ? 0 : this.track + 1 > 2 ? null : this.track + 1; A.music(this.track); } return true; }
    if (it.k === 'match') { if (it.done) return true; it.lit = it.lit ? 0 : 1; it.born = 0; this.touch = 0; A.play(it.lit ? 'match' : 'puff', null, it.lit ? 1 : .7); return true; }
    if (it.k === 'candle') {
      if (it.lit) { it.lit = 0; A.play('puff', null, .7); return true; } if (S[o]?.lit) return true; if (S[o]?.k === 'match') return this.useHeld(S[o], o);
      if (!it.holder && it.t <= g.bal.candle.fingers) { g.ui.help('What is left of the candle is too short to hold without a candle holder', 3); return true; }
      // only a match, or another candle, lights it: the other hand strikes one if there is one
      const m = this.pockets().filter(q => q.k === 'match').at(-1); if (!m) { if (!g.say('match_none', { gap: 6 })) g.ui.help('It takes a match, or another candle, to light it', 3); return true; } if (S[o]?.k === 'torch') S.back = 1; this.stow(o); S[o] = this.pull(m); return this.useHeld(S[o], o); }
    return false;
  }
  nextApp() { this.app = { camera: 'gallery', gallery: 'music', music: 'camera' }[this.app]; if (this.app === 'gallery') this.gi = (this.g.S.photos?.length || 1) - 1; this.g.audio.play('beep'); this.g.ui.help({ camera: 'Left click: photograph', gallery: 'Left click: the one before', music: 'Left click: next song' }[this.app] + ' · Right click: next', 4); }
  // a bad contact: a blow with the flat of the hand, and it burns steadily for a while
  smack() { const g = this.g; if (this.hit > .3) return; this.hit = 1; this.steady = lerp(...this.C.torch.smack, Math.random()); g.audio.play('smack', null, .5); g.audio.play('click', null, .5); g.shake(.12); }
  // both hands are needed: the other one puts away what it has, and it is a moment before it is there
  clearHand(s) { const o = s === 'R' ? 'L' : 'R', S = this.g.S; if (!S[o]) return this.free <= 0; this.stow(o); this.free = .45; return false; }
  // let go of something: out of a hand, or straight out of the pocket
  drop(side, it) {
    const g = this.g, S = g.S, P = g.player, H = g.house; if (side) { it = S[side]; if (!it) return; S[side] = null; } if (it.lit) g.audio.play('puff', null, .7); if (it.k === 'candle' && it.holder) S.holders--; if (it.k === 'torch') { S.torchOn = false; S.back = 0; } this.fit();
    const f = new THREE.Vector3(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)), r = side === 'L' ? -.16 : .16, at = new THREE.Vector3(); let k = .42; for (; k > 0; k -= .07) { at.set(P.p.x + f.x * k - f.z * r, g.camera.position.y - .34, P.p.z + f.z * k + f.x * r); if (P.space ? !H.hits(at.x, at.z, P.p.y, .09) : !P.solid(at.x, at.z, P.p.y)) break; } if (k <= 0) at.set(P.p.x, g.camera.position.y - .34, P.p.z);
    this.again(); return H.loose.drop(it, at, f.multiplyScalar(k > .3 ? 1.1 : .1).add(P.vel).setY(.4));
  }
  dropFrom(e) { if (e.k === 'match' && !e.used) { const S = this.g.S, n = Math.min(S.matches, this.g.bal.match.perBox); S.matches -= n; return this.drop(null, { k: 'matches', n }); } return this.drop(null, this.pull(e)); }
  // something that lay about: the torch goes to a hand, everything else to a pocket
  pickUp(it) {
    const S = this.g.S, k = it.k, q = { k }; for (const a of ['t', 'n', 'name']) if (it[a] !== undefined) q[a] = it[a]; if (k === 'match' || k === 'candle') q.lit = 0; if (it.holder && k === 'candle') S.holders++; this.g.audio.play(k === 'key' ? 'keys' : 'pick', null, .8);
    if (k === 'torch' && (!S.R || !S.L)) S[S.R ? 'L' : 'R'] = q; else this.keep(q); this.fit(); this.g.ui.help((k === 'key' ? it.name : NAMES[k][0].toUpperCase() + NAMES[k].slice(1)) + (k === 'torch' ? '' : ' · Tab: take it out'), 3);
  }
  handsFull(dt, inp, P) {
    const g = this.g, S = g.S, A = g.audio, B = g.bal; if (!this.swap && !this.cranking && !(this.free > 0)) this.again();
    // a lit match, or a candle that is burning, lights a candle in the other hand
    const pair = [['L', 'R'], ['R', 'L']].find(([a, b]) => S[a]?.lit && S[b]?.k === 'candle' && !S[b].lit && (S[a].k === 'match' || S[b].born === undefined)); if (pair && S[pair[0]].born > .35) { this.touch += dt; if (this.touch > .55) { const c = S[pair[1]], by = S[pair[0]]; c.lit = 1; c.born = 0; this.touch = 0; if (by.k === 'match') by.done = .35; } } else this.touch = 0;
    const out = !P.space; for (const s of ['L', 'R']) {
      const it = S[s], src = this.src[s]; if (!it || it.k !== 'glow' && !it.lit) { src.on = false; src.power = src.level = 0; continue; } const M = it.k === 'glow' ? B.glow : { ...B[it.k], ...(it.k === 'match' && this.C.match) }; it.born = (it.born ?? 0) + dt; let e = 1;
      if (it.k !== 'glow') {
        it.t -= dt; const risk = (out ? M.windOutPerSecond * (.4 + g.gust) : M.draughtOutPerSecond) + (P.speed > 2.4 ? M.runOutPerSecond : 0); src.on = false;
        if (it.done && (it.done -= dt) <= 0) { it.done = 0; this.stow(s); continue; }
        // burnt down: the next match is already between the fingers, but it has to be struck
        if (it.t <= 0) { S[s] = null; this.fit(); A.play('puff', null, .5); const m = it.k === 'match' && this.pockets().filter(q => q.k === 'match').at(-1); if (m) S[s] = this.pull(m); continue; }
        if (it.k === 'candle' && !it.holder && it.t <= B.candle.fingers) { this.drop(s); g.ui.help('The flame reached your fingers, and you dropped the candle', 4); continue; }
        if (it.born > .8 && Math.random() < risk * dt) { A.play('puff', null, .7); it.lit = 0; if (!g.say('match_blown', { gap: 25 })) g.ui.help(it.k === 'match' ? 'The match went out' : 'The candle went out', 2); continue; } e = this.bright(it); }
      const p = V.set(s === 'L' ? -.12 : .12, it.k === 'match' ? -.09 : -.06, -.5).applyQuaternion(g.camera.quaternion).add(g.camera.position); Object.assign(src, { x: p.x, y: p.y, z: p.z, ...this.where(p, P), power: M.power * e, color: it.k === 'glow' ? 0x3cff5a : 0xffa24a, candle: it.k !== 'glow', range: M.reach * 1.9, on: true }); }
  }
  // the hand reaches ahead of the feet: in a doorway the flame is already in the next room, and lights that one, and this one back through the door
  where(p, P) { const H = this.g.house, id = P.space || 0, here = H?.portalsOf(id) || [], c = this.g.camera.position; for (const q of here) { if (q.open() < .2) continue; const x = q.max[0] - q.min[0] < q.max[2] - q.min[2], a = x ? 'x' : 'z', b = x ? 'z' : 'x', i = x ? 0 : 2, m = (q.min[i] + q.max[i]) / 2, t = (m - c[a]) / (p[a] - c[a]); if (!(t >= 0 && t <= 1)) continue; const v = c[b] + (p[b] - c[b]) * t; if (v > q.min[2 - i] && v < q.max[2 - i] && c.y - P.p.y < 3 && P.p.y > q.min[1] - 1 && P.p.y < q.max[1]) return { space: q.space ?? 0, portals: H.portalsOf(q.space ?? 0) }; } return { space: id, portals: here }; }
  // every flame in the hands goes out
  out() { const S = this.g.S; for (const s of ['L', 'R']) { const q = this.src[s]; q.on = false; q.power = q.level = 0; if (S[s]?.lit) { S[s].lit = 0; S[s].done = 0; } } }
  // called after the frame is drawn, so the viewfinder shows the real picture
  phoneDraw(dt, canvas) {
    if (this.id !== 'rationalist' || !this.left.visible) return; if ((this.pt = (this.pt || 0) - dt) > 0 && !this.snap) return; this.pt = .09; const g = this.phoneCv.getContext('2d'), S = this.g.S, W = 256, H = 480; g.fillStyle = '#07090a'; g.fillRect(0, 0, W, H); g.fillStyle = '#9aa4a0'; g.font = '13px sans-serif'; g.textAlign = 'left'; g.fillText('No service', 12, 20); g.textAlign = 'right'; g.fillText(this.g.clock(), W - 12, 20); g.textAlign = 'center';
    const shot = (c, x, y, w, h) => { const a = w / h, ch = c.height * .72, cw = Math.min(c.width, ch * a); g.drawImage(c, (c.width - cw) / 2, (c.height - ch) / 2, cw, ch, x, y, w, h); };
    if (this.app === 'camera') { shot(canvas, 0, 32, W, 360); if (this.snap) { this.snap = false; const p = document.createElement('canvas'); p.width = 256; p.height = 360; p.getContext('2d').drawImage(this.phoneCv, 0, 32, 256, 360, 0, 0, 256, 360); (S.photos ??= []).push(p); if (S.photos.length > 12) S.photos.shift(); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(0, 32, W, 360); } g.strokeStyle = '#dfe6e2'; g.lineWidth = 3; g.beginPath(); g.arc(W / 2, 434, 24, 0, 7); g.stroke(); g.fillStyle = '#dfe6e2'; g.beginPath(); g.arc(W / 2, 434, 18, 0, 7); g.fill(); const l = S.photos?.at(-1); if (l) g.drawImage(l, 16, 412, 34, 46); }
    else if (this.app === 'gallery') { const p = S.photos?.[this.gi]; if (p) { g.drawImage(p, 0, 40, W, 360); g.fillStyle = '#9aa4a0'; g.fillText(`${this.gi + 1} / ${S.photos.length}`, W / 2, 440); } else { g.fillStyle = '#6a7470'; g.fillText('No photographs', W / 2, 240); } }
    else { g.fillStyle = '#22312c'; g.fillRect(48, 90, 160, 160); g.strokeStyle = '#7fae98'; g.lineWidth = 2; for (let i = 0; i < 20; i++) { const h = this.track == null ? 3 : 10 + noise(this.t * 4 + i, i) * 90; g.beginPath(); g.moveTo(58 + i * 7.4, 170 - h / 2); g.lineTo(58 + i * 7.4, 170 + h / 2); g.stroke(); } g.fillStyle = '#dfe6e2'; g.font = '17px sans-serif'; g.fillText(this.track == null ? 'Paused' : TRACKS[this.track], W / 2, 300); g.font = '12px sans-serif'; g.fillStyle = '#7a8480'; g.fillText('Downloaded · 3 tracks', W / 2, 324); }
    this.phoneTex.needsUpdate = true;
  }
  hands(dt, P) {
    const g = this.g, S = g.S, w = P.speed, b = P.bob, a = Math.min(1, w / 2.6), tr = g.tremble || 0; const R = this.right, sway = this.sw ??= { x: 0, y: 0 }; sway.x = damp(sway.x, clamp(-P.ldx * .0016, -.03, .03), 9, dt); sway.y = damp(sway.y, clamp(P.ldy * .0016, -.03, .03), 9, dt); const tx = (noise(this.t * 13, 11) - .5) * .008 * tr, ty = (noise(this.t * 13, 12) - .5) * .008 * tr; const br = Math.sin(this.t * 1.5) * .0022, ph = this.id === 'rationalist';
    // each hand goes down with what it held before it comes up with something else
    R.visible = false; if (this.left) this.left.visible = false;
    for (const s of ['L', 'R']) { const it = S[s], h = this.sh[s], oh = this.sh[s === 'L' ? 'R' : 'L'], o = this['h' + s], want = it ? it.k === 'candle' && it.holder ? 'holder' : it.k === 'holder' ? 'dish' : it.k : null, m = s === 'L' ? 1 : -1; if (h.v !== want && h.k < .06) h.v = (want === 'torch' || want === 'phone') && oh.v === want ? null : want; /* there is one of each: it leaves one hand before it is in the other */ h.k = damp(h.k, want && h.v === want ? 1 : 0, h.v === want ? 8 : 12, dt); if (h.k < .06 && !want) h.v = null;
      if (h.v === 'torch' && h.k > .03) { // modelled for the right hand; the left one has it the other way round
        const d = -m, lower = this.cranking ? .02 : this.swap ? .16 : 0; this.low = damp(this.low || 0, lower, 8, dt); const l = this.low + (1 - h.k) * .42, x = ph ? -.008 : 0; R.visible = true; R.scale.x = d; R.position.set(d * x + Math.cos(b) * .008 * a + sway.x + tx, -Math.abs(Math.sin(b)) * .010 * a + sway.y + br + ty - l + (ph ? .030 : .020) - this.hit * .035 * Math.sin(this.hit * 9), ph ? -.075 : -.02); R.rotation.set(-l * 1.2 + this.hit * .16 * Math.sin(this.hit * 12), sway.x * .8, 0); }
      if (h.v === 'phone' && this.left && ph && h.k > .02) { const l = this.left; l.visible = true; l.scale.x = m; this.screen.scale.x = m; l.position.set(m * .055 + Math.cos(b + 1) * .006 * a - sway.x * .4 + tx, .06 - Math.abs(Math.sin(b + 1)) * .006 * a - br + ty - (1 - h.k) * .34, .07); }
      o.visible = h.k > .02 && !!o.userData[h.v]; if (!o.visible) continue; for (const k in o.userData) o.userData[k].visible = k === h.v; if (it?.k === 'key') showKey(o.userData.key, it.name);
      const near = this.touch > 0 ? smooth(0, .35, this.touch) : 0; o.position.set(Math.cos(b + 1) * .006 * a - sway.x * .4 + tx + m * near * .085, -Math.abs(Math.sin(b + 1)) * .006 * a - br + ty - (1 - h.k) * .34 + (it?.k === 'match' && near ? .055 * near : 0), 0); o.rotation.z = m * near * -.12;
      const f = this.flames[s][h.v], U = o.userData[h.v].userData; if (f) { const l = it ? this.long(it) : .5; U.body.scale.y = l; f.position.copy(U.top); f.position.y = U.base + (U.top.y - U.base) * l - .004; f.visible = !!it?.lit; if (it?.lit) { const e = this.bright(it); f.material.uniforms.k.value = e; f.scale.set(1.1, (.5 + .5 * e) * (h.v === 'match' ? 1 : 1.15), 1); } } }
    if (this.crank) { const L = this.left, d = R.scale.x; this.lh = damp(this.lh, this.cranking ? 1 : 0, 9, dt); const need = this.cranking || S.charge < this.C.torch.lowAt; this.lev = damp(this.lev, need ? 1 : 0, 14, dt); this.lever.rotation.x = this.lev * 2.574; const c = this.crank.rotation; if (this.cranking) c.z -= dt * 13; else c.z = damp(c.z, Math.round(c.z / 6.28319) * 6.28319, 7, dt); this.knob.rotation.z = -c.z; L.visible = this.lh > .02 && R.visible; if (L.visible) { R.updateMatrix(); this.vm.updateWorldMatrix(true, false); this.knob.updateWorldMatrix(true, false); this.vm.worldToLocal(this.knob.localToWorld(V.set(0, 0, .011))); L.scale.x = d; L.position.set(V.x, V.y - (1 - this.lh) * .3, V.z); } }
  }
}
export const TRACKS = ['Slow Trains', 'Small Hours', 'Low Tide'];
