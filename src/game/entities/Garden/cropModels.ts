import { type BufferGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BED_SIZE, type CropId, type CropStage } from '../../../data/garden';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { ellipsoid } from '../../../utils/ellipsoid';
import { tube, type Point } from '../../world/kit/shapes';
import { PUMPKIN_ORANGE, pumpkinBody } from '../../world/kit/vegetables';

/** The top of a bed lies this high above the yard, and its earth goes this deep into it. */
export const BED_TOP = 0.08;
const BED_FOOT = 0.04;

const GREEN = { dark: '#3F7A3A', leaf: '#5E9A45', light: '#86BC55', stem: '#6FA04A' } as const;
/** Tomatoes from ripe to nearly so, and one that is still green. */
const TOMATO = ['#D93A26', '#E04A2A', '#EC8A34'] as const;
const UNRIPE = '#9FBF4E';
const BLOSSOM = '#F6B92C';

/** How tall a plant is, how long or thick its green, and how many leaves or bunches it has. */
type Sizes = readonly [tall: number, size: number, count: number];

/** A lump with few sides, so wide, high and deep. */
const lump = (wide: number, high = wide, deep = wide): BufferGeometry =>
  ellipsoid(wide, high, deep, 0);

/** A leaf that grows out of a point: so long and wide, turned to `angle`, its tip raised by `lift`. */
function leaf(
  color: string,
  [x, y, z]: Point,
  [long, wide]: readonly [number, number],
  angle: number,
  lift: number,
): ColoredPart {
  const geometry = lump(long / 2, 0.011, wide / 2)
    .translate(long / 2, 0, 0)
    .rotateZ(lift)
    .rotateY(angle);
  return { geometry, color, x, y, z };
}

/** Two seed leaves that have just come out of the earth. */
function seedling([x, z]: readonly [number, number], turn: number, size = 0.05): ColoredPart[] {
  const at: Point = [x, BED_TOP + 0.022, z];
  return [
    { geometry: tube([x, BED_TOP - 0.01, z], at, 0.006, 4), color: GREEN.stem },
    leaf(GREEN.light, at, [size, size * 0.6], turn, 0.5),
    leaf(GREEN.light, at, [size, size * 0.6], turn + Math.PI, 0.5),
  ];
}

/** The earth of a bed: dug over, raked into ridges, and a hand high. */
export function bedParts(): ColoredPart[] {
  const earth = new RoundedBoxGeometry(BED_SIZE, BED_TOP + BED_FOOT, BED_SIZE, 2, 0.035);
  const ridges = [-0.22, 0, 0.22].map((z): ColoredPart => ({
    geometry: lump(BED_SIZE / 2 - 0.06, 0.016, 0.05),
    color: PALETTE.earthDug,
    y: BED_TOP - 0.002,
    z,
  }));
  return [{ geometry: earth, color: PALETTE.earthGarden, y: (BED_TOP - BED_FOOT) / 2 }, ...ridges];
}

/** Rau muống: nine tufts of long pointed leaves, in three rows. */
function spinach(stage: CropStage): ColoredPart[] {
  const random = createRandom(11);
  const parts: ColoredPart[] = [];
  const [tall, long, leaves]: Sizes = stage === 'half' ? [0.1, 0.1, 3] : [0.2, 0.15, 5];
  for (const row of [-1, 0, 1])
    for (const column of [-1, 0, 1]) {
      const x = column * 0.21 + (random() - 0.5) * 0.05;
      const z = row * 0.21 + (random() - 0.5) * 0.05;
      const turn = random() * 6.3;
      if (stage === 'sprout') {
        parts.push(...seedling([x, z], turn));
        continue;
      }
      const top = BED_TOP + tall * (0.85 + random() * 0.3);
      parts.push({
        geometry: tube([x, BED_TOP - 0.01, z], [x, top, z], 0.011, 4),
        color: GREEN.stem,
      });
      for (let index = 0; index < leaves; index += 1) {
        const share = index / (leaves - 1);
        const y = BED_TOP + (top - BED_TOP) * (0.3 + 0.7 * share);
        const size = long * (1.05 - share * 0.3);
        parts.push(
          leaf(
            index % 2 === 0 ? GREEN.leaf : GREEN.light,
            [x, y, z],
            [size, size * 0.38],
            turn + index * 2.4,
            0.45 + share * 0.5,
          ),
        );
      }
    }
  return parts;
}

