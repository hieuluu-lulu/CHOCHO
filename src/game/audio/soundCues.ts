import type { Voice } from './audioEngine';
import { HANDLING_CUES } from './handlingCues';
import type { RecordedCue } from './recordings';

/**
 * Every sound of the game but the dogs' voices (`recordings.ts`), each a few synthesised voices:
 * notes of simple waves and bursts of filtered noise. Notes stay at 0.25 or below and noise,
 * of which a filter keeps a part only, at 0.3, so that no sound is a bang.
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
  // --- The player ---
  /** A step on stone or brick: a click and a small thud. */
  'step-stone': [
    { noise: 'bandpass', frequency: 1900, q: 1.2, at: 0, duration: 0.045, level: 0.13 },
    { wave: 'sine', frequency: 120, slideTo: 80, at: 0, duration: 0.06, level: 0.09 },
  ],
  /** A step on trodden earth: duller. */
  'step-earth': [
    { noise: 'lowpass', frequency: 800, at: 0, duration: 0.065, level: 0.12 },
    { wave: 'sine', frequency: 95, slideTo: 65, at: 0, duration: 0.07, level: 0.09 },
  ],
  /** Three knocks at a wooden door. */
  knock: [0, 0.27, 0.54].map((at) => ({
    ...{ wave: 'triangle', frequency: 260, slideTo: 180, at, duration: 0.08, level: 0.17 },
  })),
  /** Somebody is shaken by the shoulder: cloth and a blanket. */
  rustle: [0, 0.16, 0.32, 0.48].map((at) => ({
    ...{ noise: 'bandpass', frequency: 1700, q: 0.7, at, duration: 0.11, level: 0.07 },
  })),
  /** A step in grass: a rustle and hardly a thud. */
  'step-grass': [
    { noise: 'highpass', frequency: 2600, at: 0, duration: 0.09, level: 0.06 },
    { wave: 'sine', frequency: 85, slideTo: 60, at: 0, duration: 0.06, level: 0.04 },
  ],
  /** A step in sand: it gives, and a little of it runs back. */
  'step-sand': [
    { noise: 'lowpass', frequency: 1300, slideTo: 600, at: 0, duration: 0.1, level: 0.09 },
    { noise: 'highpass', frequency: 3600, at: 0.05, duration: 0.09, level: 0.03 },
  ],
  /** A wave rolls in, breaks, and runs up the sand and back. */
  surf: [
    {
      noise: 'lowpass',
      frequency: 260,
      slideTo: 720,
      at: 0,
      rise: 1.1,
      duration: 2.4,
      level: 0.24,
    },
    {
      noise: 'bandpass',
      frequency: 700,
      slideTo: 2100,
      q: 0.4,
      at: 0.7,
      rise: 0.5,
      duration: 2,
      level: 0.18,
    },
    {
      noise: 'highpass',
      frequency: 2300,
      slideTo: 4200,
      at: 1.5,
      rise: 0.6,
      duration: 2.6,
      level: 0.05,
    },
  ],
  /** Dry leaves underfoot, and under a broom: they crackle, and are dragged over the stone. */
  leaves: [
    { noise: 'highpass', frequency: 2400, at: 0, duration: 0.07, level: 0.11 },
    { noise: 'bandpass', frequency: 3400, q: 1.6, at: 0.05, duration: 0.05, level: 0.12 },
    { noise: 'highpass', frequency: 3000, at: 0.11, duration: 0.11, level: 0.08 },
  ],
  broom: [
    { noise: 'bandpass', frequency: 2100, slideTo: 3300, q: 0.9, at: 0, duration: 0.3, level: 0.1 },
    { noise: 'highpass', frequency: 4200, at: 0.08, duration: 0.24, level: 0.035 },
  ],
  /** A step on planks or on a platform. */
  'step-wood': [
    { wave: 'triangle', frequency: 230, slideTo: 170, at: 0, duration: 0.07, level: 0.12 },
    { noise: 'bandpass', frequency: 900, q: 1.5, at: 0, duration: 0.04, level: 0.08 },
  ],
  /** A step in a paddy or a ditch: a splash and a gulp of mud. */
  'step-water': [
    {
      noise: 'bandpass',
      frequency: 1300,
      slideTo: 500,
      q: 0.8,
      at: 0,
      duration: 0.14,
      level: 0.15,
    },
    { wave: 'sine', frequency: 210, slideTo: 110, at: 0.03, duration: 0.09, level: 0.08 },
  ],
  jump: [
    { noise: 'bandpass', frequency: 700, slideTo: 1800, q: 0.7, at: 0, duration: 0.12, level: 0.2 },
  ],
  land: [
    { wave: 'sine', frequency: 90, slideTo: 48, at: 0, duration: 0.14, level: 0.2 },
    { noise: 'lowpass', frequency: 500, at: 0, duration: 0.1, level: 0.12 },
  ],
  /** A sandal leaves the hand, and comes down flat on the ground. */
  whoosh: [
    { noise: 'bandpass', frequency: 600, slideTo: 2400, q: 0.8, at: 0, duration: 0.2, level: 0.3 },
  ],
  slap: [
    { noise: 'bandpass', frequency: 1500, q: 1.2, at: 0, duration: 0.05, level: 0.16 },
    { wave: 'triangle', frequency: 300, slideTo: 190, at: 0, duration: 0.06, level: 0.1 },
  ],
  /** The bicycle's bell, struck twice; and the bicycle meeting a wall. */
  bell: [
    { wave: 'sine', frequency: 1650, at: 0, duration: 0.45, level: 0.12 },
    { wave: 'sine', frequency: 2480, at: 0, duration: 0.3, level: 0.07 },
    { wave: 'sine', frequency: 1650, at: 0.17, duration: 0.6, level: 0.12 },
    { wave: 'sine', frequency: 2480, at: 0.17, duration: 0.4, level: 0.07 },
  ],
  /** One notch of the bicycle's freewheel: the faster it rolls, the quicker they come. */
  freewheel: [{ noise: 'bandpass', frequency: 3400, q: 2.5, at: 0, duration: 0.02, level: 0.2 }],
  crash: [
    { noise: 'lowpass', frequency: 1100, slideTo: 300, at: 0, duration: 0.28, level: 0.2 },
    { wave: 'triangle', frequency: 160, slideTo: 60, at: 0, duration: 0.2, level: 0.16 },
    { wave: 'sine', frequency: 1650, at: 0.05, duration: 0.25, level: 0.05 },
  ],
  /** Something of the story is picked up, or a marker passed. */
  pickup: [
    { wave: 'triangle', frequency: 740, at: 0, duration: 0.1, level: 0.16 },
    { wave: 'triangle', frequency: 1110, at: 0.06, duration: 0.16, level: 0.16 },
  ],
  /** A gust of wind that takes hats and paper with it. */
  gust: [
    { noise: 'bandpass', frequency: 320, slideTo: 1500, q: 0.6, at: 0, duration: 0.9, level: 0.28 },
    { noise: 'bandpass', frequency: 1300, slideTo: 380, q: 0.6, at: 0.7, duration: 1, level: 0.22 },
  ],
  /** The hamlet's loudspeaker calls dinner time: four notes down through a tin horn. */
  loudspeaker: [
    { wave: 'square', frequency: 784, at: 0, duration: 0.5, level: 0.07 },
    { wave: 'square', frequency: 659, at: 0.42, duration: 0.5, level: 0.07 },
    { wave: 'square', frequency: 587, at: 0.84, duration: 0.5, level: 0.07 },
    { wave: 'square', frequency: 392, at: 1.26, duration: 1.1, level: 0.08 },
  ],
  /** Somebody begins a line of a talk. */
  blip: [{ wave: 'triangle', frequency: 520, slideTo: 600, at: 0, duration: 0.06, level: 0.1 }],

  // --- Dogs: what is breath and claws. Their voices are recordings (`recordings.ts`). ---
  sniff: [
    { noise: 'highpass', frequency: 3000, at: 0, duration: 0.05, level: 0.05 },
    { noise: 'highpass', frequency: 3200, at: 0.11, duration: 0.05, level: 0.05 },
    { noise: 'highpass', frequency: 3000, at: 0.22, duration: 0.07, level: 0.05 },
  ],
  /** Cloth between a dog's teeth and somebody who wants to be elsewhere: it creaks… */
  creak: [
    { noise: 'bandpass', frequency: 700, slideTo: 1500, q: 4, at: 0, duration: 0.13, level: 0.16 },
    { wave: 'triangle', frequency: 210, slideTo: 330, at: 0, duration: 0.12, level: 0.035 },
  ],
  /** …and gives: a few threads first, then all the rest of it. */
  rip: [
    { noise: 'bandpass', frequency: 1900, q: 1.4, at: 0, duration: 0.03, level: 0.24 },
    { noise: 'bandpass', frequency: 2200, q: 1.4, at: 0.045, duration: 0.03, level: 0.26 },
    {
      noise: 'bandpass',
      frequency: 2300,
      slideTo: 5200,
      q: 0.8,
      at: 0.11,
      duration: 0.3,
      level: 0.3,
    },
    { noise: 'highpass', frequency: 4200, at: 0.13, duration: 0.22, level: 0.12 },
  ],
  /** Paws on the ground, when a dog runs close by. */
  paws: [{ noise: 'highpass', frequency: 2200, at: 0, duration: 0.025, level: 0.045 }],

  // --- The other animals ---
  /** A buffalo lows, long and through the nose. */
  moo: [
    { wave: 'sawtooth', frequency: 118, slideTo: 92, at: 0, duration: 0.85, level: 0.07 },
    { wave: 'sine', frequency: 180, slideTo: 138, at: 0.04, duration: 0.8, level: 0.1 },
  ],
  /** A hen talks to herself; and complains, once she has been chased off. */
  cluck: [
    { wave: 'triangle', frequency: 620, slideTo: 430, at: 0, duration: 0.06, level: 0.07 },
    { wave: 'triangle', frequency: 660, slideTo: 440, at: 0.16, duration: 0.06, level: 0.07 },
  ],
  cackle: [
    { wave: 'triangle', frequency: 700, slideTo: 480, at: 0, duration: 0.07, level: 0.1 },
    { wave: 'triangle', frequency: 760, slideTo: 500, at: 0.11, duration: 0.07, level: 0.1 },
    { wave: 'triangle', frequency: 720, slideTo: 1050, at: 0.23, duration: 0.2, level: 0.1 },
    { noise: 'highpass', frequency: 1800, at: 0, duration: 0.3, level: 0.06 },
  ],
  quack: [
    { wave: 'sawtooth', frequency: 330, slideTo: 240, at: 0, duration: 0.09, level: 0.06 },
    { wave: 'sawtooth', frequency: 310, slideTo: 220, at: 0.15, duration: 0.1, level: 0.06 },
  ],
  /** Big wings beat as an egret takes off. */
  flap: [
    { noise: 'lowpass', frequency: 700, at: 0, duration: 0.1, level: 0.16 },
    { noise: 'lowpass', frequency: 700, at: 0.2, duration: 0.1, level: 0.13 },
    { noise: 'lowpass', frequency: 700, at: 0.4, duration: 0.1, level: 0.1 },
  ],

  // --- What there is to do in the village ---
  /** The school's drum: one deep stroke that rings on. */
  drum: [
    { wave: 'sine', frequency: 104, slideTo: 62, at: 0, duration: 0.75, level: 0.24 },
    { wave: 'triangle', frequency: 210, slideTo: 120, at: 0, duration: 0.2, level: 0.1 },
    { noise: 'lowpass', frequency: 480, at: 0, duration: 0.09, level: 0.1 },
  ],
  /** The drum of the lion troupe: shorter, since the next stroke comes at once. */
  'lion-drum': [
    { wave: 'sine', frequency: 138, slideTo: 82, at: 0, duration: 0.26, level: 0.23 },
    { wave: 'triangle', frequency: 280, slideTo: 160, at: 0, duration: 0.1, level: 0.1 },
    { noise: 'lowpass', frequency: 900, at: 0, duration: 0.05, level: 0.12 },
  ],
  /** Two plates of brass, one against the other. */
  cymbals: [
    { noise: 'highpass', frequency: 4500, at: 0, duration: 0.34, level: 0.13 },
    { noise: 'bandpass', frequency: 3400, q: 3, at: 0, duration: 0.2, level: 0.12 },
    { wave: 'square', frequency: 2170, slideTo: 2130, at: 0, duration: 0.14, level: 0.018 },
    { wave: 'square', frequency: 3290, slideTo: 3240, at: 0, duration: 0.18, level: 0.014 },
  ],
  /** Pháo hoa: a thump far away that rolls over the fields; and then the stars crackle. */
  firework: [
    { wave: 'sine', frequency: 92, slideTo: 38, at: 0, duration: 0.6, level: 0.17 },
    { noise: 'lowpass', frequency: 620, slideTo: 110, at: 0, duration: 0.85, level: 0.27 },
  ],
  crackle: [
    { noise: 'highpass', frequency: 2600, at: 0.42, duration: 0.03, level: 0.08 },
    { noise: 'highpass', frequency: 3400, at: 0.55, duration: 0.03, level: 0.06 },
    { noise: 'highpass', frequency: 2900, at: 0.63, duration: 0.03, level: 0.07 },
    { noise: 'highpass', frequency: 3700, at: 0.81, duration: 0.03, level: 0.05 },
  ],
  /** Water thrown over the side, or a fish that fights. */
  splash: [
    {
      noise: 'bandpass',
      frequency: 1700,
      slideTo: 600,
      q: 0.6,
      at: 0,
      duration: 0.32,
      level: 0.24,
    },
    { wave: 'sine', frequency: 320, slideTo: 150, at: 0.06, duration: 0.12, level: 0.08 },
  ],
  /** Something small falls into still water. */
  plop: [
    { wave: 'sine', frequency: 260, slideTo: 620, at: 0, duration: 0.09, level: 0.13 },
    { noise: 'bandpass', frequency: 1500, q: 1, at: 0, duration: 0.06, level: 0.07 },
  ],
  /** The ferryman's pole knocks on the boat, and water gurgles along it. */
  oar: [
    { wave: 'triangle', frequency: 190, slideTo: 140, at: 0, duration: 0.09, level: 0.14 },
    { wave: 'triangle', frequency: 170, slideTo: 125, at: 0.2, duration: 0.09, level: 0.1 },
    {
      noise: 'bandpass',
      frequency: 500,
      slideTo: 900,
      q: 0.8,
      at: 0.25,
      duration: 0.6,
      level: 0.16,
    },
  ],
  /** A kite's paper rattles as the line is tugged. */
  flutter: [
    { noise: 'bandpass', frequency: 2300, q: 1.4, at: 0, duration: 0.05, level: 0.14 },
    { noise: 'bandpass', frequency: 2600, q: 1.4, at: 0.07, duration: 0.05, level: 0.12 },
    { noise: 'bandpass', frequency: 2300, q: 1.4, at: 0.14, duration: 0.07, level: 0.1 },
  ],
  /** A tò he: a clay whistle in the shape of a bird, with two notes to it. */
  toot: [
    { wave: 'triangle', frequency: 1175, slideTo: 1245, at: 0, duration: 0.13, level: 0.12 },
    { wave: 'sine', frequency: 2350, at: 0, duration: 0.09, level: 0.03 },
    { noise: 'bandpass', frequency: 2600, q: 1.2, at: 0, duration: 0.05, level: 0.05 },
    { wave: 'triangle', frequency: 932, slideTo: 988, at: 0.17, duration: 0.26, level: 0.13 },
  ],
  /** Bà Tám beats her tin basin: somebody is at the vegetables! */
  alert: [
    { noise: 'bandpass', frequency: 2900, q: 2, at: 0, duration: 0.05, level: 0.2 },
    { wave: 'triangle', frequency: 742, slideTo: 706, at: 0, duration: 0.3, level: 0.15 },
    { wave: 'triangle', frequency: 756, slideTo: 706, at: 0.13, duration: 0.3, level: 0.15 },
    { wave: 'triangle', frequency: 742, slideTo: 690, at: 0.26, duration: 0.36, level: 0.16 },
  ],
  /** The herd boy's flute: a few unhurried notes, from the same scale as the tune of the game. */
  flute: [
    { wave: 'sine', frequency: 784, at: 0, duration: 0.5, level: 0.09 },
    { wave: 'sine', frequency: 880, at: 0.42, duration: 0.4, level: 0.09 },
    { wave: 'sine', frequency: 1046.5, at: 0.76, duration: 0.75, level: 0.1 },
    { wave: 'sine', frequency: 784, at: 1.45, duration: 0.95, level: 0.09 },
  ],

  /** A plastic football: kicked hard, tapped along, and against bamboo. */
  'ball-kick': [
    { wave: 'sine', frequency: 190, slideTo: 70, at: 0, duration: 0.13, level: 0.24 },
    { noise: 'lowpass', frequency: 1300, at: 0, duration: 0.05, level: 0.2 },
  ],
  'ball-tap': [
    { wave: 'sine', frequency: 170, slideTo: 95, at: 0, duration: 0.07, level: 0.1 },
    { noise: 'lowpass', frequency: 900, at: 0, duration: 0.03, level: 0.07 },
  ],
  'ball-post': [
    { wave: 'triangle', frequency: 540, slideTo: 420, at: 0, duration: 0.13, level: 0.18 },
    { wave: 'triangle', frequency: 860, slideTo: 760, at: 0, duration: 0.07, level: 0.08 },
    { noise: 'bandpass', frequency: 1400, q: 1.4, at: 0, duration: 0.04, level: 0.14 },
  ],
  /** A skipping rope brushes the ground; and a class claps its hands, nobody quite on time. */
  rope: [
    { noise: 'bandpass', frequency: 900, slideTo: 2100, q: 0.9, at: 0, duration: 0.12, level: 0.1 },
    { noise: 'bandpass', frequency: 1300, q: 1.1, at: 0.1, duration: 0.04, level: 0.14 },
  ],
  claps: [
    { noise: 'bandpass', frequency: 1500, q: 1.1, at: 0, duration: 0.035, level: 0.14 },
    { noise: 'bandpass', frequency: 1150, q: 1.2, at: 0.03, duration: 0.04, level: 0.12 },
    { noise: 'bandpass', frequency: 1900, q: 1.3, at: 0.055, duration: 0.03, level: 0.1 },
  ],
  /** An old shutter opens and shuts, and the bulb of the flash puffs. */
  shutter: [
    { noise: 'bandpass', frequency: 3200, q: 1.4, at: 0, duration: 0.03, level: 0.26 },
    { wave: 'triangle', frequency: 880, slideTo: 420, at: 0, duration: 0.03, level: 0.16 },
    { noise: 'lowpass', frequency: 1500, at: 0.02, duration: 0.2, level: 0.16 },
    { noise: 'bandpass', frequency: 2300, q: 1.6, at: 0.11, duration: 0.035, level: 0.24 },
  ],
  /** Chopsticks against the rim of a china bowl. */
  clink: [
    { wave: 'sine', frequency: 2650, slideTo: 2600, at: 0, duration: 0.11, level: 0.07 },
    { wave: 'sine', frequency: 4100, at: 0, duration: 0.05, level: 0.03 },
    { wave: 'sine', frequency: 2900, slideTo: 2850, at: 0.13, duration: 0.14, level: 0.06 },
  ],
  /** A mouthful of something crisp. */
  munch: [
    { noise: 'bandpass', frequency: 1700, q: 1.6, at: 0, duration: 0.045, level: 0.2 },
    { noise: 'bandpass', frequency: 1250, q: 1.4, at: 0.1, duration: 0.05, level: 0.15 },
    { noise: 'bandpass', frequency: 950, q: 1.2, at: 0.2, duration: 0.06, level: 0.1 },
  ],
  /** Chuông gia trì: the bronze bowl beside the altar, struck once; it hums on for a while. */
  'temple-bell': [
    { wave: 'sine', frequency: 233, at: 0, duration: 2.4, level: 0.15 },
    { wave: 'sine', frequency: 235.5, at: 0, duration: 2.2, level: 0.08 },
    { wave: 'sine', frequency: 628, at: 0, duration: 1.5, level: 0.07 },
    { wave: 'sine', frequency: 1196, at: 0, duration: 0.8, level: 0.035 },
  ],
  /** Mõ: a mallet on hollow wood. */
  woodfish: [
    { wave: 'sine', frequency: 640, slideTo: 520, at: 0, duration: 0.1, level: 0.16 },
    { wave: 'triangle', frequency: 960, slideTo: 830, at: 0, duration: 0.045, level: 0.06 },
    { noise: 'bandpass', frequency: 1100, q: 2, at: 0, duration: 0.02, level: 0.12 },
  ],
  /** Coins counted into a hand: three of them, each on top of the last. */
  coins: [
    { wave: 'sine', frequency: 2093, at: 0, duration: 0.12, level: 0.075 },
    { wave: 'sine', frequency: 2349, at: 0.09, duration: 0.12, level: 0.075 },
    { wave: 'sine', frequency: 2794, at: 0.19, duration: 0.3, level: 0.09 },
    { wave: 'sine', frequency: 4435, at: 0.19, duration: 0.16, level: 0.038 },
  ],
  /** Two fistfuls of leaves are torn off a hedge. */
  pluck: [
    { noise: 'bandpass', frequency: 2900, q: 1.3, at: 0, duration: 0.05, level: 0.17 },
    { noise: 'highpass', frequency: 3600, at: 0.02, duration: 0.09, level: 0.06 },
    { noise: 'bandpass', frequency: 3300, q: 1.3, at: 0.19, duration: 0.05, level: 0.16 },
    { noise: 'highpass', frequency: 3800, at: 0.21, duration: 0.1, level: 0.06 },
  ],
  /** A match is struck, and flares up. */
  match: [
    { noise: 'highpass', frequency: 3200, at: 0, duration: 0.09, level: 0.09 },
    { noise: 'bandpass', frequency: 2100, q: 0.9, at: 0.08, duration: 0.42, level: 0.1 },
  ],
  /** Two short blasts on a pea whistle. */
  whistle: [
    { wave: 'triangle', frequency: 2350, slideTo: 2450, at: 0, duration: 0.12, level: 0.07 },
    { wave: 'triangle', frequency: 2420, slideTo: 2300, at: 0.17, duration: 0.26, level: 0.07 },
    { noise: 'bandpass', frequency: 2500, q: 6, at: 0, duration: 0.4, level: 0.06 },
  ],
  /** Two fingers in the mouth: up in a jerk, held for a moment, and it falls away. */
  'finger-whistle': [
    { wave: 'sine', frequency: 1750, slideTo: 2950, at: 0, duration: 0.15, level: 0.11 },
    { wave: 'sine', frequency: 2950, slideTo: 3050, at: 0.13, duration: 0.2, level: 0.12 },
    { wave: 'sine', frequency: 3000, slideTo: 1900, at: 0.31, duration: 0.34, level: 0.11 },
    { noise: 'bandpass', frequency: 2900, q: 5, at: 0, duration: 0.55, level: 0.07 },
  ],

  ...HANDLING_CUES,

  // --- The village around it all ---
  /** A bird somewhere: two quick notes. */
  'chirp-1': [
    { wave: 'sine', frequency: 3200, slideTo: 4300, at: 0, duration: 0.07, level: 0.05 },
    { wave: 'sine', frequency: 3700, slideTo: 3000, at: 0.1, duration: 0.06, level: 0.045 },
  ],
  'chirp-2': [
    { wave: 'sine', frequency: 2600, slideTo: 3400, at: 0, duration: 0.05, level: 0.045 },
    { wave: 'sine', frequency: 2600, slideTo: 3400, at: 0.09, duration: 0.05, level: 0.045 },
    { wave: 'sine', frequency: 2900, slideTo: 3900, at: 0.18, duration: 0.07, level: 0.05 },
  ],
  /** Somebody snores behind a door: in through the nose, and out with a whistle. */
  snore: [
    { noise: 'lowpass', frequency: 420, q: 5, at: 0, duration: 0.95, level: 0.2 },
    { wave: 'sawtooth', frequency: 82, slideTo: 104, at: 0.05, duration: 0.85, level: 0.035 },
    { noise: 'bandpass', frequency: 900, q: 3, at: 1.35, duration: 0.8, level: 0.06 },
    { wave: 'sine', frequency: 980, slideTo: 620, at: 1.4, duration: 0.7, level: 0.018 },
  ],
  /** Crickets in the grass at night: a short trill, and one farther off. */
  'cricket-1': [0, 0.055, 0.11, 0.165].map((at) => ({
    wave: 'square' as const,
    frequency: 4450,
    at,
    duration: 0.034,
    level: 0.011,
  })),
  'cricket-2': [0, 0.07, 0.14, 0.21].map((at) => ({
    wave: 'square' as const,
    frequency: 3950,
    at,
    duration: 0.04,
    level: 0.007,
  })),
} as const satisfies Record<string, readonly Voice[]>;

