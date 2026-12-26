import type { Bounds } from '../../physics/CollisionWorld';
import { area, DITCH, ROAD } from '../neighborhood/layout';

/**
 * Three hamlets among the paddies south of the dike road, where those live who fill the market and
 * the fields by day. Each has a lane of its own, which leaves the road over a pipe in the ditch.
 *
 *   x = -79     -58  -39      -9      16        43          86            163      188
 *    ==============dike road==+gate+======================================================
 *     xóm Bến        | communal |    xóm Dưới  |  market  |    paddies    | xóm Chùa
 *     six houses     |  yard    |  six houses  |   hall   |               | six houses
 *     along a lane   |          |  in two rows |          |               | along a lane
 */
export interface HamletSite {
  readonly id: 'ben' | 'duoi' | 'chua';
  /** What the paddies leave to it, from the ditch on. */
  readonly grounds: Bounds;
  /** The middle of its lane, and how far that goes. */
  readonly lane: { readonly x: number; readonly south: number };
}

/** Half the width of such a lane, and where the first fences stand, with a verge to the ditch. */
export const HAMLET_LANE = 1.4;
export const HAMLET_FRONT = 13.1;
/** As far south as one builds: there the canal has its bank. */
const FAR = 39.2;

export const XOM_BEN: HamletSite = {
  id: 'ben',
  grounds: area(-79.2, DITCH.south, -57.9, FAR),
  lane: { x: -68.5, south: FAR - 0.6 },
};
/** Right across from the village gate; its second row looks out on the path through the fields. */
export const XOM_DUOI: HamletSite = {
  id: 'duoi',
  grounds: area(16, DITCH.south, 43.4, 33.2),
  lane: { x: 25.5, south: 33.2 },
};
export const XOM_CHUA: HamletSite = {
  id: 'chua',
  grounds: area(162.8, DITCH.south, 188.4, FAR),
  lane: { x: 175.6, south: FAR - 0.6 },
};

export const HAMLET_SITES: readonly HamletSite[] = [XOM_BEN, XOM_DUOI, XOM_CHUA];

/** Where the ditch runs under a lane. */
export const LANE_CROSSINGS: readonly { readonly west: number; readonly east: number }[] =
  HAMLET_SITES.map(({ lane: { x } }) => ({ west: x - HAMLET_LANE, east: x + HAMLET_LANE }));

/** The lanes, of trodden earth, from the slabs over the ditch on. */
export const HAMLET_EARTH: readonly Bounds[] = HAMLET_SITES.map(({ lane: { x, south } }) =>
  area(x - HAMLET_LANE + 0.15, DITCH.south + 0.6, x + HAMLET_LANE - 0.15, south),
);
export const HAMLET_SLABS: readonly Bounds[] = LANE_CROSSINGS.map(({ west, east }) =>
  area(west, ROAD.south, east, DITCH.south + 0.6),
);
