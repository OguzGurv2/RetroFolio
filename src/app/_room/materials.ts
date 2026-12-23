/**
 * One lighting model for the whole room.
 *
 * Blender baked three separate light groups (window sky, desk lamp, CRT glow) into the
 * R, G and B channels of each lightmap. Here they are mixed live, so dusk can fall and the
 * lamp can be switched while the soft bounce light stays path-traced.
 * Direct sun is the only realtime light: its shadows move as the evening passes.
 */
import * as THREE from "three";
import { B, SCREEN } from "./story";

export const light = {
  uSky: { value: new THREE.Color(1, 0.8, 0.62) },
  uLamp: { value: new THREE.Color(1, 0.74, 0.46) },
  uCrt: { value: new THREE.Color(0, 0, 0) },
  uLava: { value: new THREE.Color(0, 0, 0) },
  uLampPos: { value: B(-0.27, 0.02, 0.424) },
  uLampDir: { value: new THREE.Vector3(0.2419, -0.9703, 0) },
  uLavaPos: { value: B(0.955, 0.215, 0.2) },
  uScreenPos: { value: SCREEN.center },
  uScreenN: { value: SCREEN.normal },
  uTime: { value: 0 },
  uNoise: { value: null as THREE.Texture | null },
};

const VERT_PARS = /* glsl */ `
varying vec3 vWPos; varying vec3 vWNor;
#ifdef BAKED
attribute vec2 uv1; varying vec2 vLm;
#endif
varying vec2 vUv0;
`;
const VERT = /* glsl */ `
vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vWNor = normalize(mat3(modelMatrix) * objectNormal);
vUv0 = uv;
#ifdef BAKED
vLm = uv1;
#endif
`;
const FRAG_PARS = /* glsl */ `
varying vec3 vWPos; varying vec3 vWNor; varying vec2 vUv0;
uniform vec3 uSky, uLamp, uCrt, uLava, uLampPos, uLampDir, uLavaPos, uScreenPos, uScreenN;
uniform float uTime;
#ifdef BAKED
varying vec2 vLm; uniform sampler2D uLm; uniform vec3 uLmScale;
#endif
float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
/* noise is read from a small tiling texture: far cheaper than hashing it for every pixel of the wall */
uniform sampler2D uNoise;
float fbm(vec2 p){ return texture2D(uNoise, p*(1./16.)).r; }
float vnoise(vec2 p){ return texture2D(uNoise, p*(1./64.)).g; }
/* analytic lamp cone, used for moving objects and for highlights */
float lampCone(vec3 toFrag){ return smoothstep(0.42, 0.62, dot(normalize(toFrag), uLampDir)); }
`;
const LIGHT = /* glsl */ `
#include <lights_fragment_maps>
{
  vec3 N = normalize(vWNor) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 groups;
  vec3 toLamp = uLampPos - vWPos; float dLamp = max(length(toLamp), 0.05); vec3 lDir = toLamp / dLamp;
  #ifdef BAKED
    vec3 baked = texture2D(uLm, vLm).rgb;
    #ifdef UNLACE
    /* The bake still holds the shadow of a lace doily that used to lie on the monitor. Under it, read the light from the bare plastic left and right. */
    if (abs(vWPos.x) < .120 && vWPos.y > .415 && vWPos.z > -.215 && vWPos.z < -.004) {
      vec3 px = dFdx(vWPos), py = dFdy(vWPos); float a = dot(px,px), b = dot(px,py), c = dot(py,py), det = max(a*c-b*b, 1e-20);
      vec2 perX = (dFdx(vLm)*(px.x*c-py.x*b) + dFdy(vLm)*(py.x*a-px.x*b))/det;
      baked = mix(textureLod(uLm, vLm+perX*(-.123-vWPos.x), 0.).rgb, textureLod(uLm, vLm+perX*(.123-vWPos.x), 0.).rgb, smoothstep(-.12,.12,vWPos.x));
    }
    #endif
    groups = pow(baked, vec3(2.2)) * uLmScale;
  #else
    vec3 toScr = uScreenPos - vWPos; float dS = length(toScr);
    groups = vec3(0.30 * (0.62 + 0.38 * N.y),
      0.60 / (dLamp*dLamp) * max(dot(N, lDir), 0.0) * lampCone(-toLamp) + 0.03,
      0.012 / (dS*dS + 0.02) * max(dot(-toScr / dS, uScreenN), 0.0) * max(dot(N, toScr / dS), 0.0));
  #endif
  groups.g /= 1.0 + 0.34 * groups.g; /* roll off right under the bulb, like film would */
  vec3 irr = groups.r * uSky + groups.g * uLamp + groups.b * uCrt;
  vec3 toLava = uLavaPos - vWPos; float dl2 = dot(toLava, toLava);
  irr += uLava * max(dot(N, toLava / sqrt(dl2)), 0.0) / (dl2 + 0.012);
  reflectedLight.indirectDiffuse += irr * material.diffuseContribution;
  /* lamp highlight, masked by the baked shadow */
  float vis = clamp(groups.g * dLamp * dLamp * 2.2, 0.0, 1.0);
  vec3 lv = normalize((viewMatrix * vec4(lDir, 0.0)).xyz);
  reflectedLight.directSpecular += uLamp * vis * 0.42 / (dLamp*dLamp) * max(dot(geometryNormal, lv), 0.0) * BRDF_GGX(lv, geometryViewDir, geometryNormal, material);
  /* places the window light cannot reach do not reflect the bright room either */
  float open_ = clamp(groups.r * 4.5 + groups.g * 0.5, 0.0, 1.0);
  radiance *= mix(0.05, 1.0, open_ * open_);
  iblIrradiance = vec3(0.0);
}
`;

