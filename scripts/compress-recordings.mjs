/**
 * Compresses the recordings, of dogs and of a chanting monk, to a quarter: from 16 bits a sample
 * to 4, as IMA ADPCM in a WAV file. The game unpacks them itself (`src/game/audio/adpcm.ts`), so
 * that no browser has to know the format, and any sound editor opens them too. Output is
 * deterministic.
 *
 * Usage: node scripts/compress-recordings.mjs <folder with 16-bit, one-channel WAV files>
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUTPUT_DIR = fileURLToPath(new URL('../public/assets/audio/', import.meta.url));
/** Bytes in a block. Each begins with a whole sample, so that errors do not add up for long. */
const BLOCK = 512;
const BLOCK_HEADER = 4;
const SAMPLES_PER_BLOCK = (BLOCK - BLOCK_HEADER) * 2 + 1;

/** What a code does to the size of the next step, as a place in `STEPS`. */
const INDEX_CHANGE = [-1, -1, -1, -1, 2, 4, 6, 8];
/** The step sizes of the format: each about a tenth larger than the last. */
// prettier-ignore
const STEPS = [
  7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66,
  73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449,
  494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272,
  2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493,
  10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767,
];

const [, , source] = process.argv;
if (!source) {
  console.error('Usage: node scripts/compress-recordings.mjs <folder with 16-bit WAV files>');
  process.exit(1);
}
mkdirSync(OUTPUT_DIR, { recursive: true });
let [before, after] = [0, 0];
for (const name of readdirSync(source).filter((file) => file.endsWith('.wav'))) {
  const file = readFileSync(join(source, name));
  const { rate, samples } = readPcm(file, name);
  const { data, noise } = compress(samples);
  const packed = wav(rate, samples.length, data);
  writeFileSync(join(OUTPUT_DIR, name), packed);
  before += file.length;
  after += packed.length;
  console.log(`${name}: ${file.length} -> ${packed.length} bytes, noise ${noise.toFixed(1)} dB`);
}
console.log(`Together: ${before} -> ${after} bytes`);

/** The samples of a WAV file with 16 bits a sample and one channel. */
function readPcm(file, name) {
  let format = null;
  for (let at = 12; at + 8 <= file.length;) {
    const id = file.toString('latin1', at, at + 4);
    const length = file.readUInt32LE(at + 4);
    const body = file.subarray(at + 8, at + 8 + length);
    if (id === 'fmt ') {
      format = [body.readUInt16LE(0), body.readUInt16LE(2), body.readUInt16LE(14)].join();
      if (format !== '1,1,16') throw new Error(`${name} is not 16-bit PCM in one channel`);
      format = body.readUInt32LE(4);
    }
    if (id === 'data' && format !== null) {
      const samples = Array.from({ length: length >> 1 }, (_, i) => body.readInt16LE(i * 2));
      return { rate: format, samples };
    }
    at += 8 + length + (length % 2);
  }
  throw new Error(`${name} is no WAV file with sound in it`);
}

/** Compresses block by block, and says how far below the sound the added noise lies. */
function compress(samples) {
  const blocks = [];
  let [signal, error] = [0, 0];
  for (let start = 0; start < samples.length; start += SAMPLES_PER_BLOCK) {
    const part = samples.slice(start, start + SAMPLES_PER_BLOCK);
    // The step size to begin with that comes out best; the first few samples depend on it.
    let best = null;
    for (let first = 0; first < STEPS.length; first += 1) {
      const attempt = compressBlock(part, first);
      if (!best || attempt.error < best.error) best = attempt;
    }
    blocks.push(best.block);
    error += best.error;
    signal += part.reduce((sum, sample) => sum + sample * sample, 0);
  }
  return { data: Buffer.concat(blocks), noise: 10 * Math.log10(error / signal) };
}

function compressBlock(samples, first) {
  const block = Buffer.alloc(BLOCK);
  let [predicted, index, error] = [samples[0], first, 0];
  block.writeInt16LE(predicted, 0);
  block.writeUInt8(index, 2);
  for (let i = 1; i < samples.length; i += 1) {
    const step = STEPS[index];
    let rest = samples[i] - predicted;
    let code = 0;
    if (rest < 0) {
      code = 8;
      rest = -rest;
    }
    // The same sum of shifted steps as the one it is unpacked with.
    let change = step >> 3;
    for (const [bit, size] of [
      [4, step],
      [2, step >> 1],
      [1, step >> 2],
    ]) {
      if (rest < size) continue;
      code |= bit;
      rest -= size;
      change += size;
    }
    predicted = clamp(predicted + (code & 8 ? -change : change), -32768, 32767);
    index = clamp(index + INDEX_CHANGE[code & 7], 0, STEPS.length - 1);
    error += (samples[i] - predicted) ** 2;
    const at = BLOCK_HEADER + ((i - 1) >> 1);
    block[at] |= (i - 1) % 2 === 0 ? code : code << 4;
  }
  return { block, error };
}

function clamp(value, least, most) {
  return Math.max(least, Math.min(most, value));
}

/** A WAV file with IMA ADPCM in one channel. */
function wav(rate, length, data) {
  const format = Buffer.alloc(20);
  format.writeUInt16LE(0x11, 0);
  format.writeUInt16LE(1, 2);
  format.writeUInt32LE(rate, 4);
  format.writeUInt32LE(Math.round((rate * BLOCK) / SAMPLES_PER_BLOCK), 8);
  format.writeUInt16LE(BLOCK, 12);
  format.writeUInt16LE(4, 14);
  format.writeUInt16LE(2, 16);
  format.writeUInt16LE(SAMPLES_PER_BLOCK, 18);
  const fact = Buffer.alloc(4);
  fact.writeUInt32LE(length);
  const body = [chunk('fmt ', format), chunk('fact', fact), chunk('data', data)];
  const size = Buffer.alloc(4);
  size.writeUInt32LE(4 + body.reduce((sum, { length: bytes }) => sum + bytes, 0));
  return Buffer.concat([Buffer.from('RIFF'), size, Buffer.from('WAVE'), ...body]);
}

function chunk(id, body) {
  const length = Buffer.alloc(4);
  length.writeUInt32LE(body.length);
  return Buffer.concat([Buffer.from(id, 'latin1'), length, body]);
}
