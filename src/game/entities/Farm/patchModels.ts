import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import type { PatchStage, PlotId } from '../../../data/farm';
import { BED_SIZE } from '../../../data/garden';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { ellipsoid } from '../../../utils/ellipsoid';
import { tube } from '../../world/kit/shapes';
import { BED_TOP, createCropGeometry } from '../Garden/cropModels';

type Random = () => number;

/** How large a patch of each plot is, along both sides. */
export const PATCH_SIZE: Readonly<Record<PlotId, number>> = { greens: 0.7, rice: 1.4, tea: 1.15 };
const TAU = Math.PI * 2;
const WEED = ['#8DA64A', '#6F8F3C', '#A9B45C'] as const;
const YOUNG = [PALETTE.riceYoung, '#9CCB57', '#B4DB69'] as const;
const GREEN = [PALETTE.riceGreen, '#5E9440', '#7FB04A'] as const;
const GOLD = [PALETTE.riceGold, '#D9B04A', '#C79A3A'] as const;
const TEA = ['#2F6B35', '#3C7D3C', '#4C9046', '#5BA04B'] as const;
const SHOOT = ['#A5D04E', '#BCE068', '#8FC246'] as const;

const pick = <T>(list: readonly [T, ...T[]], random: Random): T =>
  list[Math.floor(random() * list.length)] ?? list[0];

const lump = (wide: number, high = wide, deep = wide, detail = 1): BufferGeometry =>
  ellipsoid(wide, high, deep, detail);

/**
 * A blade of grass or rice: it rises from a point, bends over to one side and ends in a tip. Seen
 * from both sides, and folded along its middle, so that the light catches one half of it.
 */
