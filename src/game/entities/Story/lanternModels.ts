import {
  AdditiveBlending,
  CircleGeometry,
  CylinderGeometry,
  DataTexture,
  LinearFilter,
  MeshBasicMaterial,
  PointsMaterial,
  RGBAFormat,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
} from 'three';
import { PALETTE } from '../../../data/palette';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';

/** Height of the light on a lamp post, and how far it hangs out towards the road, along -Z. */
export const LAMP = { height: 2.05, reach: 0.42 } as const;
/** From where a lantern hangs down to the middle of it. */
export const LANTERN_DROP = 0.3;
/** The light of a candle behind paper. */
export const CANDLE = '#FFB45E';

/**
 * Đèn lồng: a round paper lantern with ribs, caps and a tassel. It hangs from the origin. One that
 * is lit is painted as bright as it is seen; give it a material that no light falls on.
 */
export function lanternParts(isLit: boolean): ColoredPart[] {
  const paper = isLit ? '#FF9A3D' : '#B4533A';
  const belly = isLit ? '#FFD487' : '#C4694A';
  const cap = isLit ? '#8E4A1E' : PALETTE.woodDark;
  const ribs = Array.from({ length: 4 }, (_, index): ColoredPart => ({
    geometry: new TorusGeometry(0.152, 0.006, 4, 18)
      .scale(1, 0.86, 1)
      .rotateY((index / 4) * Math.PI),
    color: cap,
    y: -LANTERN_DROP,
  }));
  return [
    { geometry: new CylinderGeometry(0.006, 0.006, 0.17, 4), color: cap, y: -0.085 },
    { geometry: new SphereGeometry(0.15, 14, 10).scale(1, 0.86, 1), color: paper, y: -0.3 },
    // Brightest where the candle is.
    {
      geometry: new SphereGeometry(0.1505, 14, 5, 0, Math.PI * 2, 1.2, 0.75).scale(1, 0.86, 1),
      color: belly,
      y: -0.3,
    },
    ...ribs,
    { geometry: new CylinderGeometry(0.06, 0.07, 0.03, 10), color: cap, y: -0.17 },
    { geometry: new CylinderGeometry(0.07, 0.06, 0.03, 10), color: cap, y: -0.43 },
    { geometry: new CylinderGeometry(0.012, 0.022, 0.14, 5), color: PALETTE.gold, y: -0.51 },
  ];
}

/** A bamboo post with an arm, from which a lantern hangs over the edge of the road along -Z. */
export function lampPostParts(): ColoredPart[] {
  const { height, reach } = LAMP;
  const bamboo = PALETTE.straw;
  const knots = [0.45, 0.95, 1.45].map((y): ColoredPart => ({
    geometry: new TorusGeometry(0.04, 0.01, 4, 8).rotateX(Math.PI / 2),
    color: PALETTE.strawShade,
    y,
  }));
  return [
    {
      geometry: new CylinderGeometry(0.035, 0.045, height + 0.16, 7),
      color: bamboo,
      y: (height + 0.16) / 2,
    },
    ...knots,
    {
      geometry: new CylinderGeometry(0.02, 0.024, reach + 0.12, 6).rotateX(Math.PI / 2),
      color: bamboo,
      y: height + 0.06,
      z: -reach / 2,
    },
    { geometry: new CylinderGeometry(0.16, 0.2, 0.1, 8), color: PALETTE.stone, y: 0.05 },
  ];
}

/** A post with its lantern, still dark. */
export function createDarkLamp(): BufferGeometry {
  const lantern = lanternParts(false).map((part): ColoredPart => ({
    ...part,
    y: (part.y ?? 0) + LAMP.height + 0.05,
    z: (part.z ?? 0) - LAMP.reach,
  }));
  return mergeColoredParts([...lampPostParts(), ...lantern]);
}

/** Hoa đăng: a lotus of folded paper with a candle in it, afloat at the origin. */
export function createRiverLantern(): BufferGeometry {
  const petals = (count: number, radius: number, tilt: number, color: string): ColoredPart[] =>
    Array.from({ length: count }, (_, index) => ({
      geometry: new SphereGeometry(0.1, 6, 5)
        .scale(0.62, 1.25, 0.2)
        .rotateX(tilt)
        .translate(0, 0.09, radius)
        .rotateY((index / count) * Math.PI * 2),
      color,
    }));
  return mergeColoredParts([
    { geometry: new CylinderGeometry(0.17, 0.13, 0.04, 10), color: '#5C8A4C', y: 0.02 },
    ...petals(8, 0.16, 0.75, '#F2799B'),
    ...petals(6, 0.09, 0.3, '#FFC0B0'),
    { geometry: new CylinderGeometry(0.026, 0.026, 0.12, 6), color: '#FFF1CF', y: 0.1 },
    { geometry: new SphereGeometry(0.032, 6, 6).scale(1, 1.7, 1), color: '#FFE08A', y: 0.2 },
  ]);
}

/** A soft round spot, bright in the middle and gone at the rim. */
function createHalo(): DataTexture {
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  for (let row = 0; row < size; row += 1)
    for (let column = 0; column < size; column += 1) {
      const [x, y] = [((column + 0.5) / size) * 2 - 1, ((row + 0.5) / size) * 2 - 1];
      const inside = Math.max(1 - Math.hypot(x, y), 0);
      const light = Math.round(inside * inside * 255);
      data.set([light, light, light, light], (row * size + column) * 4);
    }
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** The light round flames, as points in the air and as pools on the ground; it owns its texture. */
export class CandleLight {
  readonly #halo = createHalo();
  readonly air: PointsMaterial;
  readonly pool: MeshBasicMaterial;

  constructor(size: number, color: string = CANDLE) {
    const glow = {
      map: this.#halo,
      color,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      fog: false,
    } as const;
    this.air = new PointsMaterial({ ...glow, size, opacity: 0.85 });
    this.pool = new MeshBasicMaterial({ ...glow, opacity: 0.5 });
  }

  /** A flat disc on the ground for `pool`, of this radius. */
  static disc(radius: number): BufferGeometry {
    return new CircleGeometry(radius, 20).rotateX(-Math.PI / 2);
  }

  dispose(): void {
    this.#halo.dispose();
    this.air.dispose();
    this.pool.dispose();
  }
}
