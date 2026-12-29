import { oneOf, type Fields } from './reading.ts';

/**
 * Chụp hình chung: what is told of a camera on its tripod. No picture ever goes over the wire:
 * everybody is told where the camera stands and that it is about to go off, and the window of
 * whoever is before it takes the picture itself.
 */

/** Where a camera stands, which way it looks, up for positive, and how wide it sees, in radians. */
export interface CameraPose {
  readonly x: number;
  /** The ground that the tripod stands on. */
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly pitch: number;
  /** From the upper edge of the picture to the lower one. */
  readonly view: number;
}

/** `set`: it stands here now, or looks elsewhere. `snap`: smile! `away`: it is folded up. */
export const PHOTO_ACTS = ['set', 'snap', 'away'] as const;
export type PhotoAct = (typeof PHOTO_ACTS)[number];

export type PhotoRequest =
  | { readonly act: 'set' | 'snap'; readonly pose: CameraPose }
  | { readonly act: 'away'; readonly pose: null };

/** Seconds from the press on the button to the picture, the same in every window. */
export const PHOTO_COUNTDOWN = 4;
/** So much later, at the earliest, the same camera goes off again. */
const PAUSE = PHOTO_COUNTDOWN + 1;

/** What a pose can be: nobody's camera hangs in the sky or stands on its head. */
const LIMITS = {
  x: [-2000, 2000],
  y: [-50, 200],
  z: [-2000, 2000],
  yaw: [-7, 7],
  pitch: [-1.2, 1.2],
  view: [0.2, 1.4],
} as const satisfies Record<keyof CameraPose, readonly [number, number]>;

function readPose(sent: unknown): CameraPose | null {
  if (typeof sent !== 'object' || sent === null) return null;
  const { x, y, z, yaw, pitch, view } = sent as Fields;
  const within = (value: unknown, [least, most]: readonly [number, number]): value is number =>
    typeof value === 'number' && value >= least && value <= most;
  if (!within(x, LIMITS.x) || !within(y, LIMITS.y) || !within(z, LIMITS.z)) return null;
  if (!within(yaw, LIMITS.yaw) || !within(pitch, LIMITS.pitch) || !within(view, LIMITS.view))
    return null;
  return { x, y, z, yaw, pitch, view };
}

/** What somebody wants of their camera; null for anything that makes no sense. */
export function readPhotoRequest(sent: Fields): PhotoRequest | null {
  const act = oneOf(PHOTO_ACTS, sent.act);
  if (!act) return null;
  if (act === 'away') return { act, pose: null };
  const pose = readPose(sent.pose);
  return pose && { act, pose };
}

const THOUSAND = 1000;
const short = (value: number): number => Math.round(value * THOUSAND) / THOUSAND;

/** A pose as it is told: to the millimeter, which nobody sees, and in few letters. */
export function shortPose({ x, y, z, yaw, pitch, view }: CameraPose): CameraPose {
  return {
    ...{ x: short(x), y: short(y), z: short(z) },
    ...{ yaw: short(Math.atan2(Math.sin(yaw), Math.cos(yaw))) },
    ...{ pitch: short(pitch), view: short(view) },
  };
}

/** The cameras that stand about in a room, one to each place at most: the room keeps them. */
export class Tripods {
  readonly #poses = new Map<number, CameraPose>();
  /** Until when, in seconds, a camera that has just been set off cannot be set off again. */
  readonly #ready = new Map<number, number>();

  /** Those that stand now, for whoever comes later. */
  get standing(): readonly (readonly [seat: number, pose: CameraPose])[] {
    return [...this.#poses];
  }

  /** Whether everybody is to be told of it. */
  take(seat: number, { act, pose }: PhotoRequest, now: number): boolean {
    if (act === 'away') return this.fold(seat);
    if (act === 'snap') {
      if (now < (this.#ready.get(seat) ?? -Infinity)) return false;
      this.#ready.set(seat, now + PAUSE);
    }
    this.#poses.set(seat, pose);
    return true;
  }

  /** Whoever goes takes their camera with them. Returns whether they had one there. */
  fold(seat: number): boolean {
    return this.#poses.delete(seat);
  }

  /** Whoever gets this place next has a camera of their own. */
  forget(seat: number): boolean {
    this.#ready.delete(seat);
    return this.fold(seat);
  }
}
