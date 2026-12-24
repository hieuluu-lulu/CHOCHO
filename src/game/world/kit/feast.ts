import { ConeGeometry, CylinderGeometry, TorusGeometry } from 'three';
import { FEAST_DISHES, FEAST_TABLE as TABLE } from '../../../data/feast';
import { PALETTE } from '../../../data/palette';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { Facets } from './facets';
import { addDish, addFruit } from './feastDishes';
import { addLettering } from './lettering';
import { addLantern, lump } from './streetLife';
import { tube, turned, type Point } from './shapes';

const TENT = { eaves: 3.3, ridge: 4.5, stripe: 0.92 } as const;

/**
 * Rạp: the tent that is put up over a yard for a feast, open on all sides. Pleated stripes of
 * cloth over a frame of poles; its ridge runs along X. The poles are in the way, the cloth keeps
 * the camera under it.
 */
export function addFeastTent(
  world: WorldBuilder,
  {
    width,
    depth,
    poles,
    colors,
    ...origin
  }: Offset & {
    readonly width: number;
    readonly depth: number;
    /** Where poles stand along X, on three lines. */
    readonly poles: readonly number[];
    readonly colors: readonly [string, string];
  },
): void {
  world.place(origin, (prop) => {
    const [halfX, halfZ] = [width / 2, depth / 2];
    prop.solidBox(width, TENT.ridge - TENT.eaves + 0.3, depth, { y: TENT.eaves });
    for (const x of poles)
      for (const z of [-halfZ + 0.12, halfZ - 0.12]) {
        prop.solidCylinder(0.08, TENT.eaves, { x, z });
        prop.shape(tube([x, 0, z], [x, TENT.eaves, z], 0.045, 6), PALETTE.steel);
        // Cloth wound round it, and a bow.
        prop.shape(tube([x, 0.9, z], [x, 2.7, z], 0.075, 6), colors[1]);
        prop.shape(lump(0.16, 0.1, 0.1), colors[0], { x, y: 2.62, z });
      }
    const stripes = Math.max(3, Math.round(width / TENT.stripe));
    const cloth = [new Facets(), new Facets()] as const;
    for (let stripe = 0; stripe < stripes; stripe += 1) {
      const [a, b] = [stripe, stripe + 1].map((at) => -halfX + (at / stripes) * width) as [
        number,
        number,
      ];
      const facets = cloth[(stripe % 2) as 0 | 1];
      const sag = 0.14;
      const middle = (a + b) / 2;
      for (const side of [-1, 1]) {
        const eave = (x: number, y: number): Point => [x, y, side * halfZ];
        const top = (x: number): Point => [x, TENT.ridge, 0];
        // Each stripe hangs a little between its seams, and is seen from both sides.
        for (const inside of [-20, 20]) {
          const behind: Point = [middle, inside, 0];
          facets
            .quad(
              top(a),
              [middle, TENT.ridge - sag, 0],
              eave(middle, TENT.eaves - sag),
              eave(a, TENT.eaves),
              behind,
            )
            .quad(
              [middle, TENT.ridge - sag, 0],
              top(b),
              eave(b, TENT.eaves),
              eave(middle, TENT.eaves - sag),
              behind,
            );
        }
        for (const inside of [-20, 20])
          facets.quad(
            eave(a, TENT.eaves),
            eave(b, TENT.eaves),
            [b - 0.12, TENT.eaves - 0.34, side * halfZ],
            [a + 0.12, TENT.eaves - 0.34, side * halfZ],
            [middle, TENT.eaves, side * halfZ + inside],
          );
      }
    }
    prop.shape(cloth[0].build(), colors[0]);
    prop.shape(cloth[1].build(), colors[1]);
    // The gable ends are closed with a triangle of cloth.
    for (const end of [-1, 1]) {
      const gable = new Facets();
      for (const inside of [-20, 20])
        gable.triangle(
          [end * halfX, TENT.eaves, -halfZ],
          [end * halfX, TENT.eaves, halfZ],
          [end * halfX, TENT.ridge, 0],
          [end * halfX + inside, TENT.eaves, 0],
        );
      prop.shape(gable.build(), colors[1]);
    }
    for (let lantern = 0; lantern < poles.length - 1; lantern += 1) {
      const x = ((poles[lantern] ?? 0) + (poles[lantern + 1] ?? 0)) / 2;
      addLantern(prop, lantern % 2 ? '#F2B632' : PALETTE.paperRed, {
        x,
        y: TENT.ridge - 0.2,
        z: 0,
      });
    }
  });
}

