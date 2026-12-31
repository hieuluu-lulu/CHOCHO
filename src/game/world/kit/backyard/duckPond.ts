import { Vector3 } from 'three';
import { PALETTE } from '../../../../data/palette';
import { createRandom } from '../../../../utils/createRandom';
import { CELLS } from '../../foliage/atlas';
import { Leaves } from '../../foliage/Leaves';
import type { Offset, PropBuilder, WorldBuilder } from '../../WorldBuilder';
import { blend, mottle, type Tone } from '../../weathering';
import { shaded, skin } from '../loft';
import { tube } from '../shapes';

/** The bank in a cut through it: so far outside the waterline, and so high. */
const BANK = [
  [0.46, 0],
  [0.3, 0.11],
  [0.12, 0.2],
  [0.02, 0.17],
  [-0.08, 0.09],
  [-0.26, 0.01],
] as const;
const SIDES = 44;
/** Where the ducks go in and out it is trodden down, over so many radians to either side. */
const RAMP = 0.34;
const GRASS: Tone = [0.62, 0.86, 0.42];
const EARTH: Tone = [1, 1, 1];
const WET: Tone = [0.5, 0.48, 0.46];
/** Nobody goes in but ducks: kept out from here on, at the foot of the bank. */
export const POND_BANK = 0.2;
const KEPT_OUT = 2.4;

export interface DuckPondOptions extends Offset {
  /** Half its water along X and along Z, which stands at `level`. */
  readonly halfX: number;
  readonly halfZ: number;
  readonly level: number;
  /** Where the ducks get in and out, as an angle from +X towards +Z. */
  readonly ramp: number;
}

/** How far an angle is from another one, at most half a turn. */
const apart = (one: number, other: number): number =>
  Math.abs(Math.atan2(Math.sin(one - other), Math.cos(one - other)));

/** Grass on the crest, and what trails out over the water: rau muống, and a clump of khoai môn. */
function plant(prop: PropBuilder, { halfX, halfZ, level, ramp }: DuckPondOptions): void {
  const random = createRandom(29);
  const at = (angle: number, out: number, y: number): Vector3 =>
    new Vector3(Math.cos(angle) * (halfX + out), y, Math.sin(angle) * (halfZ + out));
  const grass = new Leaves();
  const tufts = 34;
  for (let tuft = 0; tuft < tufts; tuft += 1) {
    const angle = ((tuft + random() * 0.8) / tufts) * Math.PI * 2;
    if (apart(angle, ramp) < RAMP + 0.12) continue;
    const size = 0.1 + random() * 0.09;
    const turn = random() * Math.PI;
    const foot = at(angle, 0.1 + random() * 0.2, 0.15);
    foot.y += size * 0.85;
    grass.card(
      CELLS.grass,
      foot,
      new Vector3(Math.cos(turn), 0, Math.sin(turn)).multiplyScalar(size * 1.25),
      new Vector3((random() - 0.5) * 0.05, size, (random() - 0.5) * 0.05),
      new Vector3(0, 1, 0),
      { shade: 1.05 + random() * 0.35, warm: random() * 0.12 },
      { shade: 0.7 },
    );
  }
  prop.sheet(grass.build(), PALETTE.grassLight);

  // Its shoots lie on the water, root as they go, and raise their tips.
  const shoots = new Leaves({ under: false });
  for (const [from, to] of [
    [0.25, 1.35],
    [2.1, 2.75],
    [4.35, 5.2],
  ] as const) {
    const count = Math.round((to - from) * 9);
    for (let shoot = 0; shoot < count; shoot += 1) {
      const angle = from + ((shoot + random()) / count) * (to - from);
      const out = -0.06 - random() * 0.42;
      const size = 0.12 + random() * 0.07;
      const turn = random() * Math.PI * 2;
      const spot = at(angle, out, level + 0.03 + random() * 0.035);
      shoots.card(
        random() < 0.6 ? CELLS.small : CELLS.hearts,
        spot,
        new Vector3(Math.cos(turn) * size, 0.02, Math.sin(turn) * size),
        new Vector3(-Math.sin(turn) * size, 0.05 + random() * 0.04, Math.cos(turn) * size),
        new Vector3(0, 1, 0),
        { shade: 1.1 + random() * 0.35, warm: random() * 0.06 },
      );
    }
  }
  prop.sheet(shoots.build(), '#6FAE4E');

  // Large leaves on long stalks, in the corner that is wet all year.
  const large = new Leaves();
  const [corner, stalks] = [0.86, 7];
  for (let stalk = 0; stalk < stalks; stalk += 1) {
    const lean = (stalk / stalks) * Math.PI * 2 + random();
    const foot = at(corner + (random() - 0.5) * 0.24, 0.2 + random() * 0.1, 0.12);
    const tall = 0.34 + random() * 0.32;
    const tip = foot.clone().add(new Vector3(Math.cos(lean) * 0.2, tall, Math.sin(lean) * 0.2));
    prop.shape(tube(foot.toArray(), tip.toArray(), 0.011, 4), PALETTE.leafLight);
    const size = 0.17 + random() * 0.07;
    const out = new Vector3(Math.cos(lean), -0.55, Math.sin(lean)).normalize();
    const across = new Vector3(-Math.sin(lean), 0, Math.cos(lean));
    large.card(
      CELLS.broad,
      tip.clone().addScaledVector(out, size * 0.5),
      across.multiplyScalar(size),
      out.multiplyScalar(-size * 1.1),
      new Vector3(Math.cos(lean) * 0.4, 1, Math.sin(lean) * 0.4).normalize(),
      { shade: 1 + random() * 0.3 },
      { shade: 1.2 },
    );
  }
  prop.sheet(large.build(), PALETTE.palmLeaf);
}

