import { MathUtils } from 'three';
import { FAIR_CONFIG, FAIR_HOURS, type LanternKind } from '../../../data/fair';
import type { Spot } from '../../navigation/Spot';
import type { Stand } from '../group/Stand';

/** Rước đèn: where everybody in the procession is at any moment, the same for all who look. */

/** A corner of the way, and how much room there is to either side of its middle from there on. */
export interface WalkCorner extends Spot {
  readonly room?: number;
}

export interface Procession {
  /** From where the last of them lines up, all the way round, to where they part. */
  readonly corners: readonly WalkCorner[];
  /** Where each of them waits before that, and goes back to, by their order in the line. */
  readonly stands: readonly Stand[];
}

/** A spot on the way, and which way one goes there. */
export interface WalkSpot {
  x: number;
  z: number;
  yaw: number;
  /** How far one may be beside it. */
  room: number;
}
export const createWalkSpot = (): WalkSpot => ({ x: 0, z: 0, yaw: 0, room: 0 });

/** Somebody in the line: so far behind its head, and so far to the left of its middle. */
export interface Marcher {
  readonly role: 'drum' | 'child' | 'elder';
  /** Fixes what they look like. */
  readonly seed: number;
  readonly behind: number;
  readonly aside: number;
  readonly lantern: LanternKind | null;
  /** Cannot keep still, runs ahead to the drum and lets the others catch up again. */
  readonly restless?: true;
}

/** The drum in front, then two by two; and one child who is everywhere. */
export const MARCHERS: readonly Marcher[] = [
  { role: 'drum', seed: 6104, behind: 0, aside: 0, lantern: null },
  { role: 'child', seed: 6120, behind: 1.75, aside: 0.45, lantern: 'star' },
  { role: 'child', seed: 6116, behind: 1.95, aside: -0.45, lantern: 'carp' },
  { role: 'child', seed: 6143, behind: 3.2, aside: 0.45, lantern: 'rabbit' },
  { role: 'child', seed: 6128, behind: 3.35, aside: -0.45, lantern: 'dog' },
  { role: 'elder', seed: 6258, behind: 4.75, aside: 0.45, lantern: 'round' },
  { role: 'child', seed: 6107, behind: 4.6, aside: -0.45, lantern: 'star' },
  { role: 'child', seed: 6124, behind: 6, aside: 0.45, lantern: 'carp' },
  { role: 'child', seed: 6145, behind: 6.15, aside: -0.45, lantern: 'rabbit' },
  { role: 'elder', seed: 6259, behind: 7.5, aside: 0.45, lantern: 'star' },
  { role: 'elder', seed: 6241, behind: 7.6, aside: -0.45, lantern: 'round' },
  { role: 'child', seed: 6152, behind: 3.95, aside: 1.05, lantern: 'dog', restless: true },
];
/** How long the line is, and how far behind it the puppies trot. */
export const LINE_LENGTH = Math.max(...MARCHERS.map(({ behind }) => behind));
export const PUPPIES = [
  { owner: 9, coat: 'golden', behind: 1.1, aside: 0.35 },
  { owner: 10, coat: 'patched', behind: 1.5, aside: -0.3 },
] as const;

const { pace, beside } = FAIR_CONFIG.parade;
/** They line up so many seconds before they set off. */
export const LINES_UP = 10;
/** The last of them stands so far down the way as they do. */
const FIRST_STEP = 0.6;
/**
 * The restless one goes so far ahead and back again, in so many seconds. So far before it gets
 * narrow they stop that, and then they come in between the others.
 */
const RESTLESS = { reach: 3.9, takes: 15, calms: 9, comesIn: 3 } as const;
/** Corners are cut in a bend that begins so far before them. */
const BEND = 2;
/** The way is kept as spots that lie so far apart. */
const PITCH = 0.2;
/** Where it gets narrow, so much of the room goes with every meter. */
const CLOSES = 0.25;

/** The way from corner to corner, round in every bend, and measured in meters. */
export class LanternWay {
  readonly length: number;
  /** From where to where there is only room for two abreast. */
  readonly #narrow: readonly [from: number, to: number];
  readonly #x: readonly number[];
  readonly #z: readonly number[];
  readonly #room: readonly number[];

