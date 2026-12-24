import { MeshLambertMaterial } from 'three';
import { RICE_NOISE, type RiceUniforms } from './riceShader';

/** What a triangle of a field is: the ground it stands on, the crop's body, its tips, its sides. */
export const LAYER = { bed: 0, canopy: 1, tips: 2, side: 3 } as const;

/**
 * Paints the fields: clumps in their rows under a waving layer of tips, standing water that
 * mirrors the sky at a low angle, and light that runs over the crop with the wind. Round the
 * player the crop is left out, for there it stands clump by clump.
 */
export function createPaddyMaterial(uniforms: RiceUniforms): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec3 deep;
        attribute vec4 crop;
        varying vec3 vDeep;
        varying vec4 vCrop;
        varying vec3 vSpot;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vDeep = deep;
        vCrop = crop;
        vSpot = (modelMatrix * vec4(position, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vDeep;
        varying vec4 vCrop;
        varying vec3 vSpot;
        ${RICE_NOISE}`,
      )
      .replace('#include <color_fragment>', `#include <color_fragment>\n${PAINT}`);
  };
  return material;
}

const PAINT = /* glsl */ `
{
  float layer = vCrop.x;
  vec2 ground = vSpot.xz;
  float shade = spotNoise(ground * 0.22) * 0.6 + spotNoise(ground * 0.9) * 0.4;
  if (layer < 0.5) {
    if (vCrop.w > 0.5) {
      // Standing water: the lower one looks over it, the more of the sky lies in it.
      vec3 sight = normalize(cameraPosition - vSpot);
      float graze = pow(1.0 - max(sight.y, 0.0), 3.0);
      float ripple = spotNoise(ground * 2.6 + uTime * 0.5) - 0.5;
      diffuseColor.rgb = mix(diffuseColor.rgb * (0.88 + shade * 0.2), vec3(0.62, 0.79, 0.86), clamp(graze * 0.75 + ripple * 0.16, 0.0, 0.8));
    } else {
      diffuseColor.rgb *= 0.82 + shade * 0.36;
    }
  } else {
    float away = distance(ground, uFocus);
    if (away < uNear - 5.0 + spotHash(floor(ground * 2.7)) * 1.6) discard;
    float gust = riceGust(ground);
    vec3 tone = diffuseColor.rgb * (0.86 + shade * 0.26) * (1.0 + gust * 0.24);
    tone.rg += gust * vec2(0.05, 0.04);
    if (layer > 2.5) {
      // The side of the crop: single blades, each as high as it likes.
      float blade = (ground.x + ground.y) / 0.075;
      float single = 1.0 - smoothstep(0.4, 1.4, fwidth(blade));
      float height = mix(0.88, 0.66 + 0.34 * spotHash(vec2(floor(blade), 3.0)), single);
      if (vCrop.w > height) discard;
      float tint = mix(1.0, 0.82 + 0.36 * spotHash(vec2(floor(blade), 9.0)), single);
      diffuseColor.rgb = mix(vDeep * 0.8, tone * tint, smoothstep(0.0, 0.85, vCrop.w));
    } else {
      vec2 cell = ground / vCrop.y;
      vec2 id = floor(cell);
      vec2 lean = vec2(spotHash(id), spotHash(id + 17.0)) - 0.5;
      vec2 at = fract(cell) - 0.5 + lean * 0.3 - vec2(0.62, 0.36) * gust * 0.22;
      // Leaves reach out from the middle of a clump like the rays of a star.
      float star = 0.82 + 0.18 * cos(atan(at.y, at.x) * 5.0 + lean.x * 12.0);
      float reach = vCrop.z * 0.72 * star;
      float tuft = 1.0 - smoothstep(reach * 0.45, reach + 0.12, length(at));
      float blur = smoothstep(0.35, 1.2, fwidth(cell.x) + fwidth(cell.y));
      tuft = mix(tuft, vCrop.z, blur);
      if (layer > 1.5) {
        if (tuft < 0.5) discard;
        diffuseColor.rgb = tone * mix(1.02 + lean.y * 0.22, 1.04, blur);
      } else {
        diffuseColor.rgb = mix(vDeep, tone * 0.86, tuft);
      }
    }
  }
}
`;
