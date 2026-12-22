/**
 * Generates the project's original procedural textures into public/assets/textures/.
 * Output is deterministic, so re-running it leaves the files unchanged. Every texture tiles
 * seamlessly in both directions.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

const OUTPUT_DIR = new URL('../public/assets/textures/', import.meta.url);

const TEXTURES = {
  paving: [256, paving],
  plaster: [128, plaster],
  brick: [128, brick],
  'roof-tiles': [128, roofTiles],
  wood: [128, wood],
  'yard-tiles': [128, yardTiles],
  metal: [128, metal],
};

mkdirSync(OUTPUT_DIR, { recursive: true });
for (const [name, [size, paint]] of Object.entries(TEXTURES)) {
  writeFileSync(new URL(`${name}.png`, OUTPUT_DIR), encodePng(size, paint(size)));
}

/** Square concrete pavers in a running bond. */
function paving(size) {
  const random = mulberry32(20260101);
  const cell = size / 4;
  const joint = 3;
  const tones = Array.from({ length: 16 }, () => (random() - 0.5) * 26);
  return fill(size, (x, y) => {
    const row = Math.floor(y / cell);
    const shifted = (x + (row % 2) * (cell / 2)) % size;
    const column = Math.floor(shifted / cell);
    const isJoint = shifted % cell < joint || y % cell < joint;
    const shade = (isJoint ? -46 : tones[row * 4 + column]) + (random() - 0.5) * 10;
    return [176 + shade, 166 + shade, 146 + shade];
  });
}

/**
 * Limewashed plaster: near white, so the wall colour comes from the mesh. Soft blotches, a fine
 * grain and a few faint rain streaks.
 */
function plaster(size) {
  const random = mulberry32(20260102);
  const blotches = valueNoise(size, 4, random);
  const patches = valueNoise(size, 16, random);
  const streaks = Array.from({ length: 5 }, () => ({
    x: random() * size,
    width: 2 + random() * 5,
    strength: 5 + random() * 8,
    start: random() * size,
    length: size * (0.3 + random() * 0.4),
  }));
  return fill(size, (x, y) => {
    let value = 240 + (blotches(x, y) - 0.5) * 20 + (patches(x, y) - 0.5) * 9;
    for (const streak of streaks) {
      const across = Math.abs(wrapDistance(x, streak.x, size)) / streak.width;
      const along = ((y - streak.start + size) % size) / streak.length;
      if (across < 1 && along < 1) value -= streak.strength * (1 - across) * (1 - along);
    }
    value += (random() - 0.5) * 6;
    return [value, value, value * 0.985];
  });
}

/** Red bricks in a running bond with pale mortar: two bricks by four courses. */
function brick(size) {
  const random = mulberry32(20260103);
  const course = size / 4;
  const length = size / 2;
  const mortar = 3;
  const tones = Array.from({ length: 8 }, () => (random() - 0.5) * 34);
  const wear = valueNoise(size, 8, random);
  return fill(size, (x, y) => {
    const row = Math.floor(y / course);
    const shifted = (x + (row % 2) * (length / 2)) % size;
    const column = Math.floor(shifted / length);
    if (shifted % length < mortar || y % course < mortar) {
      const shade = (random() - 0.5) * 12;
      return [206 + shade, 192 + shade, 168 + shade];
    }
    // A touch darker towards the bottom of each brick, as if lit from above.
    const depth = ((y % course) - mortar) / (course - mortar);
    const shade =
      tones[row * 2 + column] + (wear(x, y) - 0.5) * 22 - depth * 12 + (random() - 0.5) * 9;
    return [172 + shade, 82 + shade * 0.6, 62 + shade * 0.5];
  });
}

