import { BoxGeometry, ExtrudeGeometry, Shape, TorusGeometry, type BufferGeometry } from 'three';
import { PALETTE } from '../../../../data/palette';
import { applyBoxUv, applyRidgeUv } from '../../surfaces';
import type { PropBuilder } from '../../WorldBuilder';
import {
  COUNTRY_HOUSE_VERANDA,
  EAVE_UNDERSIDE,
  OVERHANG,
  ROOF_PITCH,
  ROOF_THICKNESS,
  type CountryHouseFrame,
} from '../countryHouseFrame';
import { turned } from '../shapes';
import { addTileEnds, age, createSlab } from '../tiles';
import { bayOf } from './bay';
import { HOUSE_PAINTS, windowsOf, type HouseModule, type HouseSite } from './site';
import { addPillar } from './veranda';
import { addWindow } from './windows';

/** Top of the walls of the bay; its roof is steeper than that of the house. */
const EAVES = 2.52;
const PITCH = 0.62;
const PLATE = 0.16;
/** An arch in it ends under the tiles that come down from the house behind it. */
const ARCH = 2.47;
const BOARD = { height: 0.21, thick: 0.05 } as const;
const VENT = 0.2;

/** Height of the ridge of the bay over the ground, at the underside of its tiles. */
const ridgeOf = (frame: CountryHouseFrame): number => EAVES + (PITCH * bayOf(frame).width) / 2;

/**
 * Gian chìa: one bay of the house steps forward to the edge of the veranda, under a gable that
 * looks at the yard. Where one can go into the house it is a porch with an arch instead, and the
 * window behind it stays free.
 */
export const frontBay: HouseModule = (world, site) => {
  const { frame, side, solid, open, look } = site;
  const { width, middle } = bayOf(frame);
  const { front, edge } = frame;
  const x = side * middle;
  const ridge = ridgeOf(frame);
  world.place({ x }, (prop) => {
    const z = (front + edge) / 2;
    if (open) {
      const reach = width / 2 - 0.13;
      for (const end of [-1, 1]) addPillar(prop, site, end * reach, EAVE_UNDERSIDE + 0.06);
      if (solid) {
        const over = { y: EAVE_UNDERSIDE, z };
        prop.solidBox(width, ridge + 0.3 - EAVE_UNDERSIDE, COUNTRY_HOUSE_VERANDA, over);
      }
    } else {
      if (solid) prop.solidBox(width, ridge + 0.3, COUNTRY_HOUSE_VERANDA, { z });
      const { band } = HOUSE_PAINTS[look.paint];
      prop.box(look.wall, width, EAVES, COUNTRY_HOUSE_VERANDA, { z }, 'plaster');
      prop.box(band, width + 0.05, 0.56, COUNTRY_HOUSE_VERANDA + 0.05, { z: z - 0.002 }, 'plaster');
      addWindow(prop, { x: 0, wall: edge, out: -1 }, windowsOf(site, 'iron'));
      prop.shape(createCheek(frame), look.wall, { x: (-side * width) / 2 }, 'plaster');
    }
    const plate = createGable(width, open);
    prop.shape(plate, look.wall, { z: edge }, 'plaster');
    addVent(prop, ridge - (open ? 0.34 : 0.42), edge);
    addBargeBoards(prop, site, ridge);
  });
  addBayRoof(world, site, x);
};

/** The wall under the gable, from its eaves up; over an open porch it bends up like an arch. */
function createGable(width: number, arch: boolean): BufferGeometry {
  const half = width / 2;
  const peak = EAVES + PITCH * half;
  const outline = new Shape().moveTo(-half, EAVES).lineTo(0, peak).lineTo(half, EAVES);
  if (arch) {
    const reach = half - 0.27;
    outline.lineTo(half, EAVE_UNDERSIDE + 0.02).lineTo(reach, EAVE_UNDERSIDE + 0.02);
    outline.quadraticCurveTo(reach * 0.7, ARCH, 0, ARCH);
    outline.quadraticCurveTo(-reach * 0.7, ARCH, -reach, EAVE_UNDERSIDE + 0.02);
    outline.lineTo(-half, EAVE_UNDERSIDE + 0.02);
  }
  outline.closePath();
  const plate = new ExtrudeGeometry(outline, {
    depth: PLATE,
    bevelEnabled: false,
    curveSegments: 6,
  });
  applyBoxUv(plate, 'plaster');
  return plate;
}

/** The wall of the bay beside the veranda, from its eaves up to the tiles of the house. */
function createCheek({ front, edge, wallHeight, under }: CountryHouseFrame): BufferGeometry {
  const foot = edge + PLATE;
  const outline = new Shape().moveTo(front, EAVES).lineTo(front, wallHeight);
  outline.lineTo(foot, under(foot)).lineTo(foot, EAVES).closePath();
  // Drawn along X; turned like this it stands along Z.
  const cheek = new ExtrudeGeometry(outline, { depth: 0.02, bevelEnabled: false });
  cheek.translate(0, 0, -0.01).rotateY(-Math.PI / 2);
  applyBoxUv(cheek, 'plaster');
  return cheek;
}

