/**
 * Paints the project's own sheet of leaves and bark, public/assets/textures/foliage.png, in shades
 * of grey with transparency: the colour comes from the plant that wears it. Where each picture
 * lies on the sheet is told in src/game/world/foliage/atlas.ts; the two have to agree. The output
 * is deterministic, so re-running the script leaves the file unchanged.
 */
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { chunk, mulberry32, png, valueNoise } from './textureKit.mjs';

const OUTPUT = new URL('../public/assets/textures/foliage.png', import.meta.url);
const [WIDTH, HEIGHT] = [1024, 896];
/** Every pixel is painted as so many by so many smaller ones. */
const FINE = 3;
/** The tone under what is transparent, so that no pale rim shows round a leaf from afar. */
const UNDER = 150;

const across = WIDTH * FINE;
const tones = new Float32Array(across * HEIGHT * FINE).fill(UNDER);
const cover = new Uint8Array(tones.length);

/** A cell of the sheet to paint in, in units of its own: x to the right, y up, both from 0 to 1. */
function cell(left, bottom, width, height) {
  const scale = [width * FINE, height * FINE];
  return {
    /** Paints wherever `shade(x, y)` gives a tone, within a box in the cell's own units. */
    paint([minX, minY, maxX, maxY], shade) {
      const from = [
        Math.floor(Math.max(minX, 0) * scale[0]),
        Math.floor(Math.max(minY, 0) * scale[1]),
      ];
      const to = [Math.ceil(Math.min(maxX, 1) * scale[0]), Math.ceil(Math.min(maxY, 1) * scale[1])];
      for (let j = from[1]; j < to[1]; j += 1) {
        for (let i = from[0]; i < to[0]; i += 1) {
          const tone = shade((i + 0.5) / scale[0], (j + 0.5) / scale[1]);
          if (tone === null) continue;
          const at = (HEIGHT * FINE - 1 - (bottom * FINE + j)) * across + left * FINE + i;
          tones[at] = tone;
          cover[at] = 1;
        }
      }
    },
    /** How much wider than high the cell is. */
    aspect: width / height,
  };
}

/**
 * One leaf from its stalk at `x`, `y` in the direction `angle`: a pointed oval with a pale rib,
 * one half in the shade of the other, and faint veins. Lengths are parts of the cell's height.
 */
function leaf(on, { x, y, angle, length, width, tone, belly = 0.42, bend = 0, veins = 7 }) {
  const { aspect } = on;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const reach = length * 1.1 + width;
  on.paint([x - reach / aspect, y - reach, x + reach / aspect, y + reach], (px, py) => {
    const [dx, dy] = [(px - x) * aspect, py - y];
    const along = (dx * cos + dy * sin) / length;
    if (along <= 0 || along >= 1) return null;
    const side = (dy * cos - dx * sin) / width - (bend * along * along * length) / width;
    // Widest at `belly`, drawn out to a point.
    const half =
      along < belly
        ? Math.sqrt(1 - (1 - along / belly) ** 2)
        : 1 - ((along - belly) / (1 - belly)) ** 1.7;
    if (Math.abs(side) > half) return null;
    let shade = tone * (side > 0 ? 1.04 : 0.86);
    shade *= 0.88 + 0.18 * along;
    if (veins > 0)
      shade *= 1 + 0.05 * Math.sin((along * veins - Math.abs(side) * 1.2) * Math.PI * 2);
    if (Math.abs(side) < 0.09 + 0.05 * (1 - along)) shade *= 1.14;
    if (Math.abs(side) > half - 0.13) shade *= 0.9;
    return shade;
  });
}

/**
 * A leaf of the bodhi tree from its stalk at `x`, `y`: a heart that is drawn out to a long thin
 * tip, with pale veins that leave the rib in pairs.
 */
