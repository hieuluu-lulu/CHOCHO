import { BoxGeometry, ExtrudeGeometry, Path, Shape, Vector3, type BufferGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { CELLS } from '../foliage/atlas';
import { Leaves } from '../foliage/Leaves';
import { applyBoxUv } from '../surfaces';
import { blend, mottle, type Tone } from '../weathering';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { shaded, skin } from './loft';

const SIDES = 28;
/**
 * The dome in courses from the ground up: outlines of `[radius, height]`, each with as many bricks
 * round it as fit at that height, and with the smoke hole at the top.
 */
const COURSES = [
  {
    bricks: 28,
    line: [
      [3.12, 0],
      [3.16, 0.45],
      [3.2, 1],
      [3.2, 1.6],
      [3.16, 2.25],
    ],
  },
  {
    bricks: 25,
    line: [
      [3.12, 2.25],
      [2.98, 2.95],
      [2.76, 3.6],
      [2.46, 4.2],
    ],
  },
  {
    bricks: 17,
    line: [
      [2.42, 4.2],
      [2.08, 4.7],
      [1.68, 5.15],
      [1.3, 5.5],
    ],
  },
  {
    bricks: 9,
    line: [
      [1.02, 5.5],
      [0.98, 5.95],
      [1.02, 6.4],
    ],
  },
] as const;
/** Rings of bricks that stick out where one part of the dome ends and the next begins. */
const RINGS = [
  { radius: 3.22, y: 2.17, high: 0.15 },
  { radius: 2.52, y: 4.12, high: 0.14 },
  { radius: 1.38, y: 5.42, high: 0.16 },
  { radius: 1.12, y: 6.3, high: 0.14 },
] as const;
/** A brick of the wall's texture: this much of it is one round of bricks. */
const BRICK_TILE_HEIGHT = 0.44;
const DOOR = {
  half: 0.56,
  spring: 0.95,
  front: -3.62,
  back: -2.85,
  half0: 0.92,
  top: 2.12,
} as const;
const ARCH_BRICKS = 11;
/** Holes that let the fire draw, in two rows round the dome. */
const VENTS = [
  { y: 3.35, radius: 2.86, count: 9, lean: 0.4 },
  { y: 4.75, radius: 2.05, count: 6, lean: 0.8 },
] as const;

/** On red bricks: more green than there was, much less red. */
const MOSSY: Tone = [0.36, 1.05, 0.55];
const SOOTY: Tone = [0.1, 0.09, 0.1];

/** What fire, rain and moss have made of the bricks at a spot of the dome. */
function patina({ x, y, z }: Vector3): Tone {
  const turn = Math.atan2(x, -z);
  const patch = 0.62 + mottle(turn * 2.4 + 20, y * 1.1) * 0.6;
  const fired: Tone = [patch, patch * (0.94 + mottle(turn * 3, y * 2) * 0.1), patch * 0.95];
  const damp = 1 - y / (0.5 + mottle(turn * 3.1 + 9, 4) * 1.5);
  // Smoke comes out at the top and at the mouth, and rain draws it down the wall.
  const smoke = (y - 4.9 + mottle(turn * 4 + 5, 1) * 1.5) / 1.7;
  const mouth = 1 - Math.hypot(turn * 1.7, (y - 2.5) * 0.55);
  return blend(blend(fired, MOSSY, damp * 0.9), SOOTY, Math.max(smoke, mouth) * 0.8);
}

function dome(): readonly BufferGeometry[] {
  return COURSES.map(({ bricks, line }) => {
    const lengths = [0];
    const grid = line.map(([radius, y], index) => {
      const [before, low] = line[index - 1] ?? [radius, y];
      lengths.push((lengths.at(-1) ?? 0) + Math.hypot(radius - before, y - low));
      return Array.from({ length: SIDES + 1 }, (_, side) => {
        const angle = ((side % SIDES) / SIDES) * Math.PI * 2;
        const worn = (mottle((side % SIDES) * 0.7, y * 1.3) - 0.5) * 0.07;
        return new Vector3(Math.cos(angle) * (radius + worn), y, Math.sin(angle) * (radius + worn));
      });
    });
    const part = skin(grid, lengths.slice(1));
    const uvs = part.getAttribute('uv');
    for (let corner = 0; corner < uvs.count; corner += 1)
      uvs.setXY(corner, uvs.getX(corner) * bricks, uvs.getY(corner) / BRICK_TILE_HEIGHT);
    return shaded(part, patina);
  });
}

/** One ring of bricks standing on end, sticking out of the dome. */
function addRing(prop: PropBuilder, { radius, y, high }: (typeof RINGS)[number]): void {
  const outline = [
    [radius - 0.16, y],
    [radius, y],
    [radius, y + high],
    [radius - 0.28, y + high],
  ] as const;
  const grid = outline.map(([reach, height]) =>
    Array.from({ length: SIDES + 1 }, (_, side) => {
      const angle = ((side % SIDES) / SIDES) * Math.PI * 2;
      return new Vector3(Math.cos(angle) * reach, height, Math.sin(angle) * reach);
    }),
  );
  const ring = skin(grid, [0, 0.3, 0.7, 1]);
  const uvs = ring.getAttribute('uv');
  const bricks = Math.round((radius * Math.PI * 2) / 0.44);
  // Turned by a quarter, so that the bricks stand.
  for (let corner = 0; corner < uvs.count; corner += 1)
    uvs.setXY(corner, uvs.getY(corner) * 0.5, uvs.getX(corner) * bricks);
  prop.shape(
    shaded(ring, (spot) => {
      const [r, g, b] = patina(spot);
      return [r * 1.08, g * 1.08, b * 1.08];
    }),
    PALETTE.white,
    {},
    'brick',
  );
}

/** The outline of the stoke hole: straight sides under a round arch. */
function arch(path: Path, half: number, spring: number): void {
  path.moveTo(half, 0);
  path.lineTo(half, spring);
  path.absarc(0, spring, half, 0, Math.PI, false);
  path.lineTo(-half, 0);
  path.lineTo(half, 0);
}

/** The porch round the stoke hole, its arch of single bricks, and the glow of the last firing. */
function addStokeHole(prop: PropBuilder): void {
  const { half, half0: reach, spring, front, back, top } = DOOR;
  const wall = new Shape();
  wall.moveTo(-reach, 0);
  wall.lineTo(-reach * 0.94, top - 0.2);
  wall.quadraticCurveTo(0, top + 0.24, reach * 0.94, top - 0.2);
  wall.lineTo(reach, 0);
  wall.lineTo(-reach, 0);
  const hole = new Path();
  arch(hole, half, spring);
  wall.holes.push(hole);
  const porch = new ExtrudeGeometry(wall, {
    depth: back - front,
    bevelEnabled: false,
    curveSegments: 10,
  });
  porch.translate(0, 0, front);
  applyBoxUv(porch, 'brick');
  const sooted = ({ x, y, z }: Vector3): Tone => {
    const patch = 0.66 + mottle(x * 2 + 11, y * 2) * 0.55;
    const close = 1.35 - Math.hypot(x / half, Math.max(y - spring, 0) / half) * 0.75;
    const inside = (z - front) / (back - front);
    const damp = 1 - y / 0.5;
    const tone = blend([patch, patch, patch], MOSSY, damp * 0.6);
    return blend(tone, SOOTY, Math.max(close, inside));
  };
  prop.shape(shaded(porch, sooted), PALETTE.white, {}, 'brick');

  // Bricks on edge round the arch, none laid quite like the next.
  for (let index = 0; index < ARCH_BRICKS; index += 1) {
    const angle = (index / (ARCH_BRICKS - 1)) * Math.PI;
    const long = 0.27 + mottle(index * 3.3, 1) * 0.04;
    const brick = new BoxGeometry(long, 0.125, 0.16);
    brick.translate(half + long / 2 - 0.015, 0, 0).rotateZ(angle);
    brick.translate(0, spring, front + 0.03 - mottle(index * 5.1, 2) * 0.03);
    const tone = 0.55 + mottle(index * 2.7, 9) * 0.5;
    prop.shape(
      shaded(brick, () => tone),
      index % 3 === 0 ? PALETTE.roofTerracotta : PALETTE.brick,
    );
  }

  // Deep in the hole it is black, but for the embers on its floor.
  const dark = new Shape();
  arch(dark, half + 0.02, spring);
  const depth = new ExtrudeGeometry(dark, { depth: 0.02, bevelEnabled: false, curveSegments: 10 });
  prop.shape(
    shaded(depth, ({ y }) => blend([1.5, 0.85, 0.6], [0.35, 0.33, 0.33], y / 0.75)),
    PALETTE.rubber,
    { z: -3.25 },
  );
  const random = createRandom(7);
  for (let index = 0; index < 12; index += 1) {
    const size = 0.09 + random() * 0.1;
    const ember = new BoxGeometry(size, size * 0.7, size).rotateY(random() * 3).rotateZ(random());
    prop.shape(ember, index % 3 === 0 ? PALETTE.warningOrange : PALETTE.rubber, {
      x: (random() - 0.5) * half * 1.6,
      y: 0.09 + random() * 0.05,
      z: -3.3 - random() * 0.22,
    });
  }
}

/** Small holes for the draught, each a dark gap under a lintel of one brick. */
function addVents(prop: PropBuilder): void {
  for (const { y, radius, count, lean } of VENTS) {
    for (let index = 0; index < count; index += 1) {
      const turn = ((index + 0.5) / count) * Math.PI * 2;
      const put = (part: BufferGeometry, out: number, up: number): BufferGeometry =>
        part.translate(0, up, out).rotateX(-lean).translate(0, y, radius).rotateY(turn);
      prop.shape(put(new BoxGeometry(0.2, 0.24, 0.1), 0, 0), PALETTE.rubber);
      prop.shape(put(new BoxGeometry(0.4, 0.09, 0.18), 0.01, 0.16), PALETTE.roofTerracotta);
    }
  }
}

/** Grass that has taken root in the joints and round the foot. */
function addWeeds(prop: PropBuilder): void {
  const random = createRandom(31);
  const weeds = new Leaves();
  const tuft = (turn: number, radius: number, y: number, size: number): void => {
    const out = new Vector3(Math.sin(turn), 0, Math.cos(turn));
    const side = new Vector3(out.z, 0, -out.x);
    const light = out.clone().setY(1.4).normalize();
    for (const lean of [0.25, 0.75]) {
      const up = new Vector3(0, 1, 0).addScaledVector(out, lean).normalize();
      const at = out
        .clone()
        .multiplyScalar(radius)
        .setY(y)
        .addScaledVector(up, size * 0.7);
      const shade = 0.75 + random() * 0.4;
      weeds.card(
        CELLS.grass,
        at,
        side.clone().multiplyScalar(size * (lean > 0.5 ? -0.8 : 0.8)),
        up.multiplyScalar(size * 0.8),
        light,
        { shade, warm: random() * 0.2 },
        { shade: shade * 0.6 },
      );
    }
  };
  for (const { radius, y, high } of RINGS.slice(0, 3)) {
    for (let index = 0; index < 5; index += 1)
      tuft(random() * Math.PI * 2, radius - 0.12, y + high - 0.03, 0.12 + random() * 0.14);
  }
  prop.sheet(weeds.build(), PALETTE.leafLight);
}

/**
 * Lò gạch: an old beehive kiln of brick, mossy at its foot and black with soot at its top and its
 * mouth, with a stoke hole towards -Z. Nobody gets in.
 */
export function addBrickKiln(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.solidCylinder(3.2, 6.4);
    prop.solidBox(DOOR.half0 * 2 + 0.1, 2.5, 1, { z: -3.2 });
    for (const part of dome()) prop.shape(part, PALETTE.white, {}, 'brick');
    for (const ring of RINGS) addRing(prop, ring);
    prop.cylinder(PALETTE.rubber, 0.95, 0.05, { y: 6.3, sides: SIDES });
    addVents(prop);
    addStokeHole(prop);
    addWeeds(prop);
  });
}
