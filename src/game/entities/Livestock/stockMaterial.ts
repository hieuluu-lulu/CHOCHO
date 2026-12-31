import { MeshToonMaterial, type DataTexture } from 'three';
import { wearPelt } from '../Fauna/peltMaterial';

/**
 * What those behind the houses are covered with: the same feathers and hair as every animal of the
 * village, in the flat tones of the dogs. A pig has black patches on it, mud, and now and then lather.
 * `blot` says how deep within one a corner lies, for both ways of being patched; `state` is what
 * sticks to this one: how much mud, how much lather, and which of the two ways is its own.
 */
export function createStockMaterial(tones: DataTexture): MeshToonMaterial {
  const material = new MeshToonMaterial({ vertexColors: true, gradientMap: tones });
  material.onBeforeCompile = (shader) => {
    wearPelt(shader);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec2 blot;
        attribute vec3 state;
        varying float vBlot;
        varying vec3 vState;
        varying float vUp;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vBlot = mix(blot.x, blot.y, state.z);
        vState = state;
        #ifdef USE_INSTANCING
          vUp = (instanceMatrix * vec4(normal, 0.0)).y;
        #else
          vUp = normal.y;
        #endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying float vBlot;
        varying vec3 vState;
        varying float vUp;`,
      )
      .replace('#include <color_fragment>', `#include <color_fragment>\n${HIDE}`);
  };
  return material;
}

const HIDE = /* glsl */ `
if (vCover > 1.5) {
  // The edge of a patch is ragged, hair by hair.
  float ragged = (spotNoise(vec2(vHere.y * 26.0 + vHere.x * 21.0, vHere.z * 26.0)) - 0.5) * 0.22;
  float black = smoothstep(-0.02, 0.04, vBlot + ragged);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.052, 0.045, 0.05), black);
  // Mud comes from below, and lies in splashes; then all over.
  float splash = spotNoise(vHere.zy * 13.0 + vHere.x * 9.0) * 0.65 + spotNoise(vHere.zy * 31.0 - vHere.x * 23.0) * 0.35;
  float reach = vState.x * 1.5 - 0.42 - vUp * 0.16;
  float mud = smoothstep(0.0, 0.07, reach - splash) * step(0.001, vState.x);
  vec3 earth = vec3(0.17, 0.095, 0.05) * (0.8 + splash * 0.5);
  diffuseColor.rgb = mix(diffuseColor.rgb, earth, mud * 0.94);
  // Lather lies on top, in heaps of bubbles.
  float heap = spotNoise(vHere.xz * 19.0 + vHere.y * 7.0) * 0.6 + spotNoise(vHere.xz * 55.0 + vHere.y * 40.0) * 0.4;
  float foam = smoothstep(0.0, 0.05, vState.y * 1.05 - 0.3 + max(vUp, -0.4) * 0.2 - heap * 0.62);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.62, 0.76, 0.86), vec3(1.0), smoothstep(0.25, 0.6, heap)), foam * step(0.001, vState.y));
}
`;
