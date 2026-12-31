import { Color, Float32BufferAttribute, Vector3, type BufferGeometry, type Matrix4 } from 'three';
import type { Cage } from '../../../data/livestock';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import { shapeOf, StockBody } from './StockBody';
import { STOCK_MODELS } from './stockParts';
import { isShown } from './stockPose';
import { StockPoser } from './StockPoser';

/** The inside of the bamboo cage: round, this wide and this high; the origin is on its floor. */
export const CAGE_INSIDE = { radius: 0.2, height: 0.26 } as const;

/** How one of them sits in there: where, which way it looks, and with its head turned how far. */
interface Seat {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly look: number;
  readonly bow: number;
}

/** Little ones stand round the rim and put their heads out between the bars. */
const RIM: readonly Seat[] = Array.from({ length: 5 }, (_, seat) => {
  const yaw = (seat / 5) * Math.PI * 2 + 0.3;
  const out = CAGE_INSIDE.radius * (seat % 2 ? 0.52 : 0.6);
  const aside = { look: Math.sin(seat * 2.3) * 0.5, bow: seat % 3 === 1 ? 0.25 : 0 };
  return { x: -Math.sin(yaw) * out, z: -Math.cos(yaw) * out, yaw: yaw + 0.25, ...aside };
});
/** Two grown ones sit side by side, head to tail, with their necks out between the bars. */
const PAIR: readonly Seat[] = [
  { x: -0.074, z: 0.0, yaw: 0.16, look: 0.3, bow: 0.36 },
  { x: 0.074, z: 0.0, yaw: Math.PI + 0.16, look: 0.42, bow: 0.33 },
];
/** A piglet lies with its snout between two bars: there is no more room under the lid. */
const PIGLET: readonly Seat[] = [{ x: 0, z: 0.05, yaw: 0, look: 0.2, bow: 0.16 }];
/** Whoever is grown makes itself small. */
const SQUEEZED = 0.74;
/** The black of a village pig; see `stockMaterial`. */
const PATCH = new Color(0.052, 0.045, 0.05);
/** What covers beaks, legs and eyes is not dyed. */
const DYED = 0.25;

/** The coats of those in a cage, one after the other, as far as they are known. */
export type Coats = readonly (number | undefined)[];

/**
 * Those who sit in a bamboo cage that is carried, and look out: as many as say so. Whoever has been
 * caught keeps its own coat.
 */
export function cagedParts({ id, grown, count }: Cage, dyes: Coats = []): ColoredPart[] {
  const isBig = grown && id !== 'pig';
  const shape = shapeOf(id, isBig ? 'grown' : 'young');
  const seats = id === 'pig' ? PIGLET : isBig ? PAIR : RIM;
  const { parts: createParts, coats } = STOCK_MODELS[shape];
  const parts = createParts();
  const poser = new StockPoser();
  const feet = new Vector3();
  const animals = seats.slice(0, count).map((seat, slot) => {
    const { x, z, yaw } = seat;
    const own = dyes[slot] ?? slot;
    const body = new StockBody(shape, x, 0, z, yaw, isBig ? SQUEEZED : 0.98, own);
    [body.look, body.bow, body.lie] = [seat.look, seat.bow, isBig || id === 'pig' ? 1 : 0];
    const coat = new Color(coats[own % coats.length]);
    // Down on the floor, feathers and all.
    poser.trunk(body, feet.set(x, isBig ? -0.02 : 0, z), yaw, slot);
    return parts.flatMap((part): ColoredPart[] => {
      // Eyes open, wings folded; and the tail of a cock is not there for a hen.
      if (part.role === 'lid' || !isShown(part.role, body, 1)) return [];
      if (part.only !== undefined && part.only !== own) return [];
      return part.joints.map((_, number) => ({
        geometry: bake(part.geometry, poser.part(part, number, body, slot), coat, slot),
        color: '#FFFFFF',
      }));
    });
  });
  for (const { geometry } of parts) geometry.dispose();
  return animals.flat();
}

/** One part where it belongs, dyed: what is painted on by the material elsewhere is in its corners. */
function bake(source: BufferGeometry, at: Matrix4, coat: Color, slot: number): BufferGeometry {
  const part = source.index ? source.toNonIndexed() : source.clone();
  const { count } = part.getAttribute('position');
  const tones = part.getAttribute('color');
  const covers = part.getAttribute('cover');
  const blots = part.hasAttribute('blot') ? part.getAttribute('blot') : null;
  const colors = new Float32BufferAttribute(new Float32Array(count * 3), 3);
  const tone = new Color();
  for (let corner = 0; corner < count; corner += 1) {
    tone.fromBufferAttribute(tones, corner);
    if (covers.getX(corner) > DYED) tone.multiply(coat);
    if (blots && blots.getComponent(corner, slot % 2) > 0) tone.copy(PATCH);
    colors.setXYZ(corner, tone.r, tone.g, tone.b);
  }
  for (const name of Object.keys(part.attributes))
    if (name !== 'position' && name !== 'normal') part.deleteAttribute(name);
  part.setAttribute('color', colors);
  return part.applyMatrix4(at);
}
