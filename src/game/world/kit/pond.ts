import { PlaneGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import type { PropBuilder, WorldBuilder } from '../WorldBuilder';
import { Facets, ringOf } from './facets';
import { createPondFrame, type PondFrame, type PondSide } from './pondFrame';
import { addPondPlants, type ClearSpot } from './pondPlants';
import type { Point } from './shapes';
import { seedAt } from './variation';
import type { WallFootprint } from './walls';

/** Width of the kerb around a pond. Its top, 0.32 m up, is a place to stand. */
export const POND_KERB = 0.3;
/** Height of the kerb, and of the jetty's planks, which are level with it. */
export const KERB_HEIGHT = 0.32;
const COPING = 0.07;
export const WATER_LEVEL = 0.14;
/** Nobody walks on water: it blocks the way up to here, like a wall. */
const WATER_HEIGHT = 2.4;
/**
 * The water starts to block this far inside the kerb, so that someone about 0.3 m wide can walk
 * along the middle of the kerb instead of being pushed off it.
 */
const WATER_MARGIN = 0.17;
/** The jetty: the gap it takes out of the kerb, its planks, and how far it reaches over the water. */
const JETTY = { gap: 1.4, planks: 1.2, reach: 1.8, plankCount: 6, step: 0.3, stepHeight: 0.16 };
const POST = 0.1;

/**
 * Ao làng: a village pond inside a brick kerb, with lotus on the water. The footprint is the outer
 * edge of the kerb. `jetty` adds a cầu ao at the middle of the side that faces that way: a plank
 * deck over the water with a step outside the footprint. The kerb and the deck can be stood on;
 * the water cannot be entered.
 */
export function addLotusPond(
  world: WorldBuilder,
  {
    x,
    z,
    sizeX,
    sizeZ,
    jetty,
    seed,
    clear = [],
  }: WallFootprint & {
    readonly jetty?: PondSide;
    readonly seed?: number;
    /** Where nothing is to grow, in the same coordinates as `x` and `z`. */
    readonly clear?: readonly ClearSpot[];
  },
): void {
  const frame = createPondFrame(sizeX, sizeZ, jetty ?? 'north');
  const { width, depth } = frame;
  const [half, kerb] = [width / 2, POND_KERB];
  const hasJetty = jetty !== undefined;
  if (hasJetty && (width < JETTY.gap + 4 * kerb || depth < JETTY.reach + 4 * kerb)) {
    throw new RangeError(
      `A pond of ${String(sizeX)} by ${String(sizeZ)} m is too small for a jetty`,
    );
  }
  const random = createRandom(seed ?? seedAt(x, z, sizeX, sizeZ));

  world.place({ x, z }, (prop) => {
    const gap = hasJetty ? JETTY.gap / 2 : 0;
    const near = hasJetty
      ? [frame.rect(-half, -gap, 0, kerb), frame.rect(gap, half, 0, kerb)]
      : [frame.rect(-half, half, 0, kerb)];
    const kerbs = [
      ...near,
      frame.rect(-half, half, depth - kerb, depth),
      frame.rect(-half, -half + kerb, kerb, depth - kerb),
      frame.rect(half - kerb, half, kerb, depth - kerb),
    ];
    for (const stretch of kerbs) addKerb(prop, stretch);

    // The water, inside the kerb.
    const [left, right, front, back] = [-half + kerb, half - kerb, kerb, depth - kerb];
    const deckEnd = kerb + JETTY.reach;
    const surface = frame.rect(left, right, front, back);
    const sheet = new PlaneGeometry(surface.sizeX, surface.sizeZ).rotateX(-Math.PI / 2);
    prop.shape(sheet, PALETTE.water, { x: surface.x, y: WATER_LEVEL, z: surface.z });
    const open = frame.rect(left, right, hasJetty ? deckEnd : front, back);
    // Deeper water in the middle, with a shoreline of its own.
    const shore = ringOf(9, 1, 0).map(([deepX, , deepZ]): Point => {
      const reach = 0.24 + random() * 0.1;
      return [deepX * open.sizeX * reach, 0, deepZ * open.sizeZ * reach];
    });
    const deep = new Facets().fan([0, 0, 0], shore, [0, -1, 0]);
    prop.shape(deep.build(), PALETTE.waterDeep, { x: open.x, y: WATER_LEVEL + 0.015, z: open.z });

    const margin = WATER_MARGIN;
    const blocked = hasJetty
      ? [
          frame.rect(left + margin, -gap, front + margin, deckEnd),
          frame.rect(gap, right - margin, front + margin, deckEnd),
          frame.rect(left + margin, right - margin, deckEnd, back - margin),
        ]
      : [frame.rect(left + margin, right - margin, front + margin, back - margin)];
    for (const water of blocked) prop.barrierBox(water.sizeX, WATER_HEIGHT, water.sizeZ, water);

    if (hasJetty) addJetty(prop, frame);
    addPondPlants(prop, random, {
      frame,
      level: WATER_LEVEL,
      water: { left, right, front, back },
      clear: clear.map((spot) => ({ ...spot, x: spot.x - x, z: spot.z - z })),
      ...(hasJetty ? { deck: { halfWidth: gap, end: deckEnd } } : {}),
    });
  });
}

/** A stretch of kerb: brick under a stone coping. */
function addKerb(prop: PropBuilder, { x, z, sizeX, sizeZ }: WallFootprint): void {
  prop.solidBox(sizeX, KERB_HEIGHT, sizeZ, { x, z });
  prop.box(PALETTE.white, sizeX, KERB_HEIGHT - COPING, sizeZ, { x, z }, 'brick');
  const coping = { x, y: KERB_HEIGHT - COPING, z };
  prop.box(PALETTE.stone, sizeX, COPING, sizeZ, coping, 'plaster');
}

/**
 * Cầu ao: planks between two beams, level with the kerb, from the outer edge of the pond out over
 * the water, with four posts along its sides and a step in front. Deck and beams together fill
 * the gap in the kerb.
 */
function addJetty(prop: PropBuilder, frame: PondFrame): void {
  const [gap, planks, end] = [JETTY.gap / 2, JETTY.planks / 2, POND_KERB + JETTY.reach];
  const wooden = (color: string, at: WallFootprint, bottom: number, top: number): void => {
    prop.box(color, at.sizeX, top - bottom, at.sizeZ, { x: at.x, y: bottom, z: at.z }, 'wood');
  };

  const deck = frame.rect(-gap, gap, 0, end);
  prop.solidBox(deck.sizeX, KERB_HEIGHT, deck.sizeZ, deck);
  const plank = end / JETTY.plankCount;
  for (let index = 0; index < JETTY.plankCount; index += 1) {
    const at = frame.rect(-planks, planks, index * plank, (index + 1) * plank);
    wooden(
      index % 2 === 0 ? PALETTE.wood : PALETTE.sunlitCream,
      at,
      KERB_HEIGHT - 0.05,
      KERB_HEIGHT,
    );
  }
  for (const side of [-1, 1]) {
    const [inner, outer] = [side * planks, side * gap];
    const beam = frame.rect(Math.min(inner, outer), Math.max(inner, outer), 0, end);
    wooden(PALETTE.woodDark, beam, KERB_HEIGHT - 0.12, KERB_HEIGHT);
    const middle = (inner + outer) / 2;
    for (const v of [POND_KERB + 0.7, end - POST / 2]) {
      const post = frame.rect(middle - POST / 2, middle + POST / 2, v - POST / 2, v + POST / 2);
      wooden(PALETTE.woodDark, post, 0, KERB_HEIGHT + 0.23);
    }
  }

  const step = frame.rect(-planks, planks, -JETTY.step, 0);
  prop.solidBox(step.sizeX, JETTY.stepHeight, step.sizeZ, step);
  wooden(PALETTE.woodDark, step, 0, JETTY.stepHeight);
}
