/** Static, upright collision shape. Its footprint is constant between `minY` and `maxY`. */
export type Solid = BoxSolid | CylinderSolid;

interface SolidBase {
  readonly x: number;
  readonly z: number;
  readonly minY: number;
  readonly maxY: number;
  /**
   * An invisible barrier, like the one over a pond: it stops whoever walks into it, but the camera
   * and lines of sight pass through.
   */
  readonly unseen?: boolean;
  /**
   * Such a barrier round a small room with an open front, like a hut on stilts: the camera backs into
   * it from outside, but not out again through its far wall, for whoever it looks at would be hidden
   * behind that. Whoever is in there is seen as anywhere.
   */
  readonly hollow?: boolean;
  /** The crown of a tree: the camera keeps out of it, but the rain comes through. */
  readonly leafy?: boolean;
}

export interface BoxSolid extends SolidBase {
  readonly kind: 'box';
  readonly halfX: number;
  readonly halfZ: number;
  /** Rotation around Y in radians, same convention as `Object3D.rotation.y`. */
  readonly yaw: number;
}

export interface CylinderSolid extends SolidBase {
  readonly kind: 'cylinder';
  readonly radius: number;
}
