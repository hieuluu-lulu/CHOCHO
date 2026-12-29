import { Vector3 } from 'three';
import { LOAN_ASKED, LOAN_NONE, LOAN_RIDDEN } from '../../../../shared/loans';
import { BICYCLE_RIDDEN, isRiding, wrapAngle, type Motion } from '../../../../shared/motion';
import { SANDAL_STATES, type SandalRow } from '../../../../shared/village';
import type { BicycleMotion } from '../Bicycle/BicycleView';
import { BICYCLE_SHAPE } from '../Bicycle/bicycleShape';
import type { SandalState } from '../Sandals/Sandal';
import type { SeenSandal } from '../Sandals/SandalView';

/** A bicycle that a friend has, their own or a borrowed one, as their window tells of it. */
export class ReportedBicycle implements BicycleMotion {
  readonly position = new Vector3();
  readonly previousPosition = this.position;
  /** It is not the player's to get onto, so there is no golden ring under it. */
  readonly loaded = true;
  ridden = false;
  lean = 0;
  pitch = 0;
  steering = 0;
  crank = 0;
  fallen = 0;
  #facing = 0;
  #wheel = 0;

  /** Their own. */
  read(motion: Readonly<Motion>): void {
    this.position.set(motion.bicycleX, motion.bicycleY, motion.bicycleZ);
    this.#facing = motion.bicycleFacing;
    const lone = motion.loan === LOAN_NONE || motion.loanState === LOAN_ASKED;
    this.#ride(motion, motion.bicycle === BICYCLE_RIDDEN, lone && !isRiding(motion));
  }

  /** The one they have borrowed. */
  readLoan(motion: Readonly<Motion>): void {
    this.position.set(motion.loanX, motion.loanY, motion.loanZ);
    this.#facing = motion.loanFacing;
    this.#ride(motion, motion.loanState === LOAN_RIDDEN, !isRiding(motion));
  }

  /**
   * How it is ridden, or has come to lie, is told once: of the one that they sit on, or else of the
   * one that they have borrowed. The other one stands upright, and nothing of it turns.
   */
  #ride(motion: Readonly<Motion>, ridden: boolean, tilted: boolean): void {
    this.ridden = ridden;
    this.pitch = ridden || tilted ? motion.pitch : 0;
    this.fallen = ridden || tilted ? motion.fallen : 0;
    if (!ridden) return;
    this.#wheel = motion.wheel;
    this.lean = motion.roll;
    this.steering = motion.steering;
    this.crank = motion.crank;
  }

  /** It stands somewhere that this window knows better: on a boat that is drawn here. */
  standAt(position: Readonly<Vector3>, facing: number): void {
    this.position.copy(position);
    this.#facing = facing;
  }

  facingAt(): number {
    return this.#facing;
  }

  rolledAt(): number {
    return this.#wheel * BICYCLE_SHAPE.wheelRadius;
  }
}

/** One of a friend's sandals, as their window tells of it. */
export class ReportedSandal implements SeenSandal {
  readonly position = new Vector3();
  readonly previousPosition = this.position;
  state: SandalState = 'worn';
  yaw = 0;
  spin = 0;

  get previousSpin(): number {
    return this.spin;
  }

  read(row: Readonly<SandalRow>): void {
    this.state = SANDAL_STATES[row.state] ?? 'worn';
    this.position.set(row.x, row.y, row.z);
    this.yaw = row.yaw;
    this.spin = row.spin;
  }
}

/** The angle of a wheel that has rolled so far, in meters, within one turn. */
export function wheelAngle(rolled: number): number {
  return wrapAngle(rolled / BICYCLE_SHAPE.wheelRadius);
}
