/** How the bicycle rides: meters, seconds, radians. */
export const BICYCLE_CONFIG = {
  /** Nobody rides into the sea farther than this: up to the hubs. */
  fordDepth: 0.32,
  cruiseSpeed: 5.6,
  sprintSpeed: 9,
  acceleration: 6.5,
  /** Slowing down on purpose, and rolling out with the feet still. */
  braking: 12,
  coasting: 5,
  /** Turn rate standing still and at full speed: fast is wide. */
  slowTurnRate: 3.6,
  fastTurnRate: 2.3,
  /** Share of the speed that is left when the way asked for is square to the bicycle. */
  corneringSpeed: 0.45,
  /**
   * A slope gives or takes this much speed per meter that it rises or falls in one: a tenth makes
   * 2.8 m/s. Uphill the slowest climb is left, downhill the brakes hold it to the top speed.
   */
  slopeSpeed: 28,
  climbSpeed: 2.4,
  topSpeed: 12.5,
  /** It rolls by itself where the ground falls off at least this steeply, up to this fast. */
  rollingSlope: 0.03,
  freeWheelSpeed: 7.5,
  freeWheelRate: 3,
  /** Half the distance between the wheels, over which it tells a slope. */
  halfWheelbase: 0.55,
  /** Share of the speed that is left in mud and shallow water. */
  mireSpeed: 0.22,
  /** The front wheel reaches this far ahead of the rider and needs this much room. */
  frontReach: 0.5,
  frontRadius: 0.2,
  /** Riding along a wall turns the bicycle along it, and costs this much speed per second. */
  scrapeTurnRate: 5,
  scrapeSlowdown: 7,
  /** Hitting something at this speed or more, and losing over half of it, is a crash. */
  crashSpeed: 5,
  crashStumble: 0.7,
  /**
   * Its front wheel goes over the edge of a ditch: it stands on its nose, so far and for so long,
   * then falls back and lies on its side; whoever gets on again has it upright in no time.
   */
  spill: { nose: 0.66, stands: 0.34, falls: 0.42, righted: 0.32 },
  /** Turn of the pedals per meter. */
  pedalRatio: 1.7,
  /** How far it leans into a turn at full speed. */
  lean: 0.24,
  /** It can be got onto from this close. */
  mountRange: 1.7,
  /** How far beside it the rider gets off. */
  dismountOffset: 0.62,
  /** The bell sets off dogs that see the rider from this close. */
  bellRange: 7,
  bellCooldown: 0.5,
  /** Without looking around for this long, the camera swings behind the rider, at this rate. */
  cameraDelay: 1.2,
  cameraRate: 1.5,
} as const;

/** The seat behind a friend. */
export const PILLION_CONFIG = {
  /** It can be hopped onto from this close, this far up or down, while it rolls no faster. */
  range: 1.7,
  rise: 0.6,
  fastest: 2.5,
  /** A bicycle that is this much farther on after one step has been put somewhere else. */
  leap: 4,
  /** Whoever waits to go on together gets on again from this close, unless they walk off. */
  reunion: 6,
  fickle: 0.6,
} as const;
