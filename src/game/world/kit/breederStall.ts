import { BoxGeometry, ConeGeometry, CylinderGeometry, TorusGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { cageBody, cageHandle, cageLid, CAGE_SHAPE } from '../../entities/Stock/cageModel';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { mottle } from '../weathering';
import { addCulm, addTie } from './bambooWork';
import { basket, basketRim } from './basketWork';
import { sheet } from './drapes';
import { addLettering } from './lettering';
import { shaded } from './loft';
import { tube, turned, type Point } from './shapes';

/**
 * Where everything is at the stall of whoever sells young animals, seen from her stool: she looks
 * towards -Z, with +X on her right. In meters.
 */
export const BREEDER_STALL = {
  /** The seat of her stool. */
  seat: 0.27,
  /** Whoever is for sale, by the middle of their cage, and how much room there is around it. */
  pens: {
    chicken: { x: 1.08, z: 0.1, floor: 0.055, radius: 0.27 },
    duck: { x: -0.01, z: -0.84, floor: 0.075, radius: 0.2 },
    pig: { x: -0.84, z: -0.42, floor: 0.07, radius: 0.22 },
  },
  /** Beside her foot stands the cage into which somebody is put who has been bought. */
  packs: { x: 0.44, z: 0.17 },
  /** Where she puts a cage with grown ones that somebody has brought her. */
  given: { x: 0.48, z: 0.64 },
  /**
   * And where a pig goes that is hers now, with nothing in its way from where people stand who bring
   * it. It stops a little before that, with its head beside her knee: there she can stroke it.
   */
  rest: { x: 0.72, z: -0.56 },
  /** Where she reaches for its neck. */
  neck: { x: 0.62, z: -0.42 },
  /** The peg to which it is tied, and how high the rope is on it. */
  peg: { x: 1.3, y: 0.2, z: -0.6 },
} as const;

const HALF = { x: 1.62, front: -1.22, back: 0.98 } as const;
/** `solid`: nobody gets up on it, not even from the wall behind it. */
const ROOF = { front: 2.3, back: 1.92, out: 0.22, solid: 2.45 } as const;
/** Bamboo that was split and dried in the sun, and the strips with which it is tied. */
const SLAT = '#D3B269';
const TARPAULIN = '#3D7FA6';
const PATCH = '#C9743F';

/**
 * Hàng con giống: a tarpaulin between four culms, and under it a low stool among cages: a bell of
 * bamboo for the chicks, bars for the piglets, and a wide basket for the ducklings.
 */
export function addBreederStall(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    addRoof(prop);
    addGround(prop);
    addStool(prop);
    addBell(prop);
    addBars(prop);
    addDucklings(prop);
    addFeed(prop);
    addEmpties(prop);
    addPole(prop);
    addPeg(prop);
    addBoard(prop);
  });
}

/** A blue tarpaulin that hangs through and has been mended, on culms that are not quite upright. */
function addRoof(prop: PropBuilder): void {
  const { x, front, back } = HALF;
  const rise = ROOF.front - ROOF.back;
  const deep = back - front + ROOF.out * 2;
  const wide = x * 2 + ROOF.out * 2;
  const cloth = sheet({
    ...{ width: wide, height: deep, columns: 14, rows: 9 },
    // It bellies out downwards between the culms, and is pulled up at its corners.
    depth: (across, down) =>
      Math.sin(across * Math.PI) * Math.sin(down * Math.PI) * 0.17 +
      Math.sin(across * 9) * Math.sin(down * 7) * 0.012,
    tone: (across, down, color) => {
      const mended = across > 0.62 && across < 0.8 && down > 0.4 && down < 0.68;
      const dust = mottle(across * 6, down * 5) * 0.24;
      color.set(mended ? PATCH : TARPAULIN).multiplyScalar(1.08 - dust);
    },
  });
  // From hanging to lying: its top edge is at the front, and it falls off to the back.
  const slope = Math.atan2(rise, back - front);
  cloth.rotateX(slope - Math.PI / 2);
  const at = { y: ROOF.front + 0.07, z: front - ROOF.out };
  // A sheet has one side only, and lying it looks down: over it another one that looks up.
  const over = cloth.clone();
  const faces = over.getIndex();
  if (faces)
    for (let face = 0; face < faces.count; face += 3) {
      const second = faces.getX(face + 1);
      faces.setX(face + 1, faces.getX(face + 2));
      faces.setX(face + 2, second);
    }
  over.computeVertexNormals();
  prop.shape(cloth, PALETTE.wallWhite, at);
  prop.shape(over, PALETTE.wallWhite, { ...at, y: at.y + 0.012 });
  // It keeps the rain off, and whoever flies over it does not go through.
  const under = ROOF.back - 0.02;
  prop.solidBox(x * 2, ROOF.solid - under, back - front, { y: under, z: (front + back) / 2 });

  for (const side of [-1, 1])
    for (const [z, high] of [
      [front, ROOF.front],
      [back, ROOF.back],
    ] as const) {
      const foot: Point = [side * (x + 0.07), -0.1, z + Math.sign(z) * 0.05];
      const top: Point = [side * x, high + 0.12, z];
      addCulm(prop, foot, top, 0.038);
      addTie(prop, [side * x, high, z], 0.045, 'y');
      prop.solidCylinder(0.07, ROOF.solid, { x: side * x, z });
      // A cord from its head to a stone on the ground.
      const out: Point = [side * (x + 0.42), 0.07, z + Math.sign(z) * 0.16];
      if (z > 0) prop.shape(tube(top, out, 0.007, 4), PALETTE.strawShade);
      if (z > 0)
        prop.shape(new BoxGeometry(0.2, 0.1, 0.13), PALETTE.stone, {
          ...{ x: out[0], y: 0.05, z: out[2], yaw: side * 0.5 },
        });
    }
  for (const [z, y] of [
    [front, ROOF.front],
    [back, ROOF.back],
  ] as const)
    addCulm(prop, [-x - 0.2, y, z], [x + 0.2, y + 0.015, z], 0.028);
}

