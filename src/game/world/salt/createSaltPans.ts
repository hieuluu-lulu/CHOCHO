import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshLambertMaterial,
  type IUniform,
} from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { SALT_BUND, type PanStage, type SaltPan } from '../countryside/coastFields';
import { createGroundMaterial } from '../ground/groundMaterial';
import { Soil, type Corner, type Lay } from '../ground/Soil';
import { mirrorSky, OPEN_WATER } from '../water/openWater';

export interface SaltPans {
  readonly object: Group;
  /** Colours what of the sky lies in them, for a time of the day and so many dark clouds. */
  setDusk(dusk: number, gloom?: number): void;
}

/** Pans that are seen or left out together. `bends` is into how many pieces a side is cut. */
export interface PanGroup {
  readonly name: string;
  readonly pans: readonly SaltPan[];
  readonly bends: number;
}

const BUND_SEED = 6100;
/** The water of a pan lies just above the ground. */
const FILM = 0.034;
const CLAY: Lay = [3, 0, 0];
const TURF: Lay = [-9, 0, 0];
/** What the shader knows a stage by. */
const STAGE: Readonly<Record<PanStage, number>> = { brine: 0, setting: 1, ripe: 2, pond: 3 };

/**
 * Salt pans: bunds of clay trodden smooth, and between them a film of sea water in which the sky
 * lies until the salt comes out of it, white, and is raked together.
 */
export function createSaltPans(groups: readonly PanGroup[], clock: IUniform<number>): SaltPans {
  const object = new Group();
  object.name = 'salt';
  const sky = mirrorSky();
  const [earth, water] = [createGroundMaterial(), createBrineMaterial(clock, sky.uniforms)];
  const random = createRandom(BUND_SEED);
  for (const { name, pans, bends } of groups) {
    const soil = new Soil();
    for (const pan of pans) heapBund(soil, pan, bends, random);
    for (const [part, geometry, material] of [
      ['bunds', soil.build(), earth],
      ['film', layFilm(pans), water],
    ] as const) {
      const mesh = new Mesh(geometry, material);
      mesh.name = `salt-${name}-${part}`;
      mesh.receiveShadow = true;
      object.add(mesh);
    }
  }
  return { object, setDusk: sky.setDusk };
}

/** From the middle of a bund inwards: how far, how high, and what the clay looks like there. */
const PROFILE = [
  [0, 1, PALETTE.saltClayDry],
  [0.6, 0.94, PALETTE.saltClayDry],
  [1.12, -0.1, PALETTE.saltClayWet],
] as const;

/** Half of the bund all round a pan; its neighbours have the other half. */
function heapBund(
  soil: Soil,
  { minX, maxX, minZ, maxZ, stage }: SaltPan,
  bends: number,
  random: () => number,
): void {
  const half = SALT_BUND.width / 2;
  const [x, z] = [(minX + maxX) / 2, (minZ + maxZ) / 2];
  const [halfX, halfZ] = [(maxX - minX) / 2, (maxZ - minZ) / 2];
  /** The corners round the pan, once in order. */
  const round: (readonly [number, number])[] = [];
  for (const [fromX, fromZ, toX, toZ] of [
    [-1, -1, 1, -1],
    [1, -1, 1, 1],
    [1, 1, -1, 1],
    [-1, 1, -1, -1],
  ] as const)
    for (let bend = 0; bend < bends; bend += 1)
      round.push([fromX + ((toX - fromX) * bend) / bends, fromZ + ((toZ - fromZ) * bend) / bends]);
  const rings = PROFILE.map(([into, up, tint], ring) =>
    round.map(([sideX, sideZ]): Corner => {
      // Where pans meet they have to fit: only the edges towards the water are uneven.
      const uneven = ring === 0 ? 0 : (random() - 0.5) * 0.12;
      const inward = into * half + uneven;
      const turf = stage === 'pond' && ring < 2;
      return {
        at: [
          x + sideX * (halfX - inward),
          SALT_BUND.height * up + (ring === 1 ? (random() - 0.5) * 0.02 : 0),
          z + sideZ * (halfZ - inward),
        ],
        lay: turf ? TURF : CLAY,
        tint,
      };
    }),
  );
  rings.forEach((ring, index) => {
    const next = rings[index + 1];
    if (!next) return;
    ring.forEach((corner, at) => {
      const after = (at + 1) % ring.length;
      const [beside, across, ahead] = [ring[after], next[after], next[at]];
      if (beside && across && ahead) soil.quad(corner, beside, across, ahead);
    });
  });
}

