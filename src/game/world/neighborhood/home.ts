import { BED_SIZE } from '../../../data/garden';
import type { BackyardPlace, HomePlaces, NameBoardPlace } from '../../pastimes/HomePlaces';
import type { Bounds } from '../../physics/CollisionWorld';
import { BAMBOO_BED, BED_HEIGHT } from '../kit/bambooBed';
import { COUNTRY_GATE_PILLAR } from '../kit/countryGate';
import { VERANDA_FLOOR } from '../kit/countryHouseFrame';
import { SIDEBOARD } from '../kit/homeFurniture';
import { SETTEE } from '../kit/settee';
import { H_FRONT, HOUSE_H } from './buildVillageYard';
import { COMPOUND_C, HOME_COMPOUND } from './compoundPlan';
import { onMap, type CompoundOptions } from './compounds';
import { FRIEND_COMPOUNDS } from './friendsLane';
import { HOME } from './homePlan';
import { HEDGE } from './layout';

/** A spot in a compound's own coordinates, on the map. */
type At = (x: number, z: number) => { readonly x: number; readonly z: number };
const within =
  (compound: CompoundOptions): At =>
  (x, z) => {
    const { minX, minZ } = onMap(compound, x, z, x, z);
    return { x: minX, z: minZ };
  };

/** Somebody's place in the house: where they stand, on which floor, and which way they look. */
export interface HouseSpot {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly facing: number;
}

/** Where the mother of the house stands: behind her tea table, looking at whoever comes in. */
export function motherIn(compound: CompoundOptions): HouseSpot {
  const { x, z } = HOME.mother;
  return { ...within(compound)(x, z), y: VERANDA_FLOOR, facing: compound.yaw - 0.95 };
}

/**
 * Where the father of the house comes in from the door, goes past the low table, and sits down on
 * the settee until it is time for bed.
 */
export function fatherIn(compound: CompoundOptions) {
  const at = within(compound);
  const { x, z, way } = HOME.father;
  return {
    way: way.map((spot) => at(spot.x, spot.z)),
    seat: {
      ...at(x, z),
      y: VERANDA_FLOOR,
      facing: compound.yaw + Math.PI / 2,
      solid: false,
      seat: { height: SETTEE.seat + 0.05, behind: HOME.settee.x - 0.06 - x },
    },
  } as const;
}

/** The player's own, in the house by the gate. */
export const MOTHER = motherIn(HOME_COMPOUND);
export const FATHER = fatherIn(HOME_COMPOUND);

const BOARDS = { y: 1.93, under: HEDGE / 2 - 0.1, out: -0.6 } as const;
/** Under the lintel of a gate, for whoever comes along the lane. */
function atGate(compound: CompoundOptions): NameBoardPlace {
  const { offset } = compound.gate;
  return {
    ...within(compound)(offset, BOARDS.under),
    y: BOARDS.y,
    yaw: compound.yaw + Math.PI,
  };
}
/** Na's house stands by the village yard without a gate: hers hangs from the beam of the veranda. */
const AT_VERANDA: NameBoardPlace = { x: HOUSE_H.x, y: 1.87, z: H_FRONT - 0.16, yaw: 0 };

/** The yard behind the house of a compound. */
function backyardOf(compound: CompoundOptions): BackyardPlace {
  const at = within(compound);
  const { back } = HOME;
  const spot = ({ x, z }: { readonly x: number; readonly z: number }) => at(x, z);
  /** Whoever stands at `from` looks at `to`. */
  const stand = (
    from: { readonly x: number; readonly z: number },
    to: { readonly x: number; readonly z: number },
  ) => {
    const [here, there] = [spot(from), spot(to)];
    return { ...here, yaw: Math.atan2(here.x - there.x, here.z - there.z) };
  };
  const area = ({ minX, minZ, maxX, maxZ }: Bounds) => onMap(compound, minX, minZ, maxX, maxZ);
  const { sty, coop, pond, hut, mud } = back;
  // Compounds are turned by quarter turns: along the lane or across it.
  const across = Math.abs(Math.sin(compound.yaw)) > 0.5;
  const deep = (z: number) => ({ x: 0, z });
  return {
    bounds: area(back.bounds),
    door: stand(back.door, deep(30)),
    gate: stand(back.gate, deep(0)),
    sty: {
      floor: area(sty.floor),
      gap: spot(sty.gap),
      trough: stand(sty.trough, sty.stand),
      stand: stand(sty.stand, sty.trough),
      beds: sty.beds.map(spot),
    },
    mud: { ...spot(mud), radius: mud.radius },
    coop: {
      hatch: spot(coop.hatch),
      nest: { ...spot(coop.nest), y: coop.nest.y },
      stand: stand(coop.stand, coop.nest),
    },
    pan: spot(back.pan),
    strew: stand(back.strew, back.pan),
    pond: {
      ...spot(pond),
      halfX: across ? pond.halfZ : pond.halfX,
      halfZ: across ? pond.halfX : pond.halfZ,
      level: pond.level,
      bank: spot(pond.bank),
      stand: stand(pond.stand, pond),
    },
    hut: {
      hatch: spot(hut.hatch),
      nest: { ...spot(hut.nest), y: hut.nest.y },
      stand: stand(hut.stand, hut.nest),
    },
    bran: stand(back.bran, back.jar),
    pole: stand(back.pole, { x: back.pole.x, z: 15 }),
    solid: back.solid.map(area),
  };
}

