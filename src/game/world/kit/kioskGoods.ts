import { PALETTE } from '../../../data/palette';
import type { PropBuilder } from '../WorldBuilder';
import { turned } from './shapes';

/** The open front of the shop, in the shop's own coordinates. */
export interface KioskRecess {
  /** Where the recess opens to the street, and its back wall. */
  readonly front: number;
  readonly back: number;
  readonly floor: number;
  /** Underside of the header across the opening. */
  readonly ceiling: number;
  /** Half the clear width between the side walls. */
  readonly halfWidth: number;
}

const COUNTER_HEIGHT = 0.7;
const COUNTER_WIDTH = 3.5;
/** The counter leaves a way in for the shopkeeper on the right. */
const COUNTER_X = -0.55;
const PACKAGING = [
  PALETTE.plasticRed,
  PALETTE.gold,
  PALETTE.plasticBlue,
  PALETTE.wallWhite,
  PALETTE.accentTurquoise,
  PALETTE.warningOrange,
  PALETTE.leafGreen,
  PALETTE.wallPink,
];
const DRINKS = [PALETTE.leafGreen, PALETTE.warningOrange, PALETTE.glass, PALETTE.brick];

/** Colour of the `index`-th thing in a row, so that neighbours differ. */
function pick(colors: readonly string[], index: number): string {
  return colors[index % colors.length] ?? PALETTE.wallWhite;
}

/** Everything a corner shop sells and sells it from: counter, jars, shelves, hanging sachets. */
export function addKioskGoods(prop: PropBuilder, recess: KioskRecess): void {
  addCounter(prop, recess);
  addShelves(prop, recess);
  addSachets(prop, recess);
}

function addCounter(prop: PropBuilder, { front, floor }: KioskRecess): void {
  const top = floor + COUNTER_HEIGHT;
  const body = { x: COUNTER_X, y: floor, z: front + 0.27 };
  prop.box(PALETTE.turquoiseDeep, COUNTER_WIDTH, COUNTER_HEIGHT, 0.5, body);
  const panel = { x: COUNTER_X, y: floor + 0.14, z: front + 0.02 };
  prop.box(PALETTE.sunlitCream, COUNTER_WIDTH - 0.4, COUNTER_HEIGHT - 0.28, 0.02, panel);
  const board = { x: COUNTER_X, y: top, z: front + 0.29 };
  prop.box(PALETTE.wood, COUNTER_WIDTH + 0.1, 0.05, 0.58, board, 'wood');
  // Half door to the shopkeeper's side.
  prop.box(
    PALETTE.woodDark,
    1,
    COUNTER_HEIGHT + 0.05,
    0.05,
    { x: 1.86, y: floor, z: front + 0.3 },
    'wood',
  );

  // Sweet jars with red lids, and a couple of boxes.
  [-1.9, -1.55, -1.2].forEach((x, index) => {
    const y = top + 0.05;
    const z = front + 0.3 + (index % 2) * 0.06;
    prop.cylinder(PALETTE.wallBlue, 0.1, 0.22, { x, y, z, sides: 7 });
    prop.cylinder(PALETTE.plasticRed, 0.085, 0.04, { x, y: y + 0.22, z, sides: 7 });
  });
  prop.box(PALETTE.gold, 0.34, 0.14, 0.26, { x: 0.5, y: top + 0.05, z: front + 0.3, yaw: 0.2 });
  prop.box(PALETTE.plasticBlue, 0.26, 0.1, 0.2, { x: 0.52, y: top + 0.19, z: front + 0.3 });
}

/** Three boards on the back wall: bottles below, packets in the middle, stacked boxes on top. */
function addShelves(prop: PropBuilder, { back, floor, ceiling, halfWidth }: KioskRecess): void {
  const depth = 0.28;
  const z = back - 0.02 - depth / 2;
  const width = halfWidth * 2 - 0.3;
  const pitch = (ceiling - floor - 0.75) / 3;
  const heights = [0, 1, 2].map((shelf) => floor + 0.75 + shelf * pitch);
  for (const y of heights) prop.box(PALETTE.wood, width, 0.04, depth, { y, z }, 'wood');
  const [low = 0, middle = 0, high = 0] = heights.map((y) => y + 0.04);
  const spread = (index: number, count: number): number =>
    -width / 2 + 0.2 + (index / (count - 1)) * (width - 0.4);

  for (let index = 0; index < 14; index += 1) {
    const bottle = turned(
      [
        [0.05, 0],
        [0.05, 0.16],
        [0.02, 0.22],
        [0.02, 0.27],
        [0, 0.27],
      ],
      5,
    );
    prop.shape(bottle, pick(DRINKS, index), { x: spread(index, 14), y: low, z });
  }
  for (let index = 0; index < 10; index += 1) {
    const x = spread(index, 10);
    const tall = 0.2 + (index % 3) * 0.04;
    prop.box(pick(PACKAGING, index), 0.26, tall, 0.16, { x, y: middle, z });
    prop.box(pick(PACKAGING, index + 3), 0.3, 0.11, 0.18, { x, y: high, z });
    prop.box(pick(PACKAGING, index + 5), 0.22, 0.09, 0.16, { x, y: high + 0.11, z, yaw: 0.25 });
  }
}

/**
 * Strings of sachets hanging from the header, as in every corner shop: a long one at the end of
 * the counter and two short ones, which end above the head of the shopkeeper who looks out
 * between them.
 */
function addSachets(prop: PropBuilder, { front, ceiling }: KioskRecess): void {
  const strings = [
    [-1.75, 5],
    [-0.85, 3],
    [1.25, 3],
  ] as const;
  strings.forEach(([x, packets], string) => {
    const z = front + 0.2;
    const length = 0.025 + packets * 0.115;
    prop.box(PALETTE.wallWhite, 0.008, length, 0.008, { x, y: ceiling - length, z });
    for (let packet = 0; packet < packets; packet += 1) {
      const at = { x, y: ceiling - 0.14 - packet * 0.115, z };
      prop.box(pick(PACKAGING, string * 3 + packet), 0.11, 0.09, 0.02, at);
    }
  });
}
