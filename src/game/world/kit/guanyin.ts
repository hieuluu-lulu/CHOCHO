import { CatmullRomCurve3, RingGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three';
import { Later } from '../../../utils/Works';
import type { PropBuilder } from '../WorldBuilder';
import { addLotusThrone, LOTUS_SEAT, LOTUS_WHITE } from './petals';
import { carve, egg, frontOf, join, limb, sculpt, type Distance } from './sculpt';
import { tube, turned, type Point } from './shapes';

const JADE = '#8FC4B8';
const HAIR = '#2F2C38';
const GOLD = '#F0C24A';
const LIPS = '#C9574A';
const THRONE = 0.72;

/** The robe, down to the lotus and wide at its foot, with folds that hang from the girdle. */
const ROBE: Distance = (() => {
  const chest = egg([0, 1.36, 0.01], [0.235, 0.24, 0.165]);
  const shoulders = limb([-0.17, 1.47, 0.02], [0.17, 1.47, 0.02], 0.088, 0.088);
  const rightArm = limb([0.225, 1.45, 0.02], [0.3, 1.16, -0.05], 0.088, 0.085);
  const rightFore = limb([0.3, 1.16, -0.05], [0.15, 1.38, -0.27], 0.09, 0.075);
  const leftArm = limb([-0.225, 1.45, 0.02], [-0.3, 1.14, -0.04], 0.088, 0.085);
  const leftFore = limb([-0.3, 1.14, -0.04], [-0.1, 1.13, -0.28], 0.09, 0.075);
  // Sleeves so wide that they hang down to the knees.
  const rightSleeve = egg([0.27, 0.98, -0.12], [0.06, 0.29, 0.12]);
  const leftSleeve = egg([-0.24, 0.86, -0.17], [0.06, 0.32, 0.12]);
  return (x, y, z) => {
    const angle = Math.atan2(x, -z);
    const down = Math.min(Math.max(1.12 - y, 0) / 1.1, 1);
    const reach = 0.185 + 0.05 * Math.max(y - 1, 0) + down * 0.05 + down ** 3 * 0.13;
    const folds = Math.cos(angle * 11 + Math.sin(y * 2.4) * 0.8) * 0.016 * down;
    const skirt = Math.max((Math.hypot(x, z / 0.82) - reach - folds) * 0.8, y - 1.36, -y - 0.02);
    let away = join(skirt, chest(x, y, z), 0.12);
    away = join(away, shoulders(x, y, z), 0.07);
    away = join(away, join(rightArm(x, y, z), rightFore(x, y, z), 0.04), 0.03);
    away = join(away, join(leftArm(x, y, z), leftFore(x, y, z), 0.04), 0.03);
    return join(away, Math.min(rightSleeve(x, y, z), leftSleeve(x, y, z)), 0.05);
  };
})();

/** The veil: over the crown of the head and down the back, open round the face. */
const VEIL: Distance = (() => {
  const hood = egg([0, 1.83, 0.045], [0.168, 0.225, 0.17]);
  const fall = egg([0, 1.55, 0.1], [0.25, 0.32, 0.13]);
  const opening = egg([0, 1.765, -0.16], [0.108, 0.19, 0.17]);
  return (x, y, z) => {
    const cloth = join(hood(x, y, z), fall(x, y, z), 0.12);
    const pleat = Math.cos(Math.atan2(x, -z) * 13) * 0.007 * Math.min(Math.max(1.8 - y, 0) * 3, 1);
    return carve(cloth - pleat, opening(x, y, z), 0.02);
  };
})();

const FACE: Distance = (() => {
  const skull = egg([0, 1.8, 0], [0.108, 0.135, 0.118]);
  const jaw = egg([0, 1.735, -0.025], [0.08, 0.098, 0.088]);
  const nose = limb([0, 1.8, -0.112], [0, 1.738, -0.128], 0.008, 0.0125);
  const neck = limb([0, 1.5, 0.01], [0, 1.68, 0.01], 0.06, 0.055);
  return (x, y, z) => {
    let away = join(skull(x, y, z), jaw(x, y, z), 0.06);
    away = join(away, nose(x, y, z), 0.018);
    return join(away, neck(x, y, z), 0.03);
  };
})();

const HAIR_OF: Distance = (() => {
  const hair = egg([0, 1.822, 0.012], [0.119, 0.14, 0.128]);
  return (x, y, z) =>
    // Parted in the middle: it leaves a high, pointed brow.
    Math.max(hair(x, y, z), 1.835 + Math.min(0.055 - Math.abs(x) * 0.9, 0.055) - y - z * 0.2);
})();

const HANDS: Distance = (() => {
  const right = limb([0.14, 1.42, -0.29], [0.115, 1.5, -0.33], 0.03, 0.02);
  const left = limb([-0.09, 1.135, -0.3], [-0.03, 1.15, -0.35], 0.034, 0.028);
  return (x, y, z) => Math.min(right(x, y, z), left(x, y, z));
})();

/**
 * Quan Âm: the Lady of Mercy in white on a lotus, a flask in her left hand and a twig of willow in
 * her right, looking towards -Z. About 2.5 m with the throne.
 */
export function addGuanyin(
  prop: PropBuilder,
  { x = 0, y, z }: { readonly x?: number; readonly y: number; readonly z: number },
): void {
  addLotusThrone(
    prop,
    THRONE,
    { x, y, z },
    { petals: LOTUS_WHITE, core: '#E9E4D4', band: '#FFFDF6' },
  );
  const at = { x, y: y + THRONE * LOTUS_SEAT, z };
  const skin = { color: '#FCE3CC', gloss: 0.2 } as const;
  const cloth = { gloss: 0.2, color: '#FFFFFF' } as const;
  const tones = { shade: '#8E99AD', shine: '#FFFFFF' } as const;
  const robe = new Later(() =>
    sculpt({
      ...tones,
      layers: [
        { distance: ROBE, ...cloth },
        { distance: VEIL, ...cloth },
        { distance: HANDS, ...skin },
      ],
      min: [-0.44, -0.06, -0.42],
      max: [0.44, 1.68, 0.36],
      cell: 0.0265,
    }),
  );
  // The face finer than the cloth, and the hem of the veil round it with it.
  const head = new Later(() =>
    sculpt({
      ...tones,
      layers: [
        { distance: VEIL, ...cloth },
        { distance: FACE, ...skin },
        { distance: HAIR_OF, color: HAIR, gloss: 0 },
      ],
      min: [-0.25, 1.62, -0.19],
      max: [0.25, 2.1, 0.26],
      cell: 0.0128,
    }),
  );
  for (const part of [robe, head]) prop.shape(part, '#FFFFFF', at);
  /** A line on the face, through points given for its left half. */
  const line = (
    points: readonly (readonly [number, number])[],
    side: number,
    thick: number,
    color: string,
  ): void => {
    const curve = new CatmullRomCurve3(
      points.map(
        ([dx, dy]) => new Vector3(dx * side, dy, frontOf(FACE, dx * side, dy, -0.3, 0.1) - 0.0015),
      ),
    );
    prop.shape(new TubeGeometry(curve, 7, thick, 4), color, at);
  };
  for (const side of [-1, 1]) {
    line([[0.016, 1.782], [0.038, 1.774], [0.066, 1.783]], side, 0.0034, HAIR); // prettier-ignore
    line([[0.014, 1.808], [0.04, 1.82], [0.072, 1.808]], side, 0.0028, HAIR); // prettier-ignore
    line([[0, 1.704], [0.013, 1.705], [0.026, 1.711]], side, 0.0052, LIPS); // prettier-ignore
  }
  // A small crown before the veil, and strings of pearls over the breast.
  const crown = { x, y: at.y + 1.925, z: z - 0.118 };
  for (const [dx, high] of [
    [0, 0.085],
    [-0.042, 0.06],
    [0.042, 0.06],
  ] as const)
    prop.shape(
      turned(
        [
          [0.016, 0],
          [0.022, high * 0.45],
          [0, high],
        ],
        6,
      ),
      GOLD,
      { ...crown, x: x + dx, z: crown.z + Math.abs(dx) * 0.35 },
    );
  const necklace = new CatmullRomCurve3(
    [-0.1, -0.06, 0, 0.06, 0.1].map((dx) => {
      const dy = 1.4 + Math.abs(dx) ** 1.3 * 1.9;
      return new Vector3(dx, dy, Math.min(frontOf(ROBE, dx, dy, -0.5, 0.1), -0.09) - 0.006);
    }),
  );
  prop.shape(new TubeGeometry(necklace, 12, 0.008, 5), GOLD, at);
  addTwigAndFlask(prop, at);
  const halo = { x, y: at.y + 1.8, z: z + 0.27 };
  prop.shape(new RingGeometry(0, 0.36, 32).rotateY(Math.PI), '#FFF9E2', halo);
  prop.shape(new TorusGeometry(0.36, 0.016, 5, 32), GOLD, halo);
}

/** Cành dương liễu and tịnh bình: a twig of willow, and a flask of clear water. */
function addTwigAndFlask(prop: PropBuilder, at: { x: number; y: number; z: number }): void {
  const twig: readonly Point[] = [
    [0.12, 1.42, -0.34],
    [0.13, 1.62, -0.37],
    [0.19, 1.8, -0.38],
    [0.28, 1.84, -0.37],
  ];
  twig.slice(1).forEach((to, index) => {
    const from = twig[index] ?? to;
    prop.shape(tube(from, to, 0.005, 4), '#6E8F46', at);
    for (const [share, side] of [
      [0.3, -1],
      [0.65, 1],
      [0.95, -1],
    ] as const) {
      const leaf = turned(
        [
          [0, 0],
          [0.009, 0.045],
          [0, 0.11],
        ],
        4,
      ).rotateZ(side * 1 - 0.4);
      prop.shape(leaf, '#7FA84E', {
        x: at.x + from[0] + (to[0] - from[0]) * share,
        y: at.y + from[1] + (to[1] - from[1]) * share,
        z: at.z + from[2] + (to[2] - from[2]) * share,
      });
    }
  });
  prop.shape(
    turned(
      [
        [0.022, 0],
        [0.05, 0.05],
        [0.044, 0.09],
        [0.016, 0.13],
        [0.016, 0.165],
        [0.028, 0.185],
        [0, 0.18],
      ],
      10,
    ),
    JADE,
    { x: at.x - 0.03, y: at.y + 1.165, z: at.z - 0.37 },
  );
}
