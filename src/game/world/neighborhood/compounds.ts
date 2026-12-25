import type { Bounds } from '../../physics/CollisionWorld';
import { addCountryGate, COUNTRY_GATE_PILLAR } from '../kit/countryGate';
import { addCountryHouse, COUNTRY_HOUSE_VERANDA } from '../kit/countryHouse';
import { addCountryRoom } from '../kit/countryRoom';
import { addBambooFence, addHedge } from '../kit/hedges';
import { addLowWall } from '../kit/walls';
import type { WorldBuilder } from '../WorldBuilder';
import { FENCE_HEIGHT, HEDGE, run, VERGE } from './layout';

/** What a compound is fenced with: a flowering hedge, woven bamboo, or a low brick wall. */
export type FenceKind = 'hedge' | 'bamboo' | 'brick';

/** Depth of every house's body, behind its veranda. */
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
    readonly wall: string;
    readonly roof?: string;
    readonly annex?: 'left' | 'right';
    /**
     * What stands in the house, in the compound's own coordinates. Its door is open then, and one
     * can go in; for a compound that is given a `House` to build it into.
     */
    readonly furnish?: (room: WorldBuilder) => void;
    /** From the lane to the edge of the veranda. */
    readonly yard: number;
  };
  /** The stretch of the frontage behind which the yard is laid with brick; all of it if left out. */
  readonly brick?: readonly [from: number, to: number];
  /** Places whatever else belongs to the compound, in the compound's own coordinates. */
  readonly furnish?: (world: WorldBuilder) => void;
}

/**
 * The house that one can go into, in two parts: what is taken away for whoever is inside, and the
 * room that is left.
 */
export interface HouseBuilders {
  readonly shell: WorldBuilder;
  readonly room: WorldBuilder;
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
  open?: HouseBuilders,
): void {
  const { width, gate, house, fence } = compound;
  const half = width / 2;
  const gateHalf = gate.width / 2 + COUNTRY_GATE_PILLAR;
  const line = HEDGE / 2;

  const frame = { x: compound.x, z: compound.z, yaw: compound.yaw };
  const lot = {
    x: house.offset ?? 0,
    z: house.yard + COUNTRY_HOUSE_VERANDA + HOUSE_DEPTH / 2,
    width: house.width,
    depth: HOUSE_DEPTH,
  };
  const looks = {
    wall: house.wall,
    ...(house.roof === undefined ? {} : { roof: house.roof }),
    ...(house.annex === undefined ? {} : { annex: house.annex }),
  };
  const { furnish } = house;
  if (open && furnish) {
    open.shell.within(frame, () => {
      addCountryHouse(open.shell, { ...lot, ...looks, open: true });
    });
    open.room.within(frame, () => {
      addCountryRoom(open.room, lot);
      furnish(open.room);
    });
  }

  world.within(frame, () => {
    addFence(world, fence, -half, line, gate.offset - gateHalf, line);
    addFence(world, fence, gate.offset + gateHalf, line, half, line);
    addCountryGate(world, { x: gate.offset, z: line, width: gate.width, style: gate.style });
    if (!open || !furnish) addCountryHouse(world, { ...lot, ...looks });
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
