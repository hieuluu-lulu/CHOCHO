import { BufferAttribute, DynamicDrawUsage, type BufferGeometry, type TypedArray } from 'three';
import type { Skull } from '../figureSkull';
import { FaceCanvas } from './FaceCanvas';
import { planFace } from './faceSheet';
import type { FeaturePainter } from './FeaturePainter';

/** What one face is painted with, and the head that it is painted on. */
export interface FaceModel {
  readonly painter: FeaturePainter;
  readonly skull: Skull;
}

/** A face, the bone it moves with, and how high the middle of its head is in the bind pose. */
export interface BoundFace {
  readonly model: FaceModel;
  readonly bone: number;
  readonly lift: number;
}

/**
 * Gives a body, or many in one geometry, faces that can be painted anew: their points follow
 * those of the body, bound to the bone of their head. The body must not have been drawn yet.
 */
export function bindFaces(body: BufferGeometry, faces: readonly BoundFace[]): FaceCanvas[] {
  const plans = faces.map(({ model }) => planFace(model.painter.paint));
  const from = body.getAttribute('position').count;
  const count = plans.reduce((sum, { points }) => sum + points, from);
  const grow = (name: string, usage?: typeof DynamicDrawUsage): BufferAttribute => {
    const before = body.getAttribute(name);
    if (!(before instanceof BufferAttribute)) throw new Error(`A body without ${name}`);
    const { itemSize, normalized } = before;
    const Values = before.array.constructor as new (length: number) => TypedArray;
    const values = new Values(count * itemSize);
    values.set(before.array);
    const attribute = new BufferAttribute(values, itemSize, normalized);
    if (usage !== undefined) attribute.setUsage(usage);
    body.setAttribute(name, attribute);
    return attribute;
  };
  const places = grow('position', DynamicDrawUsage);
  const normals = grow('normal', DynamicDrawUsage);
  const [colors, bones, weights] = [grow('color'), grow('skinIndex'), grow('skinWeight')];

  // The body has a corner of its own for each point; only the faces share theirs.
  const corners = plans.reduce((sum, plan) => sum + plan.corners.length, from);
  const index = count > 0xffff ? new Uint32Array(corners) : new Uint16Array(corners);
  for (let i = 0; i < from; i += 1) index[i] = i;

  let [first, corner] = [from, from];
  const canvases = faces.map(({ model, bone, lift }, which) => {
    const plan = plans[which];
    const points = plan?.points ?? 0;
    colors.array.set(plan?.colors ?? [], first * 3);
    for (const at of plan?.corners ?? []) {
      index[corner] = first + at;
      corner += 1;
    }
    for (let i = first; i < first + points; i += 1) {
      bones.setX(i, bone);
      weights.setX(i, 1);
    }
    const canvas = new FaceCanvas(model.skull, { places, normals, from: first, points, lift });
    canvas.repaint(model.painter.paint);
    first += points;
    return canvas;
  });
  body.setIndex(new BufferAttribute(index, 1));
  return canvases;
}
