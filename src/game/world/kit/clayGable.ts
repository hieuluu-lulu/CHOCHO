import { CylinderGeometry, TorusGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { mottle } from '../weathering';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { Facets } from './facets';
import { shaded } from './loft';
import { tube, type Point } from './shapes';
import { seedAt } from './variation';

/** A spot where the clay has come off: how far to its left it begins, how high, and how large. */
const BARE = { x: 1.15, y: 0.98, wide: 0.42, tall: 0.34 } as const;
const [LATH, DAMP] = ['#6E5638', '#86623C'] as const;

/**
 * What hangs and leans on the gable of a house of clay: a ladder of bamboo under the eaves, a
 * winnowing tray, a hoe and a rake; and a spot where the wall shows its laths. The origin is the
 * foot of the wall, which looks towards -Z. All of it is so close to it that nobody bumps into it.
 */
export function addClayGable(
  world: WorldBuilder,
  { width, ...origin }: Offset & { readonly width: number },
): void {
  const random = createRandom(seedAt(origin.x ?? 0, origin.z ?? 0, width));
  world.place(origin, (prop) => {
    addDampFoot(prop, width);
    addBareLaths(prop, random);
    addHungLadder(prop, Math.min(width - 0.9, 2.9));
    addHungTray(prop);
    addTools(prop);
  });
}

/** Where the rain splashes up, the clay is dark, and washed out along a wandering line. */
function addDampFoot(prop: PropBuilder, width: number): void {
  const foot = new Facets();
  const bays = 9;
  const rim = (bay: number): Point => {
    const x = (bay / bays - 0.5) * (width - 0.24);
    return [x, 0.2 + mottle(x * 2.1 + 7, 3) * 0.24, -0.012];
  };
  for (let bay = 0; bay < bays; bay += 1) {
    const [a, b] = [rim(bay), rim(bay + 1)];
    foot.quad([a[0], 0, -0.03], [b[0], 0, -0.03], b, a, [0, 0, 1]);
  }
  prop.shape(foot.build(), DAMP);
}

/** Wattle: split bamboo crosswise in the dark, with a broken edge of clay round it. */
function addBareLaths(prop: PropBuilder, random: () => number): void {
  const { x, y, wide, tall } = BARE;
  const edge = Array.from({ length: 9 }, (_, corner): Point => {
    const angle = (corner / 9) * Math.PI * 2;
    const reach = 0.8 + random() * 0.3;
    return [x + Math.cos(angle) * wide * reach, y + Math.sin(angle) * tall * reach, -0.01];
  });
  const [first, ...rest] = edge;
  if (!first) return;
  prop.shape(new Facets().fan(first, rest, [x, y, 1], false).build(), LATH);
  for (const along of [-0.62, -0.2, 0.22, 0.6]) {
    const reach = Math.sqrt(1 - along ** 2) * 0.78;
    prop.shape(
      tube(
        [x - wide * reach, y + tall * along, -0.018],
        [x + wide * reach, y + tall * along, -0.018],
        0.014,
        3,
      ),
      PALETTE.bambooOld,
    );
    prop.shape(
      tube(
        [x + wide * along, y - tall * reach, -0.026],
        [x + wide * along, y + tall * reach, -0.026],
        0.014,
        3,
      ),
      PALETTE.straw,
    );
  }
}

/** Thang tre: it hangs on two pegs until the jackfruit are ripe. */
function addHungLadder(prop: PropBuilder, length: number): void {
  const [low, high] = [1.62, 1.92];
  for (const y of [low, high])
    prop.shape(tube([-length / 2, y, -0.1], [length / 2, y + 0.02, -0.1], 0.028, 6), PALETTE.straw);
  const rungs = 8;
  for (let rung = 0; rung < rungs; rung += 1) {
    const x = ((rung + 0.5) / rungs - 0.5) * (length - 0.1);
    prop.shape(tube([x, low - 0.04, -0.1], [x, high + 0.06, -0.1], 0.016, 4), PALETTE.bambooOld);
  }
  for (const side of [-1, 1]) {
    const x = side * length * 0.33;
    prop.shape(tube([x, high - 0.05, 0.02], [x, high - 0.02, -0.18], 0.018, 4), PALETTE.woodDark);
  }
}

/** Cái nia: the tray that rice is winnowed with. */
function addHungTray(prop: PropBuilder): void {
  const at = { x: -1.05, y: 1.05, z: -0.05 };
  const sheet = new CylinderGeometry(0.4, 0.4, 0.02, 16, 3);
  const woven = shaded(sheet, ({ x, z }) =>
    (Math.round(x * 10) + Math.round(z * 10)) % 2 === 0 ? 1.06 : 0.84,
  );
  prop.shape(woven.rotateX(Math.PI / 2), '#DCC58C', at);
  prop.shape(new TorusGeometry(0.4, 0.026, 4, 16), PALETTE.strawShade, at);
}

/** Cái cuốc, cái cào: they lean where they were put down last. */
function addTools(prop: PropBuilder): void {
  const hoe: Point = [0.12, 0.05, -0.2];
  prop.shape(tube([0.16, 0.02, -0.22], [0.3, 1.36, -0.04], 0.019, 5), PALETTE.wood);
  prop.shape(tube(hoe, [0.2, 0.09, -0.34], 0.03, 4), PALETTE.gateCharcoal);
  prop.box('#7C8084', 0.17, 0.2, 0.014, { x: 0.18, y: 0.01, z: -0.35 });
  prop.shape(tube([-0.3, 0.06, -0.24], [-0.16, 1.44, -0.04], 0.017, 5), PALETTE.bambooOld);
  prop.shape(tube([-0.5, 0.1, -0.25], [-0.1, 0.06, -0.23], 0.022, 4), PALETTE.wood);
  for (let tooth = 0; tooth < 6; tooth += 1) {
    const x = -0.47 + tooth * 0.068;
    prop.shape(tube([x, 0.1, -0.25], [x, 0.02, -0.33], 0.009, 3), PALETTE.woodDark);
  }
}
