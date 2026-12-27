// A figure of black smoke, for Elevator Presence. There is no surface to it: a thin fog hangs round the bones of a figure, and the picture walks
// through it a few steps at a time. The fog streams upwards in long arms, leaps outwards, is torn sideways in strips, and takes a new shape many times a second, and at its
// edge it comes apart into grain, like a television without a station.
import * as THREE from 'three';
// from, to, how thick at either end. A bone with a number is that far above its joint
const LIMBS = [['head', 'head', .098, .088, .03, .135], ['neck', 'head', .058, .06, -.08, .02], ['spine3', 'spine3', .15, .135, .02, .25], ['pelvis', 'spine3', .135, .15, 0, .05], ['uarm.L', 'uarm.R', .072, .072, 0, 0], ['uarm.L', 'farm.L', .062, .05, 0, 0], ['uarm.R', 'farm.R', .062, .05, 0, 0], ['farm.L', 'f3a.L', .048, .03, 0, -.05], ['farm.R', 'f3a.R', .048, .03, 0, -.05], ['thigh.L', 'calf.L', .092, .066, 0, 0], ['thigh.R', 'calf.R', .092, .066, 0, 0], ['calf.L', 'foot.L', .062, .045, 0, 0], ['calf.R', 'foot.R', .062, .045, 0, 0]], N = LIMBS.length, W = .95, H = 2.6, V = new THREE.Vector3();
export function smoke() {
  const A = Array.from({ length: N }, () => new THREE.Vector4()), B = Array.from({ length: N }, () => new THREE.Vector4()), uniforms = { A: { value: A }, B: { value: B }, t: { value: 0 }, cover: { value: 1 }, grey: { value: 0 }, wild: { value: 1 }, grain: { value: 1 } };
  const m = new THREE.Mesh(new THREE.BoxGeometry(W * 2, H, W * 2).translate(0, H / 2, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms, vertexShader: 'varying vec3 p; varying vec3 e; void main(){ p=position; e=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `
    uniform vec4 A[${N}],B[${N}]; uniform float t,cover,grey,wild,grain; varying vec3 p,e;
    float h1(float n){ return fract(sin(n*91.345)*47453.5453); }
    float h3(vec3 q){ q=fract(q*.1031); q+=dot(q,q.zyx+31.32); return fract((q.x+q.y)*q.z); }
    float n3(vec3 q){ vec3 i=floor(q),f=fract(q); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z)-.5; }
    // one shape turning into the next, s times a second
    float turn(vec3 q,float s){ float c=t*s,i=floor(c),f=fract(c); f=f*f*(3.-2.*f); return mix(n3(q+h1(i)*61.),n3(q+h1(i+1.)*61.),f)*1.35; }
    float body(vec3 q){ float d=9.; for(int i=0;i<${N};i++){ vec3 a=q-A[i].xyz,b=B[i].xyz-A[i].xyz; float k=clamp(dot(a,b)/max(dot(b,b),1e-5),0.,1.),r=length(a-b*k)-mix(A[i].w,B[i].w,k),g=clamp(.5+.5*(d-r)/.07,0.,1.); d=mix(d,r,g)-.07*g*(1.-g); } return d; }
    void main(){
      vec3 r=normalize(p-e),o=p; vec3 far=max((vec3(${W},${H.toFixed(2)},${W})-o)/r,(vec3(-${W},0.,-${W})-o)/r); float end=min(far.x,min(far.y,far.z)); if(length(e.xz)>.01&&end<=0.) discard;
      vec2 px=floor(gl_FragCoord.xy/2.); float tick=floor(t*24.),st=h3(vec3(px,mod(tick,512.)*3.7)); float s=st*.05,a=0.,low=0.;
      // now and then all of it leaps outwards at once, and falls back
      float leap=.55+.9*smoothstep(.05,.42,turn(vec3(3.1,7.7,1.3),3.5))+.35*h1(floor(t*9.)); float cut=floor(t*13.),band=5.+9.*h1(cut);
      for(int i=0;i<40;i++){ if(s>end||a>.985) break; vec3 q=o+r*s;
        float tear=h1(floor(q.y*34.)+mod(tick,997.)*7.31),slab=h1(floor(q.y*band+h1(cut+.5))+cut*3.17); q.x+=((tear>.88?(tear-.94)*2.6:0.)+(slab>.84?(slab-.92)*2.4:0.))*wild; // strips and whole slabs of it, out of their place
        float d=body(q); if(d>.42){ s+=d-.34; continue; }
        vec3 w=q*vec3(4.,2.4,4.)-vec3(0.,t*3.4,0.); float n=turn(w,7.)*.17+turn(w*2.7+9.,12.)*.12+turn(w*7.,18.)*.06;
        float arm=1.-abs(turn(vec3(q.x*5.,q.y*1.7-t*2.6,q.z*5.),4.))*5.; n=(n<0.?n*(.7+leap):n*.62)-max(0.,arm)*.17*leap*smoothstep(.5,1.5,q.y); // it reaches out further than it shrinks: there is always somebody in it
        d+=n*wild-.006;
        float den=smoothstep(.06,-.07,d)*smoothstep(-.02,.42,q.y+.10*turn(w*1.7,7.)); a+=(1.-a)*(1.-exp(-den*26.*.045)); s+=.045; }
      if(a<.01) discard; float edge=a*(1.-a)*4.; a=mix(a,clamp(a*1.25-.12,0.,1.)*step(st*.92,a+.06),grain*edge*.85); // the thin of it is grain
      gl_FragColor=vec4(vec3(.94,.98,1.06)*grey*(.35+2.2*edge*st+.35*st),a*cover); }` })); m.renderOrder = 2; m.frustumCulled = false;
  // the fog goes where the bones are
  m.follow = f => { LIMBS.forEach(([a, b, r, q, u, v], i) => { f.root.worldToLocal(f.at(a, V)); A[i].set(V.x, V.y + u, V.z, r); f.root.worldToLocal(f.at(b, V)); B[i].set(V.x, V.y + v, V.z, q); }); }; return m;
}
