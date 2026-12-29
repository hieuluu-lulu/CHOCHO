import type { FolkHold, FolkTask } from '../../../data/folk';
import type { SpeakerId } from '../../../data/story';
import type { Spot } from '../../navigation/Spot';
import type { HouseModelId } from '../kit/house/models';

/** Whoever of the story has a house in the hamlet that one can go into, besides the player. */
export type NeighbourId = Extract<
  SpeakerId,
  'ti' | 'na' | 'bac-tu' | 'co-hanh' | 'chu-bay' | 'ba-sau'
>;

/** A piece of furniture, and the way that it is turned. */
export interface Placed extends Spot {
  readonly yaw?: number;
}

/** A bed: its head is at the end towards +X as long as it is not turned. */
export interface BedPlan extends Required<Placed> {
  /** Two sleep side by side in one of wood. */
  readonly kind: 'wood' | 'bamboo';
}

/** One of those who share a bed: which, and on which side of its middle; 0 for whoever is alone. */
export interface Sleeps {
  readonly bed: number;
  readonly side: -1 | 0 | 1;
}

/** Which stool at the table: the one towards -X, towards +X, or towards +Z. */
export type Stool = 0 | 1 | 2;

/** What one of the family does all day, somewhere in the house. */
export interface Chore extends Required<Placed> {
  readonly task: FolkTask;
  readonly hold?: FolkHold;
  /** How high the seat is that they sit on. */
  readonly seat?: number;
}

/** One of the family who is always about the house. */
export interface KinPlan {
  readonly seed: number;
  readonly child?: true;
  readonly old?: true;
  readonly day: Chore;
  /** Where they sit at dinner; null for whoever stays where they are. */
  readonly meal: Stool | null;
  readonly sleeps: Sleeps;
}

/**
 * How a house is divided and furnished, in its own coordinates: the middle of its floor is the
 * origin, its door in the middle of the front, towards -Z.
 */
export interface HousePlan {
  readonly model: HouseModelId;
  readonly width: number;
  readonly depth: number;
  /** Walls from the front to the back, and how far back the doorway of each is. */
  readonly walls: readonly { readonly x: number; readonly door: number }[];
  /** The side on which a wall stands so close to the front door that a leaf has to open along it. */
  readonly against?: 1 | -1;
  readonly beds: readonly BedPlan[];
  readonly meal: Spot;
  /** The kitchen of the big house has a wing of its own. */
  readonly hearth: Spot | null;
  readonly dishes: Required<Placed>;
  readonly lamps: readonly Spot[];
  /** Where whoever owns the house comes in along, and where they sit down in the evening. */
  readonly way: readonly Spot[];
  readonly seat: Stool | (Required<Placed> & { readonly behind: number });
  readonly sleeps: Sleeps;
  readonly kin: readonly KinPlan[];
}

const { PI } = Math;
/** Towards +X, -X and the back, for somebody or for the front of something. */
const RIGHT = -PI / 2;
const LEFT = PI / 2;
const BACK = PI;
/** With its head at the wall towards -X, or at the rear wall. */
const HEAD = { right: 0, left: PI, rear: -PI / 2 } as const;
/** The pot hangs over the left end of the hearth, and whoever cooks stands before it. */
const atPot = (hearth: Spot): Chore => ({
  task: 'cook',
  x: hearth.x - 0.36,
  z: hearth.z - 0.63,
  yaw: BACK,
});

const HEARTHS = {
  ti: { x: -2.3, z: 1.53 },
  na: { x: 2.7, z: 1.83 },
  tu: { x: 2.3, z: 1.83 },
  bay: { x: -2.87, z: 1.83 },
  sau: { x: 2.92, z: 1.83 },
} as const;

/** In the big house: a settee on the one side of the living room, and tea on the other. */
export const HANH_TEA = { x: 1.2, z: -0.95 } as const;
export const HANH_SETTEE = { x: -1.31, z: -0.75 } as const;
/** Na's desk by the wall of her room, on whose stool her little brother draws. */
export const NA_DESK = { x: -3.39, z: -0.2 } as const;