/**
 * Mâm cỗ: a round table under a cloth with all the dishes of the feast on it, six bowls and as
 * many stools. Whoever sits there faces the middle.
 */
export function addFeastTable(
  world: WorldBuilder,
  { cloth, ...origin }: Offset & { readonly cloth: string },
): void {
  world.place(origin, (prop) => {
    const { radius, height, stools, reach, seat } = TABLE;
    prop.solidCylinder(radius - 0.06, height);
    prop.shape(
      turned(
        [
          [radius + 0.05, height - 0.26],
          [radius, height],
          [0, height],
        ],
        14,
      ),
      cloth,
    );
    prop.cylinder(PALETTE.steel, 0.28, height - 0.2, { topRadius: 0.06, sides: 7 });
    FEAST_DISHES.forEach((dish, index) => {
      const angle = (index / FEAST_DISHES.length) * Math.PI * 2;
      const away = index === 0 ? 0 : 0.36;
      addDish(prop, dish, { x: Math.sin(angle) * away, y: height, z: Math.cos(angle) * away });
    });
    for (let place = 0; place < stools; place += 1) {
      const angle = (place / stools) * Math.PI * 2;
      const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
      prop.shape(
        turned(
          [
            [0.03, 0],
            [0.075, 0.05],
            [0, 0.045],
          ],
          7,
        ),
        PALETTE.wallWhite,
        { x: sin * 0.64, y: height, z: cos * 0.64 },
      );
      prop.cylinder(place % 2 ? '#F0A23A' : '#C9364A', 0.028, 0.1, {
        x: sin * 0.6 + cos * 0.14,
        y: height,
        z: cos * 0.6 - sin * 0.14,
        sides: 6,
      });
      prop.shape(
        turned(
          [
            [0.18, 0],
            [0.14, seat],
            [0, seat],
          ],
          8,
        ),
        place % 2 ? PALETTE.plasticRed : PALETTE.plasticBlue,
        { x: sin * reach, z: cos * reach },
      );
    }
  });
}

/**
 * Bàn thờ: the table in front of the house, with flowers, fruit, candles and incense. Its front
 * is towards -Z.
 */
export function addAltarTable(
  world: WorldBuilder,
  {
    width,
    depth,
    height,
    ...origin
  }: Offset & Readonly<Record<'width' | 'depth' | 'height', number>>,
): void {
  world.place(origin, (prop) => {
    const front = -depth / 2;
    prop.solidBox(width, height, depth);
    prop.box('#7E2F22', width, 0.08, depth, { y: height - 0.08 }, 'wood');
    prop.box(PALETTE.paperRed, width - 0.1, 0.5, 0.03, { y: height - 0.58, z: front + 0.02 });
    prop.box(PALETTE.gold, width - 0.1, 0.06, 0.04, { y: height - 0.6, z: front + 0.015 });
    for (const x of [-width / 2 + 0.1, width / 2 - 0.1])
      for (const z of [front + 0.08, -front - 0.08])
        prop.box('#7E2F22', 0.1, height, 0.1, { x, z }, 'wood');
    // The urn with its incense, still smoking.
    prop.shape(
      turned(
        [
          [0.08, 0],
          [0.15, 0.1],
          [0.13, 0.2],
          [0.16, 0.22],
          [0, 0.2],
        ],
        10,
      ),
      PALETTE.gold,
      { y: height, z: 0.2 },
    );
    for (const x of [-0.05, 0, 0.05]) {
      prop.shape(tube([x, height + 0.2, 0.2], [x * 1.4, height + 0.5, 0.2], 0.006, 3), '#B5483C');
      prop.shape(lump(0.012), '#F6A04A', { x: x * 1.4, y: height + 0.51, z: 0.2 });
    }
    addFruit(prop, { x: -0.98, y: height, z: -0.06 });
    for (const side of [-1, 1]) {
      prop.cylinder(PALETTE.gold, 0.05, 0.12, { x: side * 0.3, y: height, z: 0.24, sides: 7 });
      prop.cylinder(PALETTE.paperRed, 0.025, 0.2, {
        x: side * 0.3,
        y: height + 0.12,
        z: 0.24,
        sides: 6,
      });
      prop.shape(new ConeGeometry(0.02, 0.06, 5), '#FFC64A', {
        x: side * 0.3,
        y: height + 0.36,
        z: 0.24,
      });
      // Vases of chrysanthemums.
      const x = side * (width / 2 - 0.24);
      prop.cylinder('#3F6F9A', 0.06, 0.28, { x, y: height, z: 0.1, topRadius: 0.1, sides: 8 });
      prop.shape(lump(0.17, 0.12, 0.15), PALETTE.leafGreen, { x, y: height + 0.36, z: 0.1 });
      for (const [dx, dy, dz] of [
        [0, 0.52, 0.08],
        [0.13, 0.46, 0.04],
        [-0.13, 0.46, 0.04],
        [0.05, 0.42, -0.05],
        [-0.06, 0.42, -0.04],
      ] as const)
        prop.shape(lump(0.08), '#F6C93F', { x: x + dx, y: height + dy, z: dz });
    }
    // In front, in the middle, there is room for what the guests bring.
    addDish(prop, 'chicken', { x: 0.92, y: height, z: -0.12 });
    addDish(prop, 'rice', { x: 0.62, y: height, z: 0.22 });
    addDish(prop, 'rolls', { x: -0.62, y: height, z: 0.22 });
  });
}

