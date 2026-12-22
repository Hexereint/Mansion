import * as THREE from 'three';
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const q = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
const T = v => ({ value: v ?? null });
export class Post {
  constructor(r) {
    this.r = r; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const ht = { type: THREE.HalfFloatType, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(8, 8, THREE.UnsignedIntType) }); this.b0 = new THREE.WebGLRenderTarget(8, 8, ht); this.b1 = new THREE.WebGLRenderTarget(8, 8, ht); this.c = [0, 1].map(() => new THREE.WebGLRenderTarget(8, 8, { depthBuffer: false })); this.k = 0;
    this.u = { fade: T(0), fadeCol: T(new THREE.Color(0)), expo: T(1), vhs: T(1), glitch: T(0), time: T(0), sat: T(.74), tint: T(new THREE.Color(1, 1, 1)), ao: T(1), breath: T(0), warm: T(0), wet: T(0) };
    this.bright = q(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(float(i%2)*2.-1.,float(i/2)*2.-1.)*px; c+=min(texture2D(t,vUv+o).rgb,vec3(6.)); } c*=.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.35,1.5,l),1.); }`, { t: T(), px: T(new THREE.Vector2()) });
    this.blur = q(`varying vec2 vUv; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture2D(t,vUv).rgb*.2; float w[4]; w[0]=.17;w[1]=.12;w[2]=.07;w[3]=.04; for(int i=0;i<4;i++){ vec2 o=d*(float(i)*1.6+1.); c+=(texture2D(t,vUv+o).rgb+texture2D(t,vUv-o).rgb)*w[i]; } gl_FragColor=vec4(c,1.); }`, { t: T(), d: T(new THREE.Vector2()) });
    this.comp = q(`varying vec2 vUv; uniform sampler2D t,tD,tB,tP; uniform vec2 px; uniform vec4 pr; uniform float expo,sat,trail,ao,warm; uniform vec3 tint;
      float vz(vec2 u){ float d=texture2D(tD,u).x; return pr.x*pr.y/(pr.y-d*(pr.y-pr.x)); }
      vec3 vp(vec2 u){ float z=vz(u); return vec3((u*2.-1.)*pr.zw*z,-z); }
      float h(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){
        vec3 c=texture2D(t,vUv).rgb; vec3 p=vp(vUv); float o=0.;
        if(ao>0.&&-p.z<40.){ vec3 a=vp(vUv+vec2(px.x,0.))-p,a2=p-vp(vUv-vec2(px.x,0.)),b=vp(vUv+vec2(0.,px.y))-p,b2=p-vp(vUv-vec2(0.,px.y)); a=abs(a.z)<abs(a2.z)?a:a2; b=abs(b.z)<abs(b2.z)?b:b2; vec3 n=normalize(cross(a,b));
          float r=h(gl_FragCoord.xy)*6.283; float R=.55; vec2 s=R/pr.zw*.5/max(-p.z,.35); for(int i=0;i<12;i++){ float f=(float(i)+.5)/12.; float an=r+float(i)*2.4; vec2 q=vUv+vec2(cos(an),sin(an))*s*f; vec3 v=vp(q)-p; float l=length(v); o+=max(0.,dot(v/l,n)-.12)*(1.-smoothstep(R*.4,R*1.6,l)); } o=clamp(1.-o/12.*2.6*ao,0.,1.); } else o=1.;
        c*=mix(vec3(o),vec3(1.),clamp(dot(c,vec3(.3))*.35,0.,.6)); c+=texture2D(tB,vUv).rgb*.42; c*=expo*tint;
        c=aces(c); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,sat); c=mix(c,c*vec3(1.07,1.,.86),warm); c=max(vec3(0.),(c-.006)*1.012); c=pow(c,vec3(1./2.2)); c=c+(h(gl_FragCoord.xy+7.)-.5)/255.;
        gl_FragColor=vec4(max(c,texture2D(tP,vUv).rgb*trail),1.); }`, { t: T(), tD: T(), tB: T(), tP: T(), px: T(new THREE.Vector2()), pr: T(new THREE.Vector4()), trail: T(0), expo: this.u.expo, sat: this.u.sat, tint: this.u.tint, ao: this.u.ao, warm: this.u.warm });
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
  size(w, h, lines) { const H = Math.min(lines, h * this.r.getPixelRatio()), W = Math.round(H * w / h); this.w = W; this.h = Math.round(H); this.main.setSize(W, this.h); for (const c of this.c) c.setSize(W, this.h); this.b0.setSize(W >> 2, this.h >> 2); this.b1.setSize(W >> 2, this.h >> 2); }
  pass(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  render(scene, cam, dt) {
    const r = this.r; r.setRenderTarget(this.main); r.clear(); r.render(scene, cam); this.info = { calls: r.info.render.calls, tris: r.info.render.triangles };
    this.bright.uniforms.t.value = this.main.texture; this.bright.uniforms.px.value.set(1 / this.w, 1 / this.h); this.pass(this.bright, this.b0);
    for (let i = 0; i < 2; i++) { const s = 1 + i * 1.6; this.blur.uniforms.t.value = this.b0.texture; this.blur.uniforms.d.value.set(s * 4 / this.w, 0); this.pass(this.blur, this.b1); this.blur.uniforms.t.value = this.b1.texture; this.blur.uniforms.d.value.set(0, s * 4 / this.h); this.pass(this.blur, this.b0); }
    const c = this.comp.uniforms, o = this.c[this.k], p = this.c[1 - this.k]; this.k = 1 - this.k; const tn = Math.tan(cam.fov * Math.PI / 360); c.t.value = this.main.texture; c.tD.value = this.main.depthTexture; c.tB.value = this.b0.texture; c.tP.value = p.texture; c.px.value.set(1 / this.w, 1 / this.h); c.pr.value.set(cam.near, cam.far, tn * cam.aspect, tn); c.trail.value = this.u.vhs.value * Math.pow(.42, dt * 30);
    this.pass(this.comp, o); this.last = o; this.u.time.value += dt; this.vhs.uniforms.t.value = o.texture; this.vhs.uniforms.px.value.set(1 / this.w, 1 / this.h); this.pass(this.vhs, null);
  }
}
