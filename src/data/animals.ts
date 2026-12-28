import type { Bounds } from '../game/physics/CollisionWorld';

/** The animals of the village that go about on their own. Nobody can hurt or catch one. */
export type AnimalKind = 'buffalo' | 'cow' | 'chicken' | 'duck' | 'egret' | 'cat';
/** What grazes, plods about and stands in one's way. */
export type GrazerKind = 'buffalo' | 'cow';

/** Buffaloes, or cattle, that graze within a pasture and block the way like anything that heavy. */
export interface HerdPlacement {
  readonly kind: GrazerKind;
  readonly range: Bounds;
  /** Where each of them starts, and its size; a calf is small. */
  readonly members: readonly { readonly x: number; readonly z: number; readonly scale: number }[];
}

/** Hens that scratch about a yard, with or without a rooster. */
export interface FlockPlacement {
  readonly kind: 'chicken';
  readonly range: Bounds;
  readonly count: number;
  readonly rooster?: boolean;
}

/** Ducks that follow each other round a closed route, over land and water. */
export interface DuckLinePlacement {
  readonly kind: 'duck';
  readonly route: readonly (readonly [x: number, z: number])[];
  readonly count: number;
  /** Height of the water where they swim, if it is not that of the paddies. */
  readonly water?: number;
  /** Whether they never leave the water. */
  readonly afloat?: boolean;
}

/** Egrets that keep together, and the places they know. One may start on the back of a buffalo. */
export interface EgretPlacement {
  readonly kind: 'egret';
  readonly spots: readonly (readonly [x: number, z: number])[];
  /** How many there are; one, if it is not said. */
  readonly count?: number;
  /** Rides the buffalo with this number, counted through all herds, until it is disturbed. */
  readonly riding?: number;
  /** Height of the ground at their places, where it lies beyond the land that can be walked. */
  readonly level?: number;
}

/** Egrets that live together in the tops of trees and come and go all day. */
export interface RoostPlacement {
  readonly kind: 'roost';
  /** Ends of boughs, more of them than there are birds. */
  readonly perches: readonly (readonly [x: number, y: number, z: number])[];
  /** Where they go down to the water to fish. */
  readonly shore: readonly (readonly [x: number, z: number])[];
  readonly count: number;
}

/** Egrets on the wing, in a V high over the fields, round and round along a closed route. */
export interface SkeinPlacement {
  readonly kind: 'skein';
  readonly route: readonly (readonly [x: number, z: number])[];
  readonly count: number;
  readonly height: number;
}

/** A cat, the spot where it sleeps, and the yard about which it wanders. */
export interface CatPlacement {
  readonly kind: 'cat';
  readonly home: readonly [x: number, z: number];
  readonly range: Bounds;
  /** 0 striped grey, 1 ginger, 2 with patches of three colours, 3 black and white. */
  readonly coat: number;
  readonly scale?: number;
}

export type AnimalPlacement =
  | HerdPlacement
  | FlockPlacement
  | DuckLinePlacement
  | EgretPlacement
  | RoostPlacement
  | SkeinPlacement
  | CatPlacement;

