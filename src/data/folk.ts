import { createRandom } from '../utils/createRandom';
import type { Bounds } from '../game/physics/CollisionWorld';

/**
 * The people who fill fields and streets: farmers, stallholders, passers-by. They have no story
 * and no name; each of them has a face, clothes and something to do.
 */

/** What somebody is busy with, over and over. */
export type FolkTask =
  | 'plant'
  | 'reap'
  | 'bundle'
  | 'carry'
  /** Among the tea: plucks shoots with both hands and throws them into the creel. */
  | 'pick'
  /** Along a bed of vegetables with a watering can. */
  | 'water'
  /** In the sea: up to the waist and splashing, on a way through deep water, or in a swim ring. */
  | 'splash'
  | 'swim'
  | 'float'
  /** At the net on the beach, with a ball. */
  | 'volley'
  /** On a salt pan: draws the salt together with a board on a long handle. */
  | 'rake'
  /** On a low stool, with half a basket in the lap. */
  | 'weave'
  | 'stroll'
  | 'sell'
  | 'chat'
  | 'sit'
  | 'lounge'
  | 'sweep'
  | 'row'
  | 'play'
  | 'cook'
  | 'serve'
  | 'sing'
  | 'dance'
  /** At the pagoda: with incense on one's feet, on a cushion, and at the wooden fish. */
  | 'pray'
  | 'kneel'
  | 'chant'
  /** In bed, at night. */
  | 'sleep';

export type FolkHair = 'short' | 'bun' | 'long' | 'bob' | 'pigtails' | 'balding' | 'bald' | 'curly';
export type FolkHat = 'leaf' | 'cap' | 'scarf' | 'none';
export type FolkTop = 'shirt' | 'blouse' | 'tunic' | 'vest';
/** Dressed for the pagoda: the brown of monks and novices, or the grey-blue of those who come. */
export type FolkRobe = 'monk' | 'lay';
export type FolkHold =
  | 'seedlings'
  | 'sickle'
  | 'sheaf'
  | 'pole'
  /** The same pole, with salt in its baskets. */
  | 'salt'
  | 'rake'
  | 'creel'
  | 'basket'
  | 'broom'
  | 'fan'
  | 'bowl'
  | 'bag'
  | 'oar'
  | 'ladle'
  | 'tray'
  | 'microphone'
  | 'incense'
  | 'mallet'
  | 'can'
  | 'weaving'
  | 'ring'
  | 'none';

/** What a face is made of. No two people share all of it. */
export interface FolkFace {
  readonly eyes: 'round' | 'smiling' | 'narrow' | 'wide';
  readonly brows: 'thin' | 'thick' | 'raised' | 'slanted';
  readonly mouth: 'smile' | 'grin' | 'open' | 'small';
  readonly beard: 'none' | 'moustache' | 'goatee' | 'full';
  /** Size of the nose, 1 for an ordinary one. */
  readonly nose: number;
  readonly glasses: boolean;
  readonly blush: boolean;
  /** Lines beside eyes and mouth. */
  readonly old: boolean;
  /** Which cheek has a mole on it, if either. */
  readonly mole: -1 | 0 | 1;
}

export interface FolkLook {
  readonly scale: number;
  readonly headScale: number;
  /** Width of the body, 1 for an ordinary one. */
  readonly build: number;
  readonly hair: FolkHair;
  readonly hat: FolkHat;
  readonly top: FolkTop;
  /** Trouser legs rolled up to the knee: for whoever stands in the mud. */
  readonly rolled: boolean;
  readonly hold: FolkHold;
  readonly face: FolkFace;
  readonly colors: {
    readonly skin: string;
    readonly hair: string;
    readonly top: string;
    readonly trim: string;
    readonly legs: string;
    readonly hat: string;
  };
}

