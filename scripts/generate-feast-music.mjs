/**
 * Writes the music of the feast: a tune of sixteen bars for the band out of the loudspeaker, an
 * electric organ over drums, bass and a plucked zither, composed and synthesised for this game.
 * It goes round without a seam: whatever rings on at its end is heard at its beginning. Output is
 * deterministic.
 *
 * Usage: node scripts/generate-feast-music.mjs <folder>
 *        node scripts/compress-recordings.mjs <the same folder>
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const RATE = 22050;
/** Beats a minute, as `FEAST_MUSIC` in `src/data/feast.ts` has them for whoever dances to it. */
const TEMPO = 126;
const BEAT = 60 / TEMPO;
const EIGHTH = BEAT / 2;
const BARS = 16;
const LENGTH = Math.round(BARS * 4 * BEAT * RATE);
const TAU = Math.PI * 2;

/** One line for each bar, eight eighths to it: a note, `-` while it is held, `.` for silence. */
const MELODY = [
  'G5 -  A5 G5 E5 -  G5 - ',
  'A5 -  C6 A5 G5 -  .  E5',
  'A5 -  G5 A5 C6 -  A5 G5',
  'D5 -  E5 G5 D5 -  -  . ',
  'G5 -  A5 G5 E5 -  C5 D5',
  'E5 -  G5 E5 D5 C5 A4 C5',
  'D5 -  G5 -  E5 D5 E5 D5',
  'C5 -  -  .  .  G5 G5 G5',
  'C6 -  A5 C6 D6 -  C6 A5',
  'C6 -  -  A5 G5 -  A5 - ',
  'G5 -  E5 G5 A5 -  G5 E5',
  'A5 -  -  -  .  E5 G5 A5',
  'D6 -  C6 A5 C6 -  A5 G5',
  'A5 -  G5 E5 D5 -  E5 G5',
  'D5 -  E5 D5 G4 -  A4 D5',
  'C5 -  -  .  .  .  .  . ',
];
const CHORDS = 'C C Am G C F G C F F C Am Dm G G C'.split(' ');
const TRIADS = {
  C: ['C3', 'G4', 'C5', 'E5'],
  Am: ['A2', 'A4', 'C5', 'E5'],
  F: ['F2', 'A4', 'C5', 'F5'],
  G: ['G2', 'G4', 'B4', 'D5'],
  Dm: ['D3', 'A4', 'D5', 'F5'],
};
/** What the zither answers wherever the organ takes a breath: bar, eighth and note. */
const ANSWERS = [
  [1, 6, 'C6'],
  [3, 5, 'G5'],
  [3, 5.5, 'A5'],
  [3, 6, 'C6'],
  [3, 6.5, 'D6'],
  [3, 7, 'E6'],
  [7, 2, 'C6'],
  [7, 2.5, 'D6'],
  [7, 3, 'E6'],
  [7, 3.5, 'G6'],
  [7, 4, 'E6'],
  [9, 1, 'E6'],
  [9, 1.5, 'D6'],
  [9, 2, 'C6'],
  [11, 2, 'E6'],
  [11, 2.5, 'G6'],
  [11, 3, 'E6'],
  [11, 3.5, 'D6'],
  [11, 4, 'C6'],
  [15, 1, 'E5'],
  [15, 1.5, 'G5'],
  [15, 2, 'A5'],
  [15, 2.5, 'C6'],
  [15, 3, 'D6'],
  [15, 3.5, 'E6'],
  [15, 4, 'G6'],
];

const mix = new Float64Array(LENGTH);
/** What goes through the echo that no such loudspeaker is without. */
const wet = new Float64Array(LENGTH);

/** Chance that is the same every time. */
let seed = 0x3a91c7;
const noise = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
  return (seed >>> 8) / 0x800000 - 1;
};

const SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pitch = (name) => 440 * 2 ** ((SEMITONES[name[0]] + (Number(name[1]) + 1) * 12 - 69) / 12);

/** Adds `seconds` of a sound from `at` on, round the end if need be. */
function lay(out, at, seconds, level, sound) {
  const start = Math.round(at * RATE);
  const count = Math.round(seconds * RATE);
  for (let i = 0; i < count; i += 1)
    out[(start + i) % LENGTH] += sound(i / RATE, i / count) * level;
}

/** A simple filter: keeps what is under `cutoff`; what it takes away is the rest. */
function lowpass(cutoff) {
  const share = 1 - Math.exp((-TAU * cutoff) / RATE);
  let held = 0;
  return (sample) => (held += (sample - held) * share);
}

/** Sập: a big drum, whose pitch drops as it is struck. */
function kick(at, level) {
  let phase = 0;
  lay(mix, at, 0.34, level, (t) => {
    phase += (TAU * (46 + 120 * Math.exp(-t * 34))) / RATE;
    return Math.sin(phase) * Math.exp(-t * 11) + noise() * 0.25 * Math.exp(-t * 260);
  });
}