/** A mat under her, and straw that has been trodden about. */
function addGround(prop: PropBuilder): void {
  prop.box('#D9B45F', 1.25, 0.045, 1.05, { x: -0.05, z: 0.32, yaw: 0.05 });
  for (const z of [-0.12, 0.76]) prop.box('#A9503C', 1.25, 0.05, 0.06, { x: -0.05, z, yaw: 0.05 });
  const random = createRandom(733);
  for (let straw = 0; straw < 46; straw += 1) {
    const [x, z] = [(random() - 0.5) * 2.9, -1.2 + random() * 1.3];
    const [turn, long] = [random() * Math.PI, 0.07 + random() * 0.13];
    const [dx, dz] = [Math.cos(turn) * long, Math.sin(turn) * long];
    prop.shape(
      tube([x - dx, 0.05, z - dz], [x + dx, 0.052 + random() * 0.02, z + dz], 0.005, 3),
      straw % 3 ? PALETTE.straw : PALETTE.strawShade,
    );
  }
}

/** Đòn: four short legs and a board, worn hollow. */
function addStool(prop: PropBuilder): void {
  const { seat } = BREEDER_STALL;
  prop.box(PALETTE.wood, 0.36, 0.035, 0.24, { y: seat - 0.035, z: 0.04 }, 'wood');
  for (const x of [-0.13, 0.13])
    for (const z of [-0.04, 0.12])
      prop.shape(tube([x * 1.15, 0.04, z], [x, seat - 0.03, z], 0.017, 5), PALETTE.woodDark);
}

/** Bu gà: a bell of split bamboo that is put over the chicks, open at the top for a hand. */
function addBell(prop: PropBuilder): void {
  const { x, z } = BREEDER_STALL.pens.chicken;
  const profile = [
    [0.4, 0.02],
    [0.42, 0.14],
    [0.38, 0.3],
    [0.27, 0.45],
    [0.15, 0.53],
  ] as const;
  const slats = 26;
  for (let slat = 0; slat < slats; slat += 1) {
    const angle = (slat / slats) * Math.PI * 2;
    // Two sets of them cross, one leaning this way and the other one that.
    const lean = slat % 2 ? 0.2 : -0.2;
    for (let piece = 0; piece + 1 < profile.length; piece += 1) {
      const point = (index: number): Point => {
        const [radius, y] = profile[index] ?? [0, 0];
        const turn = angle + (lean * index) / 2;
        return [x + Math.cos(turn) * radius, y, z + Math.sin(turn) * radius];
      };
      prop.shape(
        tube(point(piece), point(piece + 1), 0.0068, 4),
        slat % 5 === 0 ? PALETTE.bambooOld : SLAT,
      );
    }
  }
  for (const [radius, y] of profile)
    prop.shape(
      new TorusGeometry(radius + 0.004, y > 0.5 ? 0.014 : 0.008, 4, 22).rotateX(Math.PI / 2),
      PALETTE.strawShade,
      { x, y, z },
    );
  addNest(prop, x, z, 0.37, 0.035);
  prop.solidCylinder(0.42, 0.5, { x, z });
}

