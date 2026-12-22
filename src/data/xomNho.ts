/**
 * Layout of Xóm Nhỏ, the first neighborhood. X runs west to east, Z north to south (north is -Z),
 * in meters. The village gate stands at the origin; the neighborhood lies to its north.
 */
export interface Rect {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

/** Leaving this area triggers the safety respawn. The walkable area is sealed well inside it. */
export const XOM_NHO_BOUNDS: Rect = { minX: -27.5, maxX: 27.5, minZ: -47.5, maxZ: 13.5 };

/** Paved public ground. The rectangles touch but do not overlap. */
export const ALLEYS = {
  plaza: { minX: -7, maxX: 7, minZ: 0.15, maxZ: 11.5 },
  gateway: { minX: -2.85, maxX: 2.85, minZ: -0.15, maxZ: 0.15 },
  lower: { minX: -26, maxX: 26, minZ: -5, maxZ: -0.15 },
  main: { minX: -2.5, maxX: 2.5, minZ: -31, maxZ: -5 },
  west: { minX: -26, maxX: -22, minZ: -36, maxZ: -5 },
  east: { minX: 22, maxX: 26, minZ: -36, maxZ: -5 },
  upperWest: { minX: -26, maxX: -12, minZ: -40, maxZ: -36 },
  upperEast: { minX: 12, maxX: 26, minZ: -40, maxZ: -36 },
} as const satisfies Record<string, Rect>;

export const COURTYARD: Rect = { minX: -12, maxX: 12, minZ: -46, maxZ: -31 };
/** Narrow cut between the houses of the west block. */
export const PASSAGE: Rect = { minX: -22, maxX: -2.5, minZ: -23, maxZ: -21 };
/** Unbuilt plot in the east block that people cut across. */
export const VACANT_LOT: Rect = { minX: 2.5, maxX: 22, minZ: -24, maxZ: -14 };

export interface RouteNode {
  readonly x: number;
  readonly z: number;
}

/** Junctions of the walkable routes. Every one is also a place the player can be started at. */
export const ROUTE_NODES = {
  plaza: { x: 0, z: 6 },
  junction: { x: 0, z: -2.5 },
  lowerWest: { x: -24, z: -2.5 },
  lowerEast: { x: 24, z: -2.5 },
  mainAtLot: { x: 0, z: -18.9 },
  mainAtPassage: { x: 0, z: -22 },
  westAtPassage: { x: -24, z: -22 },
  vacantLot: { x: 12, z: -19 },
  eastAtLot: { x: 24, z: -17.4 },
  upperWest: { x: -24, z: -38 },
  upperEast: { x: 24, z: -38 },
  courtSouth: { x: 0, z: -33 },
  courtWest: { x: -10, z: -38 },
  courtEast: { x: 10, z: -38 },
  courtNorth: { x: 0, z: -43.6 },
} as const satisfies Record<string, RouteNode>;

export type RouteNodeId = keyof typeof ROUTE_NODES;

export interface RouteLink {
  readonly from: RouteNodeId;
  readonly to: RouteNodeId;
  /** A cut that is clearly shorter than going around by the alleys. */
  readonly shortcut?: boolean;
}

/** Straight, unobstructed connections between junctions. Tests walk every one of them. */
export const ROUTE_LINKS: readonly RouteLink[] = [
  { from: 'plaza', to: 'junction' },
  { from: 'junction', to: 'lowerWest' },
  { from: 'junction', to: 'lowerEast' },
  { from: 'junction', to: 'mainAtLot' },
  { from: 'mainAtLot', to: 'mainAtPassage' },
  { from: 'mainAtPassage', to: 'courtSouth' },
  { from: 'lowerWest', to: 'westAtPassage' },
  { from: 'westAtPassage', to: 'upperWest' },
  { from: 'lowerEast', to: 'eastAtLot' },
  { from: 'eastAtLot', to: 'upperEast' },
  { from: 'upperWest', to: 'courtWest' },
  { from: 'upperEast', to: 'courtEast' },
  { from: 'courtWest', to: 'courtSouth' },
  { from: 'courtEast', to: 'courtSouth' },
  { from: 'courtWest', to: 'courtNorth' },
  { from: 'courtEast', to: 'courtNorth' },
  { from: 'mainAtPassage', to: 'westAtPassage', shortcut: true },
  { from: 'mainAtLot', to: 'vacantLot', shortcut: true },
  { from: 'vacantLot', to: 'eastAtLot', shortcut: true },
];

export const DEFAULT_SPAWN: RouteNodeId = 'plaza';