/** One sheet for all of them. `pan` says how far a corner is from the middle, and how large it is. */
function layFilm(pans: readonly SaltPan[]): BufferGeometry {
  const [positions, normals, sizes, kinds]: number[][] = [[], [], [], []];
  const inset = SALT_BUND.width * 0.42;
  pans.forEach(({ minX, maxX, minZ, maxZ, stage }, index) => {
    const [x, z] = [(minX + maxX) / 2, (minZ + maxZ) / 2];
    const [halfX, halfZ] = [(maxX - minX) / 2 - inset, (maxZ - minZ) / 2 - inset];
    for (const [sideX, sideZ] of [
      [-1, -1],
      [-1, 1],
      [1, 1],
      [-1, -1],
      [1, 1],
      [1, -1],
    ] as const) {
      positions?.push(x + sideX * halfX, FILM, z + sideZ * halfZ);
      normals?.push(0, 1, 0);
      sizes?.push(sideX * halfX, sideZ * halfZ, halfX, halfZ);
      kinds?.push(STAGE[stage], (index * 7.31) % 19);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions ?? [], 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals ?? [], 3));
  geometry.setAttribute('pan', new Float32BufferAttribute(sizes ?? [], 4));
  geometry.setAttribute('kind', new Float32BufferAttribute(kinds ?? [], 2));
  return geometry;
}

function createBrineMaterial(
  clock: IUniform<number>,
  sky: ReturnType<typeof mirrorSky>['uniforms'],
): MeshLambertMaterial {
  const uniforms = {
    uTime: clock,
    uSalt: { value: new Color(PALETTE.salt) },
    uClay: { value: new Color(PALETTE.saltClayWet) },
    uBrine: { value: new Color(PALETTE.brine) },
    uPond: { value: new Color(PALETTE.shrimpPond) },
    ...sky,
  };
  const material = new MeshLambertMaterial();
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${CARRY}`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vSpot = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vPan = pan;
        vKind = kind;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${BRINE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${PAINT}`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += glitter;');
  };
  return material;
}

const CARRY = /* glsl */ `
attribute vec4 pan;
attribute vec2 kind;
varying vec3 vSpot;
varying vec4 vPan;
varying vec2 vKind;
`;

const BRINE = /* glsl */ `
varying vec3 vSpot;
varying vec4 vPan;
varying vec2 vKind;
uniform float uTime;
uniform vec3 uSalt;
uniform vec3 uClay;
uniform vec3 uBrine;
uniform vec3 uPond;
${OPEN_WATER}
`;

const PAINT = /* glsl */ `
vec3 glitter = vec3(0.0);
{
  vec2 p = vSpot.xz;
  vec2 q = p + vKind.y * 13.0;
  vec3 sight = cameraPosition - vSpot;
  float away = length(sight);
  sight /= away;
  float near = 1.0 - smoothstep(8.0, 30.0, away);
  float setting = step(0.5, vKind.x) * step(vKind.x, 1.5);
  float ripe = step(1.5, vKind.x) * step(vKind.x, 2.5);
  float pond = step(2.5, vKind.x);
  // How far it is to the nearest bund.
  float edge = min(vPan.z - abs(vPan.x), vPan.w - abs(vPan.y));
  float broad = spotNoise(q * 0.55);
  float middle = spotNoise(q * 1.7);
  float grain = mix(0.5, spotNoise(q * 9.0) * 0.6 + spotNoise(q * 23.0) * 0.4, near);

  // Salt comes out along the bunds first, then in floes, and in the end all over.
  float rim = smoothstep(0.34, 0.0, edge + (middle - 0.5) * 0.3) * (1.0 - pond);
  float floes = smoothstep(0.5, 0.66, broad * 0.55 + middle * 0.3 + grain * 0.2) * setting;
  // The rake leaves long lines, a little out of true.
  float line = 0.5 + 0.5 * sin((vPan.x + (broad - 0.5) * 0.7) * 15.0);
  float raked = mix(0.62, 1.0, mix(0.5, line, near)) * (0.7 + 0.3 * smoothstep(0.2, 0.5, middle));
  float crust = clamp(max(max(rim * 0.8, floes * 0.9), ripe * raked), 0.0, 1.0);
  crust *= 0.86 + 0.14 * grain;

  vec3 clay = uClay * (0.74 + 0.3 * middle + 0.16 * grain);
  vec3 bed = mix(clay, uSalt * (0.9 + 0.12 * grain), crust);
  vec3 deep = mix(mix(bed, uBrine, 0.42), uPond * (0.85 + broad * 0.3), pond);

  // Hardly a ripple: the wind is all that moves it.
  float gust = smoothstep(0.35, 0.8, spotNoise(p * 0.12 + uTime * vec2(0.22, 0.1)));
  vec3 chop = waveNoise(p * vec2(2.6, 1.8) + uTime * vec2(0.9, 0.35));
  vec2 slope = chop.yz * (0.012 + 0.03 * gust) * near;
  vec3 bent = normalize(vec3(-slope.x, 1.0, -slope.y));
  vec3 wet = mirrored(deep, bent, sight);
  float film = mix(mix(1.0, 0.82, setting), 0.5, ripe) * (1.0 - crust * 0.62);
  diffuseColor.rgb = mix(bed, wet, film);

  // Crystals blink as one walks past them, and the sun lies in the water.
  float spark = spotHash(floor(p * 26.0));
  float turn = fract(spark * 17.0 + dot(sight.xz, vec2(3.1, 2.3)));
  float blink = step(0.985, spark) * smoothstep(0.85, 1.0, turn) * near * crust;
  glitter = vec3(1.0, 0.98, 0.92) * (blink * 0.8 + sunStreet(bent, sight) * 0.5 * film);
}
`;