/** Somebody at a spot, or on the way along a route. */
export interface FolkPlacement {
  readonly task: FolkTask;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  /** Fixes what they look like. */
  readonly seed: number;
  readonly child?: boolean;
  readonly old?: boolean;
  readonly hold?: FolkHold;
  readonly hat?: FolkHat;
  readonly robe?: FolkRobe;
  /** Corners of the way they go: round and round, or, with `back`, there and back again. */
  readonly route?: readonly (readonly [x: number, z: number])[];
  readonly back?: boolean;
  /** Height of a seat, or of the bed that they lie in. */
  readonly seat?: number;
  /**
   * In a household: when they are here, if not by day. Whoever has several places has one of them
   * for each part of the day, with the same `seed`.
   */
  readonly when?: 'meal' | 'night';
}

/** People who are seen together, and drawn together. */
export interface FolkGroup {
  readonly id: string;
  readonly people: readonly FolkPlacement[];
  /** Height of the ground they stand on, where the world does not know it. */
  readonly level?: number;
  /** Nobody gets near them: they need not be solid. */
  readonly distant?: boolean;
  /** They have guests, or wait for somebody, and are the last to go home. */
  readonly late?: boolean;
  /** A family in its own house, under its lamp: they are at home already. See `Residents`. */
  readonly household?: boolean;
}

/** Lengths in meters, times in seconds, speeds in meters per second. */
export const FOLK_CONFIG = {
  /** Farther from the player than this a group stands still, and is not drawn beyond `draw`. */
  reach: 90,
  draw: 78,
  /** Whoever is in a house is seen through its door from no farther than this. */
  indoors: 24,
  shadow: 30,
  radius: 0.24,
  height: 1.55,
  walk: { least: 0.85, spread: 0.45, child: 2.1, carry: 1.05, sweep: 0.42, water: 0.4, swim: 0.75 },
  /** On the way home; with something heavy, or in years, one is slower. */
  homeward: { least: 1.05, spread: 0.42, child: 1.5, slow: 0.86 },
  /** And they step up onto something, or down from it, that is no higher than this. */
  step: 0.45,
  turnRate: 5,
  /** How close to the corner of a route counts as there, and how often somebody stops at one. */
  corner: 0.25,
  halt: { chance: 0.3, least: 1.2, spread: 3 },
  /** Whoever the camera gets this close to is left out: nobody fills the picture. */
  crowding: 0.95,
  /** How often in a second the monk knocks on the wooden fish. */
  knock: 1.35,
  /** Whoever finds the player in their way waits, and after a while turns round. */
  polite: { distance: 1.15, patience: 3.5 },
  /**
   * They look at the player from this close, and wave when they first see them, now and then.
   * Greeted by the player from within `hail`, they turn round to them after a moment, `delay` at
   * most, wave once they are no more than `facing` off, and go back to work after `stay`.
   */
  greet: {
    look: 5.5,
    wave: 3.6,
    time: 1.6,
    pause: 25,
    hail: 8,
    delay: 0.3,
    facing: 0.5,
    stay: 2.1,
    /** How long somebody shakes their head whose work has been undone. */
    dismay: 2.8,
    turnRate: 6.5,
    /** How far the upper body and the head turn without the feet. */
    twist: 0.85,
    head: 1.1,
  },
  /** A bicycle rings: whoever is in front of it gets out of its way. */
  bell: {
    /** Heard from this far, for so long, and acted on every so often. */
    hears: 18,
    lasts: 1.6,
    every: 0.1,
    /** Half the width that is cleared, and so much more for each meter it is away. */
    lane: 1.2,
    spread: 0.045,
    spare: 0.12,
    /** Where there is not so much room, this much still lets a bicycle through. */
    narrow: [0.98, 0.8, 0.64],
    /** Whoever is this far behind the wheel has nothing to fear from it. */
    behind: -0.4,
    /** They cross in front of it only if that leaves them so many seconds. */
    crossing: 0.3,
    /** How long until they see why, at most; how fast they go, and how fast they come back. */
    delay: 0.16,
    hurry: 3.2,
    back: 1.15,
    /** They stay for so long after the last ring, and while a bicycle is this close to their place. */
    stay: 0.9,
    passing: 2.2,
    /** For somebody on foot they only wait until their very place, or the way to it, is free. */
    afoot: 0.8,
    /** The farthest anybody goes. */
    room: 3,
    /** With no room beside them they look this far along the road, onwards first. */
    along: [0, 1, -1, 2, -2],
    /**
     * Whoever sits, sells or works in a field gets up only for a wheel that would hit them: with
     * this much less width than the others want, and once it is so many seconds and meters away.
     */
    settled: { lane: 0.8, time: 1.7, near: 1.2 },
  },
} as const;