/** Everything of a home that is laid out like the player's, in whichever compound it is. */
export function homePlacesOf(
  compound: CompoundOptions,
  neighbours: HomePlaces['neighbours'] = [],
): HomePlaces {
  const { yaw, gate } = compound;
  const at = within(compound);
  const { bed, beside, reach, shelf, room, walls, hats, sideboard, furnish, beds, puppy } = HOME;
  /** Whatever stands against a wall looks into the room: right and left for whoever comes in. */
  const [rightWall, leftWall] = [yaw - Math.PI / 2, yaw + Math.PI / 2];
  const pillar = gate.offset + (gate.width + COUNTRY_GATE_PILLAR) / 2;
  const part = (minX: number, minZ: number, maxX: number, maxZ: number) =>
    onMap(compound, minX, minZ, maxX, maxZ);
  return {
    yard: at(0, 3.6),
    // One board hangs under the lintel of the gate and looks at the lane, and one from its pillar,
    // out over the verge, for whoever comes along.
    nameBoards: [
      atGate(compound),
      { ...at(pillar, BOARDS.out), y: BOARDS.y, yaw: leftWall, arm: HEDGE / 2 - BOARDS.out },
    ],
    neighbours,
    room: part(room.minX, room.minZ, room.maxX, room.maxZ),
    rooms: [
      part(room.minX, room.minZ, room.maxX, walls.cross),
      part(room.minX, walls.cross, walls.between, room.maxZ),
      part(walls.between, walls.cross, room.maxX, walls.bedrooms),
      part(walls.between, walls.bedrooms, room.maxX, room.maxZ),
    ],
    floor: VERANDA_FLOOR,
    bed: {
      ...at(bed.x + bed.hips, bed.z),
      // The head lies at the wall, on the pillow.
      yaw: leftWall,
      floor: VERANDA_FLOOR,
      height: BED_HEIGHT,
      out: { ...at(beside.x, beside.z), yaw },
    },
    wardrobe: at(reach.x, reach.z),
    shelf: { ...at(shelf.x, shelf.z), y: VERANDA_FLOOR, yaw: leftWall },
    // It hangs against the wall, whose board looks into the room.
    hat: { ...at(hats.x, hats.z[0]), y: VERANDA_FLOOR + hats.y, yaw: leftWall },
    furnishings: {
      wall: {
        ...at(furnish.wall.x, furnish.wall.z),
        y: VERANDA_FLOOR + furnish.wall.y,
        yaw: rightWall,
        stand: at(furnish.wall.stand.x, furnish.wall.stand.z),
      },
      sideboard: {
        ...at(sideboard.x, sideboard.z),
        y: VERANDA_FLOOR + SIDEBOARD.height,
        yaw: rightWall,
        stand: at(furnish.sideboard.stand.x, furnish.sideboard.stand.z),
      },
      bed: {
        ...at(bed.x, bed.z),
        y: VERANDA_FLOOR + BAMBOO_BED.height,
        yaw,
        stand: at(furnish.bed.stand.x, furnish.bed.stand.z),
      },
      floor: {
        ...at(furnish.floor.x, furnish.floor.z),
        y: VERANDA_FLOOR + furnish.floor.y,
        yaw,
        stand: at(furnish.floor.stand.x, furnish.floor.stand.z),
      },
      ceiling: {
        ...at(furnish.ceiling.x, furnish.ceiling.z),
        y: VERANDA_FLOOR + furnish.ceiling.y,
        yaw,
        stand: at(furnish.ceiling.stand.x, furnish.ceiling.stand.z),
      },
    },
    // Row after row, each from the hedge towards the way in.
    garden: { beds: beds.z.flatMap((z) => beds.x.map((x) => at(x, z))), yaw },
    backyard: backyardOf(compound),
    puppy: {
      nest: { ...at(puppy.nest.x, puppy.nest.z), yaw: yaw + 0.5 },
      bowl: at(puppy.bowl.x, puppy.bowl.z),
    },
  };
}

/**
 * The home by the village gate: the first compound on the left behind it. Whoever plays alone lives
 * there, and among friends whoever has opened the room.
 */
export const NEIGHBORHOOD_HOME: HomePlaces = homePlacesOf(HOME_COMPOUND, [
  { name: 'Tí', boards: [atGate(COMPOUND_C)] },
  { name: 'Na', boards: [AT_VERANDA] },
]);

/** The homes that friends move into, along their lane; everybody's by their place in the room. */
export const FRIEND_HOMES: readonly HomePlaces[] = FRIEND_COMPOUNDS.map((compound) =>
  homePlacesOf(compound),
);

const GARDENS = [NEIGHBORHOOD_HOME, ...FRIEND_HOMES].flatMap(({ garden }) => garden.beds);

/** Weeds keep this far away from a vegetable bed. */
const WEEDED = BED_SIZE / 2 + 0.12;

/** Whether a spot is dug over for vegetables, so that no grass grows there. */
export function isDug(x: number, z: number): boolean {
  return GARDENS.some((bed) => Math.abs(x - bed.x) < WEEDED && Math.abs(z - bed.z) < WEEDED);
}