/** Fish-scale clay tiles: four staggered rows whose rounded ends point to the top of the image. */
function roofTiles(size) {
  const random = mulberry32(20260104);
  const cell = size / 4;
  const tones = Array.from({ length: 16 }, () => (random() - 0.5) * 30);
  return fill(size, (x, y) => {
    // Each tile is a strip that ends in a half circle; whatever lies beyond its end belongs to the
    // staggered row underneath.
    let row = Math.floor(y / cell);
    let offset = (row % 2) * (cell / 2);
    let localX = ((x + offset) % cell) - cell / 2;
    let localY = y - row * cell;
    const radius = cell / 2;
    if (localY < radius && Math.hypot(localX, localY - radius) > radius) {
      row = (row + 3) % 4;
      offset = (row % 2) * (cell / 2);
      localX = ((x + offset) % cell) - cell / 2;
      localY += cell;
    }
    const column = Math.floor(((x + offset) % size) / cell);
    const tip =
      localY < radius ? radius - Math.hypot(localX, localY - radius) : radius - Math.abs(localX);
    // Dark where the next row overlaps, a thin dark rim, lighter along the exposed end.
    const overlap = Math.max(localY - cell * 0.95, 0) * 2.2;
    const rim = tip < 1.6 ? 30 : 0;
    const shade =
      tones[row * 4 + column] - overlap - rim + (cell - localY) * 0.35 + (random() - 0.5) * 9;
    return [156 + shade, 78 + shade * 0.62, 58 + shade * 0.5];
  });
}

/** Pale planks with grain, so the wood colour comes from the mesh: four planks along X. */
function wood(size) {
  const random = mulberry32(20260105);
  const plank = size / 4;
  const tones = Array.from({ length: 4 }, () => (random() - 0.5) * 22);
  const grain = Array.from({ length: 4 }, () => valueNoise(size, 2, random, 32));
  const knots = Array.from({ length: 3 }, () => ({ x: random() * size, y: random() * size }));
  return fill(size, (x, y) => {
    const row = Math.floor(y / plank);
    const within = y % plank;
    if (within < 2) return [150, 146, 140];
    let value = 232 + tones[row] + (grain[row](x, y) - 0.5) * 30 + (random() - 0.5) * 5;
    for (const knot of knots) {
      const distance = Math.hypot(
        wrapDistance(x, knot.x, size) * 0.5,
        wrapDistance(y, knot.y, size),
      );
      if (distance < 5) value -= (5 - distance) * 7;
    }
    if (within < 4) value -= 14;
    return [value, value * 0.985, value * 0.96];
  });
}

/** Pale square floor tiles, four by four, so the tile colour comes from the mesh. */
function yardTiles(size) {
  const random = mulberry32(20260106);
  const cell = size / 4;
  const tones = Array.from({ length: 16 }, () => (random() - 0.5) * 26);
  const wear = valueNoise(size, 6, random);
  return fill(size, (x, y) => {
    const [column, row] = [Math.floor(x / cell), Math.floor(y / cell)];
    if (x % cell < 2 || y % cell < 2) return [168, 162, 150];
    const value = 236 + tones[row * 4 + column] + (wear(x, y) - 0.5) * 16 + (random() - 0.5) * 6;
    return [value, value * 0.99, value * 0.97];
  });
}

/** Pale corrugated sheet, eight ridges across, so the paint colour comes from the mesh. */
function metal(size) {
  const random = mulberry32(20260107);
  const stains = valueNoise(size, 4, random);
  return fill(size, (x, y) => {
    const ridge = Math.sin((x / size) * Math.PI * 2 * 8);
    // A lap joint between sheets, once per repeat.
    const seam = y % size < 2 ? -30 : 0;
    const value = 214 + ridge * 30 + (stains(x, y) - 0.5) * 14 + seam + (random() - 0.5) * 4;
    return [value, value, value * 1.01];
  });
}

/** Calls `paint(x, y)` for every pixel and packs the returned RGB triples. */
function fill(size, paint) {
  const pixels = Buffer.alloc(size * size * 3);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const color = paint(x, y);
      for (let channel = 0; channel < 3; channel += 1) {
        pixels[(y * size + x) * 3 + channel] = Math.max(
          0,
          Math.min(255, Math.round(color[channel])),
        );
      }
    }
  }
  return pixels;
}

/**
 * Smooth tileable noise in [0, 1] with `cellsX` by `cellsY` lattice cells across the texture.
 * More cells along one axis stretch the pattern along the other, which makes wood grain.
 */
function valueNoise(size, cellsX, random, cellsY = cellsX) {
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

/** Signed distance from `b` to `a` on a ring of length `size`. */
function wrapDistance(a, b, size) {
  const distance = (((a - b) % size) + size) % size;
  return distance > size / 2 ? distance - size : distance;
}

/** Encodes 8-bit RGB pixels as a PNG. */
function encodePng(size, pixels) {
  const stride = size * 3;
  const raw = Buffer.alloc(size * (stride + 1));
  for (let y = 0; y < size; y += 1) {
    pixels.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, checksum]);
}

/** Small seeded PRNG returning values in [0, 1). */
function mulberry32(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
