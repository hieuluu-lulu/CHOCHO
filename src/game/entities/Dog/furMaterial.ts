import { MeshToonMaterial, type DataTexture } from 'three';
import { SPOT_NOISE } from '../../world/ground/spotNoise';

/**
 * The coat of a dog: its colours are the corners', the hair is painted on. `fur` says how long it
 * is there, 0 for eyes, nose and collar. It is laid out on the dog at rest, so that it moves along.
 */
export function createFurMaterial(tones: DataTexture): MeshToonMaterial {
  const material = new MeshToonMaterial({ vertexColors: true, gradientMap: tones });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float fur;
        varying float vFur;
        varying vec3 vHere;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vFur = fur;
        vHere = position;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying float vFur;
        varying vec3 vHere;
        ${SPOT_NOISE}`,
      )
      .replace('#include <color_fragment>', `#include <color_fragment>\n${FUR}`);
  };
  return material;
}

const FUR = /* glsl */ `
{
  // Tufts lie towards the tail and down; single hairs show only from close by.
  float fine = 1.0 - smoothstep(0.004, 0.014, fwidth(vHere.y) + fwidth(vHere.z));
  vec2 lie = vec2(vHere.y * 0.9 + vHere.x * 0.6, vHere.z - vHere.y * 0.35);
  float tuft = spotNoise(lie * vec2(46.0, 15.0) + vHere.x * 9.0);
  float hair = spotNoise(lie * vec2(190.0, 42.0));
  diffuseColor.rgb *= 1.0 + vFur * ((tuft - 0.55) * 0.2 + (hair - 0.5) * 0.24 * fine);
}
`;
