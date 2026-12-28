import { MathUtils } from 'three';

/** What the lion does with itself, beside getting along. */
export interface LionMoves {
  /** How far its front feet are from its spot: ahead, and to its left, in meters. */
  ahead: number;
  aside: number;
  /** How far the front one is lifted up by the one behind, and how low both crouch, 0 to 1. */
  lift: number;
  crouch: number;
  /** The head: up, to the left, and tipped to its right for positive. */
  nod: number;
  turn: number;
  roll: number;
  /** How wide the mouth is open, and how far the lids are down, 0 to 1. */
  mouth: number;
  lid: number;
  /** How much the feet step on the spot, 0 to 1. */
  trample: number;
}

export const stillLion = (): LionMoves => ({
  ...{ ahead: 0, aside: 0, lift: 0, crouch: 0, nod: 0, turn: 0, roll: 0 },
  ...{ mouth: 0, lid: 0, trample: 0 },
});

/** The drum beats so often in a second, on the way and in a dance. */
export const DRUM_BEATS = { walk: 1.9, dance: 2.4 } as const;

const { sin, cos, abs, PI } = Math;
const { smoothstep, lerp } = MathUtils;
/** A turn on the spot is this wide. */
const ROUND = 1.05;

/** 1 between two moments, and eased at both ends of that. */
const during = (time: number, from: number, to: number, ease = 0.4): number =>
  smoothstep(time, from, from + ease) * (1 - smoothstep(time, to - ease, to));
/** Shut for a moment, every so often. */
const blink = (time: number, every: number): number => {
  const at = time % every;
  return smoothstep(at, 0, 0.08) * (1 - smoothstep(at, 0.14, 0.26));
};

/** On the way: it looks to both sides of the road, and its mouth claps with the drum. */
export function strut(time: number, out: LionMoves): LionMoves {
  const beat = time * DRUM_BEATS.walk * PI;
  out.ahead = out.lift = 0;
  out.aside = sin(beat * 0.5) * 0.12;
  out.crouch = 0.06 + abs(sin(beat)) * 0.08;
  out.nod = sin(beat) * 0.12;
  out.turn = sin(time * 0.9) * 0.42 + sin(beat * 0.5) * 0.1;
  out.roll = sin(beat * 0.5) * 0.16;
  out.mouth = smoothstep(sin(beat), 0.2, 0.9) * 0.55;
  out.lid = blink(time, 2.6);
  out.trample = 0;
  return out;
}

/**
 * The dance, some seconds after it has begun: three bows, a zigzag, up on its hind legs, once
 * round, low over the ground to see what lies there, up again, and a good shake.
 */
export function danceAt(time: number, out: LionMoves): LionMoves {
  const beat = time * DRUM_BEATS.dance * PI;
  const bows = during(time, 0.2, 3.4);
  const zigzag = during(time, 3.4, 9);
  const up = Math.max(during(time, 9, 12.2, 0.5), during(time, 20.4, 22.8, 0.45));
  const round = during(time, 12.2, 16.8);
  const low = during(time, 16.8, 20.4, 0.6);
  const shake = during(time, 22.9, 25.8);

  const bow = sin(((time - 0.2) / 3.2) * PI * 3) ** 2 * bows;
  const sweep = sin(((time - 3.4) / 5.6) * PI * 4);
  const turned = smoothstep(time, 12.3, 16.7) * PI * 2;
  out.ahead = sin(turned) * ROUND + zigzag * (0.25 + abs(sweep) * 0.35) - up * 0.3 + low * 0.35;
  out.aside = (1 - cos(turned)) * ROUND + sweep * zigzag * 0.85;
  out.lift = up;
  out.crouch = bow * 0.7 + low * 0.95 + zigzag * abs(sin(beat)) * 0.22 + shake * 0.2;
  out.nod =
    lerp(0.18, -0.75, bow) * bows +
    zigzag * sin(beat) * 0.2 +
    up * (0.18 + sin(beat) * 0.12) -
    low * (0.28 + sin(time * 9) * 0.07);
  out.turn = zigzag * sweep * 0.55 + up * sin(time * 4.4) * 0.6 + low * sin(time * 2.3) * 0.75;
  out.roll =
    zigzag * sin(beat * 0.5) * 0.32 +
    round * 0.2 +
    low * sin(time * 1.7) * 0.3 +
    shake * sin(time * 24) * 0.34;
  out.mouth =
    bows * (1 - bow) * 0.8 +
    (zigzag + round) * smoothstep(sin(beat), 0, 0.8) * 0.8 +
    up * (0.75 + sin(beat) * 0.25) +
    low * smoothstep(sin(time * 5), 0.3, 0.9) * 0.4 +
    shake * abs(sin(time * 12)) * 0.6;
  out.lid = Math.max(blink(time, 1.7), low * 0.45, bow * 0.8);
  out.trample = Math.max(zigzag, round, shake) * 0.9 + bows * 0.3;
  return out;
}

/** Somebody holds out an envelope: up to it, a snap, and three bows for it. */
export function treatAt(time: number, snap: number, bows: number, out: LionMoves): LionMoves {
  const bite = during(time, snap - 0.75, snap + 0.3, 0.32);
  const thanks = time - snap - 0.3;
  const bow = thanks > 0 && thanks < bows ? sin((thanks / bows) * PI * 3) ** 2 : 0;
  const chew = during(time, snap, snap + 1.3, 0.2);
  out.ahead = bite * 0.3;
  out.aside = 0;
  out.lift = 0;
  out.crouch = 0.3 + bite * 0.12 + bow * 0.55;
  out.nod = bite * 0.12 - bow * 0.8;
  out.turn = 0;
  out.roll = (1 - bite) * sin(time * 5) * 0.12 * (1 - bow);
  // Wide open until it has got hold of it.
  out.mouth = time < snap ? smoothstep(time, 0.2, snap - 0.35) : chew * abs(sin(time * 13)) * 0.4;
  out.lid = Math.max(chew * 0.55, bow * 0.9);
  out.trample = 0.35;
  return out;
}
