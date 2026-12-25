import { BoxGeometry, CircleGeometry, TorusGeometry, type BufferGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { CANAL_LEVEL } from '../terrain/Channel';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { faceted, tube, turned } from './shapes';

/** The mouth of a culvert, `cống`: where water goes under a road, or comes out from under it. */
export interface CulvertMouth extends Offset {
  /** Width of the canal in front of it. */
  readonly span: number;
  /** Height of its wall over the land, always lower than the road, and how far it reaches back. */
  readonly top: number;
  readonly back: number;
  /** How many pipes there are beside each other, and the radius of one. */
  readonly pipes: 1 | 2 | 3;
  readonly bore: number;
  /** Height of the water in front of it, if that is not a canal. */
  readonly water?: number;
  /** On which sides a wing holds the bank, as seen from the road; on both, unless told otherwise. */
  readonly wings?: readonly (-1 | 1)[];
  /** With a gate of wood that can be let down, as in a dyke. */
  readonly sluice?: boolean;
}

/** So far down into the bed its wall goes. */
const FOOTING = -1.1;
/** On either side the wall goes on into the bank. */
const INTO_BANK = 0.3;
const LEDGE = 0.07;
const WING = { length: 0.75, thick: 0.13, turn: 0.5, end: -0.3 } as const;
const POST = { side: 0.12, height: 0.42 } as const;
const GATE = { height: 2.6, column: 0.24, leaf: 0.95 } as const;

/**
 * A wall of concrete across the canal with the ends of its pipes in it, and wings that hold the
 * banks. The road runs on above it; a post at either end shows by night where it stops. The water
 * lies in front of it, towards -Z.
 */
export function addCulvertMouth(
  world: WorldBuilder,
  {
    span,
    top,
    back,
    pipes,
    bore,
    water = CANAL_LEVEL,
    wings = [-1, 1],
    sluice = false,
    ...origin
  }: CulvertMouth,
): void {
  world.place(origin, (prop) => {
    const width = span + INTO_BANK * 2;
    const behind = { y: FOOTING, z: back / 2 };
    prop.box(PALETTE.stone, width, top - LEDGE - FOOTING, back, behind, 'plaster');
    prop.box(PALETTE.concrete, width + 0.04, LEDGE, back + 0.08, {
      y: top - LEDGE,
      z: back / 2 - 0.02,
    });
    prop.solidBox(width, top - FOOTING, back, behind);
    // What the water leaves on it: slime below, and a green line above that.
    prop.box(PALETTE.bankMud, width, 0.4, 0.02, { y: water - 0.36, z: -0.005 });
    prop.box(PALETTE.moss, width, 0.05, 0.02, { y: water + 0.04, z: -0.004 });

    // As high up as the wall allows, but never quite out of the water.
    const y = Math.min(water + bore * 0.25, top - LEDGE - COLLAR - bore);
    for (let pipe = 0; pipe < pipes; pipe += 1) {
      const x = (pipe - (pipes - 1) / 2) * (bore * 2 + 0.24);
      const hole = new CircleGeometry(bore, 18).rotateY(Math.PI);
      prop.shape(hole, PALETTE.pipeDark, { x, y, z: -0.02 });
      prop.shape(collar(bore), PALETTE.concrete, { x, y });
    }
    for (const side of [-1, 1] as const) {
      if (wings.includes(side)) addWing(prop, side * (span / 2 - 0.12), side, top);
      const post = { x: side * (span / 2 + INTO_BANK - POST.side), z: back / 2 };
      prop.box(PALETTE.wallWhite, POST.side, POST.height, POST.side, { ...post, y: top });
      const band = { ...post, y: top + POST.height - 0.12 };
      prop.box(PALETTE.plasticRed, POST.side + 0.01, 0.12, POST.side + 0.01, band);
      prop.solidBox(POST.side, POST.height, POST.side, { ...post, y: top });
    }
    if (sluice) addGate(prop, span, water + bore + 0.1);
  });
}

const COLLAR = 0.06;

/** The end of a concrete pipe, which stands out a little from the wall. */
function collar(bore: number): BufferGeometry {
  const [inner, outer] = [bore, bore + COLLAR];
  return faceted(
    turned(
      [
        [inner, -0.02],
        [inner, 0.15],
        [outer, 0.15],
        [outer, -0.02],
      ],
      18,
    ).rotateX(-Math.PI / 2),
  );
}

/** A low wall that runs out along the bank and down to it. */
function addWing(prop: PropBuilder, x: number, side: number, top: number): void {
  const { length, thick, turn, end } = WING;
  const height = top - 0.03 - FOOTING;
  const wing = new BoxGeometry(thick, height, length);
  const at = wing.getAttribute('position');
  for (let corner = 0; corner < at.count; corner += 1)
    if (at.getZ(corner) < 0 && at.getY(corner) > 0) at.setY(corner, end - FOOTING - height / 2);
  const yaw = -side * turn;
  const middle = { x: x + side * Math.sin(turn) * (length / 2), z: -Math.cos(turn) * (length / 2) };
  prop.shape(faceted(wing), PALETTE.stone, { ...middle, y: FOOTING + height / 2, yaw });
  prop.solidBox(thick, (top + end) / 2 - FOOTING, length, { ...middle, y: FOOTING, yaw });
}

/** Two posts with a beam on them, and between them the leaf, hung from a screw with a wheel. */
function addGate(prop: PropBuilder, span: number, low: number): void {
  const { height, column, leaf } = GATE;
  // The columns stand just behind the leaf, the beam over both.
  const [half, z] = [span / 2 - column / 2, column / 2];
  for (const side of [-1, 1]) {
    prop.box(PALETTE.stone, column, height, column, { x: side * half, z }, 'plaster');
    prop.solidBox(column, height, column, { x: side * half, z });
  }
  prop.box(PALETTE.stone, span + 0.2, 0.26, 0.56, { y: height, z: 0 }, 'plaster');
  const front = -0.09;
  const planks = 6;
  const wide = span - column * 2 - 0.1;
  for (let plank = 0; plank < planks; plank += 1)
    prop.box(plank % 2 === 0 ? PALETTE.woodDark : PALETTE.bark, wide / planks - 0.015, leaf, 0.06, {
      x: ((plank + 0.5) / planks - 0.5) * wide,
      y: low,
      z: front,
    });
  for (const y of [low + 0.16, low + leaf - 0.22])
    prop.box(PALETTE.gateCharcoal, wide, 0.07, 0.09, { y, z: front });
  const wheel = height + 0.62;
  prop.shape(tube([0, low + leaf - 0.1, front], [0, wheel + 0.06, front], 0.035, 6), PALETTE.steel);
  prop.shape(new TorusGeometry(0.27, 0.028, 6, 18).rotateX(Math.PI / 2), PALETTE.plasticRed, {
    y: wheel,
    z: front,
  });
  for (const [x, along] of [
    [0.26, 0],
    [0, 0.26],
  ] as const)
    prop.shape(
      tube([-x, wheel, front - along], [x, wheel, front + along], 0.02, 5),
      PALETTE.plasticRed,
    );
}
