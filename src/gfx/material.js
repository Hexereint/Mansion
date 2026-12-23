import * as THREE from 'three';
import { LAYERS } from './textures.js';
export const NP = 7, NPS = 2;            // practical point lights, of which shadowed
const v4 = n => Array.from({ length: n }, () => new THREE.Vector4());
export const U = {
  uTex: { value: null }, uRough: { value: [] }, uBump: { value: [] }, uTime: { value: 0 }, uWind: { value: .5 }, uOut: { value: 1 }, uEye: { value: new THREE.Vector3() }, uHand: { value: new THREE.Color() },
  uBeam: { value: new THREE.Vector4(.4, .95, .05, 0) },   // torch: half-angle of the pool, of the spill, strength of the spill, 1 = torch / 0 = headlamps
  uBounceN: { value: new THREE.Vector4(0, 1, 0, -1) },    // facing of the surface the torch hits, w = slot of the bounce light
  uFillC: { value: new THREE.Color(0) }, uFillP: { value: new THREE.Vector4(0, 0, 0, 5) }, uFillS: { value: new THREE.Vector4(-9, 0, -9, 0) }, // light left over in the room once it has bounced about: colour, centre + reach, (space, share) x 2
  uWet: { value: 0 },
  uLP: { value: v4(NP) },                 // xyz world position, w = space id the lamp belongs to
  uPA: { value: v4(NP * 2) }, uPB: { value: v4(NP * 2) }, // two doorways per lamp: min+openness, max+space beyond
};
// How a real torch throws light: a hot centre, a corona with a visible rim, and a wide dim spill round it.
export const PROFILE = `
uniform vec4 uBeam;
float torchProfile(float c){ if(uBeam.w<.5) return 1.; float th=acos(clamp(c,-1.,1.)), a=th/uBeam.x; float hot=exp(-a*a*4.2), cor=.36*(1.-smoothstep(.70,1.10,a))*(1.+.16*smoothstep(.74,.86,a)); float sp=1.-smoothstep(uBeam.x*.9,uBeam.y,th); return hot*.66+cor+uBeam.z*sp*sp; }
`;
const PARS = `
#define NPL ${NP}
varying vec3 vWPos; varying vec4 vTex2;
uniform vec4 uLP[NPL]; uniform vec4 uPA[NPL*2]; uniform vec4 uPB[NPL*2]; uniform float uTime, uOut, uWet; uniform vec4 uBounceN, uFillP, uFillS; uniform vec3 uFillC;
float skyMask(){ float sp=vTex2.z>0.?0.:vTex2.y; return sp>.5?0.:sp<-.5?uOut:1.; }
float doorway(vec4 a, vec4 b, vec3 L, float sp){
  if(a.w<=0. || abs(b.w-sp)>.5) return 0.;
  vec3 e=b.xyz-a.xyz, d=vWPos-L; vec3 c=(a.xyz+b.xyz)*.5; float t; vec2 o,h;
  if(e.x<e.z){ t=(c.x-L.x)/d.x; vec3 q=L+d*t-c; o=abs(q.zy); h=e.zy*.5; } else { t=(c.z-L.z)/d.z; vec3 q=L+d*t-c; o=abs(q.xy); h=e.xy*.5; }
  if(t<=0.||t>=1.) return 0.; float s=.03+.10*(1.-t)/max(t,.15); vec2 k=1.-smoothstep(h-s,h+s,o); return k.x*k.y*a.w;
}
// A lamp lights its own room; it reaches the next one only through an open doorway.
float lampMask(int i){ float sp=vTex2.z>0.?0.:vTex2.y; if(sp<0.||abs(sp-uLP[i].w)<.5) return 1.; return max(doorway(uPA[i*2],uPB[i*2],uLP[i].xyz,sp),doorway(uPA[i*2+1],uPB[i*2+1],uLP[i].xyz,sp)); }
float roomFill1(float sp){ return sp<-.5?uOut:abs(sp-uFillS.x)<.5?uFillS.y:abs(sp-uFillS.z)<.5?uFillS.w:0.; }
vec3 roomFill(vec3 n){ float sp=vTex2.z>0.?0.:vTex2.y; vec3 d=uFillP.xyz-vWPos; float r=dot(d,d)/(uFillP.w*uFillP.w); return uFillC*roomFill1(sp)*(.62+.38*dot(n,d)/(length(d)+.6))/(1.+r*r+r); }
`;
let patched = false;
function patchChunks() {
  if (patched) return; patched = true;
  THREE.ShaderChunk.lights_pars_begin = THREE.ShaderChunk.lights_pars_begin.replace('light.color = pointLight.color;', 'light.color = pointLight.color * lightDistance * lightDistance / ( lightDistance * lightDistance + 1.3 );'); // bare bulbs do not scorch what is next to them
  // a torch held at arm's length should not burn out the nearest wall
  THREE.ShaderChunk.lights_pars_begin = PROFILE + THREE.ShaderChunk.lights_pars_begin.replace('light.color = spotLight.color * spotAttenuation;', 'light.color = spotLight.color * spotAttenuation * torchProfile( angleCos ) * lightDistance * lightDistance / ( lightDistance * lightDistance + .8 );');
  THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace('getSpotLightInfo( spotLight, geometryPosition, directLight );', `getSpotLightInfo( spotLight, geometryPosition, directLight );
  #ifdef IN_HAND
  directLight.color *= 0.;
  #endif`); // the torch shines away from the hand that holds it
  THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace('getPointLightInfo( pointLight, geometryPosition, directLight );', `getPointLightInfo( pointLight, geometryPosition, directLight );
  #ifdef ROOM_LAMPS
  directLight.color *= lampMask( UNROLLED_LOOP_INDEX );
  if( abs( uBounceN.w - float( UNROLLED_LOOP_INDEX ) ) < .5 ) directLight.color *= .30 + .70 * max( 0., dot( uBounceN.xyz, - inverseTransformDirection( directLight.direction, viewMatrix ) ) ); // the lit patch glows away from its wall
  #endif`).replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );
  #ifdef ROOM_LAMPS
  directLight.color *= skyMask();
  #endif`);
}
// o.array: sample the shared texture array; o.sway: foliage motion; o.vert: extra vertex code on `transformed`
export function lit(params = {}, o = {}) {
  patchChunks(); const M = o.lambert ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial;
  const m = new M({ vertexColors: true, ...(o.lambert ? {} : { roughness: 1, metalness: 0 }), ...params }); m.defines = { ...(m.defines || {}), ROOM_LAMPS: 1 }; m.userData.o = o; m.userData.space = { value: o.space ?? -1 };
  const uni = o.uniforms || {};
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, uni, { uSpace: m.userData.space });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime,uWind,uSpace; uniform vec3 uEye; varying vec3 vWPos; varying vec4 vTex2; ${o.array ? 'attribute vec4 aTex; varying vec2 vUvA;' : ''}${o.tri ? 'varying vec3 vTP,vTN;' : ''}\n${o.pars || ''}`)
      .replace('#include <project_vertex>', `
      ${o.sway ? `{ vec4 wp0=modelMatrix*${o.inst ? 'instanceMatrix*' : ''}vec4(0.,0.,0.,1.); float f=${o.sway}; float g=sin(uTime*1.1+wp0.x*.21+wp0.z*.17)*.6+sin(uTime*2.7+wp0.x*.9+position.y*1.7)*.25+.35; transformed.x+=f*g*uWind; transformed.z+=f*g*uWind*.6; }` : ''}
      ${o.lod ? `{ float d=distance((modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xz,uEye.xz); transformed*=${o.lod > 0 ? `step(d,${o.lod.toFixed(1)})` : `step(${(-o.lod).toFixed(1)},d)`}; }` : ''}
      ${o.tri ? 'vTP=position; vTN=normal;' : ''}
      ${o.vert || ''}
      vec4 wpp=vec4(transformed,1.); #ifdef USE_INSTANCING
      wpp=instanceMatrix*wpp;
      #endif
      vWPos=(modelMatrix*wpp).xyz; ${o.array ? 'vTex2=aTex; if(uSpace>=0.) vTex2.y=uSpace; vUvA=uv;' : 'vTex2=vec4(0.,uSpace,0.,0.);'}
      #include <project_vertex>`.replace('vec4 wpp=vec4(transformed,1.); #ifdef', 'vec4 wpp=vec4(transformed,1.);\n#ifdef'));
    let f = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + PARS + (o.array ? 'uniform highp sampler2DArray uTex; uniform float uRough[' + LAYERS.length + ']; uniform float uBump[' + LAYERS.length + ']; varying vec2 vUvA; float gH;' + (o.tri ? 'varying vec3 vTP,vTN; vec4 triTex(float l){ vec3 w=pow(abs(normalize(vTN)),vec3(5.)); w/=w.x+w.y+w.z; vec3 q=vTP*vUvA.x; return texture(uTex,vec3(q.zy,l))*w.x+texture(uTex,vec3(q.xz,l))*w.y+texture(uTex,vec3(q.xy,l))*w.z; }' : '') : '') + (o.fpars || ''));
    if (o.array) {
      f = f.replace('#include <map_fragment>', `
        vec4 tA=${o.tri ? 'triTex(floor(vTex2.x+.5))' : 'texture(uTex,vec3(vUvA,floor(vTex2.x+.5)))'};
        if(vTex2.z>0.){ vec4 tB=texture(uTex,vec3(vUvA,floor(vTex2.y+.5))); float k=smoothstep(.0,.35,vTex2.z-(1.-vTex2.z)*(tA.a-tB.a+.3)*1.2); k*=smoothstep(0.,.14,vTex2.z); tA=mix(tA,tB,clamp(k,0.,1.)); }
        gH=tA.a; diffuseColor.rgb*=tA.rgb;`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition); vec2 dh=vec2(dFdx(gH),dFdy(gH))*uBump[int(vTex2.x+.5)]*${o.bump ?? '1.'}; float fd=length(vViewPosition); dh*=1./(1.+fd*.12); float ps=max(length(sx),length(sy)); dh=clamp(dh,-ps*.45,ps*.45); vec3 r1=cross(sy,normal), r2=cross(normal,sx); float det=dot(sx,r1); normal=normalize(abs(det)*normal-sign(det)*(dh.x*r1+dh.y*r2)); }`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor=clamp(uRough[int(vTex2.x+.5)]+(.42-gH)*.22,.08,1.); // worn high spots are smoother than the hollows
        { float sp=vTex2.z>0.?0.:vTex2.y; if(sp<.5&&uWet>.01){ float up=smoothstep(.1,.85,inverseTransformDirection(normalize(vNormal),viewMatrix).y*(gl_FrontFacing?1.:-1.)), w=uWet*(.25+.75*up)*(sp<-.5?uOut:1.), pool=smoothstep(.62,.30,gH)*up; diffuseColor.rgb*=1.-w*.34; roughnessFactor=mix(roughnessFactor,mix(.46,.16,pool),w*.8); } }`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n '+(o.glow?'totalEmissiveRadiance*=diffuseColor.rgb;':'')+'totalEmissiveRadiance+=diffuseColor.rgb*vTex2.w;');
    }
    f = f.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n#ifndef IN_HAND\nreflectedLight.indirectDiffuse+=roomFill(inverseTransformDirection(geometryNormal,viewMatrix))*BRDF_Lambert(diffuseColor.rgb);\n#endif\n' + (o.frag || ''));
    if (o.leafy) f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize(vNormal+vec3(0.,0.,.6));'); // leaves catch light from either side
    if (o.diff) f = f.replace('#include <color_fragment>', '#include <color_fragment>\n' + o.diff);
    if (o.out) f = f.replace('#include <fog_fragment>', o.out + '\n#include <fog_fragment>');
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => JSON.stringify([o.array, o.sway, o.vert, o.frag, o.diff, o.out, o.bump, o.inst, o.leafy, o.pars, o.fpars, o.glow, o.lod, o.tri, !!o.lambert]);
  return m;
}
export const MAT = {};
export function initMaterials(tex) {
  U.uTex.value = tex; U.uRough.value = LAYERS.map(l => l.rough); U.uBump.value = LAYERS.map(l => Math.min(.028, l.tile * .0065));
  MAT.std = lit({}, { array: true }); MAT.dbl = lit({ side: THREE.DoubleSide }, { array: true });
  MAT.glass = lit({ transparent: true, opacity: .22, color: 0x9fb0a8, depthWrite: false, roughness: .25, vertexColors: false, side: THREE.DoubleSide }, { frag: 'reflectedLight.directDiffuse*=.12; reflectedLight.directSpecular*=.25;' });
  MAT.glow = () => { const m = lit({ emissive: 0xffffff, emissiveIntensity: 0 }, { array: true, glow: 1 }); return m; };
}