/** The sounds written here, and all there are: these and the recordings. */
export type SynthesisedCue = keyof typeof SOUND_CUES;
export type SoundCue = SynthesisedCue | RecordedCue;

/**
 * What is heard of the village all the time: wind in the bamboo, as noise through a filter that
 * swells and falls, and a bird now and then. Times are seconds.
 */
export const AMBIENCE = {
  wind: { frequency: 520, q: 0.6, level: 0.05, swell: 0.03, period: 9 },
  /** A bird sings every so often, between these two waits, somewhere to the left or right. */
  birds: { cues: ['chirp-1', 'chirp-2'], wait: [2.5, 7] },
  /** At night it is crickets instead, and more of them. */
  crickets: { cues: ['cricket-1', 'cricket-2', 'cricket-2'], wait: [0.35, 1.3] },
  /** While a dog warns or chases, the tune and the village stand back to this much. */
  ducked: 0.45,
  /** Where a monk chants, the tune falls back to this much: the two do not go together. */
  hushed: 0.08,
  /** It has done so once such a sound has this share of its loudness, as one over it. */
  yields: 2.5,
} as const satisfies {
  wind: object;
  birds: { cues: readonly SynthesisedCue[]; wait: readonly number[] };
  crickets: { cues: readonly SynthesisedCue[]; wait: readonly number[] };
  ducked: number;
  hushed: number;
  yields: number;
};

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
  levels: { melody: 0.1, bass: 0.11, block: 0.03 },
} as const;
