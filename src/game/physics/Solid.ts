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
   * Part of the house that one can go into: it stops everybody, but once the player is inside the
   * camera looks through it.
   */
  readonly house?: boolean;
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
