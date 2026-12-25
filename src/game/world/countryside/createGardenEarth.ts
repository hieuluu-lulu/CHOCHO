import { Group, Mesh } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { createGroundMaterial } from '../ground/groundMaterial';
import { heapBed } from '../ground/heapBed';
import { Soil } from '../ground/Soil';
import { BED } from '../kit/gardenBed';
import { MELON_BED } from '../kit/watermelon';
import { MELON_ROWS, MELONS } from './coastFields';
import { GARDEN_BEDS } from './gardenLayout';

/** Fixes how the hoe has left them. */
const EARTH_SEED = 4300;
const MELON_SEED = 4700;
const GARDEN_TINTS = [PALETTE.earthWorn, PALETTE.earthGarden, PALETTE.earthDug] as const;
/** By the sea it is sand, straw and a little earth. */
const SANDY_TINTS = [PALETTE.sand, PALETTE.sand, PALETTE.straw] as const;

/** The earth of all beds, heaped up by hand, and painted like the ground they lie on. */
export function createGardenEarth(): Group {
  const object = new Group();
  object.name = 'garden-earth';
  const material = createGroundMaterial();
  const add = (name: string, soil: Soil): void => {
    const mesh = new Mesh(soil.build(), material);
    mesh.name = `garden-earth-${name}`;
    mesh.receiveShadow = true;
    object.add(mesh);
  };
  const random = createRandom(EARTH_SEED);
  for (const side of ['west', 'east'] as const) {
    const soil = new Soil();
    for (const bed of GARDEN_BEDS)
      if (bed.side === side) heapBed(soil, { ...bed, ...BED, tints: GARDEN_TINTS }, random);
    add(side, soil);
  }
  add('melons', layMelonField());
  return object;
}

/** Sand from edge to edge of the field, and the beds on it. */
function layMelonField(): Soil {
  const soil = new Soil();
  const random = createRandom(MELON_SEED);
  const { minX, maxX, minZ, maxZ } = MELONS;
  const SPREAD = 0.012;
  const corner = (x: number, z: number, into: number) => ({
    at: [x, SPREAD, z] as const,
    lay: [into, 0, 0] as const,
    tint: PALETTE.sand,
  });
  // Grass creeps in from the edge.
  const RIM = 0.9;
  const outer = [
    [minX, minZ],
    [maxX, minZ],
    [maxX, maxZ],
    [minX, maxZ],
  ] as const;
  const inner = [
    [minX + RIM, minZ + RIM],
    [maxX - RIM, minZ + RIM],
    [maxX - RIM, maxZ - RIM],
    [minX + RIM, maxZ - RIM],
  ] as const;
  outer.forEach((from, index) => {
    const after = (index + 1) % outer.length;
    const [to, near, far] = [outer[after], inner[index], inner[after]];
    if (!to || !near || !far) return;
    soil.quad(
      corner(...from, -0.4),
      corner(...to, -0.4),
      corner(...far, 1.4),
      corner(...near, 1.4),
    );
  });
  const [a, b, c, d] = inner;
  soil.quad(corner(...a, 1.4), corner(...b, 1.4), corner(...c, 1.4), corner(...d, 1.4));
  for (let row = 0; row < MELON_ROWS.count; row += 1)
    heapBed(
      soil,
      {
        minX: MELON_ROWS.from,
        maxX: MELON_ROWS.to,
        z: MELON_ROWS.first + row * MELON_ROWS.pitch,
        ...MELON_BED,
        tints: SANDY_TINTS,
      },
      random,
    );
  return soil;
}