  constructor(corners: readonly WalkCorner[]) {
    const rough = rounded(corners);
    const [x, z, room]: [number[], number[], number[]] = [[], [], []];
    let [gone, due] = [0, 0];
    rough.forEach((to, index) => {
      const from = rough[index - 1] ?? to;
      const long = Math.hypot(to.x - from.x, to.z - from.z);
      for (; due <= gone + long; due += PITCH) {
        const share = long > 0 ? (due - gone) / long : 0;
        x.push(MathUtils.lerp(from.x, to.x, share));
        z.push(MathUtils.lerp(from.z, to.z, share));
        room.push(from.room);
      }
      gone += long;
    });
    const narrow = room.map((wide) => wide < ROOMY);
    this.#narrow = [narrow.indexOf(true) * PITCH, narrow.lastIndexOf(true) * PITCH];
    // Whoever goes beside the middle comes in little by little before it gets narrow.
    const closing = (index: number, next: number): void => {
      room[index] = Math.min(room[index] ?? 0, (room[next] ?? 0) + PITCH * CLOSES);
    };
    for (let index = room.length - 2; index >= 0; index--) closing(index, index + 1);
    for (let index = 1; index < room.length; index++) closing(index, index - 1);
    [this.#x, this.#z, this.#room] = [x, z, room];
    this.length = (x.length - 1) * PITCH;
  }

  /** How far it is from there to where it gets narrow, or since it was. */
  toNarrow(meters: number): number {
    const [from, to] = this.#narrow;
    return Math.max(from - meters, meters - to, 0);
  }

  /** Where one is who has gone so many meters. */
  at(meters: number, out: WalkSpot): WalkSpot {
    const [x, z] = [this.#x, this.#z];
    const at = MathUtils.clamp(meters / PITCH, 0, x.length - 1.001);
    const index = Math.floor(at);
    const [ax, az, bx, bz] = [x[index] ?? 0, z[index] ?? 0, x[index + 1] ?? 0, z[index + 1] ?? 0];
    out.x = MathUtils.lerp(ax, bx, at - index);
    out.z = MathUtils.lerp(az, bz, at - index);
    out.yaw = Math.atan2(ax - bx, az - bz);
    out.room = this.#room[index] ?? 0;
    return out;
  }
}

/** So far beside the middle there is room on a lane, unless a corner says otherwise. */
const ROOMY = 1.15;

function rounded(corners: readonly WalkCorner[]): (Spot & { readonly room: number })[] {
  return corners.flatMap((corner, index) => {
    const [before, after] = [corners[index - 1], corners[index + 1]];
    const { x, z, room = ROOMY } = corner;
    if (!before || !after) return [{ x, z, room }];
    const towards = (to: Spot): Spot => {
      const long = Math.hypot(to.x - x, to.z - z);
      const share = Math.min(BEND, long / 2) / long;
      return { x: x + (to.x - x) * share, z: z + (to.z - z) * share };
    };
    const [from, to] = [towards(before), towards(after)];
    const narrow = Math.min(room, before.room ?? ROOMY);
    return Array.from({ length: 9 }, (_, step) => {
      const share = step / 8;
      const [a, b, c] = [(1 - share) ** 2, 2 * share * (1 - share), share ** 2];
      return {
        x: from.x * a + x * b + to.x * c,
        z: from.z * a + z * b + to.z * c,
        room: step < 8 ? narrow : room,
      };
    });
  });
}

/** How far the drum has come, `seconds` after they set off; before that it waits. */
export const headAt = (seconds: number): number =>
  FIRST_STEP + LINE_LENGTH + pace * Math.max(seconds, 0);

/** And one of the others. */
export function metersOf(way: LanternWay, { behind, restless }: Marcher, seconds: number): number {
  const meters = headAt(seconds) - behind;
  if (!restless || seconds <= 0) return meters;
  const { reach, takes, calms, comesIn } = RESTLESS;
  const free = MathUtils.smoothstep(way.toNarrow(meters), comesIn, calms);
  return meters + Math.sin((seconds / takes) * Math.PI * 2) * reach * free;
}

/** So far to the left of the middle, as far as there is room. */
export function stepAside(spot: WalkSpot, aside: number): WalkSpot {
  const off = MathUtils.clamp(aside, -spot.room, spot.room);
  spot.x -= Math.cos(spot.yaw) * off;
  spot.z += Math.sin(spot.yaw) * off;
  return spot;
}

/** Where one of them goes who has come so far, and has to go so much farther to the left just now. */
export function spotOf(
  way: LanternWay,
  { aside, restless }: Marcher,
  meters: number,
  dodge: number,
  out: WalkSpot,
): WalkSpot {
  const comesIn = restless ? MathUtils.smoothstep(way.toNarrow(meters), 0, RESTLESS.comesIn) : 1;
  return stepAside(way.at(meters, out), aside * comesIn + dodge);
}

/** Where one of them is; past the end of the way they are back, and part. */
export const placeOf = (
  way: LanternWay,
  marcher: Marcher,
  seconds: number,
  out: WalkSpot,
): WalkSpot => spotOf(way, marcher, metersOf(way, marcher, seconds), 0, out);

/** Seconds since they have set off; below 0 while they line up, and null as long as there is none. */
export function walkTime(tonight: boolean, hour: number): number | null {
  const [from, to] = FAIR_HOURS.parade;
  return tonight && hour >= from - LINES_UP && hour < to ? hour - from : null;
}

const spare = createWalkSpot();

/** How far somebody is from the nearest of them. */
export function awayFromLine(way: LanternWay, seconds: number, { x, z }: Spot): number {
  let nearest = Infinity;
  for (const marcher of MARCHERS) {
    const spot = placeOf(way, marcher, seconds, spare);
    nearest = Math.min(nearest, Math.hypot(spot.x - x, spot.z - z));
  }
  return nearest;
}

/** Whether somebody goes along with them. */
export const isBeside = (way: LanternWay, seconds: number, spot: Spot): boolean =>
  awayFromLine(way, seconds, spot) <= beside;
