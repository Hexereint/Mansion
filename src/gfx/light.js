// One set of lights for everything in the game: the torch, one far light (sun, moon or lightning), the small lamps, and bounced light.
import * as THREE from 'three';
export const NP = 7, NPS = 0;
const v4 = n => Array.from({ length: n }, () => new THREE.Vector4());
export const G = {}; for (const [k, v] of Object.entries({
  uTP: new THREE.Vector3(), uTD: new THREE.Vector3(0, 0, -1), uTC: new THREE.Color(0, 0, 0), uTMax: 1, uTReach: 30, uMode: 0, uSNear: .1, uSFar: 40, uSTan: 1, uSM: Array.from({ length: 6 }, () => new THREE.Matrix4()), uTexel: 1 / 2048, uGlass: 63, tProf: null, tShadow: null, tGlass: null, tHead: null,
  uDD: new THREE.Vector3(0, 1, 0), uDC: new THREE.Color(0, 0, 0), uDM: new THREE.Matrix4(), uDTexel: 1 / 2048, uDSoft: 1, uDOut: 1, tDir: null,
  uLQ: v4(NP), uLC: v4(NP), uQA: v4(NP * 2), uQB: v4(NP * 2), uBN: new THREE.Vector4(0, 1, 0, -1),
  tProbe: null, tRoom: null, uAmb: new THREE.Color(0, 0, 0), uHemS: new THREE.Color(0, 0, 0), uHemG: new THREE.Color(0, 0, 0), uFC: new THREE.Color(0, 0, 0), uFP: new THREE.Vector4(0, 0, 0, 5), uFogC: new THREE.Color(0, 0, 0), uFogD: 0,
  uHeld: 0, uDoor: new THREE.Vector4(0, 0, 0, 0), tAO: null, uRes: new THREE.Vector2(1, 1), uAOn: 1, uHandK: 0, uHandC: new THREE.Color(1, 1, 1), uLanP: new THREE.Vector3(), uLanC: new THREE.Color(0, 0, 0), uGiK: 1,
})) G[k] = { value: v };
export const LITE = { on: false }; // set before the first material is made
export const LIGHT = `
#define PI_ 3.14159265
uniform vec3 uTP,uTD,uTC; uniform float uTMax,uTReach,uSNear,uSFar,uSTan,uMode,uTexel; uniform mat4 uSM[6]; uniform int uGlass; uniform sampler2D tProf,tHead; uniform highp sampler2D tShadow; uniform sampler2D tGlass;
uniform vec3 uDD,uDC; uniform mat4 uDM; uniform float uDTexel,uDSoft,uDOut; uniform highp sampler2D tDir;
float ign_(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
// the beam uses one shadow picture; the lantern uses six, one per side, packed 3 x 2 in one texture
int sface(vec3 p){ if(uMode<.5||uMode>1.5) return 0; vec3 v=p-uTP,a=abs(v); return a.x>=a.y&&a.x>=a.z?(v.x>0.?0:1):a.y>=a.z?(v.y>0.?2:3):(v.z>0.?4:5); }
vec2 satlas(vec2 u,int f){ if(uMode<.5||uMode>1.5) return u; return (clamp(u,.001,.999)+vec2(float(f%3),float(f/3)))/vec2(3.,2.); }
float sdepth(vec2 u,int f){ float d=texture(tShadow,satlas(u,f)).r; return uSNear*uSFar/(uSFar-d*(uSFar-uSNear)); }
vec3 sproj(vec3 p,int f){ vec4 q=uSM[f]*vec4(p,1.); return vec3(q.xy/q.w*.5+.5,q.w); }
// light arriving from the torch before shadow and cosine
vec3 torchAt(vec3 P,out vec3 L){ vec3 v=uTP-P; float d2=dot(v,v),d=sqrt(d2); L=v/d; if(uTC.r+uTC.g<=0.) return vec3(0.); float w=clamp(1.-pow(d/uTReach,4.),0.,1.);
  if(uMode>1.5){ vec3 q=sproj(P,0); if(q.z<=.1||q.x<=0.||q.y<=0.||q.x>=1.||q.y>=1.) return vec3(0.); return uTC*texture(tHead,q.xy).r*w*w/pow(max(d,1.),.95); }
  float pr=1.; if(uMode<.5){ float a=acos(clamp(dot(-L,uTD),-1.,1.))/uTMax; if(a>=1.) return vec3(0.); pr=texture(tProf,vec2(a,.5)).r; } return uTC*pr*w*w/(d2+1.5); }
#ifdef LITE
#undef BLK
#undef PCF
#define BLK 4
#define PCF 5
#define DCF 5
#define GCF 4
#else
#define DCF 9
#define GCF 8
#endif
#ifndef BLK
#define BLK 8
#define PCF 12
#endif
// how much of it arrives: solid things block it with an edge that softens with distance, glass only dims and tints it
vec3 torchShadow(vec3 P,vec3 N,float ndl,vec2 fc){ int f=sface(P); vec3 c=sproj(P,f); float z=c.z; if(z<uSNear) return vec3(1.); vec3 q=sproj(P+N*(.0025+z*.0018*(1.+2.*(1.-ndl))),f); float zr=q.z-.003-z*.0010; if(uMode!=1.&&(q.x<0.||q.y<0.||q.x>1.||q.y>1.)) return vec3(1.);
  float r0=ign_(fc)*6.2832; float rl=uMode>1.5?.10:.040; float sr=max(rl*2.4/(z*2.*uSTan),2.*uTexel); float bs=0.,bn=0.; float cs=cos(r0),sn=sin(r0);
  for(int i=0;i<BLK;i++){ float r=sqrt((float(i)+.5)/float(BLK)),a=float(i)*2.39996; vec2 o=vec2(cos(a),sin(a))*r; o=vec2(o.x*cs-o.y*sn,o.x*sn+o.y*cs); float d=sdepth(q.xy+o*sr,f); if(d<zr){ bs+=d; bn+=1.; } }
  float s=1.; if(bn>.5){ float zb=bs/bn; float pr=clamp(rl*(zr-zb)/zb/(z*2.*uSTan),1.5*uTexel,min(sr,.04)); s=0.;
  for(int i=0;i<PCF;i++){ float r=sqrt((float(i)+.5)/float(PCF)),a=float(i)*2.39996; vec2 o=vec2(cos(a),sin(a))*r; o=vec2(o.x*cs-o.y*sn,o.x*sn+o.y*cs); s+=step(zr,sdepth(q.xy+o*pr,f)); } s/=float(PCF); s=mix(.30*exp(-(zr-zb)/.24),1.,s); }
  vec3 g=vec3(1.);
#ifndef NOGLASS
  if((uGlass>>f&1)==1){ vec4 g0=texture(tGlass,satlas(q.xy,f)); float gd=g0.a<900.?max(zr-g0.a,0.):.1; float gr=clamp(rl*.6*gd/max(z-gd,.1)/(z*2.*uSTan),2.*uTexel,.02); g=vec3(0.); for(int i=0;i<GCF;i++){ float r=sqrt((float(i)+.5)/float(GCF)),a=float(i)*2.39996; vec2 o=vec2(cos(a),sin(a))*r; o=vec2(o.x*cs-o.y*sn,o.x*sn+o.y*cs); vec4 t=texture(tGlass,satlas(q.xy+o*gr,f)); g+=mix(vec3(1.),t.rgb,smoothstep(.004,.05,zr-t.a)); } g/=float(GCF); }
#endif
  return s*g; }
// the far light. beyond its picture it counts as open outdoors and shut indoors
float dirShadow(vec3 P,vec3 N,vec2 fc,float open){ vec4 q=uDM*vec4(P+N*.03,1.); vec3 u=q.xyz*.5+.5; vec2 e=min(u.xy,1.-u.xy); if(min(e.x,e.y)<0.||u.z>1.) return open; float r0=ign_(fc)*6.2832,s=0.; for(int i=0;i<DCF;i++){ float r=sqrt((float(i)+.5)/float(DCF))*uDSoft*2.2*uDTexel,a=float(i)*2.39996+r0; s+=step(u.z-.0002,texture(tDir,u.xy+vec2(cos(a),sin(a))*r).r); } s/=float(DCF); if(open<.5) s=smoothstep(.3,1.,s); /* indoors: no sparks through the seams of the house */ return mix(open,s,smoothstep(0.,.04,min(e.x,e.y))); }
`;
// small lamps: each lights its own room and reaches the next only through an open doorway
export const LAMPS = `
#define NPL ${NP}
uniform vec4 uLQ[NPL],uLC[NPL],uQA[NPL*2],uQB[NPL*2],uBN;
float doorwayQ(vec4 a,vec4 b,vec3 L,vec3 P,float sp){ if(a.w<=0.||abs(b.w-sp)>.5) return 0.; vec3 e=b.xyz-a.xyz,d=P-L,c=(a.xyz+b.xyz)*.5; float t; vec2 o,h; vec3 g=abs(L-c)-e*.5; bool ex=e.x<e.z; // a flame held in the opening itself lights both sides
  float in_=max(ex?g.z:g.x,g.y)<0.?1.-smoothstep(.0,.45,ex?g.x:g.z):0.; in_*=a.w;
  if(e.x<e.z){ t=(c.x-L.x)/d.x; vec3 q=L+d*t-c; o=abs(q.zy); h=e.zy*.5; } else { t=(c.z-L.z)/d.z; vec3 q=L+d*t-c; o=abs(q.xy); h=e.xy*.5; }
  if(t<=0.||t>=1.) return in_; float s=.03+.10*(1.-t)/max(t,.15); vec2 k=1.-smoothstep(h-s,h+s,o); return max(k.x*k.y*a.w,in_); }
vec3 lampAt(int i,vec3 P,float sp,out vec3 L){ L=vec3(0.,1.,0.); vec4 q=uLQ[i],c=uLC[i]; if(c.r+c.g+c.b<=0.) return vec3(0.); vec3 v=q.xyz-P; if(c.a<0.){ c.a=-c.a; c.rgb*=mix(.012,1.,smoothstep(-.06,.42,normalize(v).y)); } float d2=dot(v,v); if(d2>c.a*c.a) return vec3(0.); L=v/sqrt(max(d2,1e-6)); float m=abs(sp-q.w)<.5?1.:max(doorwayQ(uQA[i*2],uQB[i*2],q.xyz,P,sp),doorwayQ(uQA[i*2+1],uQB[i*2+1],q.xyz,P,sp)); if(m<=0.) return vec3(0.); float w=clamp(1.-d2*d2/pow(c.a,4.),0.,1.); if(abs(uBN.w-float(i))<.5) m*=.30+.70*max(0.,dot(uBN.xyz,-L)); return c.rgb*m*w*w/(d2+.05); }
`;
// bounced light, held in a grid of points per room
export const PROBES = `
uniform sampler2D tProbe; uniform highp sampler2D tRoom;
vec3 pfetch(vec3 g,vec3 n,vec2 at,vec2 sz,float dir){ float y=clamp(g.y,0.,n.y-1.),y0=min(floor(y),max(n.y-2.,0.)),f=y-y0; vec2 b=vec2(clamp(g.x,0.,n.x-1.)+.5,clamp(g.z,0.,n.z-1.)+.5); vec2 o=at+vec2(dir*n.x,y0*n.z)+b; return mix(textureLod(tProbe,o/sz,0.).rgb,textureLod(tProbe,(o+vec2(0.,n.z))/sz,0.).rgb,f); }
struct Room { vec3 g,n; vec2 at,sz; float ok; };
Room room(vec3 P,float sp){ int i=int(sp+.5); vec4 a=texelFetch(tRoom,ivec2(i,0),0),b=texelFetch(tRoom,ivec2(i,1),0),c=texelFetch(tRoom,ivec2(i,2),0),d=texelFetch(tRoom,ivec2(i,3),0); Room r; r.ok=a.w; r.g=(P-a.xyz)/max(b.xyz,vec3(.01)); r.n=c.xyz; r.at=d.xy; r.sz=d.zw; return r; }
vec3 probe(Room r,vec3 N){ if(r.ok<.5) return vec3(0.); vec3 n2=N*N; return n2.x*pfetch(r.g,r.n,r.at,r.sz,N.x>0.?0.:1.)+n2.y*pfetch(r.g,r.n,r.at,r.sz,N.y>0.?2.:3.)+n2.z*pfetch(r.g,r.n,r.at,r.sz,N.z>0.?4.:5.); }
`;
// room numbers small enough to travel with every corner of a model. 0 is outdoors
export const HELD = 254, DOORWAY = 253; const IDX = new Map([[0, 0], [-1, HELD]]);
export const idx = id => { let v = IDX.get(id); if (v === undefined) { v = IDX.size - 1; IDX.set(id, v); } return v; };
