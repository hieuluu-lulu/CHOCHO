import { Color, MeshToonMaterial, type DataTexture } from 'three';
import type { DogLook } from '../../../data/dogLooks';
import { SPOT_NOISE } from '../../world/ground/spotNoise';

/**
 * The coat of a dog: its colours are the corners', the hair is painted on, and so are stripes and
 * patches, whose edges no corner could follow. `fur` says how long it is there, 0 for eyes, nose and
 * collar. It is laid out on the dog at rest, so that it moves along.
 */
export function createFurMaterial(
  tones: DataTexture,
  { colors, markings }: Pick<DogLook, 'colors' | 'markings'>,
): MeshToonMaterial {
  const material = new MeshToonMaterial({ vertexColors: true, gradientMap: tones });
  // Told by name, so that dogs without markings, and those with other ones, have shaders of their own.
  if (markings) material.defines = { ...material.defines, [markings.kind.toUpperCase()]: '' };
  material.onBeforeCompile = (shader) => {
    if (markings) {
      shader.uniforms.markColor = { value: new Color(markings.color) };
      shader.uniforms.coatColor = { value: new Color(colors.coat) };
    }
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
        ${SPOT_NOISE}
        ${MARKINGS}`,
      )
      .replace('#include <color_fragment>', `#include <color_fragment>\n${FUR}`);
  };
  return material;
}

/** How much of a spot of the coat is dark, from 0 to 1; `at` is on the dog as it stands at rest. */
const MARKINGS = /* glsl */ `
#ifdef BRINDLE
uniform vec3 markColor;
uniform vec3 coatColor;
float markAt(vec3 at) {
  // Stripes run down the flanks, round the neck and across the legs, and hardly over the face.
  float leg = 1.0 - smoothstep(0.2, 0.27, at.y);
  float face = smoothstep(0.5, 0.58, at.y) * smoothstep(0.1, 0.18, -at.z);
  float throat = smoothstep(0.08, 0.2, -at.z) * smoothstep(0.38, 0.46, at.y) * (1.0 - face);
  float along = mix(at.z + abs(at.x) * 0.3, at.z * 0.5 - at.y * 0.6, throat);
  along = mix(along, at.y * 0.7, leg);
  // None is straight, each is of its own width, and they fork, taper off and break.
  float flank = 1.0 - max(throat, leg);
  float sway = (spotNoise(vec2(at.y * 8.0 + at.x * 4.0, at.z * 6.0)) - 0.5) * (0.45 + 0.55 * flank);
  sway += (spotNoise(vec2(at.y * 26.0 + at.x * 21.0, at.z * 15.0 + 7.0)) - 0.5) * 0.42 * flank;
  float line = abs(fract(along * 16.0 + sway * 2.3) - 0.5) * 2.0;
  float broken = spotNoise(vec2(at.y * 17.0 - at.x * 13.0, along * 16.0 + 4.0));
  float width = 0.08 + 0.66 * broken;
  // Over the spine they run together.
  width += smoothstep(0.41, 0.45, at.y) * smoothstep(-0.12, 0.0, at.z) * 0.22;
  return smoothstep(1.0 - width, 1.0 - width + 0.34, line) * (1.0 - face * 0.45);
}
#endif
#ifdef PIED
uniform vec3 markColor;
uniform vec3 coatColor;
float patchAt(vec3 at, vec3 middle, vec3 reach) {
  return 1.0 - length((at - middle) / reach);
}
float markAt(vec3 at) {
  // The mask over eyes and ears, open in the middle; a saddle that hangs down on one side; the rump.
  float mask = min(patchAt(at, vec3(0.0, 0.67, -0.2), vec3(0.25, 0.115, 0.2)), abs(at.x) * 9.0 - 0.13 + (at.z + 0.2) * 1.2);
  float most = max(mask, patchAt(at, vec3(0.07, 0.43, -0.02), vec3(0.17, 0.13, 0.125)));
  most = max(most, patchAt(at, vec3(-0.04, 0.42, 0.23), vec3(0.2, 0.15, 0.1)));
  most = max(most, patchAt(at, vec3(-0.12, 0.33, -0.13), vec3(0.06, 0.08, 0.07)));
  // Hair by hair, the edge is no line.
  float ragged = (spotNoise(vec2(at.y * 24.0 + at.x * 19.0, at.z * 24.0)) - 0.5) * 0.26;
  ragged += (spotNoise(vec2(at.y * 120.0, at.z * 90.0 + at.x * 80.0)) - 0.5) * 0.1;
  return smoothstep(0.0, 0.05, most + ragged);
}
#endif
`;

const FUR = /* glsl */ `
{
  // Tufts lie towards the tail and down; single hairs show only from close by.
  float fine = 1.0 - smoothstep(0.004, 0.014, fwidth(vHere.y) + fwidth(vHere.z));
  vec2 lie = vec2(vHere.y * 0.9 + vHere.x * 0.6, vHere.z - vHere.y * 0.35);
  float tuft = spotNoise(lie * vec2(46.0, 15.0) + vHere.x * 9.0);
  float hair = spotNoise(lie * vec2(190.0, 42.0));
#ifdef BRINDLE
  // Only where the coat is: a pale belly has no stripes, nor has a dark muzzle.
  float coat = 1.0 - smoothstep(0.1, 0.3, distance(diffuseColor.rgb, coatColor));
  diffuseColor.rgb = mix(diffuseColor.rgb, markColor, min(vFur, 1.0) * coat * markAt(vHere) * 0.82);
#endif
#ifdef PIED
  diffuseColor.rgb = mix(diffuseColor.rgb, markColor, step(0.1, vFur) * markAt(vHere));
#endif
  diffuseColor.rgb *= 1.0 + vFur * ((tuft - 0.55) * 0.2 + (hair - 0.5) * 0.24 * fine);
}
`;
