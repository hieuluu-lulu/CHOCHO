import { Scene, SkinnedMesh, type Object3D } from 'three';

/**
 * A scene that does not work out for every picture where everything is that nobody sees: of ten
 * thousand bones and things in the village nine out of ten are hidden at any moment. Whatever
 * disappears is placed once more, for whoever holds on to it, and then left alone until it is
 * back. Then all of it is placed anew, before it is drawn.
 */
export class ThriftyScene extends Scene {
  override updateMatrixWorld(force = false): void {
    const moved = this.updateWorldMatrix(false, false, force);
    for (const child of this.children) place(child, moved);
  }
}

function place(object: Object3D, force: boolean): void {
  if (!object.visible) {
    // The mark says that it has been seen to: nothing else leaves it there.
    if (object.matrixWorldNeedsUpdate) return;
    object.updateMatrixWorld(force);
    object.matrixWorldNeedsUpdate = true;
  } else if (object instanceof SkinnedMesh) object.updateMatrixWorld(force);
  else {
    const moved = object.updateWorldMatrix(false, false, force);
    for (const child of object.children) place(child, moved);
  }
}