/** Xình: a snare with the cymbals struck along with it. */
function snare(at, level) {
  const [low, high] = [lowpass(1100), lowpass(6500)];
  lay(mix, at, 0.3, level, (t) => {
    const hiss = high(noise());
    const rattle = (hiss - low(hiss)) * (Math.exp(-t * 20) + 0.28 * Math.exp(-t * 9));
    return rattle * 1.5 + Math.sin(TAU * 196 * t) * 0.42 * Math.exp(-t * 32);
  });
}

function hat(at, level, open) {
  const low = lowpass(6200);
  lay(mix, at, open ? 0.2 : 0.06, level, (t) => {
    const hiss = noise();
    return (hiss - low(hiss)) * Math.exp(-t * (open ? 18 : 75));
  });
}

/** Two bars of brass that ring a little out of tune. */
function cowbell(at, level) {
  const smooth = lowpass(3800);
  lay(mix, at, 0.16, level, (t) => {
    const ring = Math.sign(Math.sin(TAU * 562 * t)) + Math.sign(Math.sin(TAU * 845 * t));
    return smooth(ring) * 0.5 * Math.exp(-t * 26);
  });
}

function tom(at, frequency, level) {
  let phase = 0;
  lay(mix, at, 0.26, level, (t) => {
    phase += (TAU * frequency * (1 + 0.5 * Math.exp(-t * 30))) / RATE;
    return Math.sin(phase) * Math.exp(-t * 13);
  });
}

function bass(at, seconds, frequency, level) {
  const smooth = lowpass(620);
  lay(mix, at, seconds, level, (t, share) => {
    const wave = 2 * ((frequency * t) % 1) - 1;
    const body = smooth(wave) + Math.sin(TAU * frequency * t) * 0.7;
    return body * Math.min(t * 160, 1) * Math.exp(-t * 3.2) * Math.min((1 - share) * 12, 1);
  });
}

/** A short chord on the organ, after the beat. */
function stab(at, names, level) {
  for (const name of names) {
    const frequency = pitch(name);
    lay(mix, at, 0.15, level, (t, share) => {
      const wave =
        Math.sin(TAU * frequency * t) +
        0.5 * Math.sin(TAU * frequency * 2 * t) +
        0.3 * Math.sin(TAU * frequency * 3 * t);
      return wave * Math.min(t * 220, 1) * Math.min((1 - share) * 5, 1);
    });
  }
}

/** The organ that has the tune: two reeds a hair apart, a slide into each note, then a tremble. */
function reed(at, seconds, frequency, level) {
  const [warm, thin] = [lowpass(2900), lowpass(420)];
  const phases = [0, 0.37, 0.61];
  const voices = [
    [1, 1],
    [1.006, 0.8],
    [2.003, 0.34],
  ];
  const sound = (t, share) => {
    const slide = 1 - 0.055 * Math.exp(-t * 42);
    const tremble = 1 + 0.0065 * Math.sin(TAU * 5.8 * t) * Math.min(Math.max(t - 0.16, 0) * 7, 1);
    let wave = 0;
    voices.forEach(([ratio, share_], index) => {
      phases[index] = (phases[index] + (frequency * ratio * slide * tremble) / RATE) % 1;
      // A pulse with soft shoulders: hollow, like a reed.
      wave += Math.tanh(3.2 * (Math.sin(TAU * phases[index]) + 0.25)) * share_;
    });
    const body = warm(wave);
    return (body - thin(body) * 0.35) * Math.min(t * 90, 1) * Math.min((1 - share) * 9, 1);
  };
  const start = Math.round(at * RATE);
  const count = Math.round(seconds * RATE);
  for (let i = 0; i < count; i += 1) {
    const sample = sound(i / RATE, i / count) * level;
    mix[(start + i) % LENGTH] += sample;
    wet[(start + i) % LENGTH] += sample;
  }
}

/** Đàn tranh: a string that is plucked, and bends a little as it rings. */
function pluck(at, frequency, level) {
  const size = Math.max(Math.round(RATE / frequency), 2);
  const string = Float64Array.from({ length: size }, () => noise());
  let [place, last] = [0, 0];
  const start = Math.round(at * RATE);
  const count = Math.round(0.9 * RATE);
  for (let i = 0; i < count; i += 1) {
    const sample = string[place];
    string[place] = (sample * 0.62 + last * 0.38) * 0.9965;
    last = sample;
    place = (place + 1) % size;
    const out = sample * level * Math.min((1 - i / count) * 6, 1);
    mix[(start + i) % LENGTH] += out;
    wet[(start + i) % LENGTH] += out * 0.8;
  }
}

const at = (bar, eighth) => (bar * 8 + eighth) * EIGHTH;

