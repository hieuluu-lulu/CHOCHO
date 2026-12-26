import type { Bounds } from '../../physics/CollisionWorld';
import { addCountryGate, COUNTRY_GATE_PILLAR } from '../kit/countryGate';
import {
  addCountryHouse,
  COUNTRY_HOUSE_VERANDA,
  type CountryHouseOptions,
} from '../kit/countryHouse';
import { addCountryRoom } from '../kit/countryRoom';
import { addBambooFence, addHedge } from '../kit/hedges';
import { addLowWall } from '../kit/walls';
import type { WorldBuilder } from '../WorldBuilder';
import { FENCE_HEIGHT, HEDGE, run, VERGE } from './layout';

/** What a compound is fenced with: a flowering hedge, woven bamboo, or a low brick wall. */
export type FenceKind = 'hedge' | 'bamboo' | 'brick';

/** Depth of a house's body, behind its veranda, where nothing else is said. */
export const HOUSE_DEPTH = 4.6;

export interface CompoundOptions {
  /** Middle of the frontage, and the yaw that turns the compound's front (-Z) to its lane. */
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  /** Length of the frontage. */
  readonly width: number;
  /** What runs along the lane. */
  readonly fence: FenceKind;
  readonly gate: {
    /** Along the frontage, from its middle. */
    readonly offset: number;
    readonly width: number;
    readonly style: 'tile' | 'bamboo';
  };
  readonly house: {
    readonly offset?: number;
    readonly width: number;
    readonly depth?: number;
    readonly wall: string;
    readonly roof?: string;
    readonly annex?: 'left' | 'right';
    /** Where along its rear wall there is a window, and where in the gable on its left (+X). */
    readonly rear?: readonly number[];
    readonly gable?: number;
    /** Its door is open, and one can go in; for a compound that is given `BuildersOf`. */
    readonly open?: OpenRoom;
    /** From the lane to the edge of the veranda. */
    readonly yard: number;
  };
  /** The stretch of the frontage behind which the yard is laid with brick; all of it if left out. */
  readonly brick?: readonly [from: number, to: number];
  /** Places whatever else belongs to the compound, in the compound's own coordinates. */
  readonly furnish?: (world: WorldBuilder) => void;
}

/** The inside of a house that one can go into. */
export interface OpenRoom {
  /** Whose it is. */
  readonly id: string;
  /** What stands in there, in the house's own coordinates, with the walls between its rooms. */
  readonly furnish: (room: WorldBuilder) => void;
  /** The side on which a wall stands close to the front door. */
  readonly against?: 1 | -1;
}

/**
 * The house that one can go into, in two parts: what the sun shines on, and what a lamp lights in
 * there at night.
 */
export interface HouseBuilders {
  readonly shell: WorldBuilder;
  readonly room: WorldBuilder;
}

/** The two parts of a house by whose it is; the room is baked apart from the district around it. */
export type BuildersOf = (id: string) => HouseBuilders;

/** A house that one can go into: within its walls it is made of `house.open.furnish`. */
export function addOpenHouse(
  open: BuildersOf,
  { room, ...house }: Omit<CountryHouseOptions, 'open'> & { readonly room: OpenRoom },
): void {
  const parts = open(room.id);
  const { x = 0, y = 0, z = 0, yaw = 0, width, depth = HOUSE_DEPTH, rear, gable } = house;
  addCountryHouse(parts.shell, { ...house, open: true });
  parts.room.within({ x, y, z, yaw }, () => {
    addCountryRoom(parts.room, {
      width,
      depth,
      ...(rear && { rear }),
      ...(gable !== undefined && { gable }),
      ...(room.against && { against: room.against }),
    });
    room.furnish(parts.room);
  });
}

/** A fence along a centre line that runs along X or along Z, in the current frame. */
export function addFence(
  world: WorldBuilder,
  kind: FenceKind,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
): void {
  if (Math.abs(x2 - x1) + Math.abs(z2 - z1) < 0.05) return;
  const height = FENCE_HEIGHT;
  if (kind === 'hedge') addHedge(world, { ...run(x1, z1, x2, z2, HEDGE), height });
  else if (kind === 'bamboo') addBambooFence(world, { ...run(x1, z1, x2, z2), height });
  else addLowWall(world, { ...run(x1, z1, x2, z2), height });
}

