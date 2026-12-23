import type { Tone } from './audioEngine';

/**
 * The sounds of the menus and of good and bad news, each a few synthesised notes. All of them
 * are made here, from nothing but sine and triangle waves: no recording is used.
 */
export const SOUND_CUES = {
  /** A button. */
  tick: [{ wave: 'triangle', frequency: 660, at: 0, duration: 0.06, level: 0.22 }],
  /** Something is entered or agreed to. */
  confirm: [
    { wave: 'triangle', frequency: 660, at: 0, duration: 0.09, level: 0.22 },
    { wave: 'triangle', frequency: 880, at: 0.07, duration: 0.14, level: 0.22 },
  ],
  /** Back, or out. */
  back: [
    { wave: 'triangle', frequency: 660, at: 0, duration: 0.09, level: 0.2 },
    { wave: 'triangle', frequency: 495, at: 0.07, duration: 0.14, level: 0.2 },
  ],
  /** The game stops for a moment. */
  pause: [
    { wave: 'sine', frequency: 440, at: 0, duration: 0.1, level: 0.2 },
    { wave: 'sine', frequency: 330, at: 0.08, duration: 0.18, level: 0.2 },
  ],
  /** Something was found, or a mission is done. */
  chime: [
    { wave: 'sine', frequency: 784, at: 0, duration: 0.3, level: 0.18 },
    { wave: 'sine', frequency: 988, at: 0.07, duration: 0.3, level: 0.18 },
    { wave: 'sine', frequency: 1175, at: 0.14, duration: 0.42, level: 0.18 },
  ],
  /** Got away, or kept up. */
  win: [
    { wave: 'triangle', frequency: 523, at: 0, duration: 0.2, level: 0.2 },
    { wave: 'triangle', frequency: 659, at: 0.09, duration: 0.2, level: 0.2 },
    { wave: 'triangle', frequency: 784, at: 0.18, duration: 0.2, level: 0.2 },
    { wave: 'triangle', frequency: 1047, at: 0.27, duration: 0.45, level: 0.2 },
  ],
  /** Caught, or too late: a soft "oh well", nothing harsh. */
  lose: [
    { wave: 'triangle', frequency: 392, at: 0, duration: 0.22, level: 0.2, slideTo: 370 },
    { wave: 'triangle', frequency: 311, at: 0.2, duration: 0.4, level: 0.2, slideTo: 277 },
  ],
} as const satisfies Record<string, readonly Tone[]>;

export type SoundCue = keyof typeof SOUND_CUES;

/** Notes of the tune, as hertz. A pentatonic scale on C: it cannot clash with itself. */
const [C5, D5, E5, G5, A5, C6] = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
const [G2, A2, C3, E3, G3] = [98, 110, 130.81, 164.81, 196];
const REST = 0;

/**
 * The tune behind the game: four bars of eight steps, light and unhurried, written for this
 * game. A melody that is plucked, a bass on the first and the fifth step of each bar, and a
 * wood block on the off-beats. `REST` is a step on which a voice is silent.
 */
export const MUSIC = {
  /** Seconds per step: eighth notes at 96 beats a minute. */
  step: 0.3125,
  melody: [
    [E5, REST, G5, A5, REST, G5, E5, REST],
    [D5, REST, E5, G5, REST, E5, D5, C5],
    [E5, REST, G5, A5, REST, C6, A5, REST],
    [G5, REST, E5, D5, REST, C5, REST, REST],
  ].flat(),
  bass: [
    [C3, REST, REST, REST, G3, REST, REST, REST],
    [A2, REST, REST, REST, E3, REST, REST, REST],
    [C3, REST, REST, REST, G3, REST, REST, REST],
    [G2, REST, REST, REST, C3, REST, REST, REST],
  ].flat(),
  /** Steps of a bar on which the wood block sounds. */
  block: [2, 6],
  /** How long a note of each voice rings, in seconds, and how loud it is at most. */
  lengths: { melody: 0.5, bass: 0.9, block: 0.05 },
  levels: { melody: 0.2, bass: 0.22, block: 0.06 },
} as const;
