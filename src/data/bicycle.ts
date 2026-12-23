/** How the bicycle rides: meters, seconds, radians. */
export const BICYCLE_CONFIG = {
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
  /** The front wheel reaches this far ahead of the rider and needs this much room. */
  frontReach: 0.5,
  frontRadius: 0.2,
  /** Riding along a wall turns the bicycle along it, and costs this much speed per second. */
  scrapeTurnRate: 5,
  scrapeSlowdown: 7,
  /** Hitting something at this speed or more, and losing over half of it, is a crash. */
  crashSpeed: 5,
  crashStumble: 0.7,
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
