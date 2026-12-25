/** Player movement tunables: meters, seconds, radians. */
export interface PlayerConfig {
  readonly radius: number;
  readonly height: number;
  /** Tallest ledge that is climbed without jumping. */
  readonly stepHeight: number;
  readonly walkSpeed: number;
  readonly sprintSpeed: number;
  /** Share of the speed that is left in mud and shallow water. */
  readonly wadingSpeed: number;
  readonly acceleration: number;
  readonly deceleration: number;
  /** Multiplier on acceleration and deceleration while airborne. */
  readonly airControl: number;
  readonly turnRate: number;
  readonly gravity: number;
  readonly jumpSpeed: number;
  readonly maxFallSpeed: number;
  /** Grace period after leaving a ledge in which a jump still works. */
  readonly coyoteTime: number;
  /** How long an early jump press is remembered before landing. */
  readonly jumpBuffer: number;
  /** Minimum time between two manual resets. */
  readonly resetCooldown: number;
  readonly swim: {
    /** Where the water stands this high above the ground, feet leave it. */
    readonly depth: number;
    /** They touch it again where it is this much shallower: nobody begins and stops in turns. */
    readonly shallower: number;
    readonly speed: number;
    readonly sprintSpeed: number;
    readonly acceleration: number;
    readonly turnRate: number;
    /** How fast one leaps up out of the water: not far. */
    readonly leap: number;
    /** Share of the speed that is left to whoever hangs in a swim ring. */
    readonly ringed: number;
  };
}

export const PLAYER_CONFIG: PlayerConfig = {
  radius: 0.32,
  height: 1.55,
  stepHeight: 0.3,
  walkSpeed: 3.2,
  sprintSpeed: 6,
  wadingSpeed: 0.45,
  acceleration: 24,
  deceleration: 30,
  airControl: 0.4,
  turnRate: 13,
  gravity: 22,
  jumpSpeed: 7,
  maxFallSpeed: 25,
  coyoteTime: 0.1,
  jumpBuffer: 0.12,
  resetCooldown: 3,
  swim: {
    depth: 0.8,
    shallower: 0.12,
    speed: 1.9,
    sprintSpeed: 3.2,
    acceleration: 7,
    turnRate: 5.5,
    leap: 3.4,
    ringed: 0.62,
  },
};
