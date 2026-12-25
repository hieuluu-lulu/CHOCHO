import { CylinderGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { Facets } from './facets';
import { addBoat } from './riverside';
import { tube, type Point } from './shapes';
import { HEAPS, lump, type VendorGoods } from './streetLife';

/** Lengths of the boats that go about on the river, and half their widths. */
export const MARKET_BOAT = { length: 5.2, beam: 0.78 } as const;
export const SAIL_BOAT = { length: 6.4, beam: 0.88 } as const;

/** The boards that whoever rows stands on, over the waterline and behind the middle. */
export const MARKET_BOAT_STERN = { y: 0.13, z: 1.86 } as const;
export const SAIL_BOAT_STERN = { y: 0.3, z: 2.15 } as const;

/** The roof of matting: its middle along the boat, its length and its radius. */
const ROOF = { z: 0.5, length: 1.5, radius: 0.72, lift: 0.3 } as const;
/** The poles lashed on top of it, between which friends of a passenger sit. */
const POLE = { radius: 0.03, length: 1.86, ties: 0.62, y: 1, aside: 0.3 } as const;
/** Its only thwart is before the roof: under that there is room for a bicycle. */
const THWARTS = [-1.04] as const;
const WEAVE = ['#BC9548', '#A98440', '#C7A357'] as const;

/**
 * Ghe hàng: a boat of the floating market, heaped with what it sells, its bow towards -Z. On the
 * pole at its bow hangs one of everything there is on board, so that it can be read from afar.
 */
export function addMarketBoat(
  world: WorldBuilder,
  { goods, ...origin }: Offset & { readonly goods: VendorGoods },
): void {
  const { length, beam } = MARKET_BOAT;
  addBoat(world, { ...origin, length, beam, thwarts: THWARTS });
  world.place(origin, (prop) => {
    const heap = HEAPS[goods];
    for (const [index, z] of [-1.72, -1.12].entries()) {
      const [color, size] = heap[index % heap.length] ?? [PALETTE.leafGreen, 0.1];
      const wide = index === 0 ? 0.34 : 0.48;
      prop.shape(lump(wide, 0.24, 0.3), color, { y: 0.26, z });
      for (let piece = 0; piece < 11; piece += 1) {
        const angle = piece * 2.4;
        const reach = 0.08 + (piece % 4) * 0.09;
        prop.shape(lump(size), color, {
          x: Math.cos(angle) * reach * wide * 2.6,
          y: 0.52 - reach * 0.55,
          z: z + Math.sin(angle) * reach * 0.8,
        });
      }
    }
    addTastePole(prop, heap, -length * 0.4);
    addMatRoof(prop);
    addEyes(prop, length, beam);
  });
}

/** Cây bẹo: the pole at the bow, with one of everything on it. */
function addTastePole(prop: PropBuilder, heap: (typeof HEAPS)[VendorGoods], bow: number): void {
  prop.shape(tube([0.2, 0.2, bow], [0.32, 3.3, bow - 0.3], 0.035, 5, 0.02), PALETTE.bambooOld);
  heap.forEach(([color, size], index) => {
    const y = 3 - index * 0.42;
    const x = 0.31 - index * 0.016;
    const z = bow - 0.27 + index * 0.04;
    prop.shape(tube([x, y + 0.1, z], [x + 0.12, y - 0.1, z], 0.006, 3), PALETTE.wallWhite);
    prop.shape(lump(size * 1.35), color, { x: x + 0.13, y: y - 0.18, z });
  });
}

/** Mui: hoops of bamboo with matting over them, where they live. */
function addMatRoof(prop: PropBuilder): void {
  const { z, length, radius, lift } = ROOF;
  const mats = 3;
  const half = (inside: boolean, reach: number, long: number): CylinderGeometry => {
    const roof = new CylinderGeometry(reach, reach, long, 12, 1, true, -Math.PI / 2, Math.PI);
    roof.rotateX(-Math.PI / 2).scale(inside ? -1 : 1, 0.98, 1);
    return roof;
  };
  for (let mat = 0; mat < mats; mat += 1) {
    const at = z + ((mat + 0.5) / mats - 0.5) * length;
    // The middle one lies over the edges of the others.
    const reach = radius + (mat === 1 ? 0.025 : 0);
    const long = length / mats + (mat === 1 ? 0.12 : 0);
    prop.shape(half(false, reach, long), WEAVE[mat] ?? PALETTE.strawShade, { y: lift, z: at });
    prop.shape(half(true, reach - 0.02, long), PALETTE.woodDark, { y: lift, z: at });
  }
  for (const end of [-1, 1]) {
    const hoop: Point[] = Array.from({ length: 9 }, (_, index): Point => {
      const angle = (index / 8) * Math.PI;
      return [
        Math.cos(angle) * (radius + 0.02),
        lift + Math.sin(angle) * (radius + 0.02) * 0.98,
        z + (end * length) / 2,
      ];
    });
    for (let index = 0; index < 8; index += 1) {
      const [from, to] = [hoop[index], hoop[index + 1]];
      if (from && to) prop.shape(tube(from, to, 0.032, 5), PALETTE.bambooOld);
    }
  }
  for (const side of [-1, 1]) {
    const [x, y] = [side * POLE.aside, POLE.y];
    const at = (along: number): Point => [x, y, z + along * POLE.length];
    prop.shape(tube(at(-0.5), at(0.5), POLE.radius, 6), PALETTE.bambooOld);
    for (const end of [-1, 1]) {
      const tie = z + end * POLE.ties;
      prop.shape(tube([x, y, tie - 0.03], [x, y, tie + 0.03], 0.044, 6), PALETTE.woodDark);
    }
  }
}

/** Mắt ghe: the eyes painted on the bow, so that the boat sees its way. */
function addEyes(prop: PropBuilder, length: number, beam: number): void {
  for (const side of [-1, 1]) {
    const at = { x: side * beam * 0.62, y: 0.36, z: -length * 0.41 };
    const eye = (radius: number, out: number): CylinderGeometry => {
      const disc = new CylinderGeometry(radius, radius, 0.02, 12);
      disc.rotateZ(Math.PI / 2).rotateY(-side * 0.42);
      disc.translate(side * out, 0, -out * 0.4);
      return disc;
    };
    prop.shape(eye(0.1, 0).scale(1, 0.72, 1.35), '#C8402F', at);
    prop.shape(eye(0.075, 0.012).scale(1, 0.72, 1.35), PALETTE.white, at);
    prop.shape(eye(0.036, 0.024), PALETTE.rubber, at);
  }
}

/** The sail: how high its corners are, and how far fore and aft, seen from the side. */
const SAIL = {
  foot: { y: 1, fore: -1.5, aft: 1.35 },
  head: { y: 4.7, fore: -0.75, aft: 0.95 },
  belly: 0.42,
  battens: 6,
} as const;
const CANVAS = ['#A5522F', '#9A4A2A', '#B05C36'] as const;

/**
 * Thuyền buồm: a boat under one battened sail of brown canvas, which the wind fills to one side.
 * Its nets lie in a heap in front of the mast.
 */
export function addSailBoat(world: WorldBuilder, origin: Offset = {}): void {
  const { length, beam } = SAIL_BOAT;
  addBoat(world, { ...origin, length, beam });
  world.place(origin, (prop) => {
    addEyes(prop, length, beam);
    const mast = -0.5;
    prop.shape(tube([0, 0.05, mast], [0, 5.15, mast + 0.1], 0.07, 7, 0.04), PALETTE.woodDark);
    prop.cylinder(PALETTE.wood, 0.15, 0.12, { y: 0.24, z: mast, sides: 8 });
    const { foot, head, belly, battens } = SAIL;
    const columns = 6;
    /** A corner of the canvas: full of wind in the middle, held fast at mast and battens. */
    const spot = (along: number, up: number): Point => {
      const lerp = (from: number, to: number): number => from + (to - from) * up;
      const [fore, aft] = [lerp(foot.fore, head.fore), lerp(foot.aft, head.aft)];
      const full = Math.sin(Math.PI * along) * (1 - up * 0.45) * belly;
      const slack = Math.abs(Math.sin(up * battens * Math.PI)) * 0.07 * Math.sin(Math.PI * along);
      return [
        0.09 + full + slack,
        lerp(foot.y, head.y) + along * 0.16 * (1 - up),
        fore + (aft - fore) * along,
      ];
    };
    const rows = battens * 2;
    for (let row = 0; row < rows; row += 1) {
      for (const [inside, tone] of [
        [-4, CANVAS[Math.floor(row / 2) % CANVAS.length] ?? CANVAS[0]],
        [5, '#7E3C22'],
      ] as const) {
        const cloth = new Facets();
        const edge = (up: number): Point[] =>
          Array.from({ length: columns + 1 }, (_, index) => spot(index / columns, up));
        cloth.band(edge(row / rows), edge((row + 1) / rows), [inside, 2.8, 0], false);
        prop.shape(cloth.build(), tone);
      }
    }
    for (let batten = 0; batten <= battens; batten += 1)
      for (let index = 0; index < columns; index += 1)
        prop.shape(
          tube(
            spot(index / columns, batten / battens),
            spot((index + 1) / columns, batten / battens),
            batten === 0 || batten === battens ? 0.045 : 0.026,
            4,
          ),
          PALETTE.bambooOld,
        );
    // The sheet, from the foot of the sail to the hand at the stern.
    const [, y, z] = spot(1, 0);
    prop.shape(tube([0.1, y, z], [0.28, 0.78, 1.9], 0.012, 3), PALETTE.sunlitCream);
    // The steering oar over the stern, and the nets.
    prop.shape(tube([0.26, 0.86, 1.95], [0.5, -0.35, 3.5], 0.035, 5), PALETTE.bambooOld);
    prop.box(PALETTE.wood, 0.05, 0.5, 0.26, { x: 0.5, y: -0.45, z: 3.45, yaw: 0.2 });
    prop.shape(lump(0.5, 0.2, 0.42), '#7FA08C', { y: 0.24, z: -1.75 });
    for (let float = 0; float < 7; float += 1)
      prop.shape(lump(0.055), PALETTE.sunlitCream, {
        x: Math.cos(float * 2.1) * 0.34,
        y: 0.36 + (float % 3) * 0.03,
        z: -1.75 + Math.sin(float * 2.1) * 0.3,
      });
  });
}
