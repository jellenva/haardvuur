// Materialen met extra shadercode: verkolen, as, gloeiende sintels, nat hout en roet op de bakstenen.
import * as THREE from '../lib/three/three.module.js';

export const shared = { time: { value: 0 }, noise: { value: null }, soot: { value: 0 } };

// Brandbaar materiaal. Per object stuur je userData.burn bij: uChar (verkoold), uAsh (as), uWet (nat) en uLit
// (wat eigen licht voor kleine dingen die in tegenlicht liggen; verkoold blijft het gewoon zwart).
// De gloed zelf loopt via emissiveIntensity × emissiveMap (de scheuren), hier met een kloppend sintelpatroon.
export function burnMaterial(opts) {
  const m = new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.92, metalness: 0, emissive: 0xff5a14, emissiveIntensity: 0 }, opts));
  const u = { uChar: { value: 0 }, uAsh: { value: 0 }, uWet: { value: 0 }, uLit: { value: 0 } };
  m.userData.burn = u;
  m.userData.base = m.color.clone();
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, { uTime: shared.time, uNoise: shared.noise });
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uChar, uAsh, uWet, uLit, uTime;
uniform sampler2D uNoise;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
#ifdef USE_MAP
  vec2 bUv = vMapUv;
#else
  vec2 bUv = vec2(0.5);
#endif
  float an = texture2D(uNoise, bUv * 2.3).r;
  float an2 = texture2D(uNoise, bUv * 7.1 + 0.3).g;
  vec3 charCol = vec3(0.03, 0.026, 0.024) + an2 * 0.035;
  diffuseColor.rgb = mix(diffuseColor.rgb, charCol, clamp(uChar, 0.0, 1.0));
  float ashMask = smoothstep(0.46, 0.7, an + an2 * 0.25) * uAsh;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.48, 0.45) * (0.75 + an2 * 0.5), ashMask);
  diffuseColor.rgb *= 1.0 - 0.5 * uWet;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  float pulse = 0.35 + 1.1 * texture2D(uNoise, bUv * 1.7 + vec2(uTime * 0.035, uTime * 0.06)).g;
  // niet overal even fel: sommige plekken gloeien, andere zijn dof en zwart
  float glowPatch = smoothstep(0.32, 0.75, texture2D(uNoise, bUv * 0.8 + 0.5).b);
  totalEmissiveRadiance *= pulse * (0.15 + 0.85 * glowPatch) * (1.0 - 0.75 * ashMask) * (1.0 - uWet);
  totalEmissiveRadiance += diffuseColor.rgb * uLit;`);
  };
  m.customProgramCacheKey = () => 'burn-v2';
  return m;
}

// Roet boven de haardopening dat zich opstapelt na explosies (shared.soot 0..1).
export function sootify(m) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSoot = shared.soot; sh.uniforms.uNoise = shared.noise;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSootPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvSootPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSootPos;\nuniform float uSoot;\nuniform sampler2D uNoise;')
      .replace('#include <map_fragment>', `#include <map_fragment>
  {
    vec2 d = (vSootPos.xy - vec2(0.0, 0.92)) * vec2(0.85, 1.25);
    float m = (1.0 - smoothstep(0.1, 0.85, length(d))) * smoothstep(0.55, 0.85, vSootPos.y);
    float n = texture2D(uNoise, vSootPos.xy * vec2(2.5, 0.7)).r;
    // altijd een beetje roet, meer na explosies
    float s = clamp(0.35 + uSoot, 0.0, 1.0) * m * (0.55 + 0.6 * n);
    diffuseColor.rgb *= 1.0 - s * 0.9;
  }`);
  };
  m.customProgramCacheKey = () => 'soot-v1';
  return m;
}

// Asbed met gloeiende kooltjes die traag kloppen.
export function ashBedMaterial(map, emberMap) {
  const m = new THREE.MeshStandardMaterial({ map, color: 0x8a8580, roughness: 1, emissive: 0xff5010, emissiveMap: emberMap, emissiveIntensity: 1 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shared.time; sh.uniforms.uNoise = shared.noise;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform sampler2D uNoise;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  float pulse = 0.25 + 1.3 * texture2D(uNoise, vEmissiveMapUv * vec2(2.0, 0.8) + vec2(uTime * 0.04, uTime * 0.025)).r;
  totalEmissiveRadiance *= pulse * pulse;`);
  };
  m.customProgramCacheKey = () => 'ash-v1';
  return m;
}
