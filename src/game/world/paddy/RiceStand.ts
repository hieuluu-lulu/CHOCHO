import {
  Color,
  DoubleSide,
  Float32BufferAttribute,
  InstancedBufferGeometry,
  MeshLambertMaterial,
} from 'three';
import { CROPS } from '../../../data/crops';
import type { Bounds } from '../../physics/CollisionWorld';
import { chance } from '../../../utils/chance';
import { Stand } from '../ground/Stand';
import { overlaps, PLOT_HEIGHT, type PaddyPlot } from './paddyPlots';
import { RICE_NOISE, type RiceUniforms } from './riceShader';

/** More clumps than this are never in view at once. */
const MOST = 9000;
/** A clump stands this far off its place in the row, as a share of the pitch. */
const JITTER = 0.32;

/**
 * The rice round the player, clump by clump: leaves that bend in the wind, ears that hang over
 * once it is ripe, and a gap that opens where somebody wades through. One draw call. Beyond it
 * the fields are painted, see `createPaddies`.
 */
export class RiceStand extends Stand {
  readonly #uniforms: RiceUniforms;

  constructor(
    plots: readonly PaddyPlot[],
    isOpen: (x: number, z: number) => boolean,
    uniforms: RiceUniforms,
  ) {
    super({
      name: 'rice',
      plant: createClump(),
      material: createRiceMaterial(uniforms),
      // Spot and height; tone and turn; deep tone and ears.
      attributes: ['spot', 'tone', 'deep'],
      most: MOST,
      near: () => uniforms.uNear.value,
      sow: (bounds) => plant(plots, isOpen, bounds),
    });
    this.#uniforms = uniforms;
  }

  override tend(x: number, z: number): void {
    this.#uniforms.uFocus.value.set(x, z);
    super.tend(x, z);
  }
}

const tint = new Color();
const shade = new Color();

/** Every clump of one square, in the rows of its plot. */
function plant(
  plots: readonly PaddyPlot[],
  isOpen: (x: number, z: number) => boolean,
  bounds: Bounds,
): number[] {
  const clumps: number[] = [];
  for (const plot of plots) {
    if (!overlaps(plot, bounds)) continue;
    const { height, pitch, tone, deep, ears } = CROPS[plot.crop];
    if (height === 0) continue;
    shade.set(deep);
    // Counted from the corner of the plot, so that rows run on from square to square.
    const first = (from: number, start: number): number =>
      Math.max(0, Math.ceil((from - start) / pitch - 0.5));
    for (let i = first(bounds.minX, plot.minX); ; i += 1) {
      const x = plot.minX + (i + 0.5) * pitch;
      if (x >= Math.min(bounds.maxX, plot.maxX)) break;
      for (let j = first(bounds.minZ, plot.minZ); ; j += 1) {
        const z = plot.minZ + (j + 0.5) * pitch;
        if (z >= Math.min(bounds.maxZ, plot.maxZ)) break;
        const [a, b, c] = [chance(x, z), chance(z, x + 3.1), chance(x + 7.7, z)];
        const [atX, atZ] = [x + (a - 0.5) * pitch * JITTER, z + (b - 0.5) * pitch * JITTER];
        if (!isOpen(atX, atZ)) continue;
        const { r, g, b: blue } = tint.set(tone).multiplyScalar(0.88 + c * 0.24);
        clumps.push(atX, PLOT_HEIGHT, atZ, height * (0.84 + b * 0.3));
        clumps.push(r, g, blue, a * Math.PI * 2);
        clumps.push(shade.r, shade.g, shade.b, ears);
      }
    }
  }
  return clumps;
}

/** Leaves of a clump: which way they lean, how far, how high, and how wide they are. */
const LEAVES = [
  [0.2, 0.3, 1, 0.055],
  [1.4, 0.44, 0.86, 0.05],
  [2.5, 0.26, 0.96, 0.055],
  [3.7, 0.48, 0.8, 0.05],
  [4.7, 0.34, 0.92, 0.055],
  [5.7, 0.52, 0.72, 0.048],
] as const;
/** Ears of rice hang out between them. */
const EARS = [
  [0.9, 0.5, 1.02],
  [3.1, 0.56, 0.98],
  [5.2, 0.46, 1.06],
] as const;

/**
 * One clump, 1 high: leaves that bend outwards, three triangles each, and ears that the shader
 * lets out as the crop ripens. `part` tells the two apart: 0 for a leaf, 1 for an ear.
 */
