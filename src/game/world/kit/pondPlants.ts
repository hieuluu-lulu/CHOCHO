import { CircleGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { PropBuilder } from '../WorldBuilder';
import { Facets, ringOf } from './facets';
import type { PondFrame } from './pondFrame';
import { tube, type Point } from './shapes';

/** A round spot of open water. */
export interface ClearSpot {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}

/** Where the plants of a pond may grow. */
export interface PondWater {
  readonly frame: PondFrame;
  /** Height of the water's surface. */
  readonly level: number;
  /** The water inside the kerb, in the frame's `u` and `v`. */
  readonly water: {
    readonly left: number;
    readonly right: number;
    readonly front: number;
    readonly back: number;
  };
  /** A jetty over the water: half its width, and how far it reaches in. */
  readonly deck?: { readonly halfWidth: number; readonly end: number };
  /** Spots to be left open, seen from the middle of the pond. */
  readonly clear: readonly ClearSpot[];
}

/** Lotus keeps this far from the kerb and from a jetty… */
const SHORE = 0.7;
/** …and one plant this far from the next. */
const SPACING = 0.95;
const LEAF_SIDES = 7;
/** Leaves lie on the water, over whatever swims just under it. */
const FLOATING = 0.055;
const BELOW: Point = [0, -1, 0];
const clamp = (value: number, low: number, high: number): number =>
  Math.min(Math.max(value, low), high);

/**
 * Lotus leaves, flowers and buds scattered over a pond, and duckweed along its kerb. How much
 * grows follows the size of the water; where it grows follows `random`.
 */
export function addPondPlants(prop: PropBuilder, random: () => number, pond: PondWater): void {
  const { frame, level, water, deck, clear } = pond;
  const [across, inwards] = [water.right - water.left, water.back - water.front];
  const area = across * inwards;
  const taken: (readonly [u: number, v: number])[] = [];
  /** A free spot on the open water, if one turns up. */
  const pick = (): readonly [x: number, z: number] | undefined => {
    if (across <= SHORE * 2 || inwards <= SHORE * 2) return undefined;
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const u = water.left + SHORE + random() * (across - SHORE * 2);
      const v = water.front + SHORE + random() * (inwards - SHORE * 2);
      if (deck && Math.abs(u) < deck.halfWidth + SHORE && v < deck.end + SHORE) continue;
      if (taken.some(([otherU, otherV]) => Math.hypot(u - otherU, v - otherV) < SPACING)) continue;
      const [x, z] = frame.spot(u, v);
      if (clear.some((spot) => Math.hypot(x - spot.x, z - spot.z) < spot.radius)) continue;
      taken.push([u, v]);
      return [x, z];
    }
    return undefined;
  };

  const leaves = clamp(Math.round(area * 0.23), 4, 26);
  for (let leaf = 0; leaf < leaves; leaf += 1) {
    const at = pick();
    if (at) addLeaf(prop, random, at, level, leaf % 3 === 2);
  }
  const flowers = clamp(Math.round(area * 0.08), 2, 11);
  for (let flower = 0; flower < flowers + Math.ceil(flowers / 2); flower += 1) {
    const at = pick();
    if (at) addFlower(prop, at, level, 0.25 + random() * 0.3, flower < flowers, random() * 6);
  }

  // Duckweed gathers along the kerb, away from the jetty.
  const patches = clamp(Math.round((across + inwards) * 0.24), 2, 5);
  for (let patch = 0; patch < patches; patch += 1) {
    const [long, short] = [0.35 + random() * 0.25, 0.14 + random() * 0.1];
    const along = (from: number, to: number): number =>
      from + long + random() * Math.max(to - from - long * 2, 0);
    const side = patch % 3;
    const u = along(water.left, water.right);
    const v = along(deck ? deck.end : water.front, water.back);
    const at =
      side === 0
        ? frame.rect(u - long, u + long, water.back - short * 2, water.back)
        : side === 1
          ? frame.rect(water.left, water.left + short * 2, v - long, v + long)
          : frame.rect(water.right - short * 2, water.right, v - long, v + long);
    const weed = new CircleGeometry(1, 5).rotateX(-Math.PI / 2);
    weed.scale(at.sizeX / 2, 1, at.sizeZ / 2);
    prop.shape(weed, PALETTE.duckweed, { x: at.x, y: level + 0.015, z: at.z });
  }
}

/** A round leaf: floating on the water or, every so often, cupped on a stem above it. */
function addLeaf(
  prop: PropBuilder,
  random: () => number,
  [x, z]: readonly [number, number],
  level: number,
  dark: boolean,
): void {
  const radius = 0.34 + random() * 0.26;
  const raised = random() < 0.4;
  const y = raised ? level + 0.2 + random() * 0.4 : level + FLOATING;
  const rim = ringOf(LEAF_SIDES, radius, 0, random() * 6);
  const leaf = new Facets().fan([0, raised ? -0.07 : 0, 0], rim, BELOW);
  prop.shape(leaf.build(), dark ? PALETTE.palmLeaf : PALETTE.lotusLeaf, { x, y, z });
  if (raised) prop.shape(tube([x, level, z], [x, y - 0.07, z], 0.018, 3), PALETTE.lotusLeaf);
}

/** A lotus on its stem: an open bloom with a whorl of petals, or a closed bud. */
function addFlower(
  prop: PropBuilder,
  [x, z]: readonly [number, number],
  level: number,
  stem: number,
  open: boolean,
  turn: number,
): void {
  const [radius, waist, height] = open ? [0.11, 0.14, 0.3] : [0.05, 0.1, 0.22];
  const sides = open ? 5 : 4;
  const rim = ringOf(sides, radius, waist, turn);
  const heart: Point = [0, waist, 0];
  const flower = new Facets().fan([0, 0, 0], rim, heart).fan([0, height, 0], rim, heart);
  if (open) {
    rim.forEach((from, index) => {
      const to = rim[(index + 1) % sides];
      const angle = turn + ((index + 0.5) / sides) * Math.PI * 2;
      const tip: Point = [Math.cos(angle) * 0.26, waist + 0.07, Math.sin(angle) * 0.26];
      // A petal shows from above and from below.
      if (to) flower.triangle(from, to, tip, BELOW).triangle(from, to, tip, [0, 2, 0]);
    });
  }
  const y = level + stem;
  prop.shape(flower.build(), PALETTE.lotusPink, { x, y, z });
  prop.shape(tube([x, level, z], [x, y + 0.02, z], 0.015, 3), PALETTE.lotusLeaf);
}
