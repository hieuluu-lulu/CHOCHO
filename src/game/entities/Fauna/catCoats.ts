import { Color, type Vector3 } from 'three';
import { between } from '../coat';

type Paint = (mixed: Color, at: Vector3, normal: Vector3) => void;

/** How a cat is coloured; every place is counted in metres on a cat that stands. */
export interface Coat {
  readonly base: string;
  /** The trunk and the legs in one, so that nobody sees where a leg begins. */
  readonly body: Paint;
  /** From the joint of the neck. */
  readonly head: Paint;
  /** `along` is how far towards the tip, 0 to 1. */
  readonly tail: (mixed: Color, along: number) => void;
  readonly iris: string;
}

const WHITE = '#F7F1E7';
/** Where white fur begins on the face: about the muzzle, up between the eyes, under the chin. */
const muzzle = ({ x, y, z }: Vector3): number =>
  1 - between(Math.hypot(x * 0.9, (y - 0.012) * 1.05, (z + 0.118) * 0.8), 0.03, 0.045);
const blaze = ({ x, y, z }: Vector3): number =>
  between(-z, 0.03, 0.07) * (1 - between(Math.abs(x) + Math.max(y - 0.02, 0) * 0.3, 0.012, 0.03));
/** The chest, the belly and the inside of the legs. */
const under = ({ y, z }: Vector3, normal: Vector3): number =>
  Math.max(
    between(-normal.y, 0.35, 0.8) * between(y, 0.09, 0.115),
    between(-z, 0.13, 0.17) * between(0.235 - y, 0, 0.05) * between(y, 0.1, 0.13),
  );
/** White up to so far above the ground. */
const socks = ({ y }: Vector3, high: number): number => 1 - between(y, high - 0.012, high + 0.012);

/** Mèo mướp and mèo vàng: striped all over, with pale paws and a pale chest and an M on the brow. */
function striped(base: string, bands: string, pale: string, iris: string): Coat {
  const [band, white] = [new Color(bands), new Color(pale)];
  return {
    base,
    iris,
    body: (mixed, at, normal) => {
      // Wavy, as real ones are, and never quite evenly apart; along the spine they run together.
      const wave = Math.sin(at.z * 88 + Math.sin(at.y * 30) * 0.7 + Math.sin(at.z * 23) * 0.9);
      const flank = between(wave, 0.05, 0.75) * between(at.y, 0.115, 0.15);
      // Rings go round its legs.
      const leg = between(Math.sin(at.y * 175 + 0.4), 0.1, 0.7) * (1 - between(at.y, 0.115, 0.14));
      const spine = between(normal.y, 0.86, 0.99) * between(at.y, 0.2, 0.22) * 0.9;
      mixed.lerp(band, Math.max(flank, leg * (1 - under(at, normal)), spine) * 0.82);
      mixed.lerp(white, Math.max(under(at, normal), socks(at, 0.045)));
    },
    head: (mixed, at) => {
      const { x, y, z } = at;
      const brow = between(Math.cos(x * 165), 0.15, 0.75) * between(y, 0.088, 0.1);
      const crown = brow * (1 - between(Math.abs(x), 0.045, 0.06));
      const cheek = between(Math.sin(y * 190 + 0.6), 0.3, 0.8) * between(Math.abs(x), 0.066, 0.076);
      mixed.lerp(
        band,
        Math.max(crown, cheek * (1 - between(y, 0.07, 0.085)) * between(-z, -0.03, 0)),
      );
      mixed.lerp(white, muzzle(at));
    },
    tail: (mixed, along) => {
      const rings = between(Math.sin(along * 36), 0, 0.6);
      mixed.lerp(band, Math.max(rings, between(along, 0.84, 0.9)) * 0.85);
    },
  };
}

/** Mèo tam thể: white, with patches of orange and of black, no two of them alike. */
function calico(): Coat {
  const [orange, black] = [new Color('#E29245'), new Color('#3B3634')];
  /** The middle of each patch and how far it reaches. */
  const patches = [
    [0.05, 0.26, 0.05, 0.085, orange],
    [-0.06, 0.24, -0.09, 0.07, orange],
    [-0.055, 0.25, 0.14, 0.085, black],
    [0.065, 0.24, -0.11, 0.062, black],
  ] as const;
  return {
    base: WHITE,
    iris: '#A9B23E',
    body: (mixed, at) => {
      for (const [x, y, z, reach, color] of patches) {
        const away = Math.hypot(at.x - x, at.y - y, at.z - z);
        mixed.lerp(color, 1 - between(away, reach * 0.82, reach));
      }
    },
    head: (mixed, at) => {
      const crown = between(at.y + Math.abs(at.x) * 0.25, 0.062, 0.078);
      mixed.lerp(orange, crown * between(at.x, 0.006, 0.018));
      mixed.lerp(black, crown * between(-at.x, 0.006, 0.018));
      mixed.lerp(new Color(WHITE), muzzle(at));
    },
    tail: (mixed, along) => {
      mixed.lerp(orange, 1 - between(along, 0.42, 0.52)).lerp(black, between(along, 0.46, 0.56));
    },
  };
}

/** Mèo nhị thể: black, with a white bib, a blaze, white socks and a white tip to the tail. */
function tuxedo(): Coat {
  const white = new Color(WHITE);
  return {
    base: '#413D42',
    iris: '#D9BE45',
    body: (mixed, at, normal) => {
      mixed.lerp(white, Math.max(under(at, normal), socks(at, 0.06)));
    },
    head: (mixed, at) => {
      mixed.lerp(white, Math.max(muzzle(at), blaze(at)));
    },
    tail: (mixed, along) => {
      mixed.lerp(white, between(along, 0.84, 0.9));
    },
  };
}

/** In the order in which a cat's coat is counted. */
export const CAT_COATS: readonly Coat[] = [
  striped('#A89B88', '#5B5147', '#EFE7DA', '#9DB04A'),
  striped('#E7A052', '#C06F30', '#FBEFDC', '#8FA544'),
  calico(),
  tuxedo(),
];