function heart(on, { x, y, angle, length, tone }) {
  const { aspect } = on;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const reach = length * 1.05;
  on.paint([x - reach / aspect, y - reach, x + reach / aspect, y + reach], (px, py) => {
    const [dx, dy] = [(px - x) * aspect, py - y];
    const along = (dx * cos + dy * sin) / length;
    const side = (dy * cos - dx * sin) / length;
    const out = Math.abs(side);
    // The stalk, as long as a third of the leaf, and the two lobes to either side of its end.
    if (along > -0.02 && along < 0.27 && out < 0.012) return tone * 1.1;
    const t = (along - 0.2) / 0.8;
    const lobe = out > 0.02 ? Math.max(0, 0.06 - (out - 0.15) ** 2 * 3) : 0;
    if (t < -lobe || t > 1) return null;
    const blade = 0.36 * Math.sqrt(Math.max(Math.min(1, (t + 0.06) * 4.6), 0));
    const half = Math.max(blade * Math.max(1 - (t / 0.74) ** 1.9, 0), 0.02 * (1 - t));
    if (out > half) return null;
    let shade = tone * (side > 0 ? 1.05 : 0.87);
    const vein = (t * 5.4 - out * 5) % 1;
    if (t > 0 && t < 0.66 && Math.abs(vein) < 0.13) shade *= 1.09;
    if (out < 0.014) shade *= 1.2;
    if (out > half - 0.028) shade *= 0.9;
    return shade;
  });
}

/** A twig as a thin line from one spot to another. */
function twig(on, from, to, width, tone) {
  const { aspect } = on;
  const [dx, dy] = [(to[0] - from[0]) * aspect, to[1] - from[1]];
  const length = Math.hypot(dx, dy);
  on.paint(
    [
      Math.min(from[0], to[0]) - width,
      Math.min(from[1], to[1]) - width,
      Math.max(from[0], to[0]) + width,
      Math.max(from[1], to[1]) + width,
    ],
    (x, y) => {
      const [px, py] = [(x - from[0]) * aspect, y - from[1]];
      const along = (px * dx + py * dy) / length;
      if (along < 0 || along > length) return null;
      return Math.abs(px * dy - py * dx) / length < width * (1 - 0.6 * (along / length))
        ? tone
        : null;
    },
  );
}

/** A bunch of broad leaves that point away from its middle, the ones at the back in the shade. */
function bunch(on, seed, { count, length, width, spread, veins = 5 }) {
  const random = mulberry32(seed);
  // The outline swells and shrinks, so that no bunch looks like a wreath.
  const phases = [random() * 7, random() * 7];
  for (let index = 0; index < count; index += 1) {
    const front = index / (count - 1);
    const angle = random() * Math.PI * 2;
    const swell =
      0.84 + 0.1 * Math.sin(angle * 3 + phases[0]) + 0.08 * Math.sin(angle * 5 + phases[1]);
    // The first ones lie farthest out and darkest, the last ones on top of them, near the middle.
    const out = spread * swell * Math.sqrt(random()) * (1.06 - front * 0.4);
    const [heading, reach] = [angle + (random() - 0.5) * 1.5, length * (0.75 + random() * 0.45)];
    leaf(on, {
      x: 0.5 + Math.cos(angle) * out - Math.cos(heading) * reach * 0.4,
      y: 0.5 + Math.sin(angle) * out - Math.sin(heading) * reach * 0.4,
      angle: heading,
      length: reach,
      width: width * (0.85 + random() * 0.3),
      tone: 124 + front * 84 + random() * 40,
      bend: (random() - 0.5) * 0.5,
      veins,
    });
  }
}

/** The lower edge of the sheet: what does not move in the wind. */
function paintStill() {
  // Pure white, for everything that has no leaves.
  cell(0, 0, 64, 64).paint([0, 0, 1, 1], () => 255);

  // Bark: deep, wandering furrows between ridges. It meets itself round the trunk.
  const random = mulberry32(20261224);
  const [broad, fine, moss] = [
    valueNoise(256, 7, random, 3),
    valueNoise(256, 24, random, 9),
    valueNoise(256, 4, random, 4),
  ];
  cell(64, 0, 192, 256).paint([0, 0, 1, 1], (x, y) => {
    const [u, v] = [(x * 256) % 256, (y * 256) % 256];
    const wander = broad(u, v) * 2.2 + Math.sin(y * 9 + broad(v, u) * 4) * 0.12;
    const furrow = Math.abs(((x * 9 + wander) % 1) - 0.5) * 2;
    const plates =
      Math.abs(((y * 7 + broad(v, u) * 3 + Math.floor(x * 9 + wander) * 0.37) % 1) - 0.5) * 2;
    let tone = 150 + Math.min(furrow * 2.2, 1) * 74 + (fine(u, v) - 0.5) * 42;
    if (plates < 0.12) tone -= 26;
    return tone + (moss(u, v) - 0.5) * 34;
  });

  // Cane of bamboo: smooth lengths between knots with a pale ring of bloom under each.
  cell(256, 0, 64, 256).paint([0, 0, 1, 1], (x, y) => {
    const length = (y * 6) % 1;
    const streak = fine(x * 255, y * 40) * 12;
    let tone = 214 + streak - Math.abs(length - 0.5) * 26;
    if (length < 0.035 || length > 0.985) tone = 128;
    else if (length > 0.93) tone = 250;
    return tone;
  });

  // The trunk of a palm: scars of old fronds in rings, worn and stained.
  cell(320, 0, 64, 256).paint([0, 0, 1, 1], (x, y) => {
    const scar = (y * 13 + Math.sin(x * Math.PI * 2) * 0.05) % 1;
    const stain = moss((x * 256) % 256, y * 255);
    let tone = 200 + stain * 40 - scar * 26 + (fine(x * 255, y * 255) - 0.5) * 34;
    if (scar < 0.16) tone = 118 + scar * 240;
    return tone;
  });
}