/** Bếp: where the food comes from. Two great pots on their fires, and a table to chop on. */
export function addFeastKitchen(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    for (const x of [-1.5, -0.4]) {
      prop.solidCylinder(0.42, 0.85, { x });
      for (const angle of [0.5, 2.6, 4.7])
        prop.box(PALETTE.brick, 0.2, 0.26, 0.2, {
          x: x + Math.cos(angle) * 0.3,
          z: Math.sin(angle) * 0.3,
        });
      prop.shape(new ConeGeometry(0.2, 0.26, 6), '#F07A2C', { x, y: 0.13 });
      prop.shape(new ConeGeometry(0.1, 0.2, 5), '#FFD25A', { x, y: 0.12, z: -0.14 });
      prop.shape(
        turned(
          [
            [0.3, 0.26],
            [0.42, 0.44],
            [0.4, 0.8],
            [0.44, 0.83],
            [0, 0.79],
          ],
          12,
        ),
        x < -1 ? PALETTE.steel : '#4A4A4E',
        { x },
      );
      prop.shape(new TorusGeometry(0.08, 0.018, 4, 7, Math.PI), PALETTE.gateCharcoal, {
        x: x + 0.44,
        y: 0.66,
      });
      prop.shape(lump(0.3, 0.05, 0.3), x < -1 ? '#DDE3B0' : '#7A3F1C', { x, y: 0.8 });
    }
    prop.solidBox(1.7, 0.72, 0.8, { x: 1.2 });
    prop.box(PALETTE.wood, 1.7, 0.07, 0.8, { x: 1.2, y: 0.65 }, 'wood');
    for (const x of [0.45, 1.95])
      for (const z of [-0.32, 0.32]) prop.box(PALETTE.woodDark, 0.08, 0.65, 0.08, { x, z }, 'wood');
    prop.cylinder(PALETTE.wood, 0.2, 0.07, { x: 0.8, y: 0.72, sides: 9 });
    for (const [dx, dz, color] of [
      [0, 0, '#7FB04A'],
      [0.08, 0.06, '#E27B36'],
      [-0.07, -0.05, PALETTE.leafLight],
    ] as const)
      prop.shape(lump(0.06), color, { x: 0.8 + dx, y: 0.82, z: dz });
    for (const [x, high] of [
      [1.35, 7],
      [1.6, 5],
    ] as const)
      for (let bowl = 0; bowl < high; bowl += 1)
        prop.cylinder(PALETTE.wallWhite, 0.06, 0.04, {
          x,
          y: 0.72 + bowl * 0.045,
          z: 0.1,
          topRadius: 0.1,
          sides: 7,
        });
    prop.shape(
      turned(
        [
          [0.3, 0],
          [0.4, 0.2],
          [0, 0.16],
        ],
        10,
      ),
      PALETTE.plasticBlue,
      { x: 1.2, z: -0.95 },
    );
    prop.shape(lump(0.28, 0.14, 0.26), PALETTE.leafGreen, { x: 1.2, y: 0.2, z: -0.95 });
  });
}

/**
 * Cổng lá dừa: a gate woven of coconut leaves over the way into the yard, with a painted board.
 * Read from -Z; its posts are in the way, the board hangs above head height.
 */
