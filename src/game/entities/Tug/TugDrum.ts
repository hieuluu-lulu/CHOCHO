import {
  CylinderGeometry,
  Group,
  Mesh,
  MeshToonMaterial,
  TorusGeometry,
  type DataTexture,
} from 'three';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import type { Spot } from '../../navigation/Spot';
import { tube, turned } from '../../world/kit/shapes';

/** Its skin is this high, where a child gets at it with two sticks. */
export const DRUM = { radius: 0.34, height: 0.72, body: 0.42 } as const;
const RED = '#B3261E';
const GOLD = '#E8B23A';

/** Trống hội: a red barrel on crossed legs, its skins held by a row of nails. */
function drumParts(): ColoredPart[] {
  const { radius, height, body } = DRUM;
  const foot = height - body;
  const parts: ColoredPart[] = [
    {
      geometry: turned(
        [
          [radius * 0.9, 0],
          [radius * 1.06, body * 0.28],
          [radius * 1.1, body * 0.5],
          [radius * 1.06, body * 0.72],
          [radius * 0.9, body],
        ],
        20,
      ),
      color: RED,
      y: foot,
    },
    {
      geometry: new CylinderGeometry(radius * 0.9, radius * 0.9, 0.02, 20),
      color: '#F1DFB8',
      y: height,
    },
  ];
  for (const y of [foot + 0.05, height - 0.05])
    parts.push({
      geometry: new TorusGeometry(radius * 0.965, 0.017, 5, 22).rotateX(Math.PI / 2),
      color: GOLD,
      y,
    });
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const)
    parts.push({
      geometry: tube([x * 0.3, 0, z * 0.3], [-x * 0.17, foot + 0.1, -z * 0.17], 0.03, 6),
      color: '#6B3E24',
    });
  return parts;
}

/** The drum that gives the beat for kéo co: its skin gives a little with every stroke. */
export class TugDrum {
  readonly object = new Group();
  readonly #drum: Mesh;

  constructor({ x, z }: Spot, floor: number, tones: DataTexture) {
    this.object.name = 'tug-drum';
    this.object.position.set(x, floor, z);
    this.#drum = new Mesh(
      mergeColoredParts(drumParts()),
      new MeshToonMaterial({ vertexColors: true, gradientMap: tones }),
    );
    this.#drum.castShadow = true;
    this.object.add(this.#drum);
  }

  /** `since` is the time since it was beaten last. */
  update(since: number): void {
    const shake = Math.exp(-since * 11) * Math.cos(since * 60);
    this.#drum.scale.set(1 + shake * 0.035, 1 - shake * 0.05, 1 + shake * 0.035);
  }
}
