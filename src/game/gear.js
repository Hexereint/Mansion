// Everything the three characters carry: torches, matches, phone, and the hands that hold them.
import { NOTES } from '../world/notes.js';
import * as THREE from 'three';
import { Geo } from '../gfx/geo.js';
import { MAT, U } from '../gfx/material.js';
import { G, idx } from '../gfx/light.js';
import { clamp, damp, lerp, noise, smooth } from '../core/util.js';
import { torch } from '../gfx/torches.js';
import { itemGeo, showKey, ITEMS } from './items.js';
import { Phone } from './phone.js';
import { arm, columns, RIG } from '../gfx/rig.js';
import { lies, poseOf, mat4 } from './limb.js';
const DEPTH = 'if(uAOn>-.5) gl_Position.z=gl_Position.z*.08-gl_Position.w*.92;';
const V = new THREE.Vector3(), V2 = new THREE.Vector3(), P0 = new THREE.Vector3(), Q0 = new THREE.Quaternion(), LIGHTS = ['torch', 'candle', 'glow', 'match']; // what the right hand holds, in the order of the keys 1 to 4
export class Gear {
  constructor(game) {
    this.g = game; this.pos = new THREE.Vector3(); this.cookies(); this.dir = new THREE.Vector3(0, 0, -1); this.vm = new THREE.Group(); game.camera.add(this.vm); game.scene.add(game.camera);
    this.t = 0; this.knobOff = new THREE.Vector3(); this.phone = new Phone(this);
    this.src = {}; for (const k of ['L', 'R']) this.src[k] = game.lamps.add({ x: 0, y: -99, z: 0, color: 0xffa24a, power: 0, range: 4, space: 0, on: false, candle: true, prio: 4 }); this.reachD = 4;
    this.phoneCv = document.createElement('canvas'); this.phoneCv.width = 512; this.phoneCv.height = 960; this.phoneTex = new THREE.CanvasTexture(this.phoneCv); this.phoneTex.colorSpace = THREE.SRGBColorSpace;
  }
  cookies() { const mk = f => { const c = document.createElement('canvas'); c.width = c.height = 256; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
    const H = this.headMap = mk(g => { g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); g.globalCompositeOperation = 'lighter'; for (const [x, y, rx, ry, a] of [[100, 142, 64, 26, .75], [156, 142, 64, 26, .75], [128, 150, 118, 44, .5], [128, 168, 124, 70, .22]]) { g.save(); g.translate(x, y); g.scale(rx, ry); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); } }); H.colorSpace = THREE.NoColorSpace; H.minFilter = THREE.LinearFilter; H.generateMipmaps = false; G.tHead.value = H; }
  equip(id) {
    this.id = id; const C = this.C = this.g.bal.characters[id]; this.vm.clear(); this.crank = this.left = null; this.prof(); const mat = MAT.std;
    // The arms are those from Blender, each closed round what it holds, and built where the eyes see them: x right, y up, -z ahead.
    const D = RIG.data[id], view = n => D.poses[n].view, R = this.right = new THREE.Group(), M = lies(id, 'torch', 1, true), put = (b, M, f) => { const e = M.elements; b.frame([e[12], e[13], e[14]], [e[0], e[1], e[2]], [e[4], e[5], e[6]], [e[8], e[9], e[10]]); f(b); b.pop(); return b; }, geo = () => new Geo(-1), body = b => torch(b, id, 'body', [3, 5, 7, 'beam', 'bulb', 'lantern']);
    // the right one with the torch. `held` moves as one piece
    const held = this.held = new THREE.Group(); R.add(held); held.add(this.vmesh(put(arm(geo(), id, 'torch', 1, view('torch')), M, body), mat, { lamp: id === 'rationalist' && this.tubeLight(M) }));
    this.lens = MAT.glow(); held.add(this.lensM = this.vmesh(put(geo(), M, q => torch(q, id, 'body', ['beam', 'bulb'], { glow: true, out: .0004 })), this.lens));
    if (id === 'rationalist') { this.tube = MAT.glow(); held.add(this.tubeM = this.vmesh(put(geo(), M, q => torch(q, id, 'body', ['lantern'], { glow: true, out: .0004 })), this.tube)); } this.vm.add(R);
    if (id === 'stranger') { // the winding lever folds into the back of the torch and snaps out when it is needed
      const F = new THREE.Group(), g = (o, k, x, y, z) => { const e = new THREE.Group(), q = geo(); e.position.set(x, y, z); torch(q, id, k, [3, 5, 7]); e.add(this.vmesh(q, mat, { free: 1 })); o.add(e); return e; }; F.matrixAutoUpdate = false; F.matrix.copy(M); held.add(F);
      this.crank = g(F, 'crank', 0, .0132, -.0176); this.lever = g(this.crank, 'lever', 0, 0, -.00616); this.knob = g(this.lever, 'knob', 0, -.044, .00187); this.lev = 0;
      // to wind it the torch comes before the chest: the same grip with the forearm of that pose, which takes over half way there
      const P = D.poses.wind, W = mat4(columns(P.item), P.at.map((v, i) => v + P.view[i])); this.way = { M, W, back: M.clone().invert(), p: [M, W].map(m => new THREE.Vector3().setFromMatrixPosition(m)), q: [M, W].map(m => new THREE.Quaternion().setFromRotationMatrix(m)) }; const h2 = this.held2 = new THREE.Group(); h2.add(this.vmesh(put(arm(geo(), id, 'wind', 1, P.view), W, body), mat)); h2.visible = false; R.add(h2); for (const h of [held, h2]) h.matrixAutoUpdate = false;
      const lh = this.left = new THREE.Group(), C = D.poses.crank; this.hub = new THREE.Vector3(-(C.at[0] + C.view[0]), C.at[1] + C.view[1], C.at[2] + C.view[2]); lh.add(this.vmesh(arm(geo(), id, 'crank', -1, C.view), mat, { free: 1 })); lh.visible = false; this.vm.add(lh); }
    if (id === 'rationalist') { const lh = this.left = new THREE.Group(), q = geo(), P = D.poses.phone; arm(q, id, 'phone', -1, [.105 - P.at[0], -.1375 - P.at[1], -.375 - P.at[2]]); q.mat('plain', 0x101113); q.box(-.105, -.215, -.375, .076, .155, .009, { b: .004 }); lh.add(this.vmesh(q, mat, { free: 1 })); const sm = new THREE.MeshBasicMaterial({ map: this.phoneTex, fog: false }); sm.onBeforeCompile = sh => { sh.uniforms.uAOn = G.uAOn; sh.vertexShader = 'uniform float uAOn;\n' + sh.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n' + DEPTH); }; const s = this.screen = new THREE.Mesh(new THREE.PlaneGeometry(.069, .1294), sm); s.position.set(-.105, -.1375, -.3695); lh.add(s); lh.visible = false; this.vm.add(lh); }
    // a hand for each thing that can be held; the right one is the left one mirrored. e: the arm and the thing, `it` the thing alone
    { const flames = this.flames = { L: {}, R: {} }, hands = {}, first = {}; for (const [side, mirror] of [['L', 1], ['R', -1]]) { const o = this['h' + side] = new THREE.Group(); o.visible = false; o.scale.x = mirror;
        for (const k of ITEMS) { const e = new THREE.Group(), it = new THREE.Group(), n = poseOf(k), src = first[k], H = hands[n]; e.visible = false; if (H) e.add(H.clone()); else e.add(hands[n] = this.vmesh(arm(geo(), id, n, -1, view(n)), mat, { free: 1 })); it.matrixAutoUpdate = false; it.matrix.copy(lies(id, k, -1, true)); e.add(it);
          if (src) { const f = src.userData; it.userData = { ...f }; for (const c of src.children) if (c !== f.body && !c.userData.fl) it.add(c.clone()); if (f.body) it.add(it.userData.body = f.body.clone()); } else { itemGeo(it, k, (q, m = mat) => this.vmesh(q, m, { free: 1 })); first[k] = it; }
          if (it.userData.body) { const f = flames[side][k] = this.flameMesh(); f.userData.fl = 1; it.add(f); } e.userData.it = it; o.add(e); o.userData[k] = e; } this.vm.add(o); } }
    this.lh = 0; this.sh = { L: { k: 0, v: null }, R: { k: 0, v: null } }; this.swap = this.free = this.touch = this.steady = this.hit = 0;
  }
  vmesh(b, m, o = {}) { return b.mesh(m, { held: true, dynamic: true, cast: false, dbl: true, def: m.glow && !o.free ? { EMIT: 1 } : o.free ? { FREE: 1 } : undefined, lamp: o.lamp }); }
  // points on the frosted tube, for working out what its light reaches on the hand and the torch
  tubeLight(m) { const p = new THREE.Vector3(), q = new THREE.Vector3(); this.tubeAt = new THREE.Vector3(0, -.040, .0955).applyMatrix4(m); return { area: 2 * Math.PI * .042 * .092, at: (u, v) => { const a = u * 6.28319; q.set(Math.sin(a), 0, Math.cos(a)); p.copy(q).multiplyScalar(.0424).add(V.set(0, -.085 + v * .092, .0955)); return [p.clone().applyMatrix4(m).toArray(), q.clone().transformDirection(m).toArray()]; } }; }
  // brightness across the beam, from the middle out
  // the torch fails for so many seconds. True once it is quite dark
  out(t) { if (!(this.fail > 0)) { this.fail = t; this.g.audio.play('flick', null, .7); } return this.fail < t * .5; }
  prof() { const C = this.C, M = this.g.S?.lantern && C.lantern ? C.lantern : C.torch, S = M.shape; this.M = M; const t = this.pt0 ??= (() => { const t = new THREE.DataTexture(new Uint16Array(1024), 256, 1, THREE.RGBAFormat, THREE.HalfFloatType); /* finer than bytes: close to something pale the edge of the light would fall off in steps */ t.minFilter = t.magFilter = THREE.LinearFilter; return G.tProf.value = t; })(), a = t.image.data; for (let i = 0; i < 256; i++) { const x = i / 255; let k = 0; while (k < S.length - 2 && x > S[k + 1][0]) k++; const f = clamp((x - S[k][0]) / (S[k + 1][0] - S[k][0])), v = lerp(S[k][1], S[k + 1][1], f * f * (3 - 2 * f)); a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = THREE.DataUtils.toHalfFloat(v); a[i * 4 + 3] = 15360; } t.needsUpdate = true; G.uTMax.value = M.half * Math.PI / 180; G.uTReach.value = M.reach; }
  flameMesh() { const m = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uAOn: G.uAOn, k: { value: 1 } }, vertexShader: `varying vec2 u; uniform float uTime,uAOn; void main(){ u=uv; vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.); p.xy+=position.xy; p.x+=sin(uTime*11.)*.0035*uv.y*uv.y; gl_Position=projectionMatrix*p; ${DEPTH} }`, fragmentShader: 'varying vec2 u; uniform float k; void main(){ vec2 p=vec2((u.x-.5)*2.,u.y); float w=.75*pow(1.-p.y,.6)*smoothstep(-.05,.28,p.y); float a=smoothstep(w,w*.35,abs(p.x)); vec3 c=mix(vec3(3.2,1.1,.18),vec3(3.6,2.7,1.3),a*smoothstep(.0,.5,1.-p.y)); c=mix(c,vec3(.2,.4,1.4),smoothstep(.2,.0,p.y)); gl_FragColor=vec4(c*a*k,1.); }' }); const e = new THREE.Mesh(new THREE.PlaneGeometry(.018, .040).translate(0, .016, 0), m); e.frustumCulled = false; return e; }
  // ---- per-frame
  update(dt, inp, P) {
    this.t += dt; const S = this.g.S, C = this.C, T = C.torch, A = this.g.audio; this.vm.scale.set(this.g.zoom, this.g.zoom, 1); /* however wide the view, the hands stay the size they are on the screen */ const foot = this.g.mode === 'foot'; this.vm.visible = foot; let slow = 1; const was = this.cranking; this.cranking = this.winding = false; /* cranking: both hands are at the crank; winding: they turn it */
    if (foot) {
      if (this.free > 0) this.free -= dt; this.steady = Math.max(0, this.steady - dt); this.hit = Math.max(0, this.hit - dt * 3.2);
      const busy = this.swap || this.free > 0, held = this.side('torch');
      if (!this.g.bag?.open) {
        if (this.phoneUp && (this.g.anomalies?.dying || this.g.climb)) this.stow('L', true);
        if (inp.pressed('KeyQ') && !busy && !this.cranking) this.leftHand();
        if (this.phoneUp) { slow = this.g.bal.phone.walk; this.phone.update(dt, inp); }
        else {
          if (!busy && inp.pressed('KeyG')) this.drop(S.L ? 'L' : 'R');
          if (!busy && inp.pressed('Mouse0')) this.click();
          if (held && inp.pressed('Mouse2') && !busy) { if (C.lantern) { S.lantern = !S.lantern; A.play('click'); this.prof(); } else if (T.kind !== 'crank') this.smack(); }
        }
        if (!busy && !this.cranking) { LIGHTS.forEach((k, i) => { if (inp.pressed('Digit' + (i + 1), 'Numpad' + (i + 1))) this.choose(k); }); if (inp.wheel && !this.phoneUp) this.turn(Math.sign(inp.wheel)); }
        // winding takes both hands: what the other one holds is put away first
        if (T.kind === 'crank') { // once it is fully wound the hands stay where they are, and the lamp comes on, for as long as the button is held
          if (held && !this.phoneUp && inp.down('Mouse2') && (S.charge < 1 || was)) { slow = T.crankSpeed; if (this.clearHand(held)) { this.cranking = true; if (S.charge < 1) { this.winding = true; S.charge = Math.min(1, S.charge + dt / T.refill); this.ck = (this.ck || 0) + dt; if (this.ck > .16) { this.ck = 0; A.play('crank', null, .8); } if (S.charge >= 1) A.play('click'); } } } }
        if (T.kind === 'battery' && inp.pressed('KeyR') && !busy) { if (!this.count('battery') || S.charge >= .98 || !held && !S.have.torch) A.play('click', null, .4); else { if (!held) this.hold(this.pull({ k: 'torch' })); this.clearHand(this.side('torch')); this.swap = 1.7; A.play('click'); } }
      }
      if (this.swap) { this.swap -= dt; if (this.swap <= 0) { this.swap = 0; S.spares--; S.charge = 1; S.torchOn = true; A.play('click'); this.g.lowSaid = false; } }
      this.handsFull(dt, inp, P);
      if (S.torchOn && !this.cranking && !this.swap && this.side('torch') && S.charge > 0) { if (!this.g.debug.torch) S.charge = Math.max(0, S.charge - dt / T.charge); if (S.charge < T.lowAt && !this.g.lowSaid) { this.g.lowSaid = true; this.g.say('battery_low'); if (T.kind === 'crank') this.g.hint('wind', 'Hold right click: wind the torch'); else if (this.count('battery')) this.g.hint('cells', 'R: change the batteries'); } if (!S.charge) { A.play('click', null, .5); this.g.say('battery_out'); } }
    }
    else for (const s of ['L', 'R']) { const q = this.src[s]; q.on = false; q.power = q.level = 0; }
    // beam
    const ts = this.side('torch'), up = ts && this.sh[ts].v === 'torch' && this.sh[ts].k > .85, on = foot && S.torchOn && !this.winding && !this.swap && up && S.charge > 0; if (this.M !== (S.lantern && C.lantern ? C.lantern : T)) this.prof(); let k = on ? 1 : 0; const low = clamp(S.charge / T.lowAt); if (on) { const f = (T.flicker + (1 - low) * .5) * (this.steady > 0 ? .12 + .88 * smooth(5, 0, this.steady) : 1) + this.hit * .9; const n = noise(this.t * 14, 2), m = noise(this.t * .9, 7), q = noise(this.t * 31, 4); k = lerp(.5, 1, low) * (1 - f * .22 * n); if (f > .1 && m > .74) { k *= q > .5 ? 1 : .12; if (q > .5 !== this.lq) { this.lq = q > .5; if (Math.random() < .3) A.play('flick', null, .7); } } } if (this.fail > 0) { this.fail -= dt; k = 0; }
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
  // The right hand holds a light and nothing else, the left one everything else: the phone, the match for a candle, the winding of a torch.
  // What is not in a hand is in a pocket, and only counted there; what has been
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
    if (S.spares) o.push({ k: 'battery', n: S.spares }); if (S.glow) o.push({ k: 'glow', n: S.glow }); if (S.letters) o.push({ k: 'letter', n: S.letters }); for (const name of S.keys) o.push({ k: 'key', n: 1, name }); for (const id of S.notes || []) o.push({ k: 'note', n: 1, id }); return o;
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
  // a light into the right hand, anything else into the left. What was there is put away
  hold(it) { const S = this.g.S, s = LIGHTS.includes(it.k) ? 'R' : 'L'; if (S[s]) { if (S[s].k === 'torch' && (it.k === 'match' || it.k === 'candle')) S.back = 1; this.stow(s); } S[s] = it; this.touch = 0; this.fit(); return it; }
  // which lights there are to choose from
  get lights() { const P = this.pockets(), R = this.g.S.R?.k; return LIGHTS.filter(k => k === R || P.some(e => e.k === k)); }
  // one of them into the hand: a candle or a match that has been used before a new one. A match that is burning goes to the other hand and lights the candle
  choose(k) {
    const S = this.g.S, B = this.g.bal.candle, L = this.pockets().filter(e => e.k === k); if (S.R?.k === k || !L.length || this.swap || this.cranking) return false; const e = k === 'match' ? L.at(-1) : k === 'candle' ? L.find(e => e.used && (S.holders > 0 || e.t > B.fingers + 5)) ?? L[0] : L[0];
    if (k === 'torch') S.back = 0; if (k === 'candle' && S.R?.k === 'match' && S.R.lit && !S.R.done) { this.stow('L'); const m = S.R; S.R = null; S.L = m; } else if (S.L?.k === 'match') this.stow('L'); if (this.phoneUp) this.stow('L'); this.hold(this.pull(e)); this.g.audio.play('pick', null, .5); return true;
  }
  turn(d) { const L = this.lights, i = L.indexOf(this.g.S.R?.k); if (L.length) this.choose(L[i < 0 ? 0 : (i + d + L.length) % L.length]); }
  // Q: the phone up to the face, or away again. Whoever has none holds up the last note they found
  get phoneUp() { return this.g.S.L?.k === 'phone'; }
  leftHand() { const S = this.g.S, A = this.g.audio; if (this.phoneUp) { this.stow('L'); A.play('pick', null, .3); return; } if (!this.C.phone) return void this.g.house?.notes?.again(); if (!S.have.phone) return; this.hold(this.pull({ k: 'phone' })); this.phone.open(); A.play('pick', null, .4); }
  // hands from before there was a rule for them, or out of an old save
  sort() {
    const S = this.g.S, ok = k => LIGHTS.includes(k), a = S.R, b = S.L; if (!(a && !ok(a.k)) && !b) return; S.R = S.L = null; const L = [a, b].filter(Boolean), torch = L.find(q => q.k === 'torch'), r = torch && (S.torchOn || !ok(a?.k)) ? torch : L.find(q => ok(q.k)), l = L.find(q => !ok(q.k) && q.k !== 'phone'); for (const q of L) if (q !== r && q !== l) { q.lit = 0; this.keep(q); } S.R = r ?? null; S.L = l ?? null; this.fit();
  }
  // a torch that was pocketed to make room for a flame comes back when the hand is free again
  again() { const S = this.g.S; if (!S.back || !S.have.torch || S.R) return; S.R = this.pull({ k: 'torch' }); S.back = 0; }
  // chosen in the inventory
  pick(e) { const g = this.g; if (this.swap || this.cranking) return; if (e.k === 'note') { g.bag.show(false); g.house.notes.read(NOTES.find(n => n.id === e.id)); return; } if (e.k === 'phone') { g.bag.show(false); if (!this.phoneUp) this.leftHand(); return; } if (e.k === 'torch') g.S.back = 0; this.hold(this.pull(e)); g.audio.play('pick', null, .5); }
  // left click: the light in the right hand
  click() { const S = this.g.S; if (S.R) this.useHeld(S.R, 'R'); }
  useHeld(it, s) {
    const g = this.g, S = g.S, A = g.audio, o = s === 'R' ? 'L' : 'R';
    if (it.k === 'torch') { S.torchOn = !S.torchOn; A.play('click'); if (S.torchOn && S.charge <= 0) g.say('battery_out', { gap: 20 }); return true; }
    if (it.k === 'match') { if (it.done) return true; it.lit = it.lit ? 0 : 1; it.born = 0; this.touch = 0; A.play(it.lit ? 'match' : 'puff', null, it.lit ? 1 : .7); return true; }
    if (it.k === 'candle') {
      if (it.lit) { it.lit = 0; A.play('puff', null, .7); return true; } if (S[o]?.lit) return true; if (S[o]?.k === 'match') return this.useHeld(S[o], o);
      if (!it.holder && it.t <= g.bal.candle.fingers) { g.hint('short', 'What is left of this candle is too short to hold without a candle holder'); return true; }
      // only a match, or another candle, lights it: the other hand strikes one if there is one
      const m = this.pockets().filter(q => q.k === 'match').at(-1); if (!m) { if (!g.say('match_none', { gap: 6 })) g.hint('noMatch', 'It takes a match to light a candle'); return true; } this.stow(o); S[o] = this.pull(m); return this.useHeld(S[o], o); }
    return false;
  }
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
  dropFrom(e) { if (e.k === 'note') return; /* those are kept */ if (e.k === 'match' && !e.used) { const S = this.g.S, n = Math.min(S.matches, this.g.bal.match.perBox); S.matches -= n; return this.drop(null, { k: 'matches', n }); } return this.drop(null, this.pull(e)); }
  // something that lay about: the torch goes to a hand, everything else to a pocket
  pickUp(it) {
    const S = this.g.S, k = it.k, q = { k }; for (const a of ['t', 'n', 'name']) if (it[a] !== undefined) q[a] = it[a]; if (k === 'match' || k === 'candle') q.lit = 0; if (it.holder && k === 'candle') S.holders++; this.g.audio.play(k === 'key' ? 'keys' : 'pick', null, .8);
    if (k === 'torch' && !S.R) S.R = q; else this.keep(q); this.fit(); this.g.hint(LIGHTS.includes(k) || k === 'matches' ? 'lights' : 'bag', LIGHTS.includes(k) || k === 'matches' ? 'Scroll, or 1 to 4: choose a light' : 'Tab: what you carry');
  }
  handsFull(dt, inp, P) {
    const g = this.g, S = g.S, A = g.audio, B = g.bal; if (!this.swap && !this.cranking && !(this.free > 0)) this.again();
    // a lit match, or a candle that is burning, lights a candle in the other hand
    const pair = [['L', 'R'], ['R', 'L']].find(([a, b]) => S[a]?.lit && S[b]?.k === 'candle' && !S[b].lit && (S[a].k === 'match' || S[b].born === undefined)); if (pair && S[pair[0]].born > .35) { this.touch += dt; if (this.touch > .55) { const c = S[pair[1]], by = S[pair[0]]; c.lit = 1; c.born = 0; this.touch = 0; if (by.k === 'match') by.done = .35; } } else this.touch = 0;
    const out = !P.space; for (const s of ['L', 'R']) {
      const it = S[s], src = this.src[s]; if (s === 'L' && it?.k === 'match' && !it.lit) this.stow('L'); /* the left hand only strikes it, for a candle */ if (!it || it.k !== 'glow' && !it.lit) { src.on = false; src.power = src.level = 0; continue; } const M = it.k === 'glow' ? B.glow : { ...B[it.k], ...(it.k === 'match' && this.C.match) }; it.born = (it.born ?? 0) + dt; let e = 1;
      if (it.k !== 'glow') {
        it.t -= dt; const risk = (out ? M.windOutPerSecond * (.4 + g.gust) : M.draughtOutPerSecond) + (P.speed > 2.4 ? M.runOutPerSecond : 0); src.on = false;
        if (it.done && (it.done -= dt) <= 0) { it.done = 0; this.stow(s); continue; }
        // burnt down: the next match is already between the fingers, but it has to be struck
        if (it.t <= 0) { S[s] = null; this.fit(); A.play('puff', null, .5); const m = it.k === 'match' && this.pockets().filter(q => q.k === 'match').at(-1); if (m) S[s] = this.pull(m); continue; }
        if (it.k === 'candle' && !it.holder && it.t <= B.candle.fingers) { this.drop(s); continue; }
        if (it.born > .8 && Math.random() < risk * dt) { A.play('puff', null, .7); it.lit = 0; g.say('match_blown', { gap: 25 }); continue; } e = this.bright(it); }
      const p = V.set(s === 'L' ? -.12 : .12, it.k === 'match' ? -.09 : -.06, -.5).applyQuaternion(g.camera.quaternion).add(g.camera.position); Object.assign(src, { x: p.x, y: p.y, z: p.z, ...this.where(p, P), power: M.power * e, color: it.k === 'glow' ? 0x3cff5a : 0xffa24a, candle: it.k !== 'glow', range: M.reach * 1.9, on: true }); }
  }
  // the hand reaches ahead of the feet: in a doorway the flame is already in the next room, and lights that one, and this one back through the door
  where(p, P) { const H = this.g.house, id = P.space || 0, here = H?.portalsOf(id) || [], c = this.g.camera.position; for (const q of here) { if (q.open() < .2) continue; const x = q.max[0] - q.min[0] < q.max[2] - q.min[2], a = x ? 'x' : 'z', b = x ? 'z' : 'x', i = x ? 0 : 2, m = (q.min[i] + q.max[i]) / 2, t = (m - c[a]) / (p[a] - c[a]); if (!(t >= 0 && t <= 1)) continue; const v = c[b] + (p[b] - c[b]) * t; if (v > q.min[2 - i] && v < q.max[2 - i] && c.y - P.p.y < 3 && P.p.y > q.min[1] - 1 && P.p.y < q.max[1]) return { space: q.space ?? 0, portals: H.portalsOf(q.space ?? 0) }; } return { space: id, portals: here }; }
  // every flame in the hands goes out
  out() { const S = this.g.S; for (const s of ['L', 'R']) { const q = this.src[s]; q.on = false; q.power = q.level = 0; if (S[s]?.lit) { S[s].lit = 0; S[s].done = 0; } } }
  hands(dt, P) {
    const g = this.g, S = g.S, w = P.speed, b = P.bob, a = Math.min(1, w / 2.6), tr = g.tremble || 0; const R = this.right, sway = this.sw ??= { x: 0, y: 0 }; sway.x = damp(sway.x, clamp(-P.ldx * .0016, -.03, .03), 9, dt); sway.y = damp(sway.y, clamp(P.ldy * .0016, -.03, .03), 9, dt); const tx = (noise(this.t * 13, 11) - .5) * .008 * tr, ty = (noise(this.t * 13, 12) - .5) * .008 * tr; const br = Math.sin(this.t * 1.5) * .0022, ph = this.id === 'rationalist';
    // each hand goes down with what it held before it comes up with something else
    R.visible = false; this.near = 0; if (this.left) this.left.visible = false;
    for (const s of ['L', 'R']) { const it = S[s], h = this.sh[s], oh = this.sh[s === 'L' ? 'R' : 'L'], o = this['h' + s], want = it ? it.k === 'candle' && it.holder ? 'holder' : it.k === 'holder' ? 'dish' : it.k : null, m = s === 'L' ? 1 : -1; if (h.v !== want && h.k < .06) h.v = (want === 'torch' || want === 'phone') && oh.v === want ? null : want; /* there is one of each: it leaves one hand before it is in the other */ h.k = damp(h.k, want && h.v === want ? 1 : 0, h.v === want ? 8 : 12, dt); if (h.k < .06 && !want) h.v = null;
      if (h.v === 'torch' && h.k > .03) { // modelled for the right hand; the left one has it the other way round
        const d = -m, lower = this.swap ? .16 : 0; this.low = damp(this.low || 0, lower, 8, dt); const l = this.low + (1 - h.k) * .42; R.visible = true; R.scale.x = d; R.position.set(Math.cos(b) * .008 * a + sway.x + tx, -Math.abs(Math.sin(b)) * .010 * a + sway.y + br + ty - l - this.hit * .035 * Math.sin(this.hit * 9), 0); R.rotation.set(-l * 1.2 + this.hit * .16 * Math.sin(this.hit * 12), sway.x * .8, 0); }
      if (h.v === 'phone' && this.left && ph && h.k > .02) { // up before the face, so that it can be used; a little to the side while it is a camera, because the eyes need to see past it
        const l = this.left, side = this.pc = damp(this.pc ?? 0, this.phone.app === 'camera' ? 1 : 0, 9, dt), e = smooth(0, 1, h.k), z = lerp(.140, .178, side), as = g.camera.aspect, half = Math.tan(g.fov0 * Math.PI / 360) * z; l.visible = true; l.scale.x = 1; this.screen.scale.x = 1; l.position.set(.105 - side * Math.min(.512 * half + .056, as * half - .040) + tx * .4, .1375 - .10 * (1 - e) - (1 - h.k) * .30 - Math.abs(Math.sin(b + 1)) * .002 * a + br * .4 + ty * .4, .3695 - z); }
      o.visible = h.k > .02 && !!o.userData[h.v]; if (!o.visible) continue; for (const k in o.userData) o.userData[k].visible = k === h.v; if (it?.k === 'key') showKey(o.userData.key.userData.it, it.name);
      const near = this.near = this.touch > 0 ? smooth(0, .35, this.touch) : 0; o.position.set(Math.cos(b + 1) * .006 * a - sway.x * .4 + tx + m * near * .085, -Math.abs(Math.sin(b + 1)) * .006 * a - br + ty - (1 - h.k) * .34 + (it?.k === 'match' && near ? .055 * near : 0), 0); o.rotation.z = m * near * -.12;
      const f = this.flames[s][h.v], U = o.userData[h.v].userData.it.userData; if (f) { const l = it ? this.long(it) : .5; U.body.scale.y = l; f.position.copy(U.top); f.position.y = U.base + (U.top.y - U.base) * l - .004; f.visible = !!it?.lit; if (it?.lit) { const e = this.bright(it); f.material.uniforms.k.value = e; f.scale.set(1.1, (.5 + .5 * e) * (h.v === 'match' ? 1 : 1.15), 1); } } }
    if (this.crank) { const L = this.left, d = R.scale.x; this.lh = damp(this.lh, this.cranking ? 1 : 0, 9, dt); this.wound(smooth(0, 1, this.lh)); const need = this.cranking || S.charge < this.C.torch.lowAt; this.lev = damp(this.lev, need ? 1 : 0, 14, dt); this.lever.rotation.x = this.lev * 2.574; const c = this.crank.rotation; if (this.winding) c.z -= dt * 13; else c.z = damp(c.z, Math.round(c.z / 6.28319) * 6.28319, 7, dt); this.knob.rotation.z = -c.z; L.visible = this.lh > .02 && R.visible; if (L.visible) { R.updateMatrix(); this.vm.updateWorldMatrix(true, false); this.knob.updateWorldMatrix(true, false); this.vm.worldToLocal(this.knob.localToWorld(V.set(0, 0, .011))); L.scale.x = d; this.knobOff.copy(L.position.copy(V).sub(V2.set(this.hub.x * d, this.hub.y, this.hub.z))); L.position.y -= (1 - this.lh) * .3; } }
  }
  // k: how far the torch has come before the chest to be wound
  wound(k) { const w = this.way, X = w.X ??= new THREE.Matrix4(), one = V2.set(1, 1, 1), at = m => m.compose(P0.lerpVectors(w.p[0], w.p[1], k), Q0.slerpQuaternions(w.q[0], w.q[1], k), one); at(X); this.held.matrix.multiplyMatrices(X, w.back); this.held2.matrix.multiplyMatrices(X, w.away ??= w.W.clone().invert()); const late = k > .5; this.held2.visible = late; this.held.children[0].visible = !late; }
  // called after the frame is drawn, so the viewfinder shows the real picture
  phoneDraw(dt, canvas) { if (this.id === 'rationalist' && this.left?.visible) this.phone.draw(dt, canvas); }
}