/** Chuồng heo con: a low pen of culms, with a gate that is lifted out. */
function addBars(prop: PropBuilder): void {
  const { x, z } = BREEDER_STALL.pens.pig;
  const [half, deep, high] = [0.42, 0.35, 0.36];
  for (const side of [-1, 1])
    for (const end of [-1, 1]) {
      const at = [x + side * half, z + end * deep] as const;
      addCulm(prop, [at[0], 0, at[1]], [at[0], high + 0.05, at[1]], 0.022);
      addTie(prop, [at[0], high - 0.04, at[1]], 0.03, 'y');
    }
  for (const y of [0.05, high - 0.02])
    for (const side of [-1, 1]) {
      addCulm(
        prop,
        [x - half - 0.05, y, z + side * deep],
        [x + half + 0.05, y, z + side * deep],
        0.015,
      );
      addCulm(
        prop,
        [x + side * half, y, z - deep - 0.05],
        [x + side * half, y, z + deep + 0.05],
        0.015,
      );
    }
  const bar = (at: Point): void => {
    prop.shape(
      tube(at, [at[0], high, at[2]], 0.0095, 5),
      at[0] * 40 - Math.floor(at[0] * 40) > 0.6 ? PALETTE.bambooOld : SLAT,
    );
  };
  for (let index = 1; index < 9; index += 1) {
    const along = x - half + (index / 9) * half * 2;
    for (const side of [-1, 1]) bar([along, 0.03, z + side * deep]);
  }
  for (let index = 1; index < 7; index += 1) {
    const along = z - deep + (index / 7) * deep * 2;
    for (const side of [-1, 1]) bar([x + side * half, 0.03, along]);
  }
  prop.box(PALETTE.straw, half * 2 - 0.04, 0.05, deep * 2 - 0.04, { x, z });
  addNest(prop, x, z, 0.35, 0.05);
  prop.solidBox(half * 2 + 0.06, high + 0.05, deep * 2 + 0.06, { x, z });
}

/** Thúng vịt con: a wide flat basket with straw, over whose rim they look. */
function addDucklings(prop: PropBuilder): void {
  const { x, z } = BREEDER_STALL.pens.duck;
  prop.shape(basket(0.32, 0.14, 18), PALETTE.straw, { x, z });
  prop.shape(basketRim(0.32, 0.14), PALETTE.strawShade, { x, z });
  addNest(prop, x, z, 0.25, 0.05);
  prop.solidCylinder(0.32, 0.2, { x, z });
}

/** Straw in a heap that has been slept in: a flat cushion, and single halms that stick out of it. */
function addNest(prop: PropBuilder, x: number, z: number, radius: number, y: number): void {
  const cushion = shaded(
    new CylinderGeometry(radius * 0.94, radius, 0.035, 14, 1),
    (at) => 0.82 + mottle(at.x * 19, at.z * 19) * 0.36,
  );
  prop.shape(cushion, PALETTE.straw, { x, y, z });
  const random = createRandom(Math.round((x + 3) * 311 + z * 97));
  for (let halm = 0; halm < 20; halm += 1) {
    const angle = random() * Math.PI * 2;
    const from = random() * radius * 0.8;
    const turn = angle + (random() - 0.5) * 2.4;
    const [cx, cz] = [x + Math.cos(angle) * from, z + Math.sin(angle) * from];
    const long = 0.06 + random() * 0.08;
    prop.shape(
      tube(
        [cx, y + 0.012, cz],
        [cx + Math.cos(turn) * long, y + 0.022 + random() * 0.03, cz + Math.sin(turn) * long],
        0.004,
        3,
      ),
      halm % 3 ? '#E7CB7C' : PALETTE.strawShade,
    );
  }
}

/** A pan of broken rice with a tin to measure it, and an enamel bowl of water. */
function addFeed(prop: PropBuilder): void {
  const rice = { x: -0.55, z: -1.02 };
  prop.shape(basket(0.2, 0.06, 16), PALETTE.bambooOld, rice);
  prop.shape(
    shaded(new ConeGeometry(0.165, 0.075, 14, 3), (at) => 0.9 + mottle(at.x * 60, at.z * 60) * 0.2),
    '#F1E6C4',
    { ...rice, y: 0.075 },
  );
  prop.cylinder(PALETTE.steel, 0.034, 0.07, {
    x: rice.x + 0.05,
    y: 0.09,
    z: rice.z + 0.03,
    sides: 10,
  });
  const bowl = { x: -1.02, z: -1 };
  const rim = [
    [0.07, 0],
    [0.12, 0.055],
    [0.128, 0.058],
    [0.112, 0.052],
    [0.06, 0.012],
    [0, 0.012],
  ] as const;
  prop.shape(turned(rim, 16), PALETTE.wallWhite, bowl);
  prop.shape(new TorusGeometry(0.125, 0.005, 4, 16).rotateX(Math.PI / 2), PALETTE.plasticBlue, {
    ...{ ...bowl, y: 0.058 },
  });
  prop.shape(new CylinderGeometry(0.105, 0.09, 0.008, 14), '#8FC3D3', { ...bowl, y: 0.043 });
}

