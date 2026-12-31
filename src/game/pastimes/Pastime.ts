import type { Vector3 } from 'three';
import type { PastimeAction, PastimeId } from '../../data/pastimes';
import type { Posture } from '../entities/Player/PlayerAnimator';
import type { Point3 } from '../physics/CollisionWorld';
import type { Purse } from '../systems/Purse';

/** Whoever does something: a `PlayerController` is one. */
export interface Performer {
  /** Feet position. */
  readonly position: Vector3;
  readonly facing: number;
  readonly horizontalSpeed: number;
  readonly grounded?: boolean;
  face(facing: number): void;
  /** Taken along by something, for this step. */
  carry(position: Vector3, velocity: Vector3, facing: number): void;
  placeAt(position: Vector3, facing: number): void;
}

/** What somebody asks for while they are carried: a direction, relative to where they look. */
export interface Steering {
  readonly moveX: number;
  readonly moveY: number;
  readonly cameraYaw: number;
}

/** What can be heard or seen of a pastime at the moment it happens. */
export type PastimeEvent =
  | 'cast-off'
  | 'stroke'
  | 'moored'
  | 'bail'
  /** Somebody calls for a boat; a passenger rows along with a paddle. */
  | 'hail'
  | 'paddle'
  | 'cast'
  | 'plop'
  | 'nibble'
  | 'bite'
  | 'catch'
  | 'miss'
  | 'launch'
  | 'tug'
  | 'reel'
  | 'landed'
  | 'beat'
  | 'plant'
  | 'perch'
  | 'tune'
  /** Football: kick-off, a kick, one into thin air, the ball at somebody's feet. */
  | 'whistle'
  | 'kick'
  | 'swing'
  | 'touch'
  /** Somebody who stands free wants the ball. */
  | 'callBall'
  /** The ball meets a post, or a keeper's hands. */
  | 'post'
  | 'save'
  | 'goal'
  | 'conceded'
  | 'won'
  | 'lost'
  /** For the feast: a gift is taken along from a stall. At it: a helping is served, and eaten. */
  | 'take'
  | 'serve'
  | 'eat'
  /**
   * At the pagoda: incense is lit, its flame shaken out, and the sticks put into the sand; a bow
   * on one's knees; a tray is raised, and put down on the altar.
   */
  | 'light'
  | 'shake'
  | 'burn'
  | 'bow'
  | 'raise'
  | 'offer'
  /** Money changes hands. */
  | 'coins'
  /** Tea leaves are plucked; somebody without money asks for work. */
  | 'pluck'
  | 'ask'
  /** At home: into bed, up with the sun, and into other clothes. */
  | 'lie'
  | 'wake'
  | 'dress'
  /** In the garden: seed goes into a bed, water onto it, and what is ripe into the basket. */
  | 'sow'
  | 'water'
  | 'harvest'
  /** With a puppy: it yaps, is taken in, fed, petted, and told to do something. */
  | 'yip'
  | 'adopt'
  | 'feed'
  | 'pet'
  | 'command'
  /** At the board: stones are taken up, one falls onto a square, and what is won is raked in. */
  | 'scoop'
  | 'stone'
  | 'gather'
  /**
   * Trốn tìm: into other clothes, or out of them; a toot on a clay whistle; an arm goes out, at a
   * stranger, or at one of them; and the player is found.
   */
  | 'disguise'
  | 'toot'
  | 'point'
  | 'mistaken'
  | 'spotted'
  | 'caught'
  /**
   * Hái trộm rau: in they go; something comes out of the earth, or drops into the basket; bà Tám
   * has seen the player, Ê!; and the player who watches has got hold of somebody.
   */
  | 'begin'
  | 'snatch'
  | 'unload'
  | 'alarm'
  | 'nab'
  /** Kéo co: hò, dô; ta! with the drum; a pull on the rope; and down go all those who have lost. */
  | 'chant'
  | 'thump'
  | 'heave'
  | 'topple'
  /**
   * Tết: something is laid into the leaves of a cake, the cake falls into the pot, and the lion has
   * got hold of the envelope.
   */
  | 'fold'
  | 'boil'
  | 'snap'
  /** The whole class of the village school cheers. */
  | 'cheer'
  /**
   * In one's own field: a stroke of the hoe, the can tipped over a bed, weeds pulled out of the mud,
   * and the sickle; and whoever scolded has let it go.
   */
  | 'dig'
  | 'pour'
  | 'weed'
  | 'reap'
  | 'forgiven'
  /**
   * A red cloth is waved, a buffalo comes at a gallop, and off somebody flies; a broom is taken;
   * something is picked up, or handed over; a cat purrs, and grain is strewn.
   */
  | 'taunt'
  | 'charge'
  | 'toss'
  | 'broom'
  | 'pick'
  | 'give'
  | 'purr'
  | 'strew'
  /** Đua xe đạp: through a gate, through the ribbon; and hands clap for whoever has come in. */
  | 'gate'
  | 'ribbon'
  | 'applaud'
  /** The parents of a friend are greeted, with folded arms. */
  | 'greet'
  /**
   * Bài chòi: a foot on a rung of the ladder, a knock on the mõ, and a stroke on the drum of the
   * band, softly, under a verse.
   */
  | 'rung'
  | 'strike'
  | 'tap'
  /** Lấy lại dép: the fish is waved at the gate; and a whistle on two fingers from the bricks. */
  | 'dangle'
  | 'whistleOut'
  /**
   * With hens, ducks and pigs: the cage is opened; bran into the bucket, and into the trough; an egg
   * out of the straw; a pig is scrubbed, scratched, and shakes itself; one is out, somebody throws
   * themselves at it, it slips out of their arms, or they have it; and it is back in its sty.
   */
  | 'uncage'
  | 'ladle'
  | 'bran'
  | 'egg'
  | 'scrub'
  | 'scratch'
  | 'shakeOff'
  | 'breakOut'
  | 'lunge'
  | 'slip'
  | 'hold'
  | 'penned'
  /** It has been done the way it is done: worth remembering. */
  | 'done';
