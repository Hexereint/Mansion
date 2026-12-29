// Realistic surfaces: one shader with a set of switches, one entry per kind of material.
import * as THREE from 'three';
import { G, LIGHT, LITE, LAMPS, PROBES, idx, HELD, DOORWAY } from './light.js';
import { LAYERS, PAINT_FACE } from './textures.js';
import { fbm } from '../core/util.js';
import { shade, HOLD } from './hold.js'; import { unpack } from '../core/pack.js';
import { CAR } from './carmodel.js';
import { TORCH } from './torches.js'; import { RIG } from './rig.js';
import { PH } from './polyhaven.js';
const VERT = `
in vec4 tint; out vec3 vP,vN,vQ,vM; out vec2 vUv; out vec4 vC; flat out float vS;
#ifdef HAND
uniform float uAOn; in vec4 aSelf,aLan; out vec4 vBent; out float vLan;
#endif
#ifdef USE_SKINNING
uniform highp sampler2D boneTexture; uniform mat4 bindMatrix,bindMatrixInverse; mat4 bone(float k){ int s=textureSize(boneTexture,0).x,j=int(k)*4,x=j%s,y=j/s; return mat4(texelFetch(boneTexture,ivec2(x,y),0),texelFetch(boneTexture,ivec2(x+1,y),0),texelFetch(boneTexture,ivec2(x+2,y),0),texelFetch(boneTexture,ivec2(x+3,y),0)); }
#endif
void main(){ vec4 w=vec4(position,1.); vN=normal.xyz;
#ifdef USE_SKINNING
 { mat4 b=bone(skinIndex.x)*skinWeight.x+bone(skinIndex.y)*skinWeight.y+bone(skinIndex.z)*skinWeight.z+bone(skinIndex.w)*skinWeight.w; w=bindMatrixInverse*(b*(bindMatrix*w)); vN=mat3(bindMatrixInverse)*(mat3(b)*(mat3(bindMatrix)*vN)); }
#endif
 w=modelMatrix*w; vP=w.xyz; vQ=position; vM=normal.xyz; vN=mat3(modelMatrix)*vN; vUv=uv; vC=tint; vS=floor(aSp*127.+127.5); gl_Position=projectionMatrix*viewMatrix*w;
#ifdef HAND
 if(uAOn>-.5) gl_Position.z=gl_Position.z*.08-gl_Position.w*.92; /* in a mirror they stand where they really are */ vBent=vec4(mat3(modelMatrix)*aSelf.xyz,aSelf.w); vLan=aLan.x;
#endif
}`.replace('in vec4 tint;', 'in vec4 tint; in float aSp;');
const FRAG = `
precision highp float; precision highp sampler2D;
in vec3 vP,vN,vQ,vM; in vec2 vUv; in vec4 vC; flat in float vS; layout(location=0) out vec4 oC;
uniform mat4 modelMatrix;
uniform sampler2D tA,tB,tAO,tDetail; uniform samplerCube tEnv; uniform vec2 uSize,uRes; uniform vec3 uK,uAmb,uHemS,uHemG,uFC,uFogC,uHandC; uniform vec4 uFP,uDoor; uniform float uMetal,uRough,uDust,uNs,uF0,uEnvAvg,uHandK,uGiK,uDbg,uTint,uRk,uFogD,uAOn,uHeld,uEm,uWet;
#ifdef GLASS
#define NOGLASS
#endif
${LIGHT}${LAMPS}${PROBES}
#ifdef HAND
// what the held things hide from one another: which way each point is open, and how far
in vec4 vBent; in float vLan; uniform vec3 uLanP,uLanC;
float seen(vec3 L){ float c=sqrt(max(0.,1.-vBent.w)); return smoothstep(c-.35,c+.25,dot(normalize(vBent.xyz+1e-4),L)); }
#endif
float ggx(float nh,float a){ float a2=a*a,d=nh*nh*(a2-1.)+1.; return a2/(PI_*d*d); }
float vis(float nv,float nl,float a){ float a2=a*a; return .5/max(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2),1e-4); }
vec2 envb(float r,float nv){ vec4 c0=vec4(-1.,-.0275,-.572,.022),c1=vec4(1.,.0425,1.04,-.04),q=r*c0+c1; float a=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y; return vec2(-1.04,1.04)*a+q.zw; }
#ifdef RIM
vec3 rim(float nh,float nl,float nv){ float s=sqrt(max(0.,1.-nh*nh)); return vec3(.34,.25,.185)*min(.5*(2.+69.4)*pow(s,69.4)/(2.*PI_)/(4.*(nl+nv-nl*nv)),1.); }
#endif
void main(){
  vec3 N=normalize(vN),V=normalize(cameraPosition-vP); float fs=gl_FrontFacing?1.:-1.; N*=fs; vec3 Ng=N,M=normalize(vM)*fs; float inst=vC.a; vec4 A=vec4(1.); vec3 B=vec3(.5,.5,uRough); vec3 T=vec3(1.,0.,0.),Bt=vec3(0.,1.,0.); vec2 u=vUv; bool frame=true;
  float sp=vS; if(sp>${HELD - .5}) sp=uHeld; else if(sp>${DOORWAY - .5}){ vec3 p=vP+N*.10; sp=(uDoor.x>.5?p.z:p.x)<uDoor.y?uDoor.z:uDoor.w; }
#ifdef M_WORLD
  { vec3 n=abs(M); vec2 off=vec2(inst*17.31,0.);
  #ifdef FREEV
    off.y=inst*9.77;
  #endif
    if(n.y>n.x&&n.y>n.z){ u=vec2(vQ.x,-vQ.z)+off; T=vec3(1.,0.,0.); Bt=vec3(0.,0.,-1.); }
    else if(n.x>n.z){ float s=sign(M.x); u=vec2(-s*vQ.z,vQ.y)+off; T=vec3(0.,0.,-s); } else { float s=sign(M.z); u=vec2(s*vQ.x,vQ.y)+off; T=vec3(s,0.,0.); }
  #ifdef PAPER
    if(vUv.x<-480.) u=vec2(vUv.x+960.,vUv.y); /* the paper of a room: house.papers says where it begins */
  #endif
  #ifndef FREEV
    if(n.y>n.x&&n.y>n.z) u.y=.9+u.y*.35;
  #endif
    T=mat3(modelMatrix)*T; Bt=mat3(modelMatrix)*Bt;
  }
#endif
#ifdef M_FLAT
  u=vec2(vP.x,-vP.z); T=vec3(1.,0.,0.); Bt=vec3(0.,0.,-1.);
#endif
#ifdef M_UV
  { vec2 a=dFdx(vUv),b=dFdy(vUv); vec3 p=dFdx(vP),q=dFdy(vP); vec3 r1=cross(q,N),r2=cross(N,p); T=r1*a.x+r2*b.x; Bt=r1*a.y+r2*b.y; float m=max(dot(T,T),dot(Bt,Bt)); if(m>1e-14){ m=inversesqrt(m); T*=m; Bt*=m; } else frame=false;
  #ifndef WHOLE
    u+=vec2(inst*3.7,inst*7.3);
  #endif
  }
#endif
#ifdef MAPS
  #ifdef M_BLEND
   { vec3 w=pow(abs(M),vec3(5.)); w/=w.x+w.y+w.z; vec3 q=(vQ+inst*vec3(3.1,5.3,7.7))/uSize.x; vec4 a1=texture(tA,q.zy),a2=texture(tA,q.xz),a3=texture(tA,q.xy); vec3 b1=texture(tB,q.zy).xyz,b2=texture(tB,q.xz).xyz,b3=texture(tB,q.xy).xyz; A=a1*w.x+a2*w.y+a3*w.z; B.z=b1.z*w.x+b2.z*w.y+b3.z*w.z; b1=b1*2.-1.; b2=b2*2.-1.; b3=b3*2.-1.; N=normalize(N+uNs*(mat3(modelMatrix)*(vec3(0.,b1.y,b1.x)*w.x+vec3(b2.x,0.,b2.y)*w.y+vec3(b3.x,b3.y,0.)*w.z))); frame=false; }
  #else
   vec2 t=u/uSize; A=texture(tA,t); B=texture(tB,t).xyz;
  #endif
  A.a=clamp((A.a-.4)/.6,0.,1.); vec3 tex=A.rgb*A.rgb*(A.rgb*.3053+.6822)+A.rgb*.0125; float metal=uMetal;
#else
  vec3 tex=vec3(1.); float metal=uMetal; A.a=1.;
#ifndef SKIN
  { vec3 d=texture(tDetail,vUv*2.3+inst*5.).rgb,e=texture(tDetail,vQ.xy*1.7+vQ.z*1.3).rgb; tex*=.55+.45*e.r+.25*(d.g-.5); B.z=clamp(uRough+(e.g-.5)*.25,.05,1.); }
#endif
#endif
#ifdef MASKMETAL
  metal=A.a;
#endif
#ifdef M_IMG
  tex=mix(tex,tex*vec3(.5,.38,.24),smoothstep(.5,.75,texture(tDetail,vQ.xy*2.+vQ.z).r)*.6); B.z=mix(uRough,B.z,.5);
#endif
  vec3 tint=vC.rgb*vC.rgb; float rough=B.z;
#ifdef TINT
  tex*=mix(vec3(1.),mix(vec3(1.),tint,uTint)*uK,A.a);
#else
  tex*=uK;
#endif
#ifdef GRAIN
  { float h=fract(inst*23.7); tex*=h<.3?vec3(1.):h<.55?vec3(.60,.72,.40):h<.8?vec3(1.2,1.05,.66):vec3(1.25,1.2,1.08); }
#endif
#ifdef SKIN
  // living skin: pores that fade with distance, finely uneven, the lips smoother with small upright lines. The body's own measure (vQ), so it moves with it
  float lips=clamp((inst-.52)*2.6,0.,1.); { vec3 w=pow(abs(M),vec3(4.)); w/=w.x+w.y+w.z; vec3 q=vQ; float near_=smoothstep(.0011,.00025,max(length(dFdx(vQ)),length(dFdy(vQ))));
    vec3 a1=texture(tDetail,q.zy*9.).rgb*w.x+texture(tDetail,q.xz*9.).rgb*w.y+texture(tDetail,q.xy*9.).rgb*w.z,a2=texture(tDetail,q.zy*31.).rgb*w.x+texture(tDetail,q.xz*31.).rgb*w.y+texture(tDetail,q.xy*31.).rgb*w.z;
    vec3 t1=normalize(cross(M,abs(M.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),t2=cross(M,t1); vec2 b=((a2.gb-.5)*.34+(a1.gb-.5)*.10)*near_*(1.-lips*.6); N=normalize(N+mat3(modelMatrix)*(t1*b.x+t2*b.y));
    tex*=.93+.14*a1.r; tex*=mix(vec3(1.),vec3(1.05,.97,.95),(a1.g-.5)*2.); rough=mix(uRough+(a2.r-.5)*.16*near_,.30,lips); }
#endif
#ifdef PALE
  tex/=1.+PALE*max(0.,dot(tex,vec3(.3,.5,.2))-.12); // a pale shirt stays pale without burning out in a light held close
#endif
  // each object its own shade; large slow stains so tiled textures never read as repeats
  vec3 big=texture(tDetail,vQ.xz*.19+vQ.y*.23).rgb; vec3 mid=texture(tDetail,vQ.xy*.61+vQ.zy*.37).rgb; 
#ifndef SKIN
  tex*=(.84+.28*fract(inst*61.7))*mix(1.,.62+.76*big.r,.75); rough=clamp(rough+(big.g-.5)*.22,.05,1.);
#endif
  if(frame){ vec2 b=(B.xy*2.-1.)*uNs; vec2 fine=(texture(tDetail,u*5.7).gb-.5)*.10; b+=fine; N=normalize(N+T*b.x+Bt*b.y); }
  float dust=smoothstep(.55,.98,Ng.y)*uDust*smoothstep(.28,.66,mid.r*.55+big.b*.45)*step(.5,sp); tex=mix(tex,vec3(.17,.15,.12),dust); rough=mix(rough,.95,dust*.8)*uRk; metal*=1.-dust;
  if(sp<.5&&uWet>.01){ float up=smoothstep(.1,.85,Ng.y),w=uWet*(.35+.65*up); tex*=1.-w*.40; rough=mix(rough,mix(.42,.14,smoothstep(.55,.35,mid.g)*up),w*.85); }
  { vec3 dx=dFdx(N),dy=dFdy(N); float v=min((dot(dx,dx)+dot(dy,dy))*.35,.25); rough=sqrt(sqrt(min(rough*rough*rough*rough+v,1.))); }
  if(uDbg>1.5){ oC=vec4(tex,1.); return; }
  float nv=max(dot(N,V),1e-3); vec3 dif=tex*(1.-metal),F0=mix(vec3(uF0),tex,metal); float a=max(rough*rough,.0025); vec3 c=vec3(0.);
  float ao=1.;
#ifdef HAND
  ao=clamp(vBent.w*1.08,0.,1.);
#else
  if(uAOn>.5) ao=texture(tAO,gl_FragCoord.xy/uRes).r;
#endif
  vec3 L; vec3 E=torchAt(vP,L); float nl=dot(N,L);
#ifdef HAND
  #ifdef FREE
  if(uMode!=1.) E=vec3(0.); else E*=seen(L)/(1.+E.r/7.); // the other hand, in the lantern's light
  #else
  E=vec3(0.); { vec3 T_=uLanP-vP; T_=normalize(T_); float f=vLan*vLan*clamp((dot(N,T_)+.35)/(max(dot(Ng,T_),0.)+.35),0.,1.6); vec3 e=uLanC*f; e/=1.+max(e.r,max(e.g,e.b))/34.; vec3 H=normalize(T_+V); c+=e*(dif/PI_+min(ggx(max(dot(N,H),0.),max(a,.30))*vis(nv,max(dot(N,T_),.05),max(a,.30)),1.2)*F0); }
  #endif
#endif
  if(nl>0.&&E.r>1e-5){ float g=dot(Ng,L); if(g>0.){ vec3 s=torchShadow(vP,Ng,g,gl_FragCoord.xy)*smoothstep(0.,.06,g); vec3 H=normalize(L+V); float vh=max(dot(V,H),0.); vec3 F=F0+(1.-F0)*pow(1.-vh,5.); 
#ifdef SKIN
    vec3 sk=pow(vec3(nl),vec3(.76,.95,1.))*(1.+vec3(.05,.0,-.01)); c+=E*s*mix(1.,ao,.35)*(dif/PI_*sk+nl*min(ggx(max(dot(N,H),0.),a)*vis(nv,nl,a),60.)*F);
#else
    c+=E*nl*s*mix(1.,ao,.35)*(dif/PI_+min(ggx(max(dot(N,H),0.),a)*vis(nv,nl,a),60.)*F);
#endif
#ifdef RIM
    c+=E*nl*s*rim(max(dot(N,H),0.),nl,nv);
#endif
  } }
  if(uDC.r+uDC.b>1e-4){ L=uDD; nl=dot(N,L); float g=dot(Ng,L); if(nl>0.&&g>0.){ float s=dirShadow(vP,Ng,gl_FragCoord.xy,sp<.5?1.:0.)*smoothstep(0.,.06,g);
#ifdef HAND
  s*=seen(L);
#endif
  if(s>0.){ if(sp<.5) s*=uDOut; vec3 H=normalize(L+V); vec3 F=F0+(1.-F0)*pow(1.-max(dot(V,H),0.),5.); c+=uDC*nl*s*(dif/PI_+min(ggx(max(dot(N,H),0.),a)*vis(nv,nl,a),20.)*F); } } }
  for(int i=0;i<NPL;i++){ E=lampAt(i,vP,sp,L); if(E.r+E.b<=1e-5) continue;
#ifdef HAND
  E*=seen(L)/(1.+max(E.r,max(E.g,E.b))/9.);
#endif
  nl=dot(N,L); if(nl>0.){ vec3 H=normalize(L+V); c+=E*nl*ao*(dif/PI_+min(ggx(max(dot(N,H),0.),a)*vis(nv,nl,a),20.)*F0);
#ifdef RIM
    c+=E*nl*ao*rim(max(dot(N,H),0.),nl,nv);
#endif
  } }
  float aoc=ao*ao; vec3 irr,rf; vec3 R=reflect(-V,N); vec2 eb=envb(rough,nv); float gk=uGiK;
  if(sp<.5){ // outdoors: sky above, ground below, and the glow round the torch
    float r=dot(uFP.xyz-vP,uFP.xyz-vP)/(uFP.w*uFP.w); vec3 fl=uFC*(.62+.38*dot(N,uFP.xyz-vP)/(length(uFP.xyz-vP)+.6))/(1.+r*r+r)/PI_; irr=mix(uHemG,uHemS,N.y*.5+.5)/PI_+fl; rf=mix(uHemG,uHemS,smoothstep(-.3,.6,R.y))/PI_+fl; gk=1.;
  } else { Room q=room(vP+Ng*.22,sp); irr=probe(q,N)+uAmb; rf=probe(q,normalize(mix(R,N,rough*rough)))+uAmb; vec3 ev=textureLod(tEnv,R,rough*6.).rgb/uEnvAvg; rf*=mix(vec3(dot(ev,vec3(.333))),vec3(1.),smoothstep(.45,.9,rough)); }
  vec3 gi=dif*irr*mix(vec3(aoc),vec3(1.),dif*.35*aoc)+rf*(F0*eb.x+eb.y)*clamp(pow(nv+ao,a)-1.+ao,0.,1.);
#ifdef HAND
  gk*=mix(.30,.62,smoothstep(.0,.9,vBent.w)); // near the eye the room's light has the body in its way
#endif
  c+=gi*gk;
#ifdef HAND
  { vec3 l=normalize(uFP.xyz-vP); c+=dif*uHandC*uHandK*clamp((dot(N,l)+.55)/1.55,0.,1.)*mix(seen(l),1.,.25)*ao; } // the pool of light ahead, shining back
#endif
#ifdef EMIT
  c=uHandC*uEm;
#else
  c+=tex*uEm;
#endif
  if(sp<.5&&uFogD>0.){ float d=length(cameraPosition-vP); c=mix(uFogC,c,exp(-uFogD*uFogD*d*d)); }
#ifdef GLASS
  float dst=smoothstep(.4,.8,texture(tDetail,vQ.xy*3.+vQ.z*2.).r)*.34+.05+dust*.5;
  #ifdef CLEAN
  dst=dst*.12;
  #endif
  float fr=.04+.96*pow(1.-nv,5.); oC=vec4(c,clamp(dst+fr*.7+pow(1.-nv,2.)*.22,0.,.92)); return;
#endif
  oC=vec4(min(c,vec3(uAOn<-.5?6.:200.)),1.); // no glints in a mirror
}`;
const D = (tex, o = {}) => ({ tex, ...o });
const wood = { M: ['M_UV', 'TINT'], dust: .4 }, wall = (t, n, o = {}) => D(t, { n, M: ['M_WORLD', 'FREEV', 'PAPER', 'TINT'], still: 1, f0: .025, ...o }), floor = (t, o = {}) => D(t, { M: ['M_WORLD', 'FREEV', 'TINT'], still: 1, f0: .024, dust: .30, rk: 1.15, ...o }), block = (t, o = {}) => D(t, { M: ['M_WORLD', 'FREEV', 'TINT'], still: 1, f0: .02, ...o }), pic = (t, o = {}) => D('!' + t, { n: 'oil', M: ['M_UV', 'WHOLE', 'M_IMG', 'TINT'], rough: .42, f0: .03, k: [1.5, 1.45, 1.3], ...o }), sheet = (t, o = {}) => D('!' + t, { M: ['M_IMG', 'TINT'], rough: .85, f0: .02, ...o }), metal = { M: ['M_BLEND', 'MASKMETAL'], dust: .4 };
const PALE = { rationalist: '3.' };
export const DEF = {
  tile_white: D('tile_white', { ns: .6, M: ['M_WORLD'], still: 1, f0: .045 }), tile_check: D('tile_check', { M: ['M_FLAT'], still: 1, f0: .022, rk: 1.25 }), ceiling: D('ceiling', { M: ['M_FLAT'], still: 1, f0: .02 }),
  tile_green: block('tile_green', { f0: .04 }), tile_terra: floor('tile_terra'), tile_mosaic: floor('tile_mosaic', { rk: 1.3 }),
  wood_paint: D('wood_paint', { M: ['M_WORLD', 'TINT'], dust: .4 }), enamel: D('enamel', { M: ['M_WORLD'], dust: .5 }), counter: D('counter', { tk: .45, M: ['M_UV', 'TINT'], dust: .36, k: [1.25, 1.25, 1.25] }),
  wood_dark: D('wood_dark', { ...wood, k: [.86, .98, 1.1], f0: .026, tk: .5, rk: 1.25 }), wood_mid: D('wood_mid', { ...wood, f0: .03, tk: .55, rk: 1.25 }), wood_light: D('crate', { ...wood, tk: .45, dust: .3 }), wood_grey: D('wood_grey', { ...wood, tk: .7, f0: .02 }), crate: D('crate', { ...wood, tk: .45, dust: .3, k: [.95, .95, .95] }),
  floor_dark: floor('floor_dark', { k: [1.25, 1.25, 1.25] }), floor_worn: floor('floor_worn'),
  carpet_red: floor('carpet_red', { rk: 1, f0: .01, dust: .1 }), carpet_green: floor('carpet_green', { n: 'carpet_red', rk: 1, f0: .01, dust: .1 }), carpet_blue: floor('carpet_blue', { n: 'carpet_red', rk: 1, f0: .01, dust: .1 }), carpet_grey: floor('carpet_grey', { rk: 1, f0: .01, dust: .1 }),
  rug_red: D('rug_red', { M: ['M_UV', 'WHOLE', 'TINT'], f0: .01, dust: .12 }), rug_green: D('rug_green', { n: 'rug_red', M: ['M_UV', 'WHOLE', 'TINT'], f0: .01, dust: .12 }), rug_blue: D('rug_blue', { n: 'rug_red', M: ['M_UV', 'WHOLE', 'TINT'], f0: .01, dust: .12 }),
  wp_green: wall('wp_green'), wp_red: wall('wp_red', 'wp_green'), wp_gold: wall('wp_gold', 'wp_green'), wp_blue: wall('wp_blue'), wp_cream: wall('wp_cream', 'wp_blue'), wp_floral: wall('wp_floral', 'wp_blue'), wp_rose: wall('wp_rose', 'wp_blue'), wp_ivy: wall('wp_ivy', 'wp_blue'), wp_nursery: wall('wp_nursery', 'wp_blue'), plaster: wall('plaster', 0, { f0: .02 }),
  brick: block('brick'), stone: block('stone'), stone_dark: block('stone_dark'), slate: block('slate', { f0: .035 }), marble: block('marble', { f0: .045 }),
  metal: D('metal', { M: ['M_BLEND', 'TINT', 'MASKMETAL'], dust: .4 }), copper: D('copper', metal), castiron: D('castiron', metal), steel: D('steel', metal), chrome: D('steel', { ...metal, dust: 0, k: [1.2, 1.2, 1.2] }), lid: D('lid', metal), brass: D('brass', metal), nail: D('castiron', { ...metal, dust: 0, k: [2, 1.7, 1.4] }), rust: D('rust', metal),
  ceramic: D('ceramic', { M: ['M_BLEND', 'TINT'], dust: .5 }), burlap: D('burlap', { M: ['M_UV', 'TINT'], f0: .015 }), card: D('card', { M: ['M_UV', 'TINT'], dust: .45, f0: .02 }), cardboard: D('card', { M: ['M_UV', 'TINT'], dust: .45, f0: .02 }), contents: D('contents', { M: ['M_BLEND', 'GRAIN'], f0: .02 }), wicker: D('wicker', { M: ['M_UV', 'TINT'], dust: .4 }),
  fabric: D('fabric', { M: ['M_UV', 'TINT'], f0: .012, dust: .25 }), linen: D('linen', { M: ['M_UV', 'TINT'], f0: .012, k: [.72, .70, .64], dust: .2 }), cloth: D('fabric', { M: ['M_UV', 'TINT'], f0: .012 }), leather: D('leather', { M: ['M_UV', 'TINT'], f0: .035, dust: .4 }), tartan: D('tartan', { M: ['M_UV', 'TINT'], f0: .012, dust: .2 }), fur: D('fur', { M: ['M_BLEND', 'TINT'], f0: .015, dust: .2 }), dustsheet: D('dustsheet', { M: ['M_BLEND', 'TINT'], f0: .012, dust: .3 }),
  label: D('!label', { M: ['M_IMG'], rough: .8, f0: .02 }), labels: sheet('labels', { rough: .7 }), clock: D('!clock', { M: ['M_IMG'], rough: .3, flip: 1 }), paper: D('!note', { M: ['M_IMG', 'TINT'], rough: .85, f0: .02, flip: 1 }), news: sheet('news'), map: sheet('map'), calendar: sheet('calendar'), sheetmusic: sheet('sheetmusic'), keys: sheet('keys', { rough: .25, f0: .045 }), stain: sheet('stain', { rough: .15, f0: .05 }), books: D('books', { M: ['M_UV', 'WHOLE', 'TINT'], f0: .03, dust: .5 }),
  ...Object.fromEntries('kev1 kev2 kev3 diary jacket baby cross'.split(' ').map(n => ['nt_' + n, pic('nt_' + n, { rough: .95, f0: .008, k: [.86, .86, .86], ns: .3 })])), ...Object.fromEntries([0, 1, 2, 3, 4, 5].map(f => ['pl_' + f, pic('pl_' + f, { rough: .85, f0: .012, k: [.80, .80, .80], ns: .3 })])), ...Object.fromEntries('p_vale p_sea p_wood p_tree p_house p_still'.split(' ').map(n => [n, pic(n)])), ...Object.fromEntries(PAINT_FACE.map(n => [n, pic(n, /lead|kin[124]/.test(n) ? { rough: .86, f0: .012, k: [.78, .77, .74] } : { rough: .8, f0: .012, k: [1.25, 1.2, 1.1] })])), // dull with age, so that black stays black in the beam
  ...Object.fromEntries(['rationalist', 'stranger', 'coward'].flatMap(k => [3, 5, 7].map(r => [`torch_${k}_${r}`, D('!torch_' + k, { M: ['M_UV', 'WHOLE'], rk: { 3: .58, 5: .84, 7: 1.2 }[r], f0: r === 7 ? .02 : .035, k: [.62, .62, .62] })]))),
  ...Object.fromEntries(['rationalist', 'stranger', 'coward'].map(k => [`body_${k}_matt`, D('!body_' + k, { M: ['M_UV', 'WHOLE', 'TINT'], rough: .88, f0: .02, pale: PALE[k] })])),
  // the arms from Blender; the picture also says how rough skin and cloth are. h: every piece of them the same shade as the figure in the mirrors
  ...Object.fromEntries(['rationalist', 'stranger', 'coward'].map(k => [`arm_${k}`, D('!arm_' + k, { n: 'arm_' + k, M: ['M_UV', 'WHOLE', 'TINT'], f0: .026, h: 128 / 255, pale: PALE[k] })])),
  // the Stranger's face gives back next to nothing, and only the thin edge of the hair catches a light
  body_stranger_shade: D('!body_stranger', { M: ['M_UV', 'WHOLE'], rough: 1, f0: 0 }), body_stranger_rim: D('!body_stranger', { M: ['M_UV', 'WHOLE', 'RIM'], rough: 1, f0: 0 }),
  car_paint: D(null, { M: ['TINT'], rough: .26, f0: .06 }), car_skin: D(null, { M: ['TINT'], rough: .66, f0: .03 }), car_plate: D('!car_plate', { M: ['M_IMG'], rough: .6, f0: .03, k: [.8, .8, .8] }),
  glaze: D(null, { M: ['TINT'], rough: .28, f0: .045 }), glass: D(null, { M: ['GLASS', 'TINT'], rough: .09, k: [.35, .38, .33], dust: .5 }), plain: D(null, { M: ['TINT'], rough: .55 }), ink: D(null, { M: ['TINT'], rough: .95, f0: .004 }), eyes: D(null, { M: [], k: [.01, .01, .01], rough: .12 }), tape: D(null, { M: [], k: [.2, .135, .06], rough: .42 }), skin: D(null, { M: ['TINT'], rough: .52, k: [1.25, 1.36, 1.45], f0: .028 }),
};
export const TINY = new Set(['nail', 'label', 'labels', 'brass', 'lid', 'contents', 'tape', 'paper', 'news', 'sheetmusic', 'calendar', 'stain', 'clock', 'keys', ...Object.keys(DEF).filter(k => k.startsWith('p_'))]);
export const SURF = {
  by: new Map(), fresh: [], info: {}, tex: {}, q: null, half: false, an: 8, base: './t/', pending: 0, ready: false,
  flat: (() => { const f = new THREE.DataTexture(new Uint8Array([128, 128, 160, 255]), 1, 1); f.needsUpdate = true; return f; })(), grey: (() => { const f = new THREE.DataTexture(new Uint8Array([90, 82, 70, 255]), 1, 1); f.needsUpdate = true; return f; })(),
  // pictures arrive in the background; until one does its place is a flat brown. They are unpacked off to the side, a few ahead of
  // what the card has taken, so that handing one over does not hold up a frame
  load(k) { return this.tex[k] ??= (() => { this.pending++; const o = { t: null, users: [] }; o.p = new Promise(ok => { const end = () => { this.pending--; ok(); }; fetch(this.base + k + '.webp').then(r => { if (!r.ok) throw r.status; return r.blob(); }).then(b => { this.line.push(async () => { const src = await this.open(b), t = new THREE.Texture(src); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = this.an; t.needsUpdate = true; t.onUpdate = () => { t.onUpdate = null; src.close(); this.ahead--; this.next(); }; o.t = t; this.fresh.push(t); for (const u of o.users) u.value = t; }, end); this.next(); }).catch(() => { console.warn('Missing picture ' + k); end(); }); }); return o; })(); },
  async open(b) { const how = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }, im = await createImageBitmap(b, how); if (!this.half || Math.max(im.width, im.height) <= 520) return im; const c = document.createElement('canvas'); c.width = im.width >> 1; c.height = im.height >> 1; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); im.close(); return createImageBitmap(c, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); },
  line: [], ahead: 0,
  // six at most lie ready; if nobody takes them, the rest still follow at a walk
  next(late) { if (!this.line.length || (this.ahead >= 6 && !late)) return; const go = this.line.shift(), end = this.line.shift(); this.ahead++; go().catch(e => { this.ahead--; console.warn('picture', e); }).finally(() => { end(); this.next(); }); this.next(); clearTimeout(this.slow); this.slow = setTimeout(() => this.next(1), 120); },
  // one tiny piece in every kind of material the house uses, so that all of them are prepared before the game begins
  kinds() { const g = new THREE.Group(), seen = new Set(); for (const [k, d] of Object.entries(DEF)) { const id = JSON.stringify([d.M, !!d.tex, !!d.dbl]); if (seen.has(id)) continue; seen.add(id); const e = new THREE.BufferGeometry(), z = (n, s) => e.setAttribute(n, new THREE.BufferAttribute(new Float32Array(3 * s), s)); z('position', 3); z('normal', 4); z('uv', 2); z('tint', 4); z('aSp', 1); const m = new THREE.Mesh(e, this.mat(k, {}, 0, k === 'glass')); m.frustumCulled = false; g.add(m); } return g; },
  use(k, v, blank) { const o = this.load(k); if (o.t) v.value = o.t; else { v.value = blank; o.users.push(v); } },
  mat(name, extra = {}, em = 0, dbl = false) {
    const own = typeof em === 'object', key = name + JSON.stringify(extra) + em + dbl; let m = own ? null : this.by.get(key); if (m) return m; const d = DEF[name], u = { ...G, tDetail: this.detail, tEnv: this.env, uEnvAvg: { value: .22 }, uDbg: this.dbg, uWet: this.wet }, img = d.tex?.[0] === '!', i = d.tex && !img ? this.info[d.tex] : null, def = {}; for (const x of d.M) def[x] = 1; for (const k in extra) def[k] = extra[k]; if (d.tex) def.MAPS = 1; if (d.pale) def.PALE = d.pale; def.BLK = this.q[0]; def.PCF = this.q[1]; if (LITE.on) def.LITE = 1;
    const v = (k, x) => u[k] = { value: x }; v('tA', null); v('tB', null); if (d.tex) this.use(d.tex.replace('!', '') + '_c', u.tA, this.grey); if (d.tex && (!img || d.n)) this.use((d.n || d.tex) + '_n', u.tB, this.flat); else u.tB.value = this.flat;
    v('uSize', new THREE.Vector2(i?.w ?? 1, i?.h ?? 1)); v('uK', new THREE.Color(...(d.k || [1, 1, 1]))); v('uMetal', d.metal ?? 0); v('uRough', d.rough ?? .6); v('uDust', d.dust ?? 0); v('uNs', d.ns ?? 1); v('uF0', d.f0 ?? .04); v('uTint', d.tk ?? 1); v('uRk', d.rk ?? 1); v('uEm', own ? 0 : em); if (own) u.uEm = em;
    m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, defines: def, vertexShader: VERT, fragmentShader: FRAG, side: dbl ? THREE.DoubleSide : THREE.FrontSide }); if (name === 'glass') { m.transparent = true; m.depthWrite = false; } m.name = name; m.userData.surface = 1; if (!own) this.by.set(key, m); return m;
  },
  detail: { value: null }, env: { value: null }, dbg: { value: 0 }, wet: { value: 0 },
};
export const depthM = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }', colorWrite: false });
// the same for something with bones
export const depthB = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: '#include <common>\n#include <skinning_pars_vertex>\nvoid main(){\n#include <skinbase_vertex>\nvec3 transformed=position;\n#include <skinning_vertex>\ngl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }', colorWrite: false });
// Takes a finished batch of modelling and hands back a group: one mesh per material, plus one bare mesh for shadows and depth.
// o.lit: material for layers that have no realistic version. o.held: seen in the hand. o.door: belongs to the two rooms either side.
// The work is done in slices: whoever drives splitG may stop after any of them and carry on later.
export const finish = g => { let r; do r = g.next(); while (!r.done); return r.value; };
export const split = (b, o) => finish(splitG(b, o));
export function* splitG(b, o = {}) {
  const n = b.nv, P = new Float32Array(b.p), T = b.t, X = b.x, C = b.c, U_ = b.u, I = b.i, uv = new Float32Array(n * 2), nr = new Int8Array(n * 4), tn = new Uint8Array(n * 4), sf = o.held ? shade(b, o.lamp) : null, sp = new Int8Array(n).fill((o.door ? DOORWAY : o.held ? HELD : idx(b.space)) - 127); const grp = new THREE.Group(); grp.matrixAutoUpdate = o.dynamic ?? false;
  const force = o.force, names = []; const nameOf = l => names[l] ??= force || LAYERS[l].name;
  for (let i = 0; i < n; i++) {
    if (!(i & 4095)) yield; const l = T[i * 4], nm = nameOf(l), d = DEF[nm], img = d?.tex?.[0] === '!' || d?.M.includes('WHOLE'), s = img ? 1 : LAYERS[l].tile, h = d?.h ?? (d?.still ? 0 : (X[i] * .6180339) % 1); let u = U_[i * 2] * s, v = U_[i * 2 + 1] * s; if (nm === 'label') u = (Math.min(1, Math.max(0, u)) * .99 + .005 + Math.floor(h * 3.999)) / 4; if (img && nm !== 'label') v = 1 - v; uv[i * 2] = u; uv[i * 2 + 1] = v;
    for (let e = 0; e < 3; e++) { nr[i * 4 + e] = b.n[i * 3 + e] * 127; tn[i * 4 + e] = Math.min(255, Math.sqrt(C[i * 3 + e]) * 255); } tn[i * 4 + 3] = h * 255;
  }
  const bins = new Map(), tile = o.tile || 0, dep = [], old = new Map(); for (let i = 0; i < I.length; i += 3) { if (!(i % 12288)) yield; const a = I[i], l = T[a * 4], em = T[a * 4 + 3], nm = nameOf(l); if (!DEF[nm]) { let q = old.get(0); if (!q) old.set(0, q = []); q.push(a, I[i + 1], I[i + 2]); continue; } const k = nm + (em >= .2 ? '|' + em : '|') + (tile ? '|' + Math.floor((P[a * 3] + 40) / tile) + '|' + Math.floor((P[a * 3 + 2] + 40) / tile) : ''); let q = bins.get(k); if (!q) bins.set(k, q = { nm, em: em >= .2 ? em : 0, i: [], t: tile ? k.split('|').slice(2).join() : '' }); q.i.push(a, I[i + 1], I[i + 2]); }
  const A = { position: new THREE.BufferAttribute(P, 3), normal: new THREE.BufferAttribute(nr, 4, true), uv: new THREE.BufferAttribute(uv, 2), tint: new THREE.BufferAttribute(tn, 4, true), aSp: new THREE.BufferAttribute(sp, 1, true), ...(sf && { aSelf: new THREE.BufferAttribute(sf.self, 4, true), aLan: new THREE.BufferAttribute(sf.lan, 4, true) }) };
  const geo = (ix, at) => { const g = new THREE.BufferGeometry(); for (const k of at) g.setAttribute(k, A[k]); g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(ix), 1) : new THREE.BufferAttribute(new Uint16Array(ix), 1)); let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (let i = 0; i < ix.length; i++) { const j = ix[i] * 3, x = P[j], y = P[j + 1], z = P[j + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; } g.boundingBox = new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); return g; };
  const add = (g, m) => { const e = new THREE.Mesh(g, m); e.matrixAutoUpdate = false; if (o.held) e.frustumCulled = false; grp.add(e); return e; }; const D_ = new Map();
  for (const q of bins.values()) { yield; const m = add(geo(q.i, ['position', 'normal', 'uv', 'tint', 'aSp', ...(sf ? ['aSelf', 'aLan'] : [])]), SURF.mat(q.nm, o.held ? { HAND: 1, ...o.def } : o.def || {}, o.em ?? q.em, o.dbl || o.held || q.nm === 'glass' && !o.thin)); m.layers.set(0); if (q.nm === 'glass') { m.renderOrder = 2; if (!o.held) m.layers.enable(2); } else if (!o.held && !TINY.has(q.nm)) { let d = D_.get(q.t); if (!d) D_.set(q.t, d = []); for (let i = 0; i < q.i.length; i++) d.push(q.i[i]); } }
  if (o.cast !== false) for (const d of D_.values()) { yield; const m = add(geo(d, ['position']), depthM); m.layers.set(1); m.layers.enable(o.far ? 4 : 3); m.userData.bare = 1; }
  for (const ix of old.values()) { const g = geo(ix, ['position']); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U_, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aTex', new THREE.Float32BufferAttribute(T, 4)); const m = add(g, o.lit); m.castShadow = o.cast ?? true; }
  return grp;
}