for (let bar = 0; bar < BARS; bar += 1) {
  const last = bar === BARS - 1;
  const turn = bar === 7;
  kick(at(bar, 0), 0.95);
  if (!last) kick(at(bar, 4), 0.9);
  if (bar % 2 === 1 && !last) kick(at(bar, 3), 0.5);
  snare(at(bar, 2), 0.62);
  if (!last) snare(at(bar, 6), 0.66);
  for (let half = 0; half < 16; half += 1) {
    if (last && half >= 8) break;
    const after = half % 4 === 2;
    hat(at(bar, half / 2), after ? 0.34 : half % 2 ? 0.13 : 0.2, after);
  }
  for (let beat = 0; beat < 4; beat += 1)
    if (!last || beat < 2) cowbell(at(bar, beat * 2), beat === 0 ? 0.17 : 0.11);
  if (last) {
    // Everybody holds their breath while the drums run back to the beginning.
    [230, 230, 190, 190, 150, 150, 118, 118].forEach((frequency, index) =>
      tom(at(bar, 4 + index / 2), frequency, 0.5 + index * 0.035),
    );
    snare(at(bar, 7.5), 0.6);
  }
  if (turn) for (const eighth of [5, 6, 7]) snare(at(bar, eighth), 0.42);

  const [root, ...triad] = TRIADS[CHORDS[bar]];
  const low = pitch(root);
  const fifth = low * 1.5 > 170 ? low * 0.75 : low * 1.5;
  for (const [eighth, frequency, held] of [
    [0, low, 1.4],
    [2, low, 0.8],
    [3, fifth, 0.9],
    [4, low, 1.4],
    [6, fifth, 0.9],
    [7, low, 0.8],
  ])
    if (!last || eighth < 4) bass(at(bar, eighth), held * EIGHTH, frequency, 0.42);
  for (const eighth of [1, 3, 5, 7]) if (!last || eighth < 4) stab(at(bar, eighth), triad, 0.075);

  const notes = MELODY[bar].trim().split(/\s+/);
  notes.forEach((name, eighth) => {
    if (name === '-' || name === '.') return;
    let held = 1;
    while (notes[eighth + held] === '-') held += 1;
    reed(at(bar, eighth), held * EIGHTH * 0.94, pitch(name), 0.135);
    // From the ninth bar on the zither goes along, an octave higher.
    if (bar >= 8 && held > 1) pluck(at(bar, eighth), pitch(name) * 2, 0.16);
  });
}
for (const [bar, eighth, name] of ANSWERS) pluck(at(bar, eighth), pitch(name), 0.3);

// The echo: three times, on the beat and a half, each softer and duller.
for (let time = 1; time <= 3; time += 1) {
  const shift = Math.round(time * 1.5 * EIGHTH * RATE);
  const dull = lowpass(3200 / time);
  for (let i = 0; i < LENGTH; i += 1)
    mix[(i + shift) % LENGTH] += dull(wet[i]) * 0.34 ** time * 1.15;
}

// The loudspeaker: nothing deep comes out of it, and it is turned up too far.
const [deep, dull] = [lowpass(70), lowpass(8200)];
const spoken = Float64Array.from(mix, () => 0);
for (const last of [false, true])
  for (let i = 0; i < LENGTH; i += 1) {
    const sample = mix[i] - deep(mix[i]);
    const out = dull(Math.tanh(sample * 1.35));
    // Twice round, so that the filters come to the beginning as they come from the end.
    if (last) spoken[i] = out;
  }
const peak = spoken.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0);
const samples = Int16Array.from(spoken, (sample) => Math.round((sample / peak) * 0.89 * 32767));

const [, , folder] = process.argv;
if (!folder) {
  console.error('Usage: node scripts/generate-feast-music.mjs <folder>');
  process.exit(1);
}
mkdirSync(folder, { recursive: true });
const header = Buffer.alloc(44);
header.write('RIFF', 0);
header.writeUInt32LE(36 + samples.byteLength, 4);
header.write('WAVEfmt ', 8);
header.writeUInt32LE(16, 16);
header.writeUInt16LE(1, 20);
header.writeUInt16LE(1, 22);
header.writeUInt32LE(RATE, 24);
header.writeUInt32LE(RATE * 2, 28);
header.writeUInt16LE(2, 32);
header.writeUInt16LE(16, 34);
header.write('data', 36);
header.writeUInt32LE(samples.byteLength, 40);
writeFileSync(join(folder, 'feast.wav'), Buffer.concat([header, Buffer.from(samples.buffer)]));
const power = samples.reduce((sum, sample) => sum + (sample / 32768) ** 2, 0) / LENGTH;
console.log(
  `feast.wav: ${(LENGTH / RATE).toFixed(3)} s, ${(10 * Math.log10(power)).toFixed(1)} dB on average`,
);