/**
 * Ao vịt: a pool behind a bank of earth that was thrown up round it, since a yard is no place to
 * dig: the water stands a hand's breadth higher than the ground. The water itself is one of the
 * waters inland.
 */
export function addDuckPond(world: WorldBuilder, options: DuckPondOptions): void {
  const { halfX, halfZ, level, ramp, ...origin } = options;
  world.place(origin, (prop) => {
    const rings = BANK.map(([out, high]) =>
      Array.from({ length: SIDES + 1 }, (_, side) => {
        const angle = ((side % SIDES) / SIDES) * Math.PI * 2;
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        const lump = mottle(cos * 3 + 20, sin * 3 + 20);
        const low = Math.max(1 - apart(angle, ramp) / RAMP, 0);
        const worn = 1 - Math.min(low * 1.6, 1) * 0.42;
        // Only its outer side is uneven: at the water it has to close the edge of that.
        const reach = out + (out > 0.1 ? (lump - 0.5) * 0.12 + low * 0.1 : 0);
        const y = high * (out > 0 ? 0.84 + lump * 0.36 : 1) * (high > level ? worn : 1);
        return new Vector3(
          cos * (halfX + reach),
          high === 0 ? 0 : Math.max(y, out < 0 ? 0 : 0.012),
          sin * (halfZ + reach),
        );
      }),
    );
    const bank = shaded(skin(rings, [0, 0.2, 0.4, 0.6, 0.8, 1]), ({ x, y, z }) => {
      const angle = Math.atan2(z / halfZ, x / halfX);
      const out = (Math.hypot(x / halfX, z / halfZ) - 1) * Math.min(halfX, halfZ);
      const bare = Math.max(1 - apart(angle, ramp) / (RAMP + 0.1), 0);
      const tone = 0.86 + mottle(x * 4, z * 4) * 0.3;
      const green = Math.min(Math.max(y - 0.05, 0) * 12, 1) * (1 - Math.min(bare * 2.4, 1));
      const [r, g, b] = blend(blend(EARTH, GRASS, green), WET, 0.9 - (out + 0.1) * 6);
      return [r * tone, g * tone, b * tone];
    });
    prop.shape(bank, PALETTE.earthPath);
    plant(prop, options);
    // An oval of three boxes.
    for (const angle of [0.42, 0.79, 1.15]) {
      const wide = (halfX + POND_BANK) * Math.cos(angle);
      const deep = (halfZ + POND_BANK) * Math.sin(angle);
      prop.barrierBox(wide * 2, KEPT_OUT, deep * 2);
    }
  });
}