const SKINS = ['#F2BE94', '#E8AE80', '#DB9C6C', '#C98658', '#F6CBA4', '#B97A50'];
const HAIR = ['#2A211E', '#332620', '#1F1A19', '#3E2C22'];
const GREY = ['#B9B5AD', '#DEDAD2', '#8E8A84'];
const TOPS = [
  ...['#8E3B46', '#2F6F73', '#C96A3B', '#5B6FA8', '#D9A441', '#7A4E86', '#3F8F6B'],
  ...['#B5485A', '#4B8FBF', '#E3C7A0', '#A8552F', '#6F8F3F', '#D77F8C', '#F0E4CF'],
];
const LEGS = ['#2B2A33', '#3A3F55', '#4A3B33', '#23303B', '#574A3D', '#6A5A7A'];
const TRIMS = ['#F8F5EC', '#E9D7B0', '#2F2A2A'];
const CAPS = ['#B33A3A', '#2F6FA8', '#E0B23C', '#3F7F5A'];

/** What somebody has in their hands: what goes with their work, unless it is said otherwise. */
export function holdOf({
  hold,
  task,
}: {
  readonly hold?: FolkHold | undefined;
  readonly task: FolkTask;
}): FolkHold {
  return hold ?? HOLDS[task];
}

/** A person made up from a number: the same one every time, and unlike everybody else. */
export function createFolkLook({
  seed,
  task,
  child = false,
  old = false,
  hold,
  hat,
  robe,
}: Pick<FolkPlacement, 'seed' | 'task' | 'child' | 'old' | 'hold' | 'hat' | 'robe'>): FolkLook {
  const random = createRandom(seed * 7919 + 13);
  const pick = <T>(options: readonly T[]): T => options[Math.floor(random() * options.length)] as T;
  const woman = random() < 0.52;
  const farmer = ['plant', 'reap', 'bundle', 'pick', 'water', 'rake'].includes(task);
  const hair: FolkHair = child
    ? pick(woman ? ['pigtails', 'bob', 'long'] : ['short', 'short', 'curly'])
    : woman
      ? pick(['bun', 'long', 'bob', 'bun', 'curly'])
      : pick(old ? ['balding', 'bald', 'short'] : ['short', 'short', 'curly', 'balding']);
  const chosenHat: FolkHat =
    hat ??
    (farmer
      ? pick(['leaf', 'leaf', 'leaf', 'scarf'])
      : pick(['none', 'none', 'none', 'leaf', 'cap', 'scarf']));
  const look: FolkLook = {
    scale: child ? 0.86 + random() * 0.14 : 1.12 + random() * 0.2 - (old ? 0.06 : 0),
    headScale: child ? 1 : 0.8 + random() * 0.08,
    build: child ? 0.92 + random() * 0.12 : 0.9 + random() * 0.34,
    hair,
    hat: chosenHat,
    top: child
      ? pick(['shirt', 'vest'])
      : woman
        ? pick(['blouse', 'tunic', 'blouse'])
        : pick(['shirt', 'shirt', 'vest']),
    rolled: farmer || (child && random() < 0.7),
    hold: holdOf({ hold, task }),
    face: {
      eyes: pick(['round', 'smiling', 'narrow', 'wide', 'round']),
      brows: pick(['thin', 'thick', 'raised', 'slanted']),
      mouth: pick(['smile', 'grin', 'open', 'small']),
      beard:
        woman || child
          ? 'none'
          : pick(['none', 'none', 'moustache', 'goatee', old ? 'full' : 'moustache']),
      nose: 0.75 + random() * 0.6,
      glasses: random() < (old ? 0.4 : 0.12),
      blush: woman || child || random() < 0.2,
      old,
      mole: pick([-1, 0, 0, 0, 0, 1]),
    },
    colors: {
      skin: pick(SKINS),
      hair: pick(old ? GREY : HAIR),
      top: pick(TOPS),
      trim: pick(TRIMS),
      legs: pick(LEGS),
      hat: pick(CAPS),
    },
  };
  const dressed = robe ? { ...look, ...inRobe(look, robe, hat) } : look;
  if (task === 'sleep')
    return { ...dressed, face: { ...dressed.face, eyes: 'smiling', mouth: 'small' } };
  if (task !== 'pray' && task !== 'kneel' && task !== 'chant') return dressed;
  // Whoever prays has their eyes closed and nothing on their mind; a robe is folded under the knees.
  const { face, top } = dressed;
  return {
    ...dressed,
    top: task === 'pray' ? top : 'blouse',
    face: {
      ...face,
      eyes: 'smiling',
      brows: face.brows === 'slanted' ? 'thin' : face.brows,
      mouth: face.mouth === 'smile' ? 'smile' : 'small',
    },
  };
}