export type OnPastime = (event: PastimeEvent, id: PastimeId) => void;

/**
 * One thing to do in the village, like fishing: where it can be begun, what "interact" does for
 * it, and how it goes on. Each is simulation only and knows nothing of the others; the
 * `PastimeSystem` sees to it that one is done at a time.
 */
export interface Pastime {
  readonly id: PastimeId;
  /** Whether somebody is in the middle of it. */
  readonly active: boolean;
  /** Whether somebody is told how it stands, though they are free to do anything else. */
  readonly attended?: boolean;
  /** Whether it goes on with a dog after them, because dogs have a part in it; else it does not. */
  readonly braves?: boolean;
  /** Whether they go where it goes, standing or sitting, instead of walking. */
  readonly carries: 'standing' | Posture | null;
  /** What "interact" would do for it now; null when there is nothing to do but wait. */
  readonly action: PastimeAction | null;
  /** What that is about; the UI has a name for it. */
  readonly target: string;
  /** Whom the line that is told is about, by name; nobody for most. */
  readonly subject?: string | null;
  /** What the action costs, or brings in, in đồng; nothing for most. */
  readonly amount?: number | null;
  /** What the button that throws sandals does for it instead; none for most. */
  readonly other?: PastimeAction | null;
  /** The same for whoever stands near and has not begun: a second thing to do there; none for most. */
  readonly offers?: PastimeAction | null;
  /** What is told about it while it goes on: which line, how much of how many, and how full. */
  readonly line: string;
  readonly count: number | null;
  readonly total: number | null;
  /** From 0 to 1. */
  readonly gauge: number | null;
  /** How far whoever stands there is from beginning it; Infinity if they cannot. */
  distanceFrom(player: Point3, riding: boolean): number;
  interact(player: Performer): void;
  /** Does what `other` says, or `offers`. */
  interactOther?(player: Performer): void;
  update(dt: number, player: Performer, steering: Steering): void;
  /** Broken off, e.g. because a dog gives chase. */
  leave(): void;
  /** Everything is back where it belongs. */
  reset(): void;
}

/** Whoever is paid for work, and remembers what they are about; the player's `Purse` is one. */
export type Earner = Pick<Purse, 'earn' | 'jobs' | 'note'>;

/** Distance over the ground between somebody and a spot. */
export function away(
  { x, z }: { readonly x: number; readonly z: number },
  spot: { readonly x: number; readonly z: number },
): number {
  return Math.hypot(x - spot.x, z - spot.z);
}
