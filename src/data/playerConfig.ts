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
};
