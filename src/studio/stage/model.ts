import {
  Box3,
  InstancedMesh,
  Mesh,
  SkinnedMesh,
  Vector3,
  type BufferGeometry,
  type Object3D,
} from 'three';
import { SHADOW_LAYER } from '../../game/rendering/shadowLayer';

/** Something of the game that can be put on the stage. */
export interface StudioModel {
  readonly object: Object3D;
  /** What of it is to be looked at from close by, and from where; all of it if left out. */
  readonly focus?: { readonly box: Box3; readonly from: Vector3 };
  /** Whatever moves by itself, `dt` seconds on. */
  step?(dt: number): void;
  dispose(): void;
}

export interface ModelFacts {
  readonly triangles: number;
  /** So many times something is drawn for one picture of it. */
  readonly draws: number;
  readonly size: Vector3;
}

/** Whether it is seen, and not only there to cast a shadow. */
export const isSeen = (mesh: Mesh): boolean =>
  mesh.visible && mesh.layers.mask !== 1 << SHADOW_LAYER;

function trianglesOf(geometry: BufferGeometry): number {
  const corners = geometry.index?.count ?? geometry.getAttribute('position').count;
  return Math.floor(Math.min(corners, geometry.drawRange.count) / 3);
}

/** What it is made of, and how large it is, in meters. */
export function factsOf(object: Object3D): ModelFacts {
  let [triangles, draws] = [0, 0];
  object.traverseVisible((each) => {
    if (!(each instanceof Mesh) || !isSeen(each as Mesh)) return;
    draws += 1;
    triangles += trianglesOf((each as Mesh).geometry);
  });
  return { triangles, draws, size: boxOf(object).getSize(new Vector3()) };
}

/** The room that whatever is seen of it takes up. Never nothing, even if it is. */
export function boxOf(object: Object3D): Box3 {
  object.updateWorldMatrix(true, false);
  // Not the other way of doing it: only this one tells a skin where its bones are.
  object.updateMatrixWorld(true);
  const box = new Box3();
  const part = new Box3();
  object.traverseVisible((each) => {
    if (!(each instanceof Mesh) || !isSeen(each as Mesh)) return;
    const { geometry } = each as Mesh;
    // Whoever has bones is where the bones are, and of many of a kind each is somewhere else.
    if (each instanceof SkinnedMesh || each instanceof InstancedMesh) {
      each.computeBoundingBox();
      if (each.boundingBox) part.copy(each.boundingBox);
    } else {
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      if (geometry.boundingBox) part.copy(geometry.boundingBox);
    }
    box.union(part.applyMatrix4(each.matrixWorld));
  });
  if (box.isEmpty()) box.set(new Vector3(-0.5, 0, -0.5), new Vector3(0.5, 1, 0.5));
  return box;
}

/** The shapes go; what they are painted with belongs to the kit. */
export function disposeShapes(root: Object3D): void {
  root.traverse((each) => {
    if (each instanceof Mesh) (each as Mesh).geometry.dispose();
  });
}
