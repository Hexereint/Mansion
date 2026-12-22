import * as THREE from 'three';
import { U, NP, PROFILE } from './material.js';
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const q = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
const T = v => ({ value: v ?? null });
export class Post {
  constructor(r) {
    this.r = r; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const ht = { type: THREE.HalfFloatType, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(8, 8, THREE.UnsignedIntType) }); this.b0 = new THREE.WebGLRenderTarget(8, 8, ht); this.b1 = new THREE.WebGLRenderTarget(8, 8, ht); this.c = [0, 1].map(() => new THREE.WebGLRenderTarget(8, 8, { depthBuffer: false })); this.k = 0; this.air = new THREE.WebGLRenderTarget(8, 8, ht); this.probe = new THREE.WebGLRenderTarget(16, 9, { depthBuffer: false }); this.eye = { lum: .1, r: 1, g: 1, b: 1, busy: false, buf: new Uint8Array(16 * 9 * 4) }; this.adapt = 1;
    this.u = { fade: T(0), fadeCol: T(new THREE.Color(0)), expo: T(1), vhs: T(1), glitch: T(0), time: T(0), sat: T(.6), tint: T(new THREE.Color(1, 1, 1)), ao: T(1), breath: T(0), warm: T(0), wet: T(0) };
    this.bright = q(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(float(i%2)*2.-1.,float(i/2)*2.-1.)*px; c+=min(texture2D(t,vUv+o).rgb,vec3(6.)); } c*=.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.35,1.5,l),1.); }`, { t: T(), px: T(new THREE.Vector2()) });
    this.blur = q(`varying vec2 vUv; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture2D(t,vUv).rgb*.2; float w[4]; w[0]=.17;w[1]=.12;w[2]=.07;w[3]=.04; for(int i=0;i<4;i++){ vec2 o=d*(float(i)*1.6+1.); c+=(texture2D(t,vUv+o).rgb+texture2D(t,vUv-o).rgb)*w[i]; } gl_FragColor=vec4(c,1.); }`, { t: T(), d: T(new THREE.Vector2()) });
    this.comp = q(`varying vec2 vUv; uniform sampler2D t,tD,tB,tP,tA; uniform float adapt; uniform vec2 px; uniform vec4 pr; uniform float expo,sat,trail,ao,warm; uniform vec3 tint;
      float vz(vec2 u){ float d=texture2D(tD,u).x; return pr.x*pr.y/(pr.y-d*(pr.y-pr.x)); }
      vec3 vp(vec2 u){ float z=vz(u); return vec3((u*2.-1.)*pr.zw*z,-z); }
      float h(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){
        vec3 c=texture2D(t,vUv).rgb; vec3 p=vp(vUv); float o=0.;
        if(ao>0.&&-p.z<40.){ vec3 a=vp(vUv+vec2(px.x,0.))-p,a2=p-vp(vUv-vec2(px.x,0.)),b=vp(vUv+vec2(0.,px.y))-p,b2=p-vp(vUv-vec2(0.,px.y)); a=abs(a.z)<abs(a2.z)?a:a2; b=abs(b.z)<abs(b2.z)?b:b2; vec3 n=normalize(cross(a,b));
          float r=h(gl_FragCoord.xy)*6.283; float R=.55; vec2 s=R/pr.zw*.5/max(-p.z,.35); for(int i=0;i<12;i++){ float f=(float(i)+.5)/12.; float an=r+float(i)*2.4; vec2 q=vUv+vec2(cos(an),sin(an))*s*f; vec3 v=vp(q)-p; float l=length(v); o+=max(0.,dot(v/l,n)-.12)*(1.-smoothstep(R*.4,R*1.6,l)); } o=clamp(1.-o/12.*2.6*ao,0.,1.); } else o=1.;
        c*=mix(vec3(o),vec3(1.),clamp(dot(c,vec3(.3))*.35,0.,.6)); c+=texture2D(tB,vUv).rgb*.42; { vec2 o=px*1.6; vec4 A=texture2D(tA,vUv+o)+texture2D(tA,vUv-o)+texture2D(tA,vUv+vec2(o.x,-o.y))+texture2D(tA,vUv+vec2(-o.x,o.y)); c+=A.rgb*.25; } c*=expo*adapt*tint; { float m=max(c.r,max(c.g,c.b)); c*=1./(1.+max(0.,m-.45)*.55); } // film rolls off gently, so a lit wall keeps its pattern
       
        c=aces(c); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,sat); c=mix(c,c*vec3(1.07,1.,.86),warm); c=max(vec3(0.),(c-.006)*1.012); c=pow(c,vec3(1./2.2)); c=c+(h(gl_FragCoord.xy+7.)-.5)/255.;
        gl_FragColor=vec4(max(c,texture2D(tP,vUv).rgb*trail),1.); }`, { t: T(), tD: T(), tB: T(), tP: T(), tA: T(), adapt: T(1), px: T(new THREE.Vector2()), pr: T(new THREE.Vector4()), trail: T(0), expo: this.u.expo, sat: this.u.sat, tint: this.u.tint, ao: this.u.ao, warm: this.u.warm });
    this.vhs = q(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float vhs,time,fade,glitch,breath; uniform vec3 fadeCol;
      float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      const mat3 Y=mat3(.299,.596,.211,.587,-.274,-.523,.114,-.322,.312); const mat3 R=mat3(1.,1.,1.,.956,-.272,-1.106,.621,-.647,1.703);
      void main(){
        vec2 u=vUv; vec2 cc=u-.5; float H=1./px.y, ln=floor(u.y*H), fr=floor(time*24.); float V=vhs;
        u=.5+cc*(1.-breath*.012+dot(cc,cc)*.022*V);
        float j=(h(vec2(ln,fr))-.5)*.0011*V; float tb=fract(time*.043)*1.7-.35, band=exp(-pow((u.y-tb)*26.,2.)); j+=band*(h(vec2(ln*.5,fr))-.3)*.0065*V; j+=smoothstep(.022,.0,u.y)*(h(vec2(ln,fr+3.))*.05+.02)*V;
        j+=glitch*(h(vec2(floor(u.y*18.),fr))-.5)*.07*step(.6,h(vec2(floor(u.y*9.),fr+9.))); u.x+=j;
        float e=smoothstep(.12,.5,length(cc))*V; vec2 bl=px*(.35*V+e*1.5);
        vec3 a=texture2D(t,u).rgb*.4+(texture2D(t,u+vec2(bl.x,0.)).rgb+texture2D(t,u-vec2(bl.x,0.)).rgb+texture2D(t,u+vec2(0.,bl.y)).rgb+texture2D(t,u-vec2(0.,bl.y)).rgb)*.15;
        vec3 y=Y*a; vec2 iq=vec2(0.); for(int i=0;i<5;i++){ float o=(float(i)-1.2)*px.x*1.9*V+glitch*.012; vec3 s=Y*texture2D(t,u-vec2(o,0.)).rgb; iq+=s.yz; } y.yz=mix(y.yz,iq/5.,V);
        float ca=e*.0022+glitch*.006; y.x+=V*.10*(y.x-dot(texture2D(t,u+vec2(px.x*1.5,0.)).rgb,vec3(.299,.587,.114)));
        vec3 c=R*y; c.r=mix(c.r,texture2D(t,u+cc*ca*2.).r,.5*e); c.b=mix(c.b,texture2D(t,u-cc*ca*2.).b,.5*e);
        float g=h(floor(vUv/px*1.0)+fr*17.)-.5; c+=g*(.052+band*.12)*V*(1.-.45*y.x); float dr=step(.99982,h(vec2(ln,fr*3.))) * step(.5,h(vec2(floor(u.x*24.),ln))); c+=dr*.4*V;
        c*=1.-V*.055*(.5+.5*cos(vUv.y*H*6.2832)); c*=1.-V*.02*step(.5,fract(ln*.5+fr*.5)); c=mix(c,c+vec3(.012,.013,.017)*(1.-c),V);
        float vg=dot(cc*vec2(1.,.9),cc*vec2(1.,.9)); c*=1.-vg*(.62+breath*.5);
        gl_FragColor=vec4(mix(c,fadeCol,fade),1.); }`, { t: T(), px: T(new THREE.Vector2()), vhs: this.u.vhs, time: this.u.time, fade: this.u.fade, fadeCol: this.u.fadeCol, glitch: this.u.glitch, breath: this.u.breath });
  }
  // Light caught by the damp air: the torch is marched with its own shadows, the lamps have an exact integral.
  airPass() {
    const N = 10; this.airM = q(`varying vec2 vUv; uniform sampler2D tD,tS,tM; uniform vec4 pr; uniform mat4 cw,sm; uniform vec3 L,D,C; uniform float dens,hasS,reach,dec,cosO,uTime; uniform vec4 uLP[${NP}]; uniform vec4 lc[${NP}];
      ${PROFILE}
      float up(vec4 v){ return dot(v,vec4(255./256.,255./65536.,255./16777216.,1./16777216.)); }
      float h(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      float h3(vec3 q){ q=fract(q*.1031); q+=dot(q,q.zyx+31.32); return fract((q.x+q.y)*q.z); }
      float ns(vec3 q){ vec3 i=floor(q),f=fract(q); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){ float d=texture2D(tD,vUv).x, z=pr.x*pr.y/(pr.y-d*(pr.y-pr.x)); vec3 v=vec3((vUv*2.-1.)*pr.zw,-1.); float len=length(v); vec3 ro=cw[3].xyz, rd=mat3(cw)*(v/len); if(d<.08) z=.12; float T=z*len; vec3 a=vec3(0.);
        if(dens>0.&&C.r+C.g>0.){ float M=min(T,reach), j=h(gl_FragCoord.xy), pt=0.; for(int i=0;i<${N};i++){ float k=(float(i)+j)/${N}.; float t=M*k*sqrt(k); vec3 p=ro+rd*t, l=p-L; float r=length(l); vec3 dl=l/r; float c=dot(dl,D); float e=smoothstep(cosO,cosO+.1,c)*torchProfile(c); if(e>.001){ vec4 s=sm*vec4(p,1.); s.xyz/=s.w; e*=texture2D(tM,s.xy).r; if(hasS>.5) e*=step(s.z-.0006,up(texture2D(tS,s.xy))); a+=C*(e/(pow(r,dec)+.55)*(M*1.5*sqrt(k)/${N}.)*(1.-smoothstep(reach*.6,reach,r))*(.45+1.1*ns(p*1.3+vec3(uTime*.13,-uTime*.05,uTime*.09)))); } } a*=dens; }
        for(int i=0;i<${NP};i++){ vec4 q=lc[i]; if(q.r+q.g+q.b<=0.) continue; vec3 o=uLP[i].xyz-ro; float b=dot(o,rd), hh=max(dot(o,o)-b*b,0.), hd=sqrt(hh+.004); float I=(atan((T-b)/hd)+atan(b/hd))/hd; a+=q.rgb*I*(1.-smoothstep(0.,q.w,hd)); }
        gl_FragColor=vec4(a,1.); }`, { tD: T(), tS: T(), tM: T(), pr: this.comp.uniforms.pr, cw: T(new THREE.Matrix4()), sm: T(new THREE.Matrix4()), L: T(new THREE.Vector3()), D: T(new THREE.Vector3()), C: T(new THREE.Vector3()), dens: T(0), hasS: T(0), reach: T(12), dec: T(1.7), cosO: T(.5), uTime: U.uTime, uLP: U.uLP, uBeam: U.uBeam, lc: T(Array.from({ length: NP }, () => new THREE.Vector4())) });
    // a tiny copy of the picture, read back a few frames later: how bright it is and what colour the beam came back
    this.probeM = q(`varying vec2 vUv; uniform sampler2D t; void main(){ vec3 c=vec3(0.); for(int i=0;i<16;i++){ vec2 o=(vec2(float(i%4),float(i/4))-1.5)/vec2(64.,36.); c+=min(texture2D(t,vUv+o).rgb,vec3(8.)); } gl_FragColor=vec4(pow(c/16./8.,vec3(.25)),1.); }`, { t: T() });
  }
  look(dt) {
    const e = this.eye; if (!e.busy && (this.pt = (this.pt || 0) - dt) <= 0) { this.pt = .1; this.probeM.uniforms.t.value = this.main.texture; this.pass(this.probeM, this.probe); e.busy = true;
      this.r.readRenderTargetPixelsAsync(this.probe, 0, 0, 16, 9, e.buf).then(b => { let s = 0, w = 0, R = 1e-5, G = 1e-5, B = 1e-5; for (let y = 0; y < 9; y++) for (let x = 0; x < 16; x++) { const i = (y * 16 + x) * 4, f = v => (v / 255) ** 4 * 8, r = f(b[i]), g = f(b[i + 1]), l = f(b[i + 2]), dx = (x - 7.5) / 8, dy = (y - 4) / 4.5, k = 1.15 - .6 * (dx * dx + dy * dy); s += Math.log(.3 * r + .59 * g + .11 * l + .0015) * k; w += k; if (Math.abs(dx) < .3 && Math.abs(dy) < .4) { R += r; G += g; B += l; } } e.lum = Math.exp(s / w); const m = .3 * R + .59 * G + .11 * B; e.r = R / m; e.g = G / m; e.b = B / m; e.busy = false; }).catch(() => { e.busy = false; }); }
    const want = Math.min(this.hi ?? 1.7, Math.max(this.lo ?? .55, Math.pow((this.key ?? .05) / e.lum, .5))); this.adapt += (want - this.adapt) * (1 - Math.exp(-dt * (want < this.adapt ? 2.6 : .9))); // pupils close quickly and open slowly
  }
  size(w, h, lines) { const H = Math.min(lines, h * this.r.getPixelRatio()), W = Math.round(H * w / h); this.w = W; this.h = Math.round(H); this.main.setSize(W, this.h); for (const c of this.c) c.setSize(W, this.h); this.air.setSize(W >> 1, this.h >> 1); this.b0.setSize(W >> 2, this.h >> 2); this.b1.setSize(W >> 2, this.h >> 2); }
  pass(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  render(scene, cam, dt) {
    if (!this.airM) this.airPass();
    const r = this.r; r.setRenderTarget(this.main); r.clear(); r.render(scene, cam); this.info = { calls: r.info.render.calls, tris: r.info.render.triangles };
    this.bright.uniforms.t.value = this.main.texture; this.bright.uniforms.px.value.set(1 / this.w, 1 / this.h); this.pass(this.bright, this.b0);
    for (let i = 0; i < 2; i++) { const s = 1 + i * 1.6; this.blur.uniforms.t.value = this.b0.texture; this.blur.uniforms.d.value.set(s * 4 / this.w, 0); this.pass(this.blur, this.b1); this.blur.uniforms.t.value = this.b1.texture; this.blur.uniforms.d.value.set(0, s * 4 / this.h); this.pass(this.blur, this.b0); }
    const c = this.comp.uniforms, o = this.c[this.k], p = this.c[1 - this.k]; this.k = 1 - this.k; const tn = Math.tan(cam.fov * Math.PI / 360); c.t.value = this.main.texture; c.tD.value = this.main.depthTexture; c.tB.value = this.b0.texture; c.tP.value = p.texture; c.px.value.set(1 / this.w, 1 / this.h); c.pr.value.set(cam.near, cam.far, tn * cam.aspect, tn); { const a = this.airM.uniforms, s = this.torch; a.tD.value = this.main.depthTexture; a.cw.value.copy(cam.matrixWorld); if (s) { a.L.value.copy(s.position); a.D.value.copy(s.target.position).sub(s.position).normalize(); a.C.value.set(s.color.r, s.color.g, s.color.b).multiplyScalar(s.intensity); a.reach.value = Math.min(s.distance, 26); a.dec.value = s.decay; a.cosO.value = Math.cos(s.angle); a.sm.value.copy(s.shadow.matrix); a.tS.value = s.shadow.map?.texture || null; a.hasS.value = s.shadow.map ? 1 : 0; a.tM.value = s.map; } this.pass(this.airM, this.air); c.tA.value = this.air.texture; this.look(dt); c.adapt.value = this.adapt; } c.trail.value = this.u.vhs.value * Math.pow(.42, dt * 30);
    this.pass(this.comp, o); this.last = o; this.u.time.value += dt; this.vhs.uniforms.t.value = o.texture; this.vhs.uniforms.px.value.set(1 / this.w, 1 / this.h); this.pass(this.vhs, null);
  }
}
