/** What the scripts that paint textures share: chance, smooth noise, and the frame of a PNG. */
import { crc32 } from 'node:zlib';

/** One chunk of a PNG: its length, its name, its data and their checksum. */
export function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, checksum]);
}

/** Small seeded PRNG returning values in [0, 1). */
export function mulberry32(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Smooth tileable noise in [0, 1] with `cellsX` by `cellsY` lattice cells across the texture.
 * More cells along one axis stretch the pattern along the other, which makes wood grain.
 */
export function valueNoise(size, cellsX, random, cellsY = cellsX) {
  const lattice = Array.from({ length: cellsX * cellsY }, random);
  const at = (cx, cy) => lattice[(cy % cellsY) * cellsX + (cx % cellsX)];
  const ease = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const fx = (x / size) * cellsX;
    const fy = (y / size) * cellsY;
    const [x0, y0] = [Math.floor(fx), Math.floor(fy)];
    const [tx, ty] = [ease(fx - x0), ease(fy - y0)];
    const top = at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx;
    const bottom = at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx;
    return top * (1 - ty) + bottom * ty;
  };
}

/** A whole PNG of 8 bits a channel around its chunks. `colorType` as the format numbers them. */
export function png(width, height, colorType, chunks) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, colorType, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    ...chunks,
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
