import {
  DataTexture,
  LinearFilter,
  MeshMatcapMaterial,
  RGBAFormat,
  Vector3,
  type BufferGeometry,
} from 'three';
import type { LanternKind } from '../../../data/fair';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { tube } from '../../world/kit/shapes';
import { LANTERN_DROP, lanternParts } from '../Story/lanternModels';
import { carpLantern } from './carpLantern';
import { BAMBOO, CELLOPHANE, strip } from './lanternPaper';
import type { LanternLayers } from './lanternParts';
import { puppyLantern, rabbitLantern } from './petLanterns';
import { starLantern } from './starLantern';

/** Those that one makes oneself; the story's own is round, and hangs right from the hand. */
export type CraftedKind = Exclude<LanternKind, 'round'>;

const LAYERS: Readonly<Record<CraftedKind, () => LanternLayers>> = {
  star: starLantern,
  carp: carpLantern,
  rabbit: rabbitLantern,
  dog: puppyLantern,
};
export const layersOf = (kind: CraftedKind): LanternLayers => LAYERS[kind]();

/** The end of the stick, seen from the fist that holds it: ahead, up, and off to the left. */
export const STICK_TIP = { x: -0.13, y: 0.3, z: -0.36 } as const;
/** So long is the thread between that and the lantern. */
const THREAD = 0.05;
/** Whoever carries one sees it from the side as well: so far it is turned off the way they go. */
export const TURNED = 0.5;

/** How far below the end of the stick the candle hangs. */
export const dropOf = ({ top }: Pick<LanternLayers, 'top'>): number => top + THREAD;

export interface HungLantern {
  /** The whole of it, hung from the origin, in the colours that it shines in. */
  readonly shape: BufferGeometry;
  /** So far below that is the candle, and so high that is over whatever it stands on. */
  readonly drop: number;
  readonly foot: number;
}

/** The round one is so high below its candle. */
const ROUND_FOOT = 0.13;

const hung = new Map<LanternKind, HungLantern>();

/** A lantern to carry. Each is put together once, however many go about with one like it. */
export function lanternShape(kind: LanternKind): HungLantern {
  const known = hung.get(kind);
  if (known) return known;
  const made = hang(kind);
  hung.set(kind, made);
  return made;
}

/** The round one is that of the story. */
function hang(kind: LanternKind): HungLantern {
  if (kind === 'round')
    return { shape: mergeColoredParts(lanternParts(true)), drop: LANTERN_DROP, foot: ROUND_FOOT };
  const layers = layersOf(kind);
  const drop = dropOf(layers);
  const { frame, paper, paint, tassels, top, foot } = layers;
  const shape = mergeColoredParts([...frame, ...paper, ...paint, ...tassels, thread(top)]);
  return { shape: shape.translate(0, -drop, 0), drop, foot };
}

/** What it hangs from: tied to it on top. */
export const thread = (top: number): ColoredPart => ({
  geometry: tube([0, top - 0.02, 0], [0, top + THREAD, 0], 0.0032, 3),
  color: CELLOPHANE.gold.paper,
});

/** The stick, out of a fist at the origin. */
export function stickParts(): ColoredPart[] {
  const { x, y, z } = STICK_TIP;
  const spots = Array.from({ length: 7 }, (_, index) => {
    const share = -0.16 + (index / 6) * 1.16;
    // It bends a little under what hangs from it.
    const bend = Math.sin(Math.max(share, 0) * Math.PI) * 0.022;
    return new Vector3(x * share, y * share + bend, z * share);
  });
  const knots = [2, 4].flatMap((at) => {
    const spot = spots[at];
    const on = spots[at + 1];
    if (!spot || !on) return [];
    return strip([spot, spot.clone().lerp(on, 0.09)], 0.0125, BAMBOO, 6);
  });
  return [...strip(spots, 0.0095, '#C99B52', 6), ...knots];
}

/** Paper with a light behind it: brightest where one looks straight at it, and darker at the rim. */
export function createGlowing(): MeshMatcapMaterial {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let row = 0; row < size; row += 1)
    for (let column = 0; column < size; column += 1) {
      const [x, y] = [((column + 0.5) / size) * 2 - 1, ((row + 0.5) / size) * 2 - 1];
      const out = Math.min(Math.hypot(x, y), 1);
      const light = 1 - 0.46 * out ** 2.4;
      const level = (share: number): number => Math.round(255 * light ** share);
      data.set([level(0.7), level(1.05), level(1.3), 255], (row * size + column) * 4);
    }
  const matcap = new DataTexture(data, size, size, RGBAFormat);
  matcap.magFilter = LinearFilter;
  matcap.minFilter = LinearFilter;
  matcap.needsUpdate = true;
  return new MeshMatcapMaterial({ matcap, vertexColors: true });
}
