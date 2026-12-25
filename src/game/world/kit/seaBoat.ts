import { CylinderGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { Facets } from './facets';
import { lump } from './streetLife';
import { tube, type Point } from './shapes';

/** Length of a boat that goes out to sea, and half its width. */
export const SEA_BOAT = { length: 9.4, beam: 1.55 } as const;
const STATIONS = 12;
const DECK = 0.78;

/** One cross-section, from the bow, 0, to the stern, 1: heights and half-widths of its planks. */
function sectionAt(along: number): readonly (readonly [half: number, y: number])[] {
  // Sharp at the bow, full from a third of the way on, and cut off square at the stern.
  const full = Math.min(Math.sin(Math.min(along * 1.9, 1) * (Math.PI / 2)) ** 0.75, 1);
  const half = SEA_BOAT.beam * (0.05 + 0.95 * full) * (1 - Math.max(along - 0.7, 0) * 0.55);
  const sheer = 1.12 + (1 - along) ** 3 * 1.25 + Math.max(along - 0.6, 0) * 0.55;
  return [
    [half, sheer],
    [half * 0.95, sheer - 0.24],
    [half * 0.82, 0.3 + (sheer - 1.12) * 0.42],
    [half * 0.6, -0.12],
    [0, -0.5],
  ];
}

export interface SeaBoatOptions extends Offset {
  /** Colour of its planks, and of the house on its deck. */
  readonly hull: string;
  readonly house: string;
}

/**
 * Tàu cá: a wooden fishing boat of the coast, its bow towards -Z, high and painted, with eyes that
 * see the way, a house over the engine, lamps to draw the squid and a flag on the mast. The origin
 * is at the waterline. Nobody gets to it: it has no collision.
 */
export function addSeaBoat(world: WorldBuilder, { hull, house, ...origin }: SeaBoatOptions): void {
  world.place(origin, (prop) => {
    const { length } = SEA_BOAT;
    const at = (index: number): number => (index / STATIONS - 0.5) * length;
    const row = (plank: number, side: number): Point[] =>
      Array.from({ length: STATIONS + 1 }, (_, index): Point => {
        const [half, y] = sectionAt(index / STATIONS)[plank] ?? [0, 0];
        // The stem rakes forward: the higher up, the farther out.
        const rake = index === 0 ? -(y + 0.5) * 0.34 : 0;
        return [side * half, y, at(index) + rake];
      });
    const planks = [PALETTE.wallWhite, hull, hull, '#9E3A2C'];
    for (const side of [-1, 1]) {
      planks.forEach((color, plank) => {
        const strip = new Facets().band(
          row(plank, side),
          row(plank + 1, side),
          [0, 0.3, 0.5],
          false,
        );
        prop.shape(strip.build(), color);
      });
      // The inside of the bulwark, over the deck.
      const inside = new Facets().band(row(0, side), row(1, side), [side * 6, 1, 0], false);
      prop.shape(inside.build(), PALETTE.accentTurquoise);
      for (let index = 0; index < STATIONS; index += 1) {
        const [from, to] = [row(0, side)[index], row(0, side)[index + 1]];
        if (from && to) prop.shape(tube(from, to, 0.05, 5), PALETTE.paperRed);
      }
      addEye(prop, side);
      // Old tyres along the side.
      for (const share of [0.45, 0.62, 0.79]) {
        const [half, y] = sectionAt(share)[1] ?? [0, 0];
        const tyre = new CylinderGeometry(0.24, 0.24, 0.12, 10).rotateZ(Math.PI / 2);
        prop.shape(tyre, PALETTE.rubber, {
          x: side * (half + 0.03),
          y: y - 0.18,
          z: (share - 0.5) * length,
        });
      }
    }
    const stern = sectionAt(1);
    const transom = [
      ...stern.map(([half, y]): Point => [half, y, length / 2]),
      ...[...stern].reverse().map(([half, y]): Point => [-half, y, length / 2]),
    ];
    prop.shape(new Facets().fan([0, 0.4, length / 2], transom, [0, 0.4, 0]).build(), hull);
    const deck = Array.from({ length: STATIONS + 1 }, (_, index) => {
      const half = (sectionAt(index / STATIONS)[1]?.[0] ?? 0) * 0.98;
      const y = DECK + (1 - index / STATIONS) ** 3 * 0.75;
      return [-1, 1].map((side): Point => [side * half, y, at(index)]);
    });
    const boards = new Facets();
    deck.forEach((edge, index) => {
      const next = deck[index + 1];
      if (next) boards.band(edge, next, [0, -4, 0], false);
    });
    prop.shape(boards.build(), PALETTE.sunlitCream);
    addHouse(prop, house);
    addGear(prop);
  });
}

function addEye(prop: PropBuilder, side: number): void {
  const [half, y] = sectionAt(0.12)[1] ?? [0, 0];
  const at = { x: side * (half + 0.02), y: y - 0.16, z: -0.38 * SEA_BOAT.length };
  const disc = (radius: number, out: number): CylinderGeometry => {
    const eye = new CylinderGeometry(radius, radius, 0.03, 14);
    eye.rotateZ(Math.PI / 2).rotateY(-side * 0.5);
    eye.translate(side * out, 0, -out * 0.5);
    return eye;
  };
  prop.shape(disc(0.24, 0).scale(1, 0.72, 1.4), PALETTE.paperRed, at);
  prop.shape(disc(0.19, 0.014).scale(1, 0.72, 1.4), PALETTE.white, at);
  prop.shape(disc(0.09, 0.028), PALETTE.rubber, at);
}

/** The house over the engine, with windows all round and room to sleep behind. */
function addHouse(prop: PropBuilder, color: string): void {
  const z = 1.7;
  prop.box(color, 1.9, 1.5, 2.3, { y: DECK, z }, 'wood');
  prop.box(PALETTE.paperRed, 2.3, 0.1, 2.9, { y: DECK + 1.5, z: z - 0.1 });
  prop.box(PALETTE.wallWhite, 2.14, 0.06, 2.7, { y: DECK + 1.6, z: z - 0.1 });
  for (const x of [-0.6, 0, 0.6])
    prop.box('#2B4453', 0.46, 0.44, 0.03, { x, y: DECK + 0.84, z: z - 1.16 });
  for (const side of [-1, 1])
    for (const dz of [-0.6, 0.35])
      prop.box('#2B4453', 0.03, 0.42, 0.6, { x: side * 0.96, y: DECK + 0.84, z: z + dz });
  prop.shape(tube([0.7, DECK + 1.6, z + 0.9], [0.7, DECK + 2.3, z + 0.9], 0.07, 7), PALETTE.steel);
}

/** Masts and stays, the lamps between them, nets in a heap and floats. */
function addGear(prop: PropBuilder): void {
  const [fore, aft]: readonly [Point, Point] = [
    [0, 4.4, -1.4],
    [0, 4, 2.9],
  ];
  for (const [x, y, z] of [fore, aft])
    prop.shape(tube([x, DECK, z], [x, y, z], 0.07, 6, 0.045), PALETTE.woodDark);
  prop.shape(tube([0, 2.5, -4.9], fore, 0.012, 3), PALETTE.rubber);
  prop.shape(tube(fore, aft, 0.012, 3), PALETTE.rubber);
  prop.shape(tube([0, DECK + 1, -1.4], [0, 3.1, -3.9], 0.05, 5), PALETTE.woodDark);
  for (let lamp = 1; lamp < 7; lamp += 1) {
    const share = lamp / 7;
    const y = fore[1] + (aft[1] - fore[1]) * share - 0.14;
    prop.shape(lump(0.09, 0.12, 0.09), '#FFF1C2', { y, z: fore[2] + (aft[2] - fore[2]) * share });
  }
  // The flag at the mast.
  prop.box(PALETTE.paperRed, 0.03, 0.56, 0.84, { y: 3.75, z: -0.94 });
  prop.shape(new CylinderGeometry(0.1, 0.1, 0.05, 5).rotateZ(Math.PI / 2), PALETTE.gold, {
    y: 4.03,
    z: -0.94,
  });
  prop.shape(lump(0.75, 0.34, 0.6), '#3F8F86', { y: DECK + 0.4, z: -2.5 });
  prop.shape(lump(0.5, 0.3, 0.45), '#5AA79A', { x: 0.5, y: DECK + 0.34, z: -1.9 });
  for (let float = 0; float < 9; float += 1)
    prop.shape(lump(0.11), float % 2 === 0 ? PALETTE.warningOrange : PALETTE.wallWhite, {
      x: Math.cos(float * 2.4) * 0.6,
      y: DECK + 0.62 + (float % 3) * 0.05,
      z: -2.4 + Math.sin(float * 2.4) * 0.5,
    });
}