export function addPalmGate(
  world: WorldBuilder,
  { width, text, ...origin }: Offset & { readonly width: number; readonly text: string },
): void {
  world.place(origin, (prop) => {
    const [half, height] = [width / 2, 3.3];
    for (const side of [-1, 1]) {
      const x = side * half;
      prop.solidCylinder(0.16, height, { x });
      prop.shape(tube([x, 0, 0], [x, height, 0], 0.07, 6), PALETTE.bambooOld);
    }
    // Up one post, over the bow and down the other.
    const line = (share: number): Point => {
      const angle = Math.PI * (1 - share);
      const flat = Math.sign(Math.cos(angle)) * Math.abs(Math.cos(angle)) ** 0.42;
      return [flat * half, 0.2 + Math.sin(angle) ** 0.55 * (height + 0.35), 0];
    };
    const [dark, light] = [new Facets(), new Facets()];
    const steps = 46;
    for (let step = 0; step < steps; step += 1) {
      const [at, next] = [line(step / steps), line((step + 1) / steps)];
      const [ax, ay] = [next[0] - at[0], next[1] - at[1]];
      const length = Math.hypot(ax, ay) || 1;
      const [ux, uy] = [ax / length, ay / length];
      // Out from the bow on both sides, each leaf bent over towards the tip.
      for (const side of [-1, 1]) {
        const reach = 0.5 + (step % 3) * 0.08;
        const [nx, ny] = [-uy * side, ux * side];
        const root: Point = [at[0], at[1], side * 0.03];
        const wide: Point = [at[0] + ux * 0.16, at[1] + uy * 0.16, side * 0.03];
        const tip: Point = [
          at[0] + nx * reach + ux * 0.26,
          at[1] + ny * reach + uy * 0.26 - 0.14,
          (step % 2 ? 0.16 : -0.16) + side * 0.05,
        ];
        const leaf = step % 2 ? light : dark;
        for (const behind of [-5, 5]) leaf.triangle(root, wide, tip, [at[0], at[1], behind]);
      }
    }
    prop.shape(dark.build(), PALETTE.palmLeaf);
    prop.shape(light.build(), PALETTE.leafLight);
    // Bunches of areca nuts and flowers where the bow meets the posts.
    for (const side of [-1, 1]) {
      const [x, y] = [side * (half - 0.1), height - 0.25];
      for (let nut = 0; nut < 9; nut += 1)
        prop.shape(lump(0.075), nut % 3 ? '#F2B632' : '#EF6F92', {
          x: x + Math.cos(nut * 2.4) * 0.16,
          y: y - (nut % 4) * 0.11,
          z: -0.12 + Math.sin(nut * 2.4) * 0.08,
        });
    }
    const board = Math.min(width - 0.8, text.length * 0.44 + 0.5);
    const y = height - 0.72;
    prop.solidBox(board, 0.72, 0.14, { y });
    prop.box(PALETTE.paperRed, board, 0.7, 0.08, { y });
    prop.box(PALETTE.gold, board + 0.08, 0.05, 0.12, { y: y - 0.02 });
    prop.box(PALETTE.gold, board + 0.08, 0.05, 0.12, { y: y + 0.68 });
    addLettering(prop, text, {
      x: 0,
      y: y + 0.14,
      z: -0.04,
      height: 0.38,
      color: '#FFD66B',
      depth: 0.04,
    });
    for (const x of [-board / 2 + 0.2, board / 2 - 0.2])
      prop.shape(tube([x, y + 0.7, 0], [x, height + 0.32, 0], 0.012, 3), PALETTE.woodDark);
  });
}

/** Loa kẹo kéo: the loudspeaker on wheels without which it is no feast. Its front is towards -Z. */
export function addSpeaker(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.solidBox(0.6, 1, 0.5);
    prop.box(PALETTE.gateCharcoal, 0.58, 0.95, 0.46, { y: 0.08 });
    for (const [y, radius] of [
      [0.36, 0.2],
      [0.76, 0.13],
    ] as const) {
      prop.shape(
        new CylinderGeometry(radius, radius, 0.03, 12).rotateX(Math.PI / 2),
        PALETTE.steel,
        { y, z: -0.24 },
      );
      prop.shape(
        new CylinderGeometry(radius * 0.8, radius * 0.4, 0.04, 12).rotateX(Math.PI / 2),
        '#1F2224',
        { y, z: -0.245 },
      );
    }
    for (const x of [-0.24, 0.24])
      prop.shape(new CylinderGeometry(0.08, 0.08, 0.06, 8).rotateZ(Math.PI / 2), PALETTE.rubber, {
        x,
        y: 0.08,
        z: 0.16,
      });
    prop.shape(tube([-0.18, 1.03, 0.18], [-0.18, 1.35, 0.3], 0.015, 4), PALETTE.steel);
    prop.shape(tube([0.18, 1.03, 0.18], [0.18, 1.35, 0.3], 0.015, 4), PALETTE.steel);
    prop.shape(tube([-0.18, 1.35, 0.3], [0.18, 1.35, 0.3], 0.02, 4), PALETTE.rubber);
    prop.box('#E0453A', 0.3, 0.04, 0.02, { y: 0.94, z: -0.235 });
  });
}
