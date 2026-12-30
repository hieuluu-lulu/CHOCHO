import { PACK_CONFIG } from '../../data/pack';

const { naps, pace, seen, heard, sight, dulled, racket } = PACK_CONFIG;

/** A number from 0 to 1 for each whole number of a round, the same in every window. */
function chance(round: number, index: number): number {
  let mixed = Math.imul(round + 1, 0x9e3779b1) ^ Math.imul(index + 1, 0x85ebca6b);
  mixed = Math.imul(mixed ^ (mixed >>> 15), 0xc2b2ae35);
  return ((mixed ^ (mixed >>> 13)) >>> 0) / 4294967296;
}

/**
 * Whether the big one has nodded off, `time` seconds into a round. It goes by nothing else, so that
 * friends see it asleep, and wide awake, at the same time.
 */
export function napsAt(round: number, time: number): boolean {
  const [least, most] = naps.awake;
  let left = time;
  for (let index = 0; left >= 0; index += 2) {
    left -= naps.least + (naps.most - naps.least) * chance(round, index);
    if (left < 0) return true;
    left -= least + (most - least) * chance(round, index + 1);
  }
  return false;
}

/** Whoever may be noticed, as one dog has them. */
export interface Trespass {
  readonly speed: number;
  /** Taking something out of the heap. */
  readonly taking: boolean;
  readonly distance: number;
  /** How far they are to the side of where the dog looks, and whether nothing is in between. */
  readonly aside: number;
  readonly visible: boolean;
}

/** What the dog has its mind on, and what kind of a dog it is. */
export interface Alertness {
  readonly sight: number;
  readonly ears: number;
  readonly asleep: boolean;
  /** Lying awake it looks round. */
  readonly round: boolean;
  readonly begs: boolean;
  readonly whistled: boolean;
}

const share = (value: number): number => Math.min(Math.max(value, 0), 1);
const mix = (from: number, to: number, by: number): number => from + (to - from) * by;

/** How much surer a dog gets of somebody in a second; 0 if it notices nothing. */
export function noticeRate(who: Trespass, dog: Alertness): number {
  const { speed, distance } = who;
  const moves = speed > pace.still;
  const runs = share((speed - pace.tiptoe) / (pace.running - pace.tiptoe));
  const mind =
    (dog.asleep ? dulled.asleep : 1) *
    (dog.begs ? dulled.begging : 1) *
    (dog.whistled ? dulled.whistled : 1);

  let ears = 0;
  if (moves || who.taking) {
    const quiet = who.taking && !moves ? heard.taking : heard.tiptoe;
    const reach = mix(quiet.reach, heard.running.reach, runs) * dog.ears;
    const close = share(1.3 * (1 - distance / reach));
    ears = mix(quiet.rate, heard.running.rate, runs) * close * Math.max(mind, runs * racket);
  }

  const wide = dog.round ? sight.round : sight.angle;
  const ahead = Math.abs(who.aside) < wide || distance < sight.near;
  if (dog.asleep || !who.visible || !ahead || distance > dog.sight) return ears;
  let eyes = 0;
  if (moves) eyes = mix(seen.tiptoe, seen.running, runs);
  else if (who.taking) eyes = seen.taking;
  // A dog sees what moves. Whoever freezes is part of the hedge, unless it is right before its nose.
  else if (distance < seen.stillWithin) eyes = seen.still;
  return Math.max(ears, eyes * (0.35 + 0.8 * (1 - distance / dog.sight)) * mind);
}
