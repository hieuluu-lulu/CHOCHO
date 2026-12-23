/**
 * Unpacks IMA ADPCM, in which the recordings are shipped: 4 bits a sample, which say by how many
 * steps the sound goes on up or down, while the size of a step follows how much it moves. Not
 * every browser reads it, and it takes a page of code. `scripts/compress-recordings.mjs` packs it.
 */

/** Sound in one channel. */
export interface Samples {
  /** Samples a second. */
  readonly rate: number;
  readonly samples: Float32Array<ArrayBuffer>;
}

const IMA_ADPCM = 0x11;
const BLOCK_HEADER = 4;
/** What a code does to the size of the next step, as a place in `STEPS`. */
const INDEX_CHANGE = [-1, -1, -1, -1, 2, 4, 6, 8] as const;
/** The step sizes of the format: each about a tenth larger than the last. */
// prettier-ignore
const STEPS = [
  7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66,
  73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449,
  494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272,
  2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493,
  10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767,
] as const;

/** Unpacks a WAV file with IMA ADPCM in one channel. Throws if it is anything else. */
export function unpackAdpcm(file: ArrayBuffer): Samples {
  const view = new DataView(file);
  const chunks = readChunks(view);
  const format = chunks.get('fmt ');
  const fact = chunks.get('fact');
  const data = chunks.get('data');
  if (!format || !fact || !data) throw new Error('No WAV file with packed sound in it');
  if (format.getUint16(0, true) !== IMA_ADPCM || format.getUint16(2, true) !== 1) {
    throw new Error('Not IMA ADPCM in one channel');
  }
  const blockSize = format.getUint16(12, true);
  if (blockSize <= BLOCK_HEADER) throw new Error('No room for sound in its blocks');
  const samples = new Float32Array(fact.getUint32(0, true));
  let written = 0;
  for (let at = 0; at + BLOCK_HEADER <= data.byteLength; at += blockSize) {
    written = unpackBlock(data, at, Math.min(at + blockSize, data.byteLength), samples, written);
  }
  return { rate: format.getUint32(4, true), samples };
}

/** The parts of a WAV file by their names. */
function readChunks(view: DataView): Map<string, DataView> {
  const chunks = new Map<string, DataView>();
  for (let at = 12; at + 8 <= view.byteLength;) {
    const name = String.fromCharCode(...[0, 1, 2, 3].map((i) => view.getUint8(at + i)));
    const length = view.getUint32(at + 4, true);
    chunks.set(name, new DataView(view.buffer, view.byteOffset + at + 8, length));
    at += 8 + length + (length % 2);
  }
  return chunks;
}

/** Unpacks the block from `at` to `end`, and returns how many samples there are by then. */
function unpackBlock(
  data: DataView,
  at: number,
  end: number,
  samples: Float32Array,
  written: number,
): number {
  let sample = data.getInt16(at, true);
  let index = data.getUint8(at + 2);
  let count = written;
  if (count < samples.length) samples[count++] = sample / 32768;
  for (let byte = at + BLOCK_HEADER; byte < end; byte += 1) {
    const pair = data.getUint8(byte);
    for (const code of [pair & 15, pair >> 4]) {
      if (count >= samples.length) return count;
      const step = STEPS[index] ?? 0;
      let change = step >> 3;
      if (code & 4) change += step;
      if (code & 2) change += step >> 1;
      if (code & 1) change += step >> 2;
      sample = Math.max(-32768, Math.min(32767, sample + (code & 8 ? -change : change)));
      index = Math.max(0, Math.min(STEPS.length - 1, index + (INDEX_CHANGE[code & 7] ?? 0)));
      samples[count++] = sample / 32768;
    }
  }
  return count;
}
