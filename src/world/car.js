// The Rationalist's / Stranger's / Coward's car: an anonymous 1980s estate, modelled inside and out.
// Local space: forward is -z, ground at y = 0, driver sits at x = -0.38.
import * as THREE from 'three';
import { Geo } from '../gfx/geo.js';
import { MAT } from '../gfx/material.js';
import { smooth, lerp } from '../core/util.js';
import { RIG, skin, solve, columns } from '../gfx/rig.js';
import { Limb } from '../game/limb.js';
import { carPart } from '../gfx/carmodel.js';
export const SEAT = new THREE.Vector3(-.37, 1.17, .20);
const HUB = [-.37, .7995, -.27], TILT = -1.955; // the steering wheel: its middle, and how it leans (its own y runs away from the driver)
export function buildCar() {
  const car = new THREE.Group(), b = new Geo(0); carPart(b, 'body'); for (const [x, z, r] of [[-.8, -1.49, 0], [.8, -1.49, Math.PI], [-.8, 1.49, 0], [.8, 1.49, Math.PI]]) { b.push(x, .345, z, r); carPart(b, 'tyre'); b.pop(); }
  // someone's drive home: a road map on the other seat, a paper cup
  b.mat('map', 0xffffff); b.push(.37, .612, .20, .5, .02); b.quad([-.16, 0, .13], [.16, 0, .13], [.16, 0, -.13], [-.16, 0, -.13], [[0, 0], [1, 0], [1, 1], [0, 1]]); b.pop(); b.push(.30, .620, .14, -.4, -.02, .08); b.quad([-.15, 0, .13], [.15, 0, .13], [.15, 0, -.13], [-.15, 0, -.13], [[0, 0], [1, 0], [1, 1], [0, 1]]); b.pop();
  car.add(b.mesh(MAT.std, { dynamic: true }));
  const g = new Geo(0); g.mat('plain'); carPart(g, 'body', ['Glass', 'Lens']); const glass = g.mesh(MAT.glass, { dynamic: true, def: { CLEAN: 1 } }); car.add(glass);
  // gauges, on their own material so they can die with the engine
  const dial = document.createElement('canvas'); dial.width = 1024; dial.height = 256; { const g = dial.getContext('2d'), P = 1024 / .46, face = (x, r, n, major, label, unit) => { x = 512 + x * P; r *= P; const y = 128; g.strokeStyle = 'rgba(255,170,80,.35)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); for (let i = 0; i <= n; i++) { const a = -2.3 + i / n * 4.6, c = Math.sin(a), s = -Math.cos(a), M = i % major === 0; g.strokeStyle = M ? '#ffc684' : '#a86c34'; g.lineWidth = M ? 4 : 2; g.beginPath(); g.moveTo(x + c * r * (M ? .80 : .87), y + s * r * (M ? .80 : .87)); g.lineTo(x + c * r * .95, y + s * r * .95); g.stroke(); if (M && label) { g.fillStyle = '#ffd09a'; g.font = `600 ${r * .19 | 0}px Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label(i / major), x + c * r * .60, y + s * r * .60); } } g.fillStyle = '#b77a40'; g.font = `${r * .14 | 0}px Arial, sans-serif`; g.textAlign = 'center'; g.fillText(unit, x, y + r * .46); }; face(-.125, .054, 28, 4, i => i * 20, 'mph'); face(0, .036, 8, 4, i => 'E½F'[i], 'fuel'); face(.125, .054, 28, 4, i => i, 'x1000'); }
  const dt = new THREE.CanvasTexture(dial); dt.colorSpace = THREE.SRGBColorSpace; dt.anisotropy = 8; const gb = new THREE.MeshBasicMaterial({ map: dt, fog: false }), gm = { v: 1, get emissiveIntensity() { return this.v; }, set emissiveIntensity(v) { this.v = v; gb.color.setScalar(.03 + v * .30); } }; gm.emissiveIntensity = 1; const dash = new THREE.Group(); dash.position.set(-.36, .974, -.4355); dash.scale.setScalar(.62); car.add(dash); dash.add(new THREE.Mesh(new THREE.PlaneGeometry(.46, .115), gb));
  const hands = [[-.125, .046], [0, .028], [.125, .046]].map(([x, l]) => { const n = new THREE.Group(), q = new THREE.Mesh(new THREE.PlaneGeometry(.0028, l), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, .22, .05), fog: false })); q.position.y = l * .42; n.add(q); n.position.set(x, 0, .003); dash.add(n); return n; }); const needle = hands[0];
  const warn = new Geo(0); warn.mat('plain', 0xff2010, 2.2); warn.box(.055, -.045, .004, .016, .009, .003, { b: 0 }); warn.mat('plain', 0xffa020, 1.8); warn.box(-.055, -.045, .004, .012, .009, .003, { b: 0 }); const warnM = warn.mesh(MAT.std, { cast: false, dynamic: true }); warnM.visible = false; dash.add(warnM);
  // steering wheel
  const wheel = new THREE.Group(); wheel.position.set(...HUB); wheel.rotation.x = TILT; const w = new Geo(0); w.push(0, 0, 0, 0, Math.PI / 2); carPart(w, 'wheel'); w.pop(); wheel.add(w.mesh(MAT.std, { dynamic: true })); car.add(wheel);
  // mirrors: housings, and glass that shows the dusk, the trees and the road running away behind
  const mi = new Geo(0); mi.mat('wood_paint', 0x5a7a4a); mi.push(0, 1.155, -.10); mi.quad([-.02, 0, 0], [.02, 0, 0], [.0, .07, 0], [0, .07, 0]); mi.quad([.02, 0, 0], [-.02, 0, 0], [0, .07, 0], [0, .07, 0]); mi.tube([0, .07, 0], [0, .12, 0], .0012, .0012, 3); mi.pop(); car.add(mi.mesh(MAT.std, { dynamic: true }));
  const mu = { go: { value: 0 }, night: { value: 0 }, sun: { value: new THREE.Vector3(1, 0, 0) }, brake: { value: 0 } }; const glassAt = (w, h, x, y, z, ry, rx, v, cabin) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ uniforms: { ...mu, v: { value: new THREE.Vector4(...v) }, a: { value: w / h }, cabin: { value: cabin } }, vertexShader: 'varying vec2 u; varying vec3 X,Z; void main(){ u=uv; X=normalize(mat3(modelMatrix)*vec3(1.,0.,0.)); Z=normalize(mat3(modelMatrix)*vec3(0.,0.,1.)); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `
    varying vec2 u; varying vec3 X,Z; uniform float go,night,a,cabin,brake; uniform vec3 sun; uniform vec4 v; float h(float p){ return fract(sin(p*127.1)*43758.5); } float ns(float x){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(h(i),h(i+1.),f); } float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
    float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y); }
    vec3 behind(vec2 c){
      float az=v.x+c.x*v.z, el=v.y+c.y*v.z/a; vec3 w=normalize(Z+X*az); float s=max(dot(w,sun),0.); vec3 col=mix(mix(vec3(.13,.115,.15),vec3(.95,.36,.12),pow(s,2.2)),vec3(.05,.065,.13),smoothstep(0.,.30,el)); col=mix(col,vec3(.012,.017,.026),night);
      float A=atan(w.z,w.x)*60.; float gap=smoothstep(.0,.35,abs(az+.05)); float T=(.03+.20*gap)*(.45+.55*ns(A*.35+go*.004))+.05*gap*ns(A*2.3)*(1.-abs(fract(A*1.1)-.5)*1.6); col=mix(vec3(.010,.013,.013)+.05*col,col,smoothstep(-.006,.010,el-T));
      if(el<0.){ float t=1.05/max(-el,.004), x=az*t+1.75; vec3 g=vec3(.020,.022,.015)*(.6+.8*h2(floor(vec2(x*3.,t*1.5-go*1.5)))); float road=smoothstep(3.7,3.5,abs(x)); vec3 r=vec3(.040,.040,.044)*(.85+.3*ns(x*4.)); r+=vec3(.16)*smoothstep(.10,.06,abs(abs(x)-3.2)); r+=vec3(.20,.13,.02)*smoothstep(.09,.05,abs(x))*step(.6,fract((t-go)/9.)); vec3 q=mix(g,r,road)*mix(1.,.25,night); q+=vec3(.20,.012,.006)*exp(-t*.16)*(.35+brake)*(1.-cabin); col=mix(q,col*.0+vec3(.05,.045,.05)*(1.-night),smoothstep(30.,150.,t)); } return col; }
    void main(){ vec2 c=u-.5; vec2 e=abs(c)*vec2(a,1.)-vec2(a,1.)*.5+.13; float edge=length(max(e,0.))-.13; if(edge>0.) discard; vec3 col;
      if(cabin>.5) col=behind(c); else { // the outside ones have not been wiped for years: a blurred view under dust, thickest along the edges, with runs where rain went down
        col=vec3(0.); float r0=h2(gl_FragCoord.xy)*6.28; for(int i=0;i<20;i++){ float r=sqrt((float(i)+.5)/20.)*.17,t=float(i)*2.39996+r0; col+=behind(c+vec2(cos(t)/a,sin(t))*r); } col/=20.;
        vec2 p=c*vec2(a,1.); float d=.30+.34*(n2(p*7.+v.xy*90.)-.5)+.20*(n2(p*31.)-.5)+.14*(n2(p*110.)-.5); d+=.40*smoothstep(-.16,0.,edge); d-=.26*smoothstep(.62,.80,n2(vec2(p.x*22.+v.z*9.,p.y*1.6))); vec3 air=mix(vec3(.105,.088,.080),vec3(.014,.015,.018),night); col=mix(col,air*(.75+.5*n2(p*60.)),clamp(d,.12,.93)); }
      if(cabin>.5){ vec2 q=vec2(c.x,c.y+.02); float win=max(abs(q.x)-.40+q.y*.10,abs(q.y-.04)-.33); float hr=min(length((q-vec2(.27,-.30))*vec2(a,1.))-.30,length((q-vec2(-.27,-.30))*vec2(a,1.))-.30); float in_=max(smoothstep(-.012,.012,win),1.-smoothstep(-.012,.012,hr)); col=mix(col*.8,vec3(.006,.007,.009),in_); }
      col*=.72; col+=vec3(.010,.011,.013)*smoothstep(-.05,0.,edge); gl_FragColor=vec4(col,1.); }` })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0, 'YXZ'); car.add(m); }; // v: where the middle of the glass looks (across, up) and how wide a view it holds
  glassAt(.222, .048, 0, 1.300, -.0775, 0, 0, [.10, .0, .62], 1); glassAt(.160, .098, -.985, 1.035, -.547, 0, 0, [.06, -.03, .55], 0); glassAt(.160, .098, .985, 1.035, -.547, 0, 0, [-.02, -.03, .7], 0);
  // the driver's arms, at ten to two. The hands hold the rim and turn with it, and the elbows give way: the shoulders stay where they are
  let low = 0; /* who is shorter sits lower, and so do their shoulders */ const drv = new THREE.Group(), arms = [], W = new THREE.Vector3(), AXIS = new THREE.Vector3(0, 1, 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), TILT), T = new THREE.Matrix4(), hub = new THREE.Vector3(...HUB).sub(SEAT); drv.position.copy(SEAT); car.add(drv);
  const dress = S => {
    low = S.low ?? 0; drv.clear(); for (const l of arms) l.dispose(); arms.length = 0; const A = RIG.data[S.id], P = skin(A, solve(A, 'wheel')).p, dim = i => { const y = P[i * 3 + 1] - hub.y, z = P[i * 3 + 2] - hub.z; return lerp(.13, .34, smooth(-.10, .16, y)) * lerp(1, .55, smooth(.05, .35, z)); }; // inside a car at dusk: the light comes in over the dash
    for (const side of [1, -1]) { const l = new Limb(S.id, side, 0, { deep: true, dim }); arms.push(l); drv.add(l.root); } steer(wheel.rotation.y);
  };
  const steer = t => { wheel.rotation.y = t; for (const l of arms) { const P = l.arm.poses.wheel, R = columns(P.R); T.makeRotationAxis(AXIS, t * l.side); const turn = v => W.fromArray(v).applyMatrix4(T).toArray(); l.set('wheel', { shoulder: [P.shoulder[0], P.shoulder[1] + low, P.shoulder[2]], wrist: W.fromArray(P.wrist).sub(hub).applyMatrix4(T).add(hub).toArray(), R: R.map(turn) }); } };
  const driver = { get visible() { return drv.visible; }, set visible(v) { drv.visible = v; } };
  const lm = MAT.glow(); lm.emissiveIntensity = 0; const lq = new Geo(0); lq.mat('plain', 0xfff0cf); carPart(lq, 'body', ['Projector', 'LED']); car.add(lq.mesh(lm, { dynamic: true }));
  car.traverse(o => { if (o.isMesh) { o.receiveShadow = true; } });
  return { group: car, wheel, needle, dials: hands, mirror: mu, driver, steer, dress, warn: warnM, gauges: gm, lamps: lm, glass };
}