/** Lengths in meters, times in seconds, speeds in meters per second, rates per second. */
export const ANIMAL_CONFIG = {
  /** Farther from the player than this, animals stand still: nobody could see them move. */
  reach: 110,
  /** How much room a body takes up all round and upwards, for whatever flies past it. */
  size: {
    buffalo: { radius: 1.3, height: 1.8 },
    chicken: { radius: 0.2, height: 0.5 },
    duck: { radius: 0.2, height: 0.45 },
    egret: { radius: 0.25, height: 0.9 },
    cow: { radius: 1.2, height: 1.7 },
    cat: { radius: 0.16, height: 0.42 },
  },
  buffalo: {
    walkSpeed: 0.6,
    turnRate: 0.9,
    graze: { least: 6, spread: 9 },
    /** Looks up at whoever comes this close, for so long, and not again for a while. */
    notice: { distance: 9, time: 3.5, pause: 14 },
    /** With somebody this close it stands still, so that it never pushes or treads on anybody. */
    stand: 3.4,
    /** It keeps this far from the next one. */
    apart: 3.2,
    halfWidth: 0.5,
    halfLength: 1.2,
    height: 2.45,
    moo: { least: 18, spread: 30 },
  },
  /** Lighter on its feet than a buffalo, and a little more shy; for all else as it. */
  cow: {
    walkSpeed: 0.7,
    turnRate: 1.1,
    halfWidth: 0.42,
    halfLength: 1.1,
    height: 2.3,
    moo: { least: 22, spread: 34 },
  },
  cat: {
    walkSpeed: 0.75,
    runSpeed: 5.4,
    turnRate: 5,
    stride: 0.36,
    /** How far it goes at a time, and how it spends its day in between. */
    stroll: 5,
    nap: { least: 22, spread: 34 },
    wash: { least: 6, spread: 9 },
    /** Every so many times that it gets up it goes home to sleep. */
    sleepy: 0.4,
    /** Makes off from whoever comes running, or riding, as near as this; and so far. */
    startle: { run: 3.2, ride: 5 },
    dash: { least: 3, spread: 2.5 },
    /** Looks at whoever is this near. */
    notice: 3,
    /**
     * Whoever stands still for so long is gone to and sat before, and not again for a while.
     */
    visit: { distance: 5, still: 2.2, beside: 0.8, time: 9, pause: 26 },
    clearance: 0.42,
    /** Gets onto what is so high, at so many meters per second. */
    climb: 0.62,
    leap: 2.4,
    meow: { least: 16, spread: 26 },
  },
  chicken: {
    strutSpeed: 0.6,
    runSpeed: 3.8,
    turnRate: 7,
    peck: { least: 1.2, spread: 3.2 },
    stroll: 2.6,
    /** Scatters from whoever comes this close: at a walk, at a run and on a bicycle. */
    startle: { walk: 1.9, run: 3.4, ride: 5.6 },
    dash: { least: 2.4, spread: 1.8 },
    /** How high a frightened hen flutters. */
    flutter: 0.55,
    /** Nobody ever gets closer than this. */
    clearance: 0.5,
    radius: 0.16,
    cluck: { least: 5, spread: 9 },
    /** In the daytime; how the day begins is up to `COCK_CROW`. A crow takes so long. */
    crow: { least: 50, spread: 70, lasts: 1.9 },
  },
  duck: {
    walkSpeed: 0.55,
    swimSpeed: 0.42,
    hurrySpeed: 1.7,
    turnRate: 5,
    /** Distance from one to the next. */
    gap: 0.62,
    /** They hurry with somebody this close, and step aside for whoever gets closer still. */
    hurry: 4.5,
    aside: 1.5,
    asideRate: 6,
    clearance: 0.5,
    /** Now and then all of them stop to dabble. */
    dabble: { every: 14, time: 6 },
    quack: { least: 4, spread: 7 },
  },
  egret: {
    flySpeed: 6.2,
    height: 4.6,
    /** Takes off when somebody walking, or riding, gets this close. */
    startle: { walk: 7.5, ride: 11 },
    /** And moves on by itself every so often. */
    stay: { least: 9, spread: 15 },
    /** Does not land this close to somebody. */
    wary: 14,
    /** Between two flights it wades: slowly, a few steps at a time, near where it came down. */
    wade: { speed: 0.42, range: 2.8, stride: 0.55, turnRate: 2.4 },
    pause: { least: 1.4, spread: 3.2 },
    /** It darts at a frog this quickly. */
    strike: 0.6,
    /** On its perch it takes this long over its feathers. */
    preen: 3.4,
    /** One of a flock stands so far from the next, and leaves so much later than the first. */
    apart: 1.7,
    delay: { least: 0.12, spread: 1.1 },
    /** In the evening they fly home as high as this over trees and roofs. */
    homeward: 13,
  },
  roost: {
    /** One of them takes off this often, unless so many are in the air already. */
    leave: { least: 0.9, spread: 2.2 },
    airborne: 6,
    /** How wide a bow it flies, and how many of those that leave go down to fish. */
    round: 8,
    fishing: 0.35,
    wary: 12,
    /** Rushed at from below this many of them go up, one after the other, and not again at once. */
    alarm: { distance: 13, speed: 4.4, share: 0.55, delay: { least: 0.05, spread: 1.3 }, calm: 16 },
  },
  skein: {
    speed: 6.8,
    /** Behind and beside the one in front. */
    behind: 1.5,
    beside: 1.25,
  },
} as const;
