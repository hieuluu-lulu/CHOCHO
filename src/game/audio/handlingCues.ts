import type { Voice } from './audioEngine';

/** What is heard of somebody who looks after animals: what they pour, strew, scrub and fall into. */
export const HANDLING_CUES = {
  /** A few grains of rice patter down on trodden earth; it is heard again for as long as they do. */
  grain: [0, 0.035, 0.08, 0.13].map((at, index) => ({
    ...{ noise: 'bandpass', frequency: 4200 - (index % 3) * 700, q: 1.8, at },
    ...{ duration: 0.02, level: 0.16 - index * 0.02 },
  })),
  /** Bran and water slide out of a bucket and into the trough. */
  slop: [
    { noise: 'lowpass', frequency: 1050, slideTo: 420, at: 0, duration: 0.42, level: 0.2 },
    { wave: 'sine', frequency: 180, slideTo: 95, at: 0.05, duration: 0.13, level: 0.08 },
    { wave: 'sine', frequency: 230, slideTo: 120, at: 0.24, duration: 0.12, level: 0.06 },
  ],
  /** A coconut dipper of water runs down a broad back. */
  trickle: [
    {
      noise: 'bandpass',
      frequency: 2300,
      slideTo: 1000,
      q: 0.7,
      at: 0,
      duration: 0.4,
      level: 0.12,
    },
    { wave: 'sine', frequency: 520, slideTo: 830, at: 0.08, duration: 0.05, level: 0.05 },
    { wave: 'sine', frequency: 680, slideTo: 980, at: 0.2, duration: 0.05, level: 0.045 },
    { wave: 'sine', frequency: 460, slideTo: 760, at: 0.31, duration: 0.05, level: 0.04 },
  ],
  /** A loofah goes over wet bristles, there and back, and it foams. */
  scrub: [
    {
      noise: 'bandpass',
      frequency: 2500,
      slideTo: 1500,
      q: 0.9,
      at: 0,
      duration: 0.14,
      level: 0.1,
    },
    {
      ...{ noise: 'bandpass', frequency: 1500, slideTo: 2800, q: 0.9, at: 0.17 },
      ...{ duration: 0.13, level: 0.09 },
    },
    { wave: 'sine', frequency: 980, slideTo: 1420, at: 0.12, duration: 0.03, level: 0.03 },
  ],
  /** Somebody comes down in the mud on their belly; and it does not want to let go of them. */
  squelch: [
    { noise: 'lowpass', frequency: 620, slideTo: 170, at: 0, duration: 0.26, level: 0.26 },
    { wave: 'sine', frequency: 135, slideTo: 58, at: 0, duration: 0.17, level: 0.16 },
    {
      noise: 'bandpass',
      frequency: 330,
      slideTo: 1150,
      q: 3,
      at: 0.2,
      duration: 0.17,
      level: 0.13,
    },
    { wave: 'sine', frequency: 120, slideTo: 260, at: 0.22, duration: 0.12, level: 0.06 },
  ],
  /** Coconut shell against an old bucket of tin. */
  bucket: [
    { wave: 'triangle', frequency: 415, slideTo: 380, at: 0, duration: 0.17, level: 0.1 },
    { wave: 'sine', frequency: 1130, slideTo: 1090, at: 0, duration: 0.2, level: 0.035 },
    { noise: 'bandpass', frequency: 1700, q: 1.4, at: 0, duration: 0.03, level: 0.13 },
  ],
  /** An egg is laid down beside another one: hardly anything. */
  egg: [
    { wave: 'sine', frequency: 1280, slideTo: 1010, at: 0, duration: 0.035, level: 0.09 },
    { noise: 'bandpass', frequency: 2300, q: 1.4, at: 0, duration: 0.02, level: 0.07 },
  ],
} as const satisfies Record<string, readonly Voice[]>;