/** Cà chua: four plants, each tied to a stake of bamboo, with the fruit on the outside. */
function tomato(stage: CropStage): ColoredPart[] {
  const random = createRandom(23);
  const parts: ColoredPart[] = [];
  for (const [sideX, sideZ] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    const [x, z] = [sideX * 0.17, sideZ * 0.17];
    if (stage === 'sprout') {
      parts.push(...seedling([x, z], random() * 6.3, 0.06));
      continue;
    }
    const [tall, girth, bunches]: Sizes = stage === 'half' ? [0.32, 0.075, 2] : [0.54, 0.1, 3];
    parts.push({
      geometry: tube([x, BED_TOP - 0.02, z], [x, BED_TOP + tall + 0.1, z], 0.011, 4),
      color: PALETTE.bambooOld,
    });
    for (let index = 0; index < bunches; index += 1) {
      const y = BED_TOP + tall * (0.3 + (0.62 * index) / (bunches - 1));
      const size = girth * (1 - index * 0.16);
      const [offX, offZ] = [(random() - 0.5) * 0.04, (random() - 0.5) * 0.04];
      parts.push({
        geometry: lump(size, size * 0.82, size).rotateY(random() * 3),
        color: index % 2 === 0 ? GREEN.dark : GREEN.leaf,
        x: x + offX,
        y,
        z: z + offZ,
      });
      // On the outside, where they are seen and picked.
      const angle = Math.atan2(sideZ, sideX) + (random() - 0.5) * 1.6;
      const ripe = stage === 'ripe';
      const fruit = ripe ? 0.036 + random() * 0.008 : 0.022;
      const color = ripe ? (TOMATO[Math.floor(random() * TOMATO.length)] ?? TOMATO[0]) : UNRIPE;
      parts.push({
        geometry: lump(fruit),
        color,
        x: x + offX + Math.cos(angle) * size * 0.9,
        y: y - size * 0.35,
        z: z + offZ + Math.sin(angle) * size * 0.9,
      });
    }
  }
  return parts;
}

/** Where the leaves of the pumpkin stand, the first of them the earliest; and its two fruits. */
const PUMPKIN_LEAVES: readonly (readonly [number, number])[] = [
  [-0.2, -0.2],
  [0.02, -0.03],
  [0.22, 0.2],
  [-0.22, 0.02],
  [0.03, 0.24],
  [-0.03, -0.25],
  [0.25, -0.02],
  [-0.2, 0.24],
];
const PUMPKINS: readonly (readonly [x: number, z: number, radius: number])[] = [
  [0.17, -0.17, 0.115],
  [-0.13, 0.13, 0.09],
];

/** Bí đỏ: a vine over the whole bed, leaves as large as plates, and two pumpkins among them. */
function pumpkin(stage: CropStage): ColoredPart[] {
  const random = createRandom(37);
  if (stage === 'sprout')
    return [...seedling([-0.12, 0.09], 0.6, 0.075), ...seedling([0.13, -0.1], 2.2, 0.075)];
  const parts: ColoredPart[] = [];
  const vine: readonly Point[] = [
    [-0.26, BED_TOP + 0.012, -0.22],
    [-0.02, BED_TOP + 0.014, -0.08],
    [0.24, BED_TOP + 0.012, 0.14],
    [0.04, BED_TOP + 0.014, 0.27],
    [-0.25, BED_TOP + 0.012, 0.2],
  ];
  vine.slice(1).forEach((to, index) => {
    parts.push({ geometry: tube(vine[index] ?? to, to, 0.013, 5), color: GREEN.stem });
  });
  const [count, size]: [number, number] = stage === 'half' ? [5, 0.07] : [8, 0.088];
  for (const [x, z] of PUMPKIN_LEAVES.slice(0, count)) {
    const tall = 0.09 + random() * (stage === 'half' ? 0.05 : 0.1);
    const top: Point = [x, BED_TOP + tall, z];
    parts.push({ geometry: tube([x, BED_TOP, z], top, 0.008, 4), color: GREEN.stem });
    parts.push({
      geometry: lump(size, 0.011, size * 0.92)
        .rotateZ((random() - 0.5) * 0.5)
        .rotateY(random() * 6.3),
      color: random() < 0.5 ? GREEN.leaf : GREEN.dark,
      x,
      y: top[1],
      z,
    });
  }
  if (stage === 'half') {
    parts.push({ geometry: lump(0.03, 0.022, 0.03), color: BLOSSOM, x: 0.2, y: BED_TOP + 0.05 });
    return parts;
  }
  for (const [x, z, radius] of PUMPKINS) {
    const y = BED_TOP - 0.012 + radius * 0.68;
    parts.push({ geometry: pumpkinBody(radius).rotateY(x * 9), color: PUMPKIN_ORANGE, x, y, z });
    const top = y + radius * 0.6;
    parts.push({
      geometry: tube([x, top - 0.02, z], [x + 0.02, top + 0.05, z + 0.015], 0.016, 5, 0.011),
      color: GREEN.dark,
    });
  }
  return parts;
}

const CROP_PARTS: Readonly<Record<CropId, (stage: CropStage) => ColoredPart[]>> = {
  spinach,
  tomato,
  pumpkin,
};

/** What grows in a bed at a stage, in one piece, around the middle of the bed at the ground. */
export function createCropGeometry(crop: CropId, stage: CropStage): BufferGeometry {
  return mergeColoredParts(CROP_PARTS[crop](stage));
}

export function createBedGeometry(): BufferGeometry {
  return mergeColoredParts(bedParts());
}