function createClump(): InstancedBufferGeometry {
  const positions: number[] = [];
  const parts: number[] = [];
  const push = (part: number, ...corners: readonly (readonly [number, number, number])[]): void => {
    for (const corner of corners) {
      positions.push(...corner);
      parts.push(part);
    }
  };
  for (const [angle, lean, height, width] of LEAVES) {
    const [out, aside] = [
      [Math.cos(angle), Math.sin(angle)],
      [-Math.sin(angle), Math.cos(angle)],
    ] as const;
    const at = (reach: number, side: number, y: number): readonly [number, number, number] => [
      out[0] * reach + aside[0] * side,
      y,
      out[1] * reach + aside[1] * side,
    ];
    const [foot, bend] = [0.03, lean * 0.45];
    const [a, b] = [at(foot, -width * 0.6, 0), at(foot, width * 0.6, 0)];
    const [c, d] = [at(bend, -width, height * 0.66), at(bend, width, height * 0.66)];
    push(0, a, b, c, b, d, c, c, d, at(lean, 0, height));
  }
  for (const [angle, lean, height] of EARS) {
    const [x, z] = [Math.cos(angle), Math.sin(angle)];
    const at = (reach: number, side: number, y: number): readonly [number, number, number] => [
      x * reach - z * side,
      y,
      z * reach + x * side,
    ];
    // Up out of the leaves, over, and hanging down, thickest in the middle.
    const [top, belly, tip] = [at(lean * 0.55, 0, height), lean * 0.95, at(lean * 1.2, 0, 0.55)];
    const [left, right] = [at(belly, -0.07, height * 0.84), at(belly, 0.07, height * 0.84)];
    push(1, top, left, right, left, tip, right);
  }
  const geometry = new InstancedBufferGeometry();
  const up = new Float32Array(positions.length);
  for (let corner = 1; corner < up.length; corner += 3) up[corner] = 1;
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(up, 3));
  geometry.setAttribute('part', new Float32BufferAttribute(parts, 1));
  return geometry;
}

function createRiceMaterial(uniforms: RiceUniforms): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 spot;
        attribute vec4 tone;
        attribute vec4 deep;
        attribute float part;
        varying vec3 vLeaf;
        ${RICE_NOISE}`,
      )
      .replace('#include <begin_vertex>', BEND);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLeaf;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vLeaf;')
      // A leaf is as bright from below as from above.
      .replace(
        '#include <normal_fragment_begin>',
        'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;',
      );
  };
  return material;
}

const BEND = /* glsl */ `
vec3 transformed = position;
{
  float ripe = deep.w;
  // Before it ripens there are no ears, only leaves.
  if (part > 0.5 && ripe < 0.1) transformed = vec3(0.0);
  float c = cos(tone.w);
  float s = sin(tone.w);
  transformed.xz = mat2(c, s, -s, c) * transformed.xz;
  float rise = position.y;
  float bend = rise * rise;
  float away = distance(spot.xz, uFocus);
  // It gives way to the fields beyond, clump by clump.
  float grown = 1.0 - smoothstep(uNear - 1.8, uNear, away + spotHash(spot.xz * 9.0) * 0.8);
  float height = spot.w * grown;
  transformed.xz *= max(height, 0.3 * grown) * 0.9;
  transformed.y *= height;
  float gust = riceGust(spot.xz);
  float shiver = sin(uTime * 3.1 + spot.x * 1.7 + spot.z * 2.3 + tone.w) * 0.035;
  transformed.xz += (vec2(0.62, 0.36) * (gust * 0.42 + 0.04) + shiver) * bend * height;
  // Whoever wades through pushes it aside.
  vec2 aside = spot.xz - uFocus;
  float push = 1.0 - smoothstep(0.22, 0.75, away);
  transformed.xz += (away > 0.001 ? aside / away : vec2(1.0, 0.0)) * push * bend * height * 0.9;
  transformed.y *= 1.0 - push * 0.4;
  transformed += spot.xyz;
  float light = part > 0.5 ? 1.12 : 0.62 + 0.42 * rise;
  vLeaf = mix(deep.rgb, tone.rgb * light, part > 0.5 ? 1.0 : smoothstep(0.0, 0.45, rise)) * (1.0 + gust * 0.22);
}
`;