/** Straw laid down in layers, stalk beside stalk: the skin of a haystack. */
function paintStraw() {
  const on = cell(0, 64, 64, 192);
  const random = mulberry32(20261232);
  on.paint([0, 0, 1, 1], () => 118);
  for (let index = 0; index < 520; index += 1) {
    const [x, y] = [random() * 1.1 - 0.05, random() * 1.2 - 0.2];
    const tone = 150 + (index / 520) * 70 + random() * 34;
    const length = 0.16 + random() * 0.16;
    leaf(on, {
      x,
      y: y + length,
      angle: -Math.PI / 2 + (random() - 0.5) * 0.34,
      length,
      width: 0.006 + random() * 0.004,
      tone,
      belly: 0.3,
      veins: 0,
    });
  }
}

/** Blades of grass that stand out of one root. */
function paintGrass() {
  const on = cell(384, 0, 256, 256);
  const random = mulberry32(20261225);
  const blades = 34;
  for (let index = 0; index < blades; index += 1) {
    const front = index / blades;
    const lean = (random() - 0.5) * 0.95;
    leaf(on, {
      x: 0.5 + (random() - 0.5) * 0.34 + lean * 0.05,
      y: 0,
      angle: Math.PI / 2 - lean,
      length: (0.98 - Math.abs(lean) * 0.35) * (0.55 + random() * 0.45),
      width: 0.016 + random() * 0.012,
      tone: 130 + front * 80 + random() * 40,
      belly: 0.12,
      bend: -lean * 0.5,
      veins: 0,
    });
  }
}

/** Small round leaves crowded together, as on a clipped hedge. */
function paintHedge() {
  const on = cell(640, 0, 256, 256);
  const random = mulberry32(20261226);
  for (let index = 0; index < 190; index += 1) {
    const front = index / 189;
    const angle = random() * Math.PI * 2;
    const out = Math.sqrt(random()) * 0.4;
    leaf(on, {
      x: 0.5 + Math.cos(angle) * out,
      y: 0.5 + Math.sin(angle) * out,
      angle: angle + (random() - 0.5) * 2,
      length: 0.13 + random() * 0.05,
      width: 0.038 + random() * 0.012,
      tone: 128 + front * 86 + random() * 28,
      veins: 4,
    });
  }
}

/** Blossom: five-petalled flowers in a cluster, with a leaf showing here and there. */
function paintBlossom() {
  const on = cell(896, 0, 128, 256);
  const random = mulberry32(20261227);
  const { aspect } = on;
  for (let index = 0; index < 46; index += 1) {
    const front = index / 45;
    const angle = random() * Math.PI * 2;
    const out = Math.sqrt(random()) * 0.4;
    const [x, y] = [0.5 + Math.cos(angle) * out, 0.5 + Math.sin(angle) * out];
    const turn = random() * Math.PI;
    const size = 0.055 + random() * 0.018;
    const tone = 158 + front * 70 + random() * 24;
    on.paint([x - size / aspect, y - size, x + size / aspect, y + size], (px, py) => {
      const [dx, dy] = [(px - x) * aspect, py - y];
      const away = Math.hypot(dx, dy) / size;
      const petal = 0.62 + 0.38 * Math.abs(Math.cos((Math.atan2(dy, dx) + turn) * 2.5));
      if (away > petal) return null;
      return away < 0.16 ? 255 : tone * (0.84 + 0.2 * away) * (away > petal - 0.12 ? 0.86 : 1);
    });
  }
}