function blade(
  [x, y, z]: readonly [number, number, number],
  tall: number,
  out: number,
  angle: number,
  wide: number,
): BufferGeometry {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const steps = 3;
  const points: number[] = [];
  const index: number[] = [];
  for (let step = 0; step <= steps; step += 1) {
    const share = step / steps;
    const reach = out * share ** 1.8;
    const height = tall * (share - share ** 3 * (out / Math.max(tall, 1e-3)) * 0.45);
    const half = (wide / 2) * (1 - share ** 2.4) + 0.001;
    for (const side of [-1, 0, 1]) {
      const fold = side === 0 ? -wide * 0.18 : 0;
      points.push(
        x + cos * (reach + fold) - sin * side * half,
        y + height,
        z + sin * (reach + fold) + cos * side * half,
      );
    }
    if (step === steps) continue;
    const at = step * 3;
    for (const [a, b] of [
      [0, 1],
      [1, 2],
    ] as const)
      index.push(at + a, at + b, at + a + 3, at + b, at + b + 3, at + a + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** A few blades from one root. */
function tuft(
  spot: readonly [number, number, number],
  [tall, out, wide]: readonly [number, number, number],
  count: number,
  colors: readonly [string, ...string[]],
  random: Random,
): ColoredPart[] {
  const turn = random() * TAU;
  return Array.from({ length: count }, (_, index) => ({
    geometry: blade(
      spot,
      tall * (0.75 + random() * 0.4),
      out * (0.5 + random() * 0.8),
      turn + (index / count) * TAU + random() * 0.5,
      wide,
    ),
    color: pick(colors, random),
  }));
}

/** Nobody has set foot here: weeds of every height, and clods between them. */
function weeds(plot: PlotId, random: Random): ColoredPart[] {
  const half = PATCH_SIZE[plot] / 2;
  const count = plot === 'greens' ? 6 : 10;
  const around = (): number => (random() * 2 - 1) * half * 0.88;
  const parts: ColoredPart[] = [];
  for (let index = 0; index < count; index += 1)
    parts.push(
      ...tuft([around(), 0, around()], [0.2 + random() * 0.16, 0.12, 0.022], 5, WEED, random),
    );
  if (plot === 'rice') return parts;
  for (let index = 0; index < 4; index += 1)
    parts.push({
      geometry: lump(0.035 + random() * 0.03, 0.022, 0.035, 0).rotateY(random() * TAU),
      color: PALETTE.earthDug,
      x: around(),
      y: 0.012,
      z: around(),
    });
  return parts;
}

/** Fresh from the hoe: ridges of dark earth, or lumps of mud in the paddy. */
export function createSoilGeometry(plot: PlotId): BufferGeometry {
  const random = createRandom(61);
  const half = PATCH_SIZE[plot] / 2;
  const parts: ColoredPart[] = [];
  const rows = plot === 'greens' ? 3 : 4;
  for (let row = 0; row < rows; row += 1) {
    const z = ((row + 0.5) / rows - 0.5) * half * 1.9;
    const lumps = plot === 'greens' ? 5 : 8;
    for (let index = 0; index < lumps; index += 1) {
      const x = ((index + 0.5) / lumps - 0.5) * half * 1.95;
      const high = plot === 'rice' ? 0.035 : 0.05;
      parts.push({
        geometry: lump((half / lumps) * 1.6, high * (0.8 + random() * 0.5), (half / rows) * 0.92)
          .rotateY((random() - 0.5) * 0.7)
          .translate(x, 0, z + (random() - 0.5) * 0.04),
        color: random() < 0.5 ? PALETTE.earthDug : PALETTE.earthGarden,
      });
    }
  }
  return mergeColoredParts(parts);
}

/** Rows of rice, from thin seedlings to ears that hang over with their weight. */
function rice(stage: PatchStage, random: Random): ColoredPart[] {
  const rows = stage === 'sprout' ? 4 : 5;
  const half = PATCH_SIZE.rice / 2;
  const parts: ColoredPart[] = [];
  for (let row = 0; row < rows; row += 1)
    for (let column = 0; column < rows; column += 1) {
      const x = ((row + 0.5) / rows - 0.5) * half * 1.95 + (random() - 0.5) * 0.05;
      const z = ((column + 0.5) / rows - 0.5) * half * 1.95 + (random() - 0.5) * 0.05;
      if (stage === 'sprout') {
        parts.push(...tuft([x, 0, z], [0.27, 0.07, 0.016], 5, YOUNG, random));
        continue;
      }
      if (stage === 'half') {
        parts.push(...tuft([x, 0, z], [0.52, 0.14, 0.022], 7, GREEN, random));
        continue;
      }
      parts.push(...tuft([x, 0, z], [0.5, 0.17, 0.022], 6, GOLD, random));
      const turn = random() * TAU;
      for (let ear = 0; ear < 3; ear += 1)
        parts.push(...hangingEar(x, z, turn + ear * 2.1, random));
    }
  return parts;
}

/** Bông lúa: a stalk that bows, and grains along what hangs down of it. */
function hangingEar(x: number, z: number, angle: number, random: Random): ColoredPart[] {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const tall = 0.6 + random() * 0.08;
  const at = (out: number, y: number): readonly [number, number, number] => [
    x + cos * out,
    y,
    z + sin * out,
  ];
  const parts: ColoredPart[] = [
    { geometry: tube(at(0.02, 0.1), at(0.06, tall), 0.006, 3), color: GOLD[2] },
    { geometry: tube(at(0.06, tall), at(0.16, tall - 0.03), 0.005, 3), color: GOLD[2] },
  ];
  for (let grain = 0; grain < 4; grain += 1) {
    const share = grain / 3;
    const [gx, gy, gz] = at(0.12 + share * 0.08, tall - 0.02 - share ** 1.5 * 0.13);
    parts.push({
      geometry: lump(0.02, 0.032, 0.02, 0)
        .rotateZ(cos * 0.5)
        .rotateX(-sin * 0.5),
      color: grain % 2 ? '#E8C45A' : '#D9A93C',
      x: gx,
      y: gy,
      z: gz,
    });
  }
  return parts;
}

/** A leaf of tea: broad in the middle, pointed, and folded a little; it lies along `towards`. */
function leaf(at: Vector3, towards: Vector3, long: number, color: string): ColoredPart {
  const side = new Vector3(-towards.z, 0, towards.x);
  if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
  side.normalize().multiplyScalar(long * 0.24);
  const middle = at.clone().addScaledVector(towards, long * 0.45);
  const tip = at.clone().addScaledVector(towards, long);
  const ridge = middle.clone();
  ridge.y -= long * 0.09;
  tip.y -= long * 0.12;
  const corners = [at, middle.clone().add(side), tip, middle.clone().sub(side), ridge];
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array(corners.flatMap(({ x, y, z }) => [x, y, z])), 3),
  );
  geometry.setIndex([0, 4, 1, 1, 4, 2, 2, 4, 3, 3, 4, 0]);
  geometry.computeVertexNormals();
  return { geometry, color };
}

/** One bush of tea, so wide and high, with its leaves all round it, and shoots on top if ripe. */
function bush(wide: number, high: number, leaves: number, ripe: boolean, random: Random) {
  const parts: ColoredPart[] = [
    { geometry: tube([0, 0, 0], [0, high * 0.5, 0], 0.024, 5), color: PALETTE.woodDark },
    {
      geometry: lump(wide * 0.84, high * 0.42, wide * 0.84),
      color: TEA[0],
      y: high * 0.56,
    },
  ];
  const at = new Vector3();
  const towards = new Vector3();
  for (let index = 0; index < leaves; index += 1) {
    // Evenly over the upper part of the bush, from the skirt to the crown.
    const up = 1 - ((index + 0.5) / leaves) * 1.25;
    const angle = index * 2.39996;
    const round = Math.sqrt(Math.max(1 - up * up, 0));
    at.set(Math.cos(angle) * round * wide * 0.84, 0, Math.sin(angle) * round * wide * 0.84);
    at.y = high * 0.56 + up * high * 0.42;
    towards
      .set(Math.cos(angle) * (0.5 + round), 0.45 + up * 0.5, Math.sin(angle) * (0.5 + round))
      .normalize();
    const shade = up > 0.35 ? 2 + Math.floor(random() * 2) : 1 + Math.floor(random() * 2);
    parts.push(leaf(at.clone(), towards.clone(), 0.12 + random() * 0.05, TEA[shade] ?? TEA[1]));
    if (!ripe || up < 0.25 || index % 2 !== 0) continue;
    // Two leaves and a bud: what is picked.
    at.addScaledVector(towards, 0.06);
    for (const turn of [0, 2.2, 4.3]) {
      towards.set(Math.cos(angle + turn) * 0.45, 1, Math.sin(angle + turn) * 0.45).normalize();
      parts.push(leaf(at.clone(), towards.clone(), 0.085, pick(SHOOT, random)));
    }
  }
  return parts;
}

function tea(stage: PatchStage, random: Random): ColoredPart[] {
  if (stage === 'half') return bush(0.36, 0.44, 60, false, random);
  if (stage === 'ripe') return bush(0.5, 0.62, 104, true, random);
  // Cuttings that have just been planted: three of them, with a few leaves each.
  return [0, 1, 2].flatMap((index) => {
    const angle = index * 2.09 + 0.4;
    const [x, z] = [Math.cos(angle) * 0.2, Math.sin(angle) * 0.2];
    const parts: ColoredPart[] = [
      { geometry: tube([x, 0, z], [x, 0.17, z], 0.009, 4), color: '#6B5236' },
    ];
    for (let each = 0; each < 5; each += 1) {
      const turn = each * 2.4 + index;
      const at = new Vector3(x, 0.07 + each * 0.024, z);
      const towards = new Vector3(Math.cos(turn), 0.75, Math.sin(turn)).normalize();
      parts.push(leaf(at, towards, 0.095, each > 2 ? pick(SHOOT, random) : TEA[2]));
    }
    return parts;
  });
}

/** What stands on a patch at a stage, around its middle at the ground; nothing on dug earth. */
export function createPatchGeometry(plot: PlotId, stage: PatchStage): BufferGeometry | null {
  if (stage === 'dug') return null;
  const random = createRandom(97);
  if (stage === 'wild') return mergeColoredParts(weeds(plot, random));
  if (plot === 'greens')
    return createCropGeometry('spinach', stage)
      .translate(0, -BED_TOP, 0)
      .scale(PATCH_SIZE.greens / BED_SIZE, 1.15, PATCH_SIZE.greens / BED_SIZE);
  return mergeColoredParts(plot === 'rice' ? rice(stage, random) : tea(stage, random));
}
