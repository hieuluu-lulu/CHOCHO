import type { Offset, WorldBuilder } from '../../WorldBuilder';
import { hippedRoof } from './hipRoof';
import { timberFront } from './fronts';
import { frameHouse } from './models';
import type { HouseModule, HouseSite } from './site';
import { timberPorch, verandaFloor } from './veranda';
import { earthWalls } from './walls';

/** Walls of clay, a front all of wood, and the four slopes of an old family's roof over them. */
const PARTS: readonly HouseModule[] = [
  earthWalls,
  verandaFloor,
  timberPorch,
  timberFront,
  hippedRoof,
];
/** Tiles that three generations have lived under: grey, and green where it is damp. */
const OLD_TILES = '#93A07E';
const OLD_MORTAR = '#B4AE98';

/**
 * Nhà rường vách đất: the house of somebody who has got old in it. It has the timber and the roof of
 * a nhà rường, but its walls are still of clay on wattle, and nobody has painted anything for
 * years. The origin is the middle of its body, and its front looks towards -Z.
 */
export function addOldFarmhouse(
  world: WorldBuilder,
  { width, depth, ...origin }: Offset & { readonly width: number; readonly depth: number },
): void {
  const site: HouseSite = {
    frame: frameHouse('ruong', width, depth),
    look: { wall: '', roof: OLD_TILES, ridge: OLD_MORTAR, paint: 'brown', washing: false },
    side: 1,
    open: false,
    solid: true,
    rear: [],
    gable: undefined,
  };
  world.within(origin, () => {
    for (const add of PARTS) add(world, site);
  });
}
