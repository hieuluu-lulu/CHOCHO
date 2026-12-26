import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { tube } from './shapes';

const LENGTH = 1.9;
const WIDTH = 0.85;
const HEIGHT = 0.42;
/** What one lies on, over the floor. */
export const BED_HEIGHT = HEIGHT + 0.03;
/** How long and wide it is, and how high its slats lie. */
export const BAMBOO_BED = { length: LENGTH, width: WIDTH, height: HEIGHT } as const;
const FRAME = 0.36;
const SLATS = 5;

/**
 * Chõng tre: a bamboo day bed to sit or nap on, its long side along X. Low enough to jump onto.
 * One that is `made` is slept in: there are a mat, a pillow at the end towards +X and a blanket on it.
 */
export function addBambooBed(
  world: WorldBuilder,
  { made = false, ...origin }: Offset & { readonly made?: boolean },
): void {
  world.place(origin, (prop) => {
    if (made) makeBed(prop);
    prop.solidBox(LENGTH, HEIGHT, WIDTH);

    const [legX, legZ] = [LENGTH / 2 - 0.07, WIDTH / 2 - 0.065];
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        const leg = tube(
          [end * legX, 0, side * legZ],
          [end * legX, HEIGHT - 0.02, side * legZ],
          0.04,
        );
        prop.shape(leg, PALETTE.bambooOld);
      }
      const z = side * legZ;
      prop.shape(tube([-LENGTH / 2, FRAME, z], [LENGTH / 2, FRAME, z], 0.035), PALETTE.bamboo);
      prop.shape(tube([-legX, 0.14, z], [legX, 0.14, z], 0.025, 4), PALETTE.bamboo);
      const x = side * legX;
      prop.shape(tube([x, FRAME, -WIDTH / 2], [x, FRAME, WIDTH / 2], 0.035), PALETTE.bamboo);
    }

    const slat = (WIDTH - 0.1) / SLATS;
    for (let i = 0; i < SLATS; i += 1) {
      const z = (i - (SLATS - 1) / 2) * slat;
      const color = i % 2 === 0 ? PALETTE.bambooOld : PALETTE.straw;
      prop.box(color, LENGTH - 0.06, 0.03, slat - 0.02, { y: HEIGHT - 0.03, z });
    }
  });
}

/** Chiếu cói, gối, chăn: a sedge mat with a red border, a pillow, and a blanket folded at the feet. */
function makeBed(prop: PropBuilder): void {
  const y = HEIGHT;
  prop.box('#D94F3D', LENGTH - 0.04, 0.012, WIDTH - 0.04, { y });
  prop.box('#EFDDA6', LENGTH - 0.16, 0.016, WIDTH - 0.14, { y });
  prop.box('#F7F3E8', 0.28, 0.09, 0.5, { x: LENGTH / 2 - 0.2, y: y + 0.01 });
  prop.box('#5FA8A0', 0.26, 0.1, WIDTH - 0.2, { x: -LENGTH / 2 + 0.18, y: y + 0.01 });
  prop.box('#F2C230', 0.27, 0.03, WIDTH - 0.19, { x: -LENGTH / 2 + 0.18, y: y + 0.045 });
}