/** Cages for whoever has none: two in one another's way, and one that has rolled over. */
function addEmpties(prop: PropBuilder): void {
  const cage = (at: Offset): void => {
    const { rim, neck } = CAGE_SHAPE;
    const pieces = [
      ...cageBody(),
      ...cageLid().map((part) => ({
        ...part,
        y: (part.y ?? 0) + rim,
        z: (part.z ?? 0) + neck + 0.012,
      })),
      ...cageHandle().map((part) => ({ ...part, y: (part.y ?? 0) + rim })),
    ];
    for (const { geometry, color, x = 0, y = 0, z = 0 } of pieces)
      prop.shape(geometry.translate(x, y, z), color, at);
  };
  cage({ x: -0.8, z: 0.36, yaw: 0.4 });
  cage({ x: -1.28, z: 0.3, yaw: 2 });
  cage({ x: -0.84, y: CAGE_SHAPE.rim + 0.03, z: 0.35, yaw: 1.2 });
  prop.solidBox(0.96, 0.72, 0.5, { x: -1.04, z: 0.33 });
}

/** Cọc: a peg that was driven in at a slant, and what is left of an old rope on it. */
function addPeg(prop: PropBuilder): void {
  const { x, y, z } = BREEDER_STALL.peg;
  prop.shape(tube([x - 0.03, -0.1, z], [x + 0.02, y + 0.07, z], 0.024, 6, 0.02), PALETTE.woodDark);
  addTie(prop, [x + 0.012, y, z], 0.028, 'y');
}

/** The pole and the two flat baskets with which all of it came here on her shoulder this morning. */
function addPole(prop: PropBuilder): void {
  const { back } = HALF;
  addCulm(prop, [-0.2, 0.02, back - 0.04], [0.75, 1.7, back + 0.02], 0.022, PALETTE.bambooOld);
  for (const [index, y] of [0, 0.07].entries()) {
    const at = { x: -1.27, y, z: 0.78, yaw: index };
    prop.shape(basket(0.28, 0.13, 16), index ? PALETTE.straw : PALETTE.bambooOld, at);
    prop.shape(basketRim(0.28, 0.13), PALETTE.strawShade, at);
  }
  // Four cords hang from the pole into them when they are carried; now they lie in there.
  prop.shape(new TorusGeometry(0.12, 0.008, 4, 14).rotateX(Math.PI / 2), PALETTE.strawShade, {
    ...{ x: -1.29, y: 0.12, z: 0.76 },
  });
  prop.solidCylinder(0.28, 0.24, { x: -1.27, z: 0.78 });
}

/** A board on two cords, painted by hand, and a chick on it that turned out rather round. */
function addBoard(prop: PropBuilder): void {
  const z = HALF.front - 0.05;
  const y = ROOF.front - 0.47;
  prop.box(PALETTE.sunlitCream, 2.5, 0.33, 0.035, { y, z }, 'wood');
  for (const edge of [y - 0.01, y + 0.315])
    prop.box(PALETTE.woodDark, 2.54, 0.025, 0.045, { y: edge, z });
  for (const x of [-1.05, 1.05])
    prop.shape(
      tube([x, y + 0.32, z], [x, ROOF.front + 0.02, HALF.front], 0.008, 4),
      PALETTE.strawShade,
    );
  addLettering(prop, 'GÀ VỊT HEO GIỐNG', {
    ...{ x: -0.16, y: y + 0.1, z: z - 0.018, height: 0.125, depth: 0.012 },
    color: PALETTE.plasticRed,
  });
  const chick = { x: 1.08, y: y + 0.15, z: z - 0.022 };
  const flat = (radius: number): CylinderGeometry =>
    new CylinderGeometry(radius, radius, 0.012, 16).rotateX(Math.PI / 2);
  prop.shape(flat(0.075), PALETTE.gold, chick);
  prop.shape(flat(0.046), PALETTE.gold, { ...chick, x: chick.x - 0.06, y: chick.y + 0.07 });
  prop.shape(flat(0.008), PALETTE.woodDark, { x: chick.x - 0.07, y: chick.y + 0.08, z: z - 0.03 });
  prop.shape(new ConeGeometry(0.018, 0.045, 4).rotateZ(Math.PI / 2), PALETTE.warningOrange, {
    x: chick.x - 0.125,
    y: chick.y + 0.066,
    z: chick.z,
  });
  for (const side of [-0.02, 0.025])
    prop.shape(new BoxGeometry(0.009, 0.05, 0.01), PALETTE.warningOrange, {
      ...{ x: chick.x + side, y: chick.y - 0.095, z: chick.z },
    });
}
