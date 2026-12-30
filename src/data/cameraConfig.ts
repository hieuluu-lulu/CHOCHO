/** Third-person camera tunables: meters, radians; damping is in 1/seconds (higher is snappier). */
export interface CameraConfig {
  readonly distance: number;
  /** Height of the look-at point above the player's feet. */
  readonly pivotHeight: number;
  /** The farthest that one can look up, at the sky. */
  readonly minPitch: number;
  /** The camera itself goes no lower than this behind the player, however far up it looks. */
  readonly lowestArm: number;
  readonly maxPitch: number;
  readonly initialPitch: number;
  /**
   * Clearance kept between the camera and solid geometry. Below the player's radius minus the lip of
   * a wall, or walking along a wall would pull the camera in.
   */
  readonly clearance: number;
  readonly horizontalDamping: number;
  readonly verticalDamping: number;
  /** How quickly the camera moves back out after an obstacle. Moving in is immediate. */
  readonly recoverDamping: number;
  /** For something small to be seen the arm is this share of its length, and gets there so fast. */
  readonly closeUp: number;
  readonly closeUpDamping: number;
  /** Closer than this the player model is hidden, so it never fills the screen. */
  readonly hidePlayerDistance: number;
  /** Unless it looks past them from so far to the side. */
  readonly besideTarget: number;
  /** Between the walls of a room, where there is less of everything. */
  readonly indoors: {
    readonly distance: number;
    readonly clearance: number;
    readonly hidePlayerDistance: number;
    /**
     * With less room than this behind the player the camera climbs up along the wall and looks down
     * on them, at most so steeply, and gets there so fast.
     */
    readonly enough: number;
    readonly steepest: number;
    readonly climbDamping: number;
    /** How fast the arm gets shorter when one goes in, and longer when one comes out. */
    readonly lengthDamping: number;
    /** The view is so much wider, in degrees, and things may come so close to the lens. */
    readonly wider: number;
    readonly near: number;
  };
}

export const CAMERA_CONFIG: CameraConfig = {
  distance: 4.6,
  pivotHeight: 1.35,
  minPitch: -0.75,
  lowestArm: -0.12,
  maxPitch: 1.15,
  initialPitch: 0.28,
  clearance: 0.2,
  horizontalDamping: 16,
  verticalDamping: 9,
  recoverDamping: 5,
  closeUp: 0.64,
  closeUpDamping: 4,
  hidePlayerDistance: 0.9,
  besideTarget: 0.28,
  indoors: {
    distance: 2.9,
    clearance: 0.13,
    hidePlayerDistance: 0.6,
    enough: 1.75,
    steepest: 1.34,
    climbDamping: 5,
    lengthDamping: 5,
    wider: 12,
    near: 0.05,
  },
};