/** A hanging spray of bamboo: thin twigs with narrow leaves in fans. */
function paintBamboo() {
  const on = cell(512, 256, 256, 256);
  const random = mulberry32(20261228);
  const twigs = [
    [0.5, 0.97, 0.18, 0.42],
    [0.5, 0.97, 0.84, 0.4],
    [0.5, 0.97, 0.36, 0.24],
    [0.5, 0.97, 0.66, 0.22],
    [0.5, 0.97, 0.5, 0.34],
  ];
  for (const [index, [x0, y0, x1, y1]] of twigs.entries()) {
    twig(on, [x0, y0], [x1, y1], 0.007, 150);
    const heading = Math.atan2(y1 - y0, x1 - x0);
    for (let along = 0.16; along <= 1.01; along += 0.105) {
      const [x, y] = [x0 + (x1 - x0) * along, y0 + (y1 - y0) * along];
      for (const side of along > 0.95 ? [-0.6, 0, 0.6] : [-1, 1]) {
        leaf(on, {
          x,
          y,
          // Leaves hang: they turn from the twig's own direction towards the ground.
          angle: heading + side * (0.75 + random() * 0.35) + Math.cos(heading) * -0.12,
          length: 0.2 + random() * 0.09,
          width: 0.018 + random() * 0.007,
          tone: 150 + index * 10 + random() * 60,
          belly: 0.26,
          bend: side * -0.35,
          veins: 0,
        });
      }
    }
  }
}

/** The double-feathered leaf of a flame tree or a tamarind: many tiny leaflets in rows. */
function paintFeather() {
  const on = cell(768, 256, 256, 256);
  const random = mulberry32(20261229);
  for (let frond = 0; frond < 11; frond += 1) {
    const front = frond / 10;
    const angle = frond * 2.39996 + random() * 0.5;
    const start = [0.5 + Math.cos(angle) * 0.05, 0.5 + Math.sin(angle) * 0.05];
    const length = 0.4 + random() * 0.05;
    const heading = angle + (random() - 0.5) * 0.5;
    const end = [start[0] + Math.cos(heading) * length, start[1] + Math.sin(heading) * length];
    twig(on, start, end, 0.006, 150);
    for (let along = 0.1; along < 1; along += 0.062) {
      const [x, y] = [
        start[0] + (end[0] - start[0]) * along,
        start[1] + (end[1] - start[1]) * along,
      ];
      for (const side of [-1, 1]) {
        leaf(on, {
          x,
          y,
          angle: heading + side * 1.15,
          length: 0.105 * Math.sin(Math.PI * (0.18 + along * 0.78)) + 0.02,
          width: 0.014,
          tone: 146 + front * 70 + random() * 32,
          veins: 0,
        });
      }
    }
  }
}

/** The frond of a palm along the cell: a rib with leaflets to both sides that lean to its tip. */
function paintPalm() {
  const on = cell(0, 512, 512, 128);
  const random = mulberry32(20261230);
  for (let along = 0.05; along < 0.985; along += 0.0128) {
    for (const side of [-1, 1]) {
      const swell =
        Math.min(1, 0.5 + along * 2.4) * (1 - (0.62 * Math.max(along - 0.55, 0)) / 0.45);
      leaf(on, {
        x: along,
        y: 0.5,
        angle: side * (1.12 - along * 0.62 + (random() - 0.5) * 0.16),
        length: 0.56 * swell * (0.86 + random() * 0.2),
        width: 0.034 + random() * 0.01,
        tone: 176 + random() * 60 - (side < 0 ? 10 : 0),
        belly: 0.3,
        bend: side * -0.16,
        veins: 0,
      });
    }
  }
  on.paint([0, 0.4, 0.98, 0.6], (x, y) => (Math.abs(y - 0.5) < 0.035 * (1 - x * 0.8) ? 232 : null));
}

/** The leaf of a banana along the cell: a broad blade with ribs, torn by the wind here and there. */
function paintBanana() {
  const on = cell(512, 512, 512, 128);
  const random = mulberry32(20261231);
  const tears = Array.from({ length: 17 }, () => ({
    at: 0.12 + random() * 0.84,
    side: random() < 0.5 ? -1 : 1,
    deep: 0.35 + random() * 0.6,
    wide: 0.004 + random() * 0.007,
  }));
  const shine = valueNoise(256, 12, random, 5);
  on.paint([0, 0, 1, 1], (x, y) => {
    const side = (y - 0.5) * 2;
    const out = Math.abs(side);
    // A short stalk, then the blade: soon at its full width, rounded at the end.
    const t = (x - 0.05) / 0.94;
    if (t < 0) return out < 0.09 ? 236 : null;
    if (t > 1) return null;
    const half =
      0.96 *
      Math.min(1, Math.sqrt(t * 5.2)) *
      Math.sqrt(Math.max(1 - Math.max((t - 0.55) / 0.45, 0) ** 2.6, 0));
    if (out > half) return null;
    // Side ribs lean towards the tip, and the tears run along them.
    const rib = x - out * 0.045;
    for (const tear of tears) {
      if (Math.sign(side) !== tear.side || out < half * (1 - tear.deep)) continue;
      const open = (out / half - (1 - tear.deep)) / tear.deep;
      if (Math.abs(rib - tear.at) < tear.wide * (0.3 + open)) return null;
    }
    if (out < 0.055 * (1.2 - t)) return 250;
    let tone = side > 0 ? 224 : 196;
    tone += Math.sin(rib * 560) * 9 + (shine(x * 255, y * 255) - 0.5) * 30;
    if (out > half - 0.05) tone -= 34;
    return tone;
  });
}