/** A round vent with a cross in it. */
function addVent(prop: PropBuilder, y: number, wall: number): void {
  const disc = turned(
    [
      [0, 0.012],
      [VENT, 0.012],
      [VENT, 0],
    ],
    16,
  ).rotateX(-Math.PI / 2);
  prop.shape(disc, PALETTE.soil, { y, z: wall });
  prop.shape(new TorusGeometry(VENT, 0.035, 4, 16), PALETTE.wallWhite, { y, z: wall - 0.012 });
  for (const [wide, high] of [
    [VENT * 2, 0.035],
    [0.035, VENT * 2],
  ] as const)
    prop.box(PALETTE.wallWhite, wide, high, 0.03, { y: y - high / 2, z: wall - 0.015 });
}

/** Diềm mái: white boards up both sides of the gable, with a turned knob where they meet. */
function addBargeBoards(prop: PropBuilder, { frame, side: outer }: HouseSite, ridge: number): void {
  const slope = Math.atan(PITCH);
  const z = frame.edge - OVERHANG.front - BOARD.thick / 2 - 0.005;
  for (const side of [-1, 1]) {
    const reach = side === outer ? reachOf(frame, true) : bayOf(frame).width / 2 + 0.03;
    const long = reach / Math.cos(slope) + 0.06;
    const board = new BoxGeometry(long, BOARD.height, BOARD.thick)
      .rotateZ(-side * slope)
      .translate((side * reach) / 2, ridge - (PITCH * reach) / 2 + 0.08, z);
    prop.shape(board, PALETTE.wallWhite);
  }
  const knob = turned(
    [
      [0.05, 0],
      [0.085, 0.09],
      [0.05, 0.2],
      [0.03, 0.26],
      [0.055, 0.33],
      [0, 0.42],
    ],
    8,
  );
  prop.shape(knob, PALETTE.wallWhite, { y: ridge + 0.1, z });
}

/** How far its slopes come down: on the inner side only as far as the tiles of the house. */
const reachOf = (frame: CountryHouseFrame, outside: boolean): number =>
  bayOf(frame).width / 2 + (outside ? OVERHANG.side : -0.09);

/**
 * A slope that lies along Z from its ridge towards `side`, cut off at the end towards -X: `less` is
 * missing there at the eaves, where the roof of the house covers it.
 */
function slanted(slab: BoxGeometry, side: number, less: number): BoxGeometry {
  const { width: long, depth: run } = slab.parameters;
  const spots = slab.getAttribute('position');
  for (let index = 0; index < spots.count; index += 1) {
    const down = (side * spots.getZ(index)) / run + 0.5;
    const back = 0.5 - spots.getX(index) / long;
    spots.setX(index, spots.getX(index) + less * down * back);
  }
  return slab;
}

/** Two slopes from a ridge that runs from the front of the bay back into the roof of the house. */
function addBayRoof(
  world: Parameters<HouseModule>[0],
  { frame, look, side: outer }: HouseSite,
  x: number,
): void {
  const ridge = ridgeOf(frame);
  const before = frame.edge - OVERHANG.front;
  // As far back as the tiles of the house lie lower than its own.
  const meets = (frame.peak - ridge) / ROOF_PITCH;
  const behind = -Math.max(meets - 0.3, 0.05);
  const length = behind - before;
  const slope = Math.atan(PITCH);
  const [cos, sin] = [Math.cos(slope), Math.sin(slope)];
  // Turned like this, its X runs towards the yard and its Z along the house.
  world.place({ x, z: (before + behind) / 2, yaw: Math.PI / 2 }, (prop) => {
    for (const side of [-1, 1]) {
      const run = reachOf(frame, side === outer);
      const slab = slanted(
        createSlab(length, ROOF_THICKNESS, run / cos),
        side,
        behind - frame.front,
      )
        .rotateX(side * slope)
        .translate(
          0,
          ridge - (PITCH * run) / 2 + (cos * ROOF_THICKNESS) / 2,
          side * (run / 2 + (sin * ROOF_THICKNESS) / 2),
        );
      applyRidgeUv(slab, 'x');
      prop.shape(age(slab, length * 1.6, run), look.roof, {}, 'roof');
      if (side !== outer) continue;
      const eave = ridge - PITCH * run + 0.05;
      const inner = length / 2 - (behind - frame.front) - 0.1;
      addTileEnds(prop, [-inner, eave, side * run], [length / 2 - 0.1, eave, side * run]);
    }
    const cap = createSlab(length, 0.16, 0.26).translate(0, ridge + 0.12, 0);
    prop.shape(cap, PALETTE.wallWhite);
  });
}