// a part that can light up: hands back something with an emissiveIntensity that every piece of it shares
export const glowing = () => { const v = { value: 0 }; return { glow: v, userData: {}, get emissiveIntensity() { return v.value; }, set emissiveIntensity(k) { v.value = k; } }; };
export async function initSurfaces(r, { samples = [16, 40], half = false } = {}) {
  SURF.q = samples; SURF.half = half; SURF.an = Math.min(8, r.capabilities.getMaxAnisotropy()); SURF.info = await (await fetch(SURF.base + 'mats.json')).json(); await Promise.all([TORCH.load(SURF.base), RIG.load(SURF.base), CAR.load(SURF.base), PH.load(SURF.base, DEF)]); try { HOLD.read(await unpack(SURF.base + 'hold.bin')); } catch { /* worked out on the spot instead */ }
  const S = 256, d = new Uint8Array(S * S * 4), c = v => Math.max(0, Math.min(1, (v - .5) * 1.7 + .5)) * 255; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S, i = (y * S + x) * 4; d[i] = c(fbm(u * 4, v * 4, 6, 4)); d[i + 1] = c(fbm(u * 8 + 8, v * 8, 5, 8)); d[i + 2] = c(fbm(u * 16, v * 16 + 16, 4, 16)); d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = SURF.an; t.needsUpdate = true; SURF.detail.value = t; const b = SURF.env.value = new THREE.WebGLCubeRenderTarget(1).texture; void b; SURF.ready = true;
}