/** Leaves of a bodhi tree: each dangles from a long stalk, its tip to the ground. */
function paintHearts() {
  const on = cell(0, 640, 256, 256);
  const random = mulberry32(20261233);
  for (let index = 0; index < 7; index += 1) {
    const angle = (index / 7) * Math.PI * 2 + random() * 0.5;
    const end = [0.5 + Math.cos(angle) * 0.36, 0.54 + Math.sin(angle) * 0.34];
    twig(on, [0.5, 0.52], end, 0.006, 132);
  }
  const count = 84;
  for (let index = 0; index < count; index += 1) {
    const front = index / (count - 1);
    const angle = random() * Math.PI * 2;
    const out = 0.4 * Math.sqrt(random()) * (1.04 - front * 0.3);
    heart(on, {
      x: 0.5 + Math.cos(angle) * out,
      y: 0.58 + Math.sin(angle) * out * 0.92,
      // Downwards, and a little away from the middle.
      angle: -Math.PI / 2 + Math.cos(angle) * 0.75 + (random() - 0.5) * 0.9,
      length: 0.175 + random() * 0.06,
      tone: 122 + front * 82 + random() * 46,
    });
  }
}

/** Leaves of a banyan: large, thick and glossy, in rosettes round the ends of the twigs. */
function paintRosettes() {
  const on = cell(256, 640, 256, 256);
  const random = mulberry32(20261234);
  const rosettes = 17;
  for (let index = 0; index < rosettes; index += 1) {
    const front = index / (rosettes - 1);
    const angle = index * 2.39996 + random() * 0.4;
    const out = 0.34 * Math.sqrt(1 - front) + 0.02;
    const [x, y] = [0.5 + Math.cos(angle) * out, 0.5 + Math.sin(angle) * out];
    const leaves = 7 + Math.floor(random() * 3);
    const turn = random() * 7;
    for (let each = 0; each < leaves; each += 1) {
      const heading = turn + (each / leaves) * Math.PI * 2 + (random() - 0.5) * 0.3;
      leaf(on, {
        x: x + Math.cos(heading) * 0.012,
        y: y + Math.sin(heading) * 0.012,
        angle: heading,
        length: 0.125 + random() * 0.035,
        width: 0.034 + random() * 0.006,
        tone: 124 + front * 66 + (each % 2) * 22 + random() * 26,
        belly: 0.56,
        bend: (random() - 0.5) * 0.3,
        veins: 6,
      });
    }
    // The bud in the middle, still rolled up.
    leaf(on, { x, y, angle: turn, length: 0.05, width: 0.01, tone: 236, veins: 0 });
  }
}

/** The beard of a banyan: thin roots that hang in the air, the longest in the middle. */
function paintStrands() {
  const on = cell(512, 640, 256, 256);
  const random = mulberry32(20261235);
  const strands = 46;
  for (let index = 0; index < strands; index += 1) {
    const x = 0.05 + ((index + random() * 0.8) / strands) * 0.9;
    const long = (0.36 + random() * 0.6) * (1 - Math.abs(x - 0.5) * 0.7);
    const width = 0.0045 + random() * random() * 0.011;
    const [phase, swing] = [random() * 7, 0.006 + random() * 0.012];
    const tone = 128 + random() * 96;
    const line = (y) => x + Math.sin((1 - y) * 9 + phase) * swing * (1 - y);
    on.paint([x - 0.06, 1 - long, x + 0.06, 1], (px, y) => {
      const left = (y - (1 - long)) / long;
      const aside = Math.abs(px - line(y));
      if (aside > width * Math.min(1, 0.45 + left)) return null;
      return tone * (px > line(y) ? 1.08 : 0.86);
    });
    // Its end splits into a brush of finer ones.
    for (const lean of [-0.35, 0, 0.3]) {
      const from = [line(1 - long + 0.05), 1 - long + 0.06];
      const to = [from[0] + lean * 0.06, Math.max(1 - long - 0.03, 0.005)];
      twig(on, from, to, 0.0035, tone * 0.92);
    }
  }
}

