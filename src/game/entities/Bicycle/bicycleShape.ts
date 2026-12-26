/**
 * Measures of the bicycle that more than its model needs: the rider sits on its saddle, holds its
 * grips and treads its pedals. A child's bicycle with small fat wheels and a high handlebar.
 * Meters in the bicycle's own frame: origin on the ground between the wheels, forward along -Z.
 */
export const BICYCLE_SHAPE = {
  wheelRadius: 0.2,
  frontHubZ: -0.42,
  rearHubZ: 0.36,
  /** Axle of the cranks, and the length of a crank. */
  crank: { y: 0.22, z: 0, length: 0.07 },
  /** Middle of a pedal, to either side. */
  pedalX: 0.11,
  /** Top of the saddle. */
  saddle: { y: 0.43, z: 0.17 },
  /** Top of the rack over the rear wheel, where a friend can sit, and the pegs for their feet. */
  rack: { y: 0.479, z: 0.47 },
  peg: { y: 0.17, z: 0.36 },
  /** The bottom of the basket before the bar. */
  basket: { y: 0.47, z: -0.395 },
  /** Middle of a grip, to either side. */
  grip: { x: 0.2, y: 0.63, z: -0.14 },
  /** The fork turns around an upright axis through here. */
  steeringZ: -0.28,
  /** How far the handlebar turns at full lock, in radians. */
  steeringLock: 0.5,
} as const;
