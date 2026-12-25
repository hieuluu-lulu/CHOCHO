import { MeshLambertMaterial, type IUniform, type Texture } from 'three';
import { MOVING } from './atlas';

/** The time that runs in whatever the wind moves. */
export interface Breeze {
  readonly uTime: IUniform<number>;
}

/**
 * What everything in the world is painted with that has no texture of its own: flat colour, and
 * leaves and bark from one sheet. What has no picture lies on a white corner of the sheet, so that
 * a palm, its trunk and the bench beside it are all drawn at once.
 */
export function createSheetMaterial(sheet: Texture, breeze: Breeze): MeshLambertMaterial {
  sheet.anisotropy = 4;
  const material = new MeshLambertMaterial({ map: sheet, vertexColors: true, alphaTest: 0.5 });
  // Leaves get edges as smooth as those of a wall.
  material.alphaToCoverage = true;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = breeze.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${SWAY}`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', LEAF_PICTURE);
  };
  return material;
}

/** Whole boughs swing slowly, the higher the farther, and every leaf trembles a little. */
const SWAY = /* glsl */ `
if (uv.y > ${MOVING.toFixed(4)}) {
  float high = clamp((position.y - 0.6) / 7.0, 0.0, 1.0);
  float swing = sin(uTime * 1.1 + position.x * 0.31 + position.z * 0.27);
  swing += 0.5 * sin(uTime * 1.9 + position.x * 0.8 - position.z * 0.6);
  transformed.x += swing * 0.075 * high;
  transformed.z += swing * 0.045 * high;
  float shiver = uTime * 3.4 + position.x * 2.3 + position.y * 3.1 + position.z * 1.7;
  transformed.y += sin(shiver) * (0.012 + 0.018 * high);
}
`;

/**
 * From afar the picture is averaged, which would thin the leaves out until a crown is bare: the
 * coarser the picture, the more of what is left counts as leaf.
 */
export const LEAF_PICTURE = /* glsl */ `
#ifdef USE_MAP
{
  vec4 leaf = texture2D(map, vMapUv);
  vec2 texel = vMapUv * vec2(textureSize(map, 0));
  vec2 alongX = dFdx(texel);
  vec2 alongY = dFdy(texel);
  float coarse = max(0.0, 0.5 * log2(max(max(dot(alongX, alongX), dot(alongY, alongY)), 1.0)));
  leaf.a *= 1.0 + coarse * 0.28;
  diffuseColor *= leaf;
}
#endif
`;
