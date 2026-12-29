import * as THREE from 'three';
import { LAYERS } from './textures.js';
import { G, LIGHT, LITE, LAMPS } from './light.js';
import { glowing } from './surface.js';
// Ground, plants and the meadow tree: the older painted materials, lit by the same torch, lamps and shadows as the house.
export const U = {
  uFar: { value: 1 }, uTex: { value: null }, uLay: { value: null }, uTime: { value: 0 }, uWind: { value: .5 }, uLod: { value: 1 }, uEye: { value: new THREE.Vector3() }, uWet: { value: 0 },
};
const PARS = `
varying vec3 vWPos; varying vec4 vTex2; uniform float uTime, uWet, uAOn; uniform vec4 uFP; uniform vec3 uFC; uniform sampler2D tAO; uniform vec2 uRes;
#define NOGLASS
#define BLK 6
#define PCF 8
${LIGHT}${LAMPS}
vec3 roomFill(vec3 n){ vec3 d=uFP.xyz-vWPos; float r=dot(d,d)/(uFP.w*uFP.w); return uFC*(.62+.38*dot(n,d)/(length(d)+.6))/(1.+r*r+r); }
`;
const DIRECT = `
{ vec3 NW=inverseTransformDirection(geometryNormal,viewMatrix),L; vec3 E=torchAt(vWPos,L); if(E.r+E.g>1e-5){ float nl=dot(NW,L); directLight.color=E*(nl>0.?torchShadow(vWPos,NW,nl,gl_FragCoord.xy):vec3(0.)); directLight.direction=normalize((viewMatrix*vec4(L,0.)).xyz); RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight); }
if(uDC.r+uDC.b>1e-4&&dot(NW,uDD)>0.){ directLight.color=uDC*uDOut*dirShadow(vWPos,NW,gl_FragCoord.xy,1.); directLight.direction=normalize((viewMatrix*vec4(uDD,0.)).xyz); RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight); }
for(int i=0;i<NPL;i++){ E=lampAt(i,vWPos,0.,L); if(E.r+E.b<=1e-5) continue; directLight.color=E; directLight.direction=normalize((viewMatrix*vec4(L,0.)).xyz); RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight); }
reflectedLight.indirectDiffuse+=roomFill(NW)*BRDF_Lambert(diffuseColor.rgb); if(uAOn>.5){ float ao=texture(tAO,gl_FragCoord.xy/uRes).r; reflectedLight.indirectDiffuse*=ao*ao; reflectedLight.indirectSpecular*=ao; reflectedLight.directDiffuse*=mix(1.,ao,.35); } }
`;
// o.lod: metres at which the light model takes over from the close-up one (+ the close-up model, - the light one); o.reach: where it is gone.
// Both are drawn while one turns into the other, each through the holes of the other, so nothing ever switches in one frame
const motion = (o, flat) => `${o.sway ? `{ vec4 wp0=modelMatrix*${o.inst ? 'instanceMatrix*' : ''}vec4(0.,0.,0.,1.); float f=${o.sway}; float g=sin(uTime*1.1+wp0.x*.21+wp0.z*.17)*.6+sin(uTime*2.7+wp0.x*.9+position.y*1.7)*.25+.35; transformed.x+=f*g*uWind; transformed.z+=f*g*uWind*.6; }` : ''}
      ${o.lod || o.reach ? `{ float d=distance((modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xz,uEye.xz), s=${o.lod ? `smoothstep(${(Math.abs(o.lod) * .66).toFixed(1)},${Math.abs(o.lod).toFixed(1)},d/uLod)` : '0.'}, e=${o.reach ? `1.-smoothstep(${(o.reach * .68).toFixed(1)},${o.reach.toFixed(1)},d${o.reach > 99 ? '/uFar' : ''})` : '1.'}; ${o.lod > 0 ? 'vec2 K=vec2(0.,1.-s);' : 'vec2 K=vec2(' + (o.lod ? '1.-s' : '0.') + ',e);'} ${flat ? 'transformed*=step(K.x,.5)*step(.5,K.y);' : 'vFd=K; transformed*=step(K.x,.999)*step(.001,K.y);'} }` : ''}`;// the same shape moving the same way, but only its depth: used for shadows and corner shading
export function depthOf(m) {
  if (m.userData.depth) return m.userData.depth; const o = m.userData.o || {}; const d = new THREE.MeshBasicMaterial({ map: m.alphaTest > 0 ? m.map : null, alphaTest: m.alphaTest, side: THREE.DoubleSide, colorWrite: false, fog: false });
  d.onBeforeCompile = sh => { Object.assign(sh.uniforms, U, o.uniforms || {}); sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime,uWind,uLod,uFar; uniform vec3 uEye; varying vec3 vWPos; varying vec4 vTex2; ${o.pars || ''}`).replace('#include <project_vertex>', motion(o, true) + '\n' + (o.vert || '') + '\n#include <project_vertex>'); }; d.customProgramCacheKey = () => 'depth' + JSON.stringify([o.sway, o.vert, o.inst, o.lod, o.reach, o.pars]); return m.userData.depth = d;
}
// o.array: sample the shared texture array; o.sway: foliage motion; o.vert: extra vertex code on `transformed`
export function lit(params = {}, o = {}) {
  const M = o.lambert ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial;
  const m = new M({ vertexColors: true, ...(o.lambert ? {} : { roughness: 1, metalness: 0 }), ...params }); if (LITE.on) m.defines = { ...m.defines, LITE: 1 }; m.userData.o = o; m.userData.space = { value: o.space ?? -1 };
  const uni = o.uniforms || {};
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, G, uni, { uSpace: m.userData.space });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime,uWind,uSpace,uLod,uFar; uniform vec3 uEye; ${o.lod || o.reach ? 'varying vec2 vFd;' : ''} varying vec3 vWPos; varying vec4 vTex2; ${o.array ? 'attribute vec4 aTex; varying vec2 vUvA;' : ''}${o.tri ? 'varying vec3 vTP,vTN;' : ''}\n${o.pars || ''}`)
      .replace('#include <project_vertex>', `
      ${motion(o)}
      ${o.tri ? 'vTP=position; vTN=normal;' : ''}
      ${o.vert || ''}
      vec4 wpp=vec4(transformed,1.);
#ifdef USE_INSTANCING
      wpp=instanceMatrix*wpp;
#endif
      vWPos=(modelMatrix*wpp).xyz; ${o.array ? 'vTex2=aTex; if(uSpace>=0.) vTex2.y=uSpace; vUvA=uv;' : 'vTex2=vec4(0.,uSpace,0.,0.);'}
      #include <project_vertex>`);
    let f = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + PARS + (o.array ? 'uniform highp sampler2DArray uTex; uniform highp sampler2D uLay; vec2 lay(float l){ return texelFetch(uLay,ivec2(clamp(int(l+.5),0,textureSize(uLay,0).x-1),0),0).rg; } varying vec2 vUvA; float gH;' + (o.tri ? 'varying vec3 vTP,vTN; vec4 triTex(float l){ vec3 w=pow(abs(normalize(vTN)),vec3(5.)); w/=w.x+w.y+w.z; vec3 q=vTP*vUvA.x; return texture(uTex,vec3(q.zy,l))*w.x+texture(uTex,vec3(q.xz,l))*w.y+texture(uTex,vec3(q.xy,l))*w.z; }' : '') : '') + (o.lod || o.reach ? 'varying vec2 vFd;' : '') + (o.fpars || ''));
    if (o.lod || o.reach) f = f.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n{ float h=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))); if(h<vFd.x||h>=vFd.y) discard; }');
    if (o.array) {
      f = f.replace('#include <map_fragment>', `
        vec4 tA=${o.tri ? 'triTex(floor(vTex2.x+.5))' : 'texture(uTex,vec3(vUvA,floor(vTex2.x+.5)))'};
        if(vTex2.z>0.){ vec4 tB=texture(uTex,vec3(vUvA,floor(vTex2.y+.5))); float k=smoothstep(.0,.35,vTex2.z-(1.-vTex2.z)*(tA.a-tB.a+.3)*1.2); k*=smoothstep(0.,.14,vTex2.z); tA=mix(tA,tB,clamp(k,0.,1.)); }
        gH=tA.a; diffuseColor.rgb*=tA.rgb;`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition); vec2 dh=vec2(dFdx(gH),dFdy(gH))*lay(vTex2.x).g*${o.bump ?? '1.'}; float fd=length(vViewPosition); dh*=1./(1.+fd*.12); float ps=max(length(sx),length(sy)); dh=clamp(dh,-ps*.45,ps*.45); vec3 r1=cross(sy,normal), r2=cross(normal,sx); float det=dot(sx,r1); normal=normalize(abs(det)*normal-sign(det)*(dh.x*r1+dh.y*r2)); }`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor=clamp(lay(vTex2.x).r+(.42-gH)*.22,.08,1.); // worn high spots are smoother than the hollows
        { if(uWet>.01){ float up=smoothstep(.1,.85,inverseTransformDirection(normalize(vNormal),viewMatrix).y*(gl_FrontFacing?1.:-1.)), w=uWet*(.25+.75*up), pool=smoothstep(.62,.30,gH)*up; diffuseColor.rgb*=1.-w*.34; roughnessFactor=mix(roughnessFactor,mix(.46,.16,pool),w*.8); } }`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n '+(o.glow?'totalEmissiveRadiance*=diffuseColor.rgb;':'')+'totalEmissiveRadiance+=diffuseColor.rgb*vTex2.w;');
    }
    f = f.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + DIRECT + (o.frag || ''));
    if (o.leafy) f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize(vNormal+vec3(0.,0.,.6));'); // leaves catch light from either side
    if (o.diff) f = f.replace('#include <color_fragment>', '#include <color_fragment>\n' + o.diff);
    if (o.out) f = f.replace('#include <fog_fragment>', o.out + '\n#include <fog_fragment>');
    f = f.replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif(!(gl_FragColor.r+gl_FragColor.g+gl_FragColor.b>=0.)) gl_FragColor.rgb=vec3(0.);');
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => JSON.stringify([o.array, o.sway, o.vert, o.frag, o.diff, o.out, o.bump, o.inst, o.leafy, o.pars, o.fpars, o.glow, o.lod, o.reach, o.tri, !!o.lambert]);
  return m;
}
export const MAT = {};
export function initMaterials(tex) {
  U.uTex.value = tex; // roughness and depth of each painted layer, in a small picture: long lists of uniforms do not fit on most graphics cards
  const n = tex.image.depth, d = new Float32Array(n * 4); for (let i = 0; i < n; i++) { d[i * 4] = LAYERS[i].rough; d[i * 4 + 1] = Math.min(.028, LAYERS[i].tile * .0065); } const t = U.uLay.value = new THREE.DataTexture(d, n, 1, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true;
  MAT.std = lit({}, { array: true }); MAT.dbl = lit({ side: THREE.DoubleSide }, { array: true });
  MAT.glass = { name: 'glass' }; MAT.glow = glowing;
}