/**
 * Tea: sprigs that all grow up and outwards from the foot of the cell, each with long, pointed
 * leaves in turns to either side, dark and hanging low down, pale and upright at the tip.
 */
function paintTea() {
  const on = cell(768, 640, 256, 256);
  const random = mulberry32(20261236);
  const sprigs = 17;
  for (let index = 0; index < sprigs; index += 1) {
    const front = index / (sprigs - 1);
    // Those at the back are the tallest, and fan out the farthest.
    const lean = (((index * 0.618) % 1) - 0.5) * (1.9 - front * 0.5);
    const long = (0.86 - front * 0.4) * (0.84 + random() * 0.16) * (1 - Math.abs(lean) * 0.22);
    const foot = [0.5 + lean * 0.16, 0.04 + front * 0.06];
    const heading = Math.PI / 2 - lean;
    const at = (share) => [
      foot[0] + Math.cos(heading) * long * share * 0.94,
      foot[1] + Math.sin(heading) * long * share,
    ];
    twig(on, foot, at(0.92), 0.007, 120 + front * 30);
    const leaves = 7;
    for (let each = 0; each < leaves; each += 1) {
      const up = each / (leaves - 1);
      const [x, y] = at(0.2 + up * 0.62);
      const side = each % 2 === 0 ? 1 : -1;
      leaf(on, {
        x,
        y,
        angle: heading + side * (1.05 - up * 0.72) + (random() - 0.5) * 0.24,
        length: 0.25 - up * 0.06 + random() * 0.03,
        width: 0.066 - up * 0.022 + random() * 0.008,
        tone: 108 + front * 46 + up * 58 + random() * 24,
        belly: 0.46,
        bend: side * (0.34 - up * 0.3),
        veins: 6,
      });
    }
    // Two leaves and a bud: what is picked.
    const [x, y] = at(0.88);
    for (const side of [-0.34, 0.3, 0])
      leaf(on, {
        x,
        y,
        angle: heading + side,
        length: side === 0 ? 0.11 : 0.15,
        width: side === 0 ? 0.015 : 0.032,
        tone: 206 + front * 26 + random() * 14,
        veins: 0,
      });
  }
}

paintStill();
paintStraw();
paintGrass();
paintHedge();
paintBlossom();
bunch(cell(0, 256, 256, 256), 41, { count: 130, length: 0.17, width: 0.038, spread: 0.42 });
bunch(cell(256, 256, 256, 256), 97, { count: 150, length: 0.14, width: 0.033, spread: 0.43 });
paintBamboo();
paintFeather();
paintPalm();
paintBanana();
paintHearts();
paintRosettes();
paintStrands();
paintTea();
writeFileSync(OUTPUT, encode());

/** Brings the sheet down to its real size, and packs its grey and its transparency. */
function encode() {
  const row = WIDTH * 2 + 1;
  const rows = Buffer.alloc(row * HEIGHT);
  const before = new Uint8Array(row);
  for (let y = 0; y < HEIGHT; y += 1) {
    const line = new Uint8Array(row);
    for (let x = 0; x < WIDTH; x += 1) {
      let [tone, covered] = [0, 0];
      for (let j = 0; j < FINE; j += 1) {
        for (let i = 0; i < FINE; i += 1) {
          const at = (y * FINE + j) * across + x * FINE + i;
          if (cover[at] === 0) continue;
          tone += tones[at];
          covered += 1;
        }
      }
      // In steps of four, which nobody sees and which pack better.
      const grey = covered === 0 ? UNDER : tone / covered;
      line[1 + x * 2] = Math.min(255, Math.max(0, Math.round(grey / 4) * 4));
      line[2 + x * 2] = Math.round((covered / FINE ** 2) * 255);
      if (line[1 + x * 2] >= 252) line[1 + x * 2] = 255;
    }
    // Every row as its difference to the one above.
    rows[y * row] = 2;
    for (let i = 1; i < row; i += 1) rows[y * row + i] = (line[i] - before[i]) & 255;
    before.set(line);
  }
  return png(WIDTH, HEIGHT, 4, [chunk('IDAT', deflateSync(rows, { level: 9 }))]);
}
