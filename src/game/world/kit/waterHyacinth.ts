import { CircleGeometry, Euler, IcosahedronGeometry, Matrix4 } from 'three';
import { createRandom } from '../../../utils/createRandom';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import type { Offset, WorldBuilder } from '../WorldBuilder';

const LEAVES = ['#5E9447', '#6FA84F', '#4F8642', '#7DB458'] as const;
const PETALS = ['#A78BD4', '#BBA3E0'] as const;
const ROSETTE = 15;

/** Lục bình: a rosette of round leaves that floats, a spike or two of pale violet flowers in it. */
export function hyacinthParts(random: () => number, spikes = 2): ColoredPart[] {
  const parts: ColoredPart[] = [];
  const turn = new Matrix4();
  const lay = new Euler();
  for (let index = 0; index < ROSETTE; index += 1) {
    const angle = index * 2.4;
    const reach = 0.1 + Math.sqrt(index / ROSETTE) * 0.42;
    const size = 0.13 + random() * 0.05;
    const leaf = new CircleGeometry(size, 7).scale(1, 1.15, 1);
    // The outer ones lie on the water, the inner ones stand up.
    const tilt = -Math.PI / 2 + 0.95 * (1 - index / ROSETTE) + 0.12;
    leaf.applyMatrix4(turn.makeRotationFromEuler(lay.set(tilt, -angle + Math.PI / 2, 0, 'YXZ')));
    const { count } = leaf.getAttribute('normal');
    // Lit like the water they lie on, not like small mirrors.
    for (let corner = 0; corner < count; corner += 1)
      leaf.getAttribute('normal').setXYZ(corner, 0, 1, 0);
    parts.push({
      geometry: leaf,
      color: LEAVES[index % LEAVES.length] ?? LEAVES[0],
      x: Math.cos(angle) * reach,
      y: 0.03 + (1 - index / ROSETTE) * 0.17,
      z: Math.sin(angle) * reach,
    });
  }
  const places = [
    [0.06, 0.05],
    [-0.19, -0.1],
  ] as const;
  for (const [x, z] of places.slice(0, spikes))
    for (let ring = 0; ring < 4; ring += 1)
      parts.push({
        geometry: new IcosahedronGeometry(0.062 - ring * 0.009, 0),
        color: PETALS[ring % 2] ?? PETALS[0],
        x: x + Math.cos(ring * 2.1) * 0.02,
        y: 0.27 + ring * 0.065,
        z: z + Math.sin(ring * 2.1) * 0.02,
      });
  return parts;
}

/** A raft of them that has got stuck at a bank; it lies along X, one plant beside the other. */
export function addHyacinthRaft(
  world: WorldBuilder,
  { count, ...origin }: Offset & { readonly count: number },
): void {
  const random = createRandom(Math.round((origin.x ?? 0) * 31 + (origin.z ?? 0) * 17 + count));
  world.place(origin, (prop) => {
    for (let plant = 0; plant < count; plant += 1) {
      const [x, z] = [(plant - (count - 1) / 2) * 0.62 + random() * 0.2, (random() - 0.5) * 0.34];
      for (const part of hyacinthParts(random, plant % 3 === 1 ? 1 : 0)) {
        const { geometry, color, x: atX = 0, y = 0, z: atZ = 0 } = part;
        prop.shape(geometry, color, { x: x + atX, y, z: z + atZ });
      }
    }
  });
}