/**
 * A family's compound: a fence along the lane with an open gate in it, a yard, and a tiled house
 * with a veranda behind. In its own coordinates the lane's edge runs along X through the origin
 * and the compound lies towards +Z. Its other sides are fenced by whoever lays out the block.
 */
export function addCompound(
  world: WorldBuilder,
  compound: CompoundOptions,
  open?: BuildersOf,
): void {
  const { width, gate, house, fence } = compound;
  const half = width / 2;
  const gateHalf = gate.width / 2 + COUNTRY_GATE_PILLAR;
  const line = HEDGE / 2;

  const frame = { x: compound.x, z: compound.z, yaw: compound.yaw };
  const { depth = HOUSE_DEPTH } = house;
  const lot = {
    x: house.offset ?? 0,
    z: house.yard + COUNTRY_HOUSE_VERANDA + depth / 2,
    width: house.width,
    depth,
  };
  const looks = {
    wall: house.wall,
    ...(house.roof === undefined ? {} : { roof: house.roof }),
    ...(house.annex === undefined ? {} : { annex: house.annex }),
    ...(house.rear === undefined ? {} : { rear: house.rear }),
    ...(house.gable === undefined ? {} : { gable: house.gable - lot.z }),
  };
  const room = open && house.open;
  if (room) {
    const { minX: x, minZ: z } = onMap(compound, lot.x, lot.z, lot.x, lot.z);
    addOpenHouse(open, { ...lot, ...looks, x, z, yaw: compound.yaw, room });
  }

  world.within(frame, () => {
    addFence(world, fence, -half, line, gate.offset - gateHalf, line);
    addFence(world, fence, gate.offset + gateHalf, line, half, line);
    addCountryGate(world, { x: gate.offset, z: line, width: gate.width, style: gate.style });
    if (!room) addCountryHouse(world, { ...lot, ...looks });
    compound.furnish?.(world);
  });
}

type Placed = Pick<CompoundOptions, 'x' | 'z' | 'yaw'>;

/**
 * A rectangle given in a compound's own coordinates, on the map. Compounds are turned by quarter
 * turns only.
 */
export function onMap(compound: Placed, x1: number, z1: number, x2: number, z2: number): Bounds {
  const cos = Math.round(Math.cos(compound.yaw));
  const sin = Math.round(Math.sin(compound.yaw));
  const corner = (x: number, z: number): readonly [number, number] => [
    compound.x + x * cos + z * sin,
    compound.z - x * sin + z * cos,
  ];
  const [ax, az] = corner(x1, z1);
  const [bx, bz] = corner(x2, z2);
  return {
    minX: Math.min(ax, bx),
    maxX: Math.max(ax, bx),
    minZ: Math.min(az, bz),
    maxZ: Math.max(az, bz),
  };
}

/** The body of the house in a compound, without its veranda, on the map. */
export function houseOf(compound: CompoundOptions): Bounds {
  const { offset = 0, width, depth = HOUSE_DEPTH, yard } = compound.house;
  const front = yard + COUNTRY_HOUSE_VERANDA;
  return onMap(compound, offset - width / 2, front, offset + width / 2, front + depth);
}

/** The ground under a compound's gate and out to the surface of the lane in front of it. */
export function gateApron(compound: CompoundOptions): Bounds {
  const { offset, width } = compound.gate;
  return onMap(compound, offset - width / 2, -VERGE, offset + width / 2, HEDGE);
}

/** The brick-laid yard between the fence and the veranda. */
export function brickYard(compound: CompoundOptions): Bounds {
  const inset = HEDGE - compound.width / 2;
  const [from, to] = compound.brick ?? [inset, -inset];
  return onMap(compound, from, HEDGE, to, compound.house.yard);
}