/** The same person in a long robe; whoever lives at the pagoda has their head shaved. */
function inRobe(
  { face, colors, hair }: FolkLook,
  robe: FolkRobe,
  hat: FolkHat = 'none',
): Pick<FolkLook, 'hair' | 'hat' | 'top' | 'rolled' | 'face' | 'colors'> {
  const { top, trim } = ROBES[robe];
  return {
    hair: robe === 'monk' ? 'bald' : hair,
    hat,
    top: 'tunic',
    rolled: false,
    face: robe === 'monk' ? { ...face, beard: 'none' } : face,
    colors: { ...colors, top, trim, legs: top },
  };
}

const ROBES: Readonly<Record<FolkRobe, { readonly top: string; readonly trim: string }>> = {
  monk: { top: '#94592C', trim: '#E9A93A' },
  lay: { top: '#93A3B1', trim: '#7F90A0' },
};

/** What goes with a task, if nothing else is said. */
const HOLDS: Readonly<Record<FolkTask, FolkHold>> = {
  plant: 'seedlings',
  reap: 'sickle',
  bundle: 'sheaf',
  carry: 'pole',
  pick: 'creel',
  water: 'can',
  rake: 'rake',
  weave: 'weaving',
  splash: 'none',
  swim: 'none',
  float: 'ring',
  volley: 'none',
  stroll: 'none',
  sell: 'none',
  chat: 'none',
  sit: 'bowl',
  lounge: 'none',
  sweep: 'broom',
  row: 'oar',
  play: 'none',
  cook: 'ladle',
  serve: 'tray',
  sing: 'microphone',
  dance: 'none',
  pray: 'incense',
  kneel: 'none',
  chant: 'mallet',
  sleep: 'none',
};

/** A box round everybody of a group, wherever their way takes them. */
export function boundsOf({ people }: FolkGroup): Bounds {
  const spots = people.flatMap(({ x, z, route = [] }) => [[x, z] as const, ...route]);
  return {
    minX: Math.min(...spots.map(([x]) => x)),
    maxX: Math.max(...spots.map(([x]) => x)),
    minZ: Math.min(...spots.map(([, z]) => z)),
    maxZ: Math.max(...spots.map(([, z]) => z)),
  };
}
