import { PALETTE } from '../../../data/palette';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { glowing } from './altarWare';
import { shaded } from './loft';
import { tube, turned } from './shapes';

const SIDES = 18;
const TOWER = 8.6;
const FOOT = 1.7;
const TOP = 1.05;

/** Hải đăng: a small lighthouse, banded in red and white, whose lamp burns day and night. */
export function addLighthouse(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.solidCylinder(FOOT + 0.3, TOWER);
    prop.cylinder(PALETTE.stone, FOOT + 0.6, 0.7, { y: -0.3, sides: SIDES, topRadius: FOOT + 0.4 });
    const bands = 5;
    /** The tower draws in quickly at its foot, and less and less farther up. */
    const reach = (share: number): number => TOP + (FOOT - TOP) * (1 - share) ** 1.7;
    for (let band = 0; band < bands; band += 1) {
      const [from, to] = [band / bands, (band + 1) / bands];
      const wall = turned(
        [
          [reach(from), 0.4 + from * TOWER],
          [reach((from + to) / 2), 0.4 + ((from + to) / 2) * TOWER],
          [reach(to), 0.4 + to * TOWER],
        ],
        SIDES,
      );
      prop.shape(
        shaded(wall, ({ x, y, z }) => 0.95 + Math.sin(x * 3 + z * 5 + y * 1.7) * 0.04),
        band % 2 === 0 ? PALETTE.wallWhite : PALETTE.paperRed,
      );
    }
    prop.box(PALETTE.woodDark, 0.9, 1.7, 0.16, { y: 0.4, z: -FOOT + 0.05 }, 'wood');
    for (const share of [0.38, 0.68])
      prop.box('#2B4453', 0.42, 0.62, 0.12, { y: 0.4 + share * TOWER, z: -reach(share) + 0.02 });
    // The gallery, the lantern and its cap.
    const y = 0.4 + TOWER;
    prop.cylinder(PALETTE.stone, TOP + 0.5, 0.16, { y, sides: SIDES });
    for (let post = 0; post < 12; post += 1) {
      const [from, to] = [post, post + 1].map((step) => (step / 12) * Math.PI * 2) as [
        number,
        number,
      ];
      const r = TOP + 0.42;
      const [x, z] = [Math.cos(from) * r, Math.sin(from) * r];
      prop.shape(tube([x, y, z], [x, y + 0.85, z], 0.025, 4), PALETTE.steel);
      const [nextX, nextZ] = [Math.cos(to) * r, Math.sin(to) * r];
      prop.shape(tube([x, y + 0.84, z], [nextX, y + 0.84, nextZ], 0.025, 4), PALETTE.steel);
    }
    prop.cylinder('#BFD9DC', 0.66, 1.15, { y: y + 0.16, sides: 10 });
    const lamp = turned(
      [
        [0.69, 0],
        [0.69, 0.42],
      ],
      10,
    );
    prop.shape(glowing(lamp, 1.7), '#FFE9A8', { y: y + 0.48 });
    prop.cylinder(PALETTE.paperRed, 0.86, 0.6, { y: y + 1.31, topRadius: 0.08, sides: 12 });
    prop.shape(tube([0, y + 1.9, 0], [0, y + 2.6, 0], 0.03, 4), PALETTE.steel);
  });
}
