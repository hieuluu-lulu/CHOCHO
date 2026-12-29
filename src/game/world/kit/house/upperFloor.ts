import { PALETTE } from '../../../../data/palette';
import type { PropBuilder } from '../../WorldBuilder';
import type { CountryHouseFrame } from '../countryHouseFrame';
import { turned } from '../shapes';
import { createSlab } from '../tiles';
import { addBalustrade, addNewel, RAIL_HEIGHT } from './balustrade';
import { addBougainvillea, addWashingLine } from './crowns';
import { addSlab, DECK } from './flatRoof';
import { addHipRoof } from './hipRoof';
import { HOUSE_PAINTS, windowsOf, type HouseModule, type HouseSite } from './site';
import { addPatch, addWindow } from './windows';

/** The upper floor stands over this much of the lower one, and is so high. */
const SHARE = 0.62;
const HEIGHT = 2.6;
const ROOF = { reach: 0.42, pitch: 0.58, lift: 0.1 } as const;
const DOOR = { width: 1.1, height: 2.05 } as const;

/** Everything over the walls of the lower floor. */
export const upperFloorRise = (depth: number): number =>
  DECK + HEIGHT + (depth / 2 + ROOF.reach) * ROOF.pitch + 0.75;

/** Its width, and its middle along X for a house whose upper floor is towards +X. */
function upperOf({ width }: CountryHouseFrame): { readonly wide: number; readonly middle: number } {
  const wide = width * SHARE;
  return { wide, middle: (width - wide) / 2 };
}

/**
 * Tầng lầu: a second floor over the larger part of the house, under a tiled roof of its own; before
 * it a balcony on the pillars of the veranda, and beside it a terrace where the washing hangs.
 */
export const upperFloor: HouseModule = (world, site) => {
  const { frame, look, side, solid } = site;
  const { width, depth, edge, front, wallHeight, top } = frame;
  const { wide, middle } = upperOf(frame);
  const y = wallHeight + DECK;
  const x = side * middle;
  world.place({}, (prop) => {
    addSlab(prop, frame, PALETTE.wallWhite);
    if (solid) {
      // Nobody gets up there; the camera stays off the balcony.
      const rail = { y: wallHeight, z: (front + edge) / 2 };
      prop.solidBox(width, DECK + RAIL_HEIGHT, front - edge, rail);
    }
    const [half, before, behind] = [width / 2 + 0.06, edge - 0.06, depth / 2 + 0.06];
    const [inner, outer] = [side * (middle - wide / 2), -side * half];
    const white = PALETTE.wallWhite;
    addBalustrade(prop, [-half, before], [half, before], y, white);
    for (const [cx, cz] of [
      [-half, before],
      [half, before],
      [outer, behind],
    ] as const)
      addNewel(prop, cx, cz, y, white);
    addBalustrade(prop, [side * half, before], [side * half, front], y, white);
    addBalustrade(prop, [outer, before], [outer, behind], y, white);
    addBalustrade(prop, [outer, behind], [inner, behind], y, white);
    const line = outer + side * 0.55;
    const far = inner - side * 0.35;
    addWashingLine(prop, [line, 0.9], [far, 0.9], y, Math.round(width * 3));
    addBougainvillea(prop, { x: outer + side * 0.7, y: y + RAIL_HEIGHT, z: before }, '#EF7F3A');

    prop.box(look.wall, wide, HEIGHT, depth, { x, y }, 'plaster');
    addHipRoof(
      prop,
      {
        x,
        y: y + HEIGHT - 0.08,
        rise: (depth / 2 + ROOF.reach) * ROOF.pitch,
        halfX: wide / 2 + ROOF.reach,
        halfZ: depth / 2 + ROOF.reach,
        ridge: Math.max(wide / 2 - depth / 2 + 0.35, 0.2),
        lift: ROOF.lift,
      },
      look.roof,
    );
    addRidge(prop, x, y + top - wallHeight - DECK - 0.76, wide, depth);
    // Pilasters and a cornice hold the corners together.
    for (const end of [-1, 1]) {
      const corner = x + end * (wide / 2 - 0.1);
      prop.box(white, 0.22, HEIGHT - 0.1, 0.07, { x: corner, y, z: front - 0.02 }, 'plaster');
    }
    prop.box(white, wide + 0.1, 0.14, depth + 0.1, { x, y: y + HEIGHT - 0.3 }, 'plaster');
    addBalconyDoor(prop, site, x - side * wide * 0.2, y);
    const window = { y: y + 0.78, wall: front, out: -1 } as const;
    addWindow(prop, { x: x + side * wide * 0.23, ...window }, windowsOf(site, 'iron'));
    const back = { y: y + 0.78, wall: depth / 2, out: 1 } as const;
    addWindow(prop, { x, ...back }, windowsOf(site, 'iron'));
  });
  // One more over the gable, for the wind.
  world.place({ yaw: (-side * Math.PI) / 2 }, (prop) => {
    const spot = { x: 0, wall: -width / 2, out: -1, y: y + 0.78 } as const;
    addWindow(prop, spot, windowsOf(site, 'iron'));
  });
};

/** Mortar over the short ridge, and a turned knob on either end of it. */
function addRidge(prop: PropBuilder, x: number, y: number, wide: number, depth: number): void {
  const reach = Math.max(wide / 2 - depth / 2 + 0.35, 0.2);
  const cap = createSlab(reach * 2 + 0.24, 0.16, 0.24).translate(0, -0.03, 0);
  prop.shape(cap, PALETTE.wallWhite, { x, y });
  for (const end of [-1, 1]) {
    const knob = turned(
      [
        [0.12, 0],
        [0.07, 0.1],
        [0.13, 0.24],
        [0.05, 0.38],
        [0, 0.56],
      ],
      8,
    );
    prop.shape(knob, PALETTE.wallWhite, { x: x + end * reach, y: y - 0.02 });
  }
}

/** Two louvred leaves in a moulded frame, the way out onto the balcony. */
function addBalconyDoor(prop: PropBuilder, site: HouseSite, x: number, y: number): void {
  const { shutter, slat } = HOUSE_PAINTS[site.look.paint];
  const { front } = site.frame;
  const { width, height } = DOOR;
  prop.box(
    PALETTE.wallWhite,
    width + 0.24,
    height + 0.14,
    0.06,
    { x, y, z: front - 0.02 },
    'plaster',
  );
  for (const side of [-1, 1]) {
    const leaf = { x: x + (side * width) / 4, z: front - 0.045 };
    prop.box(shutter, width / 2 - 0.02, height, 0.05, { ...leaf, y: y + 0.02 });
    for (let index = 0; index < 7; index += 1)
      addPatch(prop, slat, [width / 2 - 0.14, 0.05], {
        ...leaf,
        y: y + 0.22 + index * 0.25,
        z: front - 0.08,
      });
  }
  // A fanlight over it, which is lit when they are at home.
  prop.box(PALETTE.wallWhite, width + 0.4, 0.08, 0.16, {
    x,
    y: y + height + 0.14,
    z: front - 0.05,
  });
  prop.pane(width * 0.86, 0.34, { x, y: y + height - 0.42, z: front - 0.093 });
}