export interface Opts extends THREE.MeshStandardMaterialParameters {
  lm?: THREE.Texture | null;
  lmScale?: THREE.Vector3;
  /** GLSL run after the base colour is known; edits diffuseColor. */
  albedo?: string;
  rough?: string;
  emissiveCode?: string;
  pars?: string;
  vertexPars?: string;
  vertex?: string;
  uniforms?: Record<string, THREE.IUniform>;
  /** Paint over the baked shadow of the doily. */
  unlace?: boolean;
}
export function roomMaterial(o: Opts): THREE.MeshStandardMaterial {
  const { lm, lmScale, albedo, rough, emissiveCode, pars, vertexPars, vertex, uniforms, unlace, ...rest } = o;
  const m = new THREE.MeshStandardMaterial(rest);
  if (lm) m.defines = { ...m.defines, BAKED: "", ...(unlace ? { UNLACE: "" } : {}) };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, light, uniforms ?? {}, lm ? { uLm: { value: lm }, uLmScale: { value: lmScale } } : {});
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>\n${VERT_PARS}\n${vertexPars ?? ""}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${vertex ?? ""}`)
      .replace("#include <project_vertex>", `#include <project_vertex>\n${VERT}`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\n${FRAG_PARS}\n${pars ?? ""}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${albedo ?? ""}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${rough ?? ""}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${emissiveCode ?? ""}`)
      .replace("#include <lights_fragment_maps>", LIGHT)
      // one bad pixel would spread through the bloom blur, so none may leave this shader
      .replace("#include <opaque_fragment>", "outgoingLight = min(max(outgoingLight, vec3(0.0)), vec3(60.0)); if (!(outgoingLight.r + outgoingLight.g + outgoingLight.b >= 0.0)) outgoingLight = vec3(0.0);\n#include <opaque_fragment>");
  };
  // the code and nothing else: materials that differ only in name, colour or texture share one compiled shader
  m.customProgramCacheKey = () => `room:${lm ? 1 : 0}:${[pars, vertexPars, albedo, rough, emissiveCode, vertex].join("|")}`;
  return m;
}
