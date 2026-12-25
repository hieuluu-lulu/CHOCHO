import type { Group } from 'three';
import type { RiverBoat } from '../../../data/river';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import { lockParts, oarParts, type OarRig } from '../../entities/Pastimes/oarGrip';
import type { SurfaceMaterials } from '../surfaces';
import { WorldBuilder } from '../WorldBuilder';
import { addMarketBoat, addSailBoat, MARKET_BOAT_STERN } from './marketBoat';

/** What the boats of the river look like: one shape for each, and the oar they all row with. */
export interface FleetShapes {
  readonly hulls: readonly Group[];
  readonly oar: Group;
}

/** Whoever rows a market boat stands behind its roof. */
export const MARKET_OARS: OarRig = {
  lock: { x: 0.68, y: 0.7, z: 1.2 },
  foot: 0.36,
  shipped: { x: 0.56, y: 0.68, z: 2 },
  stern: MARKET_BOAT_STERN,
};

export function createFleet(boats: readonly RiverBoat[], materials: SurfaceMaterials): FleetShapes {
  const build = (name: string, lay: (world: WorldBuilder) => void): Group => {
    const world = new WorldBuilder();
    lay(world);
    return world.build(name, materials, { castShadow: false });
  };
  const shapes = (world: WorldBuilder, parts: readonly ColoredPart[]): void => {
    world.place({}, (prop) => {
      for (const { geometry, color, ...at } of parts) prop.shape(geometry, color, at);
    });
  };
  return {
    hulls: boats.map(({ craft, goods }) =>
      build('river-boat', (world) => {
        if (craft === 'sail') addSailBoat(world);
        else {
          addMarketBoat(world, { goods });
          shapes(world, lockParts(MARKET_OARS));
        }
      }),
    ),
    oar: build('river-oar', (world) => {
      shapes(world, oarParts());
    }),
  };
}
