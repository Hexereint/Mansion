// Live bounced light, one floor at a time. Every floor is cut into light patches; which patch sees which was worked out
// in advance with a ray tracer (public/g/f*.json). Each frame the torch, the lamps and the far light fall on the patches,
// the patches light each other, and grids of points in every room gather the result.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { G, LIGHT, LAMPS, idx } from './light.js';
export const PW = 256, GN = 32, GS = 128, AW = 1024;
const V = 'void main(){ gl_Position=vec4(position.xy,0.,1.); }';
const tex = (a, w, h, fmt, ty, int) => { const t = new THREE.DataTexture(a, w, h, fmt, ty); if (int) t.internalFormat = int; t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };
const f4 = (a, w, h) => tex(a, w, h, THREE.RGBAFormat, THREE.FloatType);
const ids = (a, w) => { const h = Math.ceil(a.length / w), o = new Uint16Array(w * h); o.set(a); return tex(o, w, h, THREE.RedIntegerFormat, THREE.UnsignedShortType, 'R16UI'); };
async function unpack(s) { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }
const HEAD = `precision highp float; precision highp sampler2D; precision highp usampler2D; uniform highp usampler2D tRay; uniform sampler2D tL; layout(location=0) out vec4 o;`;
export class Bounce {
  constructor(r) {
    this.r = r; this.sets = new Map(); this.f = -1; this.on = true; this.blank = f4(new Float32Array(256 * 4 * 4), 256, 4); this.black = f4(new Float32Array(4), 1, 1); G.tRoom.value = this.blank; G.tProbe.value = this.black;
    const fib = new Float32Array(GS * 4); for (let i = 0; i < GS; i++) { const y = 1 - (2 * i + 1) / GS, q = Math.sqrt(1 - y * y), a = i * 2.399963229728653; fib[i * 4] = Math.cos(a) * q; fib[i * 4 + 1] = y; fib[i * 4 + 2] = Math.sin(a) * q; } // must match tools/bake/gi.py
    this.fib = f4(fib, GS, 1); const u = this.u = { tPos: { value: null }, tNrm: { value: null }, tAlb: { value: null }, tL: { value: null }, tPR: { value: null }, tQR: { value: null }, tIdx: { value: null }, uH: { value: 1 } };
    this.patch = new FullScreenQuad(new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...G, ...u, tRay: u.tPR }, vertexShader: V, depthTest: false, depthWrite: false, fragmentShader: HEAD + '\n#define NOGLASS\n' + LIGHT + LAMPS + `uniform sampler2D tPos,tNrm,tAlb; uniform int uH;
      vec3 gather(int k){ vec3 s=vec3(0.); for(int i=0;i<${GN};i++){ int q=k*${GN}+i; uint id=texelFetch(tRay,ivec2(q%1024,q/1024),0).r; if(id<65535u) s+=texelFetch(tL,ivec2(int(id)%${PW},int(id)/${PW}),0).rgb; } return s/${GN}.; }
      void main(){ ivec2 p=ivec2(gl_FragCoord.xy); vec4 n=texelFetch(tNrm,p,0); vec3 N=n.xyz,A=texelFetch(tAlb,p,0).rgb; if(dot(N,N)<.1){ o=vec4(0.); return; } vec3 e=vec3(0.),L;
        for(int i=0;i<2;i++){ vec3 P=texelFetch(tPos,p+ivec2(0,uH*i),0).xyz; vec3 E=torchAt(P,L); float nl=dot(N,L); if(nl>0.&&E.r>0.){ int f=sface(P); vec3 c=sproj(P+N*.03,f); e+=E*nl*(c.z<uSNear?1.:step(c.z-.05-c.z*.01,sdepth(c.xy,f))); }
          if(uDC.r+uDC.b>1e-4){ nl=dot(N,uDD); if(nl>0.){ vec3 q=(uDM*vec4(P+N*.05,1.)).xyz*.5+.5; if(min(min(q.x,q.y),min(1.-q.x,1.-q.y))>0.) e+=uDC*nl*step(q.z-.0008,texture(tDir,q.xy).r); } }
          for(int j=0;j<NPL;j++){ E=lampAt(j,P,n.w,L); e+=E*max(dot(N,L),0.); } }
        o=vec4(min(A*(e/2./PI_+gather(p.y*${PW}+p.x)),vec3(60.)),1.); }` }));
    this.probe = new FullScreenQuad(new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...u, tRay: u.tQR, tFib: { value: this.fib } }, vertexShader: V, depthTest: false, depthWrite: false, fragmentShader: HEAD + `uniform sampler2D tFib; uniform highp usampler2D tIdx; void main(){ uint e=texelFetch(tIdx,ivec2(gl_FragCoord.xy),0).r; if(e==0xffffffffu){ o=vec4(0.); return; } int dir=int(e&7u),k=int(e>>3)*${GS}; vec3 s=vec3(0.); float sw=0.; for(int i=0;i<${GS};i++){ vec3 d=texelFetch(tFib,ivec2(i,0),0).xyz; float w=dir==0?d.x:dir==1?-d.x:dir==2?d.y:dir==3?-d.y:dir==4?d.z:-d.z; if(w<=0.) continue; sw+=w; int q=k+i; uint id=texelFetch(tRay,ivec2(q%1024,q/1024),0).r; if(id<65535u) s+=w*texelFetch(tL,ivec2(int(id)%${PW},int(id)/${PW}),0).rgb; } o=vec4(s/sw,1.); }` }));
  }
  floor(f) { if (!this.on) f = -1; if (f === this.f) return; this.f = f; const s = this.sets.get(f); if (s?.ready) this.use(s); else { G.tRoom.value = this.blank; G.tProbe.value = this.black; this.cur = null; if (f >= 0) this.load(f); } }
  load(f) {
    if (this.sets.has(f) || !this.on) return this.sets.get(f)?.p; const s = { f, used: performance.now() }; this.sets.set(f, s);
    return s.p = (async () => {
      const d = await (await fetch(`./g/f${f}.json`)).json(); const [pts, nrm, alb, sp, pr, qr, map] = await Promise.all(['pts', 'nrm', 'alb', 'sp', 'patchRays', 'probeRays', 'map'].map(k => unpack(d[k]))); const n = d.n, H = Math.ceil(n / PW), S = PW * H; const P = new Int16Array(pts), N8 = new Int8Array(nrm), A8 = new Uint8Array(alb), Sp = new Uint8Array(sp), M = new Uint16Array(map); const loc = d.rooms.map(r => idx(r.id)), pa = new Float32Array(S * 2 * 4), na = new Float32Array(S * 4), aa = new Float32Array(S * 4);
      for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) for (let e = 0; e < 3; e++) pa[(k * S + i) * 4 + e] = P[(k * n + i) * 3 + e] / d.scale; for (let i = 0; i < n; i++) { for (let e = 0; e < 3; e++) { na[i * 4 + e] = N8[i * 3 + e] / 127; aa[i * 4 + e] = (A8[i * 3 + e] / 255) ** 2; } na[i * 4 + 3] = Sp[i] === 255 ? -9 : loc[Sp[i]]; }
      // pack the room grids into one picture, tallest first
      const R = d.rooms.map((r, i) => ({ ...r, i, w: r.n[0] * 6, h: r.n[1] * r.n[2] })).sort((a, b) => b.h - a.h); let x = 0, y = 0, row = 0; for (const r of R) { if (x + r.w > AW) { x = 0; y += row; row = 0; } r.x = x; r.y = y; x += r.w; row = Math.max(row, r.h); } const AH = y + row, ix = new Uint32Array(AW * AH).fill(0xffffffff), tr = new Float32Array(256 * 4 * 4); let off = 0; for (const r of d.rooms) { r.off = off; off += r.n[0] * r.n[1] * r.n[2]; }
      for (const r of R) { const [nx, ny, nz] = r.n, o = d.rooms[r.i].off; for (let q = 0; q < 6; q++) for (let j = 0; j < ny * nz; j++) for (let i = 0; i < nx; i++) ix[(r.y + j) * AW + r.x + q * nx + i] = (M[o + j * nx + i] << 3 | q) >>> 0; const k = idx(r.id); tr.set([...r.o, 1], k * 4); tr.set([...r.s, 0], (256 + k) * 4); tr.set([...r.n, 0], (512 + k) * 4); tr.set([r.x, r.y, AW, AH], (768 + k) * 4); }
      const rt = (w, h, q) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: q, magFilter: q, depthBuffer: false, generateMipmaps: false }); Object.assign(s, { H, L: [rt(PW, H, THREE.NearestFilter), rt(PW, H, THREE.NearestFilter)], P: rt(AW, AH, THREE.LinearFilter), i: 0, pos: f4(pa, PW, H * 2), nrm: f4(na, PW, H), alb: f4(aa, PW, H), pr: ids(new Uint16Array(pr), 1024), qr: ids(new Uint16Array(qr), 1024), idx: tex(ix, AW, AH, THREE.RedIntegerFormat, THREE.UnsignedIntType, 'R32UI'), room: f4(tr, 256, 4), ready: true }); if (this.f === f) this.use(s); this.trim();
    })().catch(e => { console.warn('No bounced light for floor ' + f, e.message); });
  }
  use(s) { this.cur = s; s.used = performance.now(); const u = this.u; u.tPos.value = s.pos; u.tNrm.value = s.nrm; u.tAlb.value = s.alb; u.tPR.value = s.pr; u.tQR.value = s.qr; u.tIdx.value = s.idx; u.uH.value = s.H; G.tRoom.value = s.room; G.tProbe.value = s.P.texture; this.warm = 6; }
  // keep three floors at most
  trim() { const L = [...this.sets.values()].filter(s => s.ready && s !== this.cur).sort((a, b) => b.used - a.used); for (const s of L.slice(2)) { for (const k of ['P', 'pos', 'nrm', 'alb', 'pr', 'qr', 'idx', 'room']) s[k].dispose(); s.L.forEach(q => q.dispose()); this.sets.delete(s.f); } }
  update() { const s = this.cur; if (!s) return; const r = this.r, t = this.u.tL; for (let q = this.warm || 1; q > 0; q--) { t.value = s.L[s.i].texture; s.i ^= 1; r.setRenderTarget(s.L[s.i]); this.patch.render(r); } this.warm = 0; t.value = s.L[s.i].texture; r.setRenderTarget(s.P); this.probe.render(r); r.setRenderTarget(null); }
}
