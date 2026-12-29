import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Mesh,
  MeshLambertMaterial,
  type IUniform,
} from 'three';
import { PALETTE } from '../../../data/palette';
import type { Bounds } from '../../physics/CollisionWorld';
import { mirrorSky, OPEN_WATER } from '../water/openWater';

export interface RiverPlan {
  /** Everything that is water; what stands higher hides it. */
  readonly bounds: Bounds;
  /** The island in it: the edge of its sand is an oval. */
  readonly island: { x: number; z: number; halfX: number; halfZ: number };
  /** How fast it flows, towards +Z. */
  readonly current: number;
}

export interface River {
  readonly object: Mesh;
  /** Colours what of the sky lies in it, for a time of the day and so many dark clouds. */
  setDusk(dusk: number, gloom?: number): void;
}

/** Height of the water. */
export const RIVER_SURFACE = 0.04;

/**
 * The river: one flat sheet whose waves are painted. Broad swells and small ripples run down with
 * the current; the lower one looks over it, the more of the sky lies in it; where the sun stands
 * it glitters, and along the banks thin lines of foam come and go over the shallows.
 */
export function createRiver(plan: RiverPlan, clock: IUniform<number>): River {
  const { minX, maxX, minZ, maxZ } = plan.bounds;
  const geometry = new BufferGeometry();
  const corners = [minX, minZ, minX, maxZ, maxX, minZ, maxX, maxZ];
  const [positions, up] = [new Float32Array(12), new Float32Array(12)];
  for (let corner = 0; corner < 4; corner += 1) {
    positions.set(
      [corners[corner * 2] ?? 0, RIVER_SURFACE, corners[corner * 2 + 1] ?? 0],
      corner * 3,
    );
    up[corner * 3 + 1] = 1;
  }
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new BufferAttribute(up, 3));
  geometry.setIndex([0, 1, 2, 2, 1, 3]);

  const sky = mirrorSky();
  const { island, current } = plan;
  const uniforms = {
    uTime: clock,
    uDeep: { value: new Color(PALETTE.riverDeep) },
    uShallow: { value: new Color(PALETTE.riverShallow) },
    uSand: { value: new Color(PALETTE.sand) },
    ...sky.uniforms,
    uIsland: { value: [island.x, island.z, island.halfX, island.halfZ] },
    uBank: { value: maxX },
    uCurrent: { value: current },
  };
  const material = new MeshLambertMaterial();
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSpot;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vSpot = (modelMatrix * vec4(position, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${WAVES}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${PAINT}`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += glitter;');
  };
  const object = new Mesh(geometry, material);
  object.name = 'river';
  object.receiveShadow = true;
  return { object, setDusk: sky.setDusk };
}

const WAVES = /* glsl */ `
varying vec3 vSpot;
uniform float uTime;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uSand;
uniform vec4 uIsland;
uniform float uBank;
uniform float uCurrent;
${OPEN_WATER}/** Waves of one size, their crests lying across the current, and running down it. */
vec3 waves(vec2 p, vec2 size, float pace) {
  vec3 wave = waveNoise(vec2(p.x + p.y * 0.18, p.y - uTime * pace) * size);
  return vec3(wave.x, wave.y * size.x, wave.z * size.y);
}
`;

const PAINT = /* glsl */ `
vec3 glitter = vec3(0.0);
{
  vec2 p = vSpot.xz;
  vec3 sight = cameraPosition - vSpot;
  float away = length(sight);
  sight /= away;
  // What is finer than the picture is left out, and what is left lies flatter.
  float near = 1.0 - smoothstep(10.0, 34.0, away);
  float middle = 1.0 - smoothstep(30.0, 95.0, away);
  vec3 swell = waves(p, vec2(0.11, 0.24), uCurrent * 1.4);
  vec3 chop = waves(p + 40.0, vec2(0.42, 1.05), uCurrent * 2.4);
  vec3 ripple = near > 0.0 ? waves(p + 90.0, vec2(1.5, 3.1), uCurrent * 3.2) : vec3(0.5, 0.0, 0.0);
  vec2 slope = swell.yz * 0.55 + chop.yz * (0.05 + 0.11 * middle) + ripple.yz * 0.035 * near;
  vec3 normal_ = normalize(vec3(-slope.x, 1.0, -slope.y));

  // How far it is to dry land: the bank in the east, and the sand of the island.
  float bank = uBank - p.x;
  float sand = (length((p - uIsland.xy) / uIsland.zw) - 1.0) * min(uIsland.z, uIsland.w);
  float shore = min(bank, sand);
  float depth = smoothstep(0.0, 17.0, shore);
  vec3 water = mix(uShallow, uDeep, depth * (0.82 + swell.x * 0.18));
  water *= 0.9 + (chop.x - 0.5) * 0.3 * (0.35 + 0.65 * middle) + (swell.x - 0.5) * 0.24;
  // Through the last bit of it one sees the sand.
  water = mix(water, uSand * 0.72, smoothstep(3.4, 0.0, sand) * 0.72);

  diffuseColor.rgb = mirrored(water, normal_, sight);

  // Foam that comes and goes along the edge.
  float lap = sin(shore * 3.4 + uTime * 0.9 + (chop.x + swell.x) * 5.0);
  float edge = smoothstep(2.3, 0.1, shore) * smoothstep(0.55, 0.95, lap);
  edge = max(edge, smoothstep(0.32, 0.05, shore + (chop.x - 0.5) * 0.4));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.95, 0.92), edge * 0.62);

  // Light that jumps from crest to crest: everywhere a little, and a street of it to the sun.
  float street = sunStreet(normal_, sight);
  float spark = waves(p + 17.0, vec2(1.3, 5.2), uCurrent * 2.8).x;
  // Close by, a patch of light turns out to be many small ones.
  float close = 1.0 - smoothstep(9.0, 26.0, away);
  if (close > 0.0) {
    float small = waves(p + 63.0, vec2(4.6, 15.0), uCurrent * 3.4).x;
    spark = mix(spark, small * 0.72 + spark * 0.28, close);
  }
  float blink = spotNoise(p * 0.8 + vec2(uTime * 0.35, -uTime * 0.2));
  float glint = smoothstep(0.78, 0.9, spark) * smoothstep(0.45, 0.75, blink);
  glint *= 0.24 * middle + street * 1.5;
  glitter = vec3(1.0, 0.97, 0.86) * glint;
}
`;
