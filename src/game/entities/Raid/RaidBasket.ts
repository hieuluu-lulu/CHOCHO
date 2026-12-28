import { Group, Mesh, MeshToonMaterial, type DataTexture } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import type { Spot } from '../../navigation/Spot';
import type { Vegetable } from '../../world/kit/gardenBed';
import { basket, basketRim } from '../../world/kit/basketWork';
import { createBunch } from './bunches';

export const RAID_BASKET = { radius: 0.56, height: 0.4 } as const;
/** What lies in it, in the order in which it gets full. */
const HEAP: readonly Vegetable[] = [
  ...(['lettuce', 'tomato', 'cabbage', 'mustard', 'red-lettuce', 'onion'] as const),
  ...(['morning-glory', 'cabbage', 'tomato', 'lettuce', 'mustard', 'red-lettuce'] as const),
];
/** So many lie side by side in a layer, and the next layer lies that much higher. */
const LAYER = 6;
const RISE = 0.17;

/** The big basket by the road: the children look at how full it is, and so does the player. */
export class RaidBasket {
  readonly object = new Group();
  readonly #heap: readonly Mesh[];

  constructor({ x, z }: Spot, floor: number, tones: DataTexture) {
    this.object.name = 'raid-basket';
    this.object.position.set(x, floor, z);
    const paint = new MeshToonMaterial({ vertexColors: true, gradientMap: tones });
    const { radius, height } = RAID_BASKET;
    const body = new Mesh(
      mergeColoredParts([
        { geometry: basket(radius, height, 18), color: PALETTE.straw },
        { geometry: basketRim(radius, height), color: PALETTE.strawShade },
        { geometry: basketRim(radius * 0.88, height * 0.52), color: PALETTE.strawShade },
      ]),
      paint,
    );
    body.castShadow = true;
    this.object.add(body);
    const random = createRandom(17);
    this.#heap = HEAP.map((crop, index) => {
      const mesh = new Mesh(createBunch(crop), paint);
      const layer = Math.floor(index / LAYER);
      const angle = (index / LAYER) * Math.PI * 2 + layer * 0.5;
      const out = layer === 0 ? 0.27 : 0.17;
      mesh.position.set(Math.cos(angle) * out, 0.13 + layer * RISE, Math.sin(angle) * out);
      // Leaning outwards, over the rim.
      mesh.rotation.set(Math.sin(angle) * 0.55, random() * 6, -Math.cos(angle) * 0.55);
      mesh.visible = false;
      this.object.add(mesh);
      return mesh;
    });
  }

  /** `share` of what has to go in is in it. */
  fill(share: number): void {
    const full = Math.ceil(Math.min(share, 1) * this.#heap.length);
    this.#heap.forEach((mesh, index) => {
      mesh.visible = index < full;
    });
  }
}