/**
 * The houses of the friends. The smaller three have one large room to live and cook in and a
 * bedroom beside it; in the others, nhà ba gian, a living room lies between two more.
 */
export const HOUSE_PLANS: Readonly<Record<NeighbourId, HousePlan>> = {
  // His mother cooks; his grandmother has her place at the table all day.
  ti: {
    model: 'chu-l',
    width: 6.6,
    depth: 4,
    walls: [{ x: 1, door: -0.32 }],
    against: 1,
    beds: [
      { kind: 'bamboo', x: 2.1, z: -1.39, yaw: HEAD.right },
      { kind: 'wood', x: 2.1, z: 1.19, yaw: HEAD.right },
    ],
    meal: { x: -1.7, z: -0.5 },
    hearth: HEARTHS.ti,
    dishes: { x: -2.91, z: -1.3, yaw: RIGHT },
    lamps: [
      { x: -0.9, z: 0.1 },
      { x: 2.1, z: -0.2 },
    ],
    way: [
      { x: 0, z: -1.7 },
      { x: -0.1, z: -1.1 },
    ],
    seat: 1,
    sleeps: { bed: 0, side: 0 },
    kin: [
      { seed: 2101, day: atPot(HEARTHS.ti), meal: 2, sleeps: { bed: 1, side: -1 } },
      {
        seed: 2102,
        old: true,
        day: { task: 'sit', hold: 'fan', x: -2.32, z: -0.5, yaw: RIGHT, seat: 0.27 },
        meal: 0,
        sleeps: { bed: 1, side: 1 },
      },
    ],
  },
  // Her mother, and a little brother who has the use of her desk as long as she is out.
  na: {
    model: 'gian',
    width: 7.6,
    depth: 4.6,
    walls: [{ x: -1, door: -0.3 }],
    against: -1,
    beds: [
      { kind: 'bamboo', x: -2.65, z: -1.69, yaw: HEAD.left },
      { kind: 'wood', x: -2.65, z: 1.49, yaw: HEAD.left },
    ],
    meal: { x: 1.95, z: -0.55 },
    hearth: HEARTHS.na,
    dishes: { x: 3.41, z: 0.4, yaw: LEFT },
    lamps: [
      { x: 1.2, z: 0.1 },
      { x: -2.2, z: 0 },
    ],
    way: [
      { x: 0, z: -2 },
      { x: 0.3, z: -1.3 },
    ],
    seat: 0,
    sleeps: { bed: 0, side: 0 },
    kin: [
      { seed: 2111, day: atPot(HEARTHS.na), meal: 1, sleeps: { bed: 1, side: 1 } },
      {
        seed: 2113,
        child: true,
        day: { task: 'sit', hold: 'none', x: -2.88, z: -0.16, yaw: LEFT, seat: 0.38 },
        meal: 2,
        sleeps: { bed: 1, side: -1 },
      },
    ],
  },
  'bac-tu': {
    model: 'ruong',
    width: 6.6,
    depth: 4.6,
    walls: [{ x: -1, door: -0.3 }],
    against: -1,
    beds: [{ kind: 'wood', x: -2.13, z: 1.49, yaw: HEAD.left }],
    meal: { x: 1.6, z: -0.6 },
    hearth: HEARTHS.tu,
    dishes: { x: 2.91, z: 0.45, yaw: LEFT },
    lamps: [
      { x: 0.9, z: 0.1 },
      { x: -2.1, z: 0 },
    ],
    way: [
      { x: 0, z: -2 },
      { x: 0.1, z: -1.4 },
    ],
    seat: 0,
    sleeps: { bed: 0, side: 1 },
    kin: [{ seed: 2122, day: atPot(HEARTHS.tu), meal: 1, sleeps: { bed: 0, side: -1 } }],
  },
  // Her old mother at the tea table, and a niece who goes to school from here.
  'co-hanh': {
    model: 'chu-l',
    width: 9,
    depth: 4.6,
    walls: [
      { x: -1.65, door: 1 },
      { x: 1.65, door: 0.35 },
    ],
    beds: [
      { kind: 'wood', x: 3.69, z: 1.13, yaw: HEAD.rear },
      { kind: 'bamboo', x: 3.37, z: -1.69, yaw: HEAD.right },
    ],
    meal: { x: -3, z: -0.75 },
    hearth: null,
    dishes: { x: -4.11, z: 0.95, yaw: RIGHT },
    lamps: [
      { x: 0, z: 0 },
      { x: -3, z: 0.2 },
      { x: 3, z: 0 },
    ],
    way: [
      { x: 0, z: -2 },
      { x: -0.2, z: -1.2 },
    ],
    seat: { x: -0.8, z: -0.4, yaw: RIGHT, behind: 0.45 },
    sleeps: { bed: 0, side: -1 },
    kin: [
      {
        seed: 2132,
        old: true,
        day: {
          task: 'sit',
          hold: 'fan',
          x: HANH_TEA.x,
          z: HANH_TEA.z + 0.67,
          yaw: 0,
          seat: 0.3,
        },
        meal: null,
        sleeps: { bed: 0, side: 1 },
      },
      {
        seed: 2133,
        child: true,
        day: { task: 'sit', hold: 'none', x: -3.62, z: -0.75, yaw: RIGHT, seat: 0.27 },
        meal: 1,
        sleeps: { bed: 1, side: 0 },
      },
    ],
  },
  // His wife and his son, who sits among the spare parts.
  'chu-bay': {
    model: 'bang',
    width: 8.5,
    depth: 4.6,
    walls: [
      { x: -1.65, door: 0.5 },
      { x: 1.65, door: 1 },
    ],
    beds: [
      { kind: 'wood', x: 3.44, z: 1.13, yaw: HEAD.rear },
      { kind: 'bamboo', x: 3.12, z: -1.69, yaw: HEAD.right },
    ],
    meal: { x: 0.72, z: -0.45 },
    hearth: HEARTHS.bay,
    dishes: { x: -3.86, z: 0.92, yaw: RIGHT },
    lamps: [
      { x: 0, z: 0.1 },
      { x: -2.8, z: 0 },
      { x: 2.9, z: 0 },
    ],
    way: [
      { x: 0, z: -2 },
      { x: -0.4, z: -1.3 },
    ],
    seat: 0,
    sleeps: { bed: 0, side: -1 },
    kin: [
      { seed: 2142, day: atPot(HEARTHS.bay), meal: 1, sleeps: { bed: 0, side: 1 } },
      {
        seed: 2143,
        child: true,
        day: { task: 'sit', hold: 'none', x: 0.74, z: 0.17, yaw: 0, seat: 0.27 },
        meal: 2,
        sleeps: { bed: 1, side: 0 },
      },
    ],
  },
  // Her daughter, and the grandchild who sleeps beside her.
  'ba-sau': {
    model: 'la',
    width: 8.6,
    depth: 4.6,
    walls: [
      { x: -1.65, door: 1 },
      { x: 1.65, door: 0.35 },
    ],
    beds: [
      { kind: 'wood', x: -3.49, z: 1.13, yaw: HEAD.rear },
      { kind: 'bamboo', x: -3.17, z: -1.69, yaw: HEAD.left },
    ],
    meal: { x: -0.72, z: -0.45 },
    hearth: HEARTHS.sau,
    dishes: { x: 3.91, z: 0.45, yaw: LEFT },
    lamps: [
      { x: 0, z: 0.1 },
      { x: -2.9, z: 0 },
      { x: 2.9, z: 0 },
    ],
    way: [
      { x: 0, z: -2 },
      { x: 0.4, z: -1.3 },
    ],
    seat: 1,
    sleeps: { bed: 0, side: 1 },
    kin: [
      { seed: 2151, day: atPot(HEARTHS.sau), meal: 0, sleeps: { bed: 1, side: 0 } },
      {
        seed: 2153,
        child: true,
        day: { task: 'sit', hold: 'bowl', x: -0.7, z: 0.17, yaw: 0, seat: 0.27 },
        meal: 2,
        sleeps: { bed: 0, side: -1 },
      },
    ],
  },
};

export const NEIGHBOUR_IDS = Object.keys(HOUSE_PLANS) as readonly NeighbourId[];
