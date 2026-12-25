import { Vector3 } from 'three';
import { restingArms, type Arms } from '../../src/game/entities/Figure/dealPoses';
import type { Spot } from '../../src/game/navigation/Spot';
import { Exchange, type Dealer, type Saddle } from '../../src/game/pastimes/Exchange';
import type { Pastime, PastimeEvent, Performer } from '../../src/game/pastimes/Pastime';

export const DT = 1 / 60;
export const STILL = { moveX: 0, moveY: 0, cameraYaw: 0 };

/** Somebody who does errands: stands where they are put. */
export class Child implements Performer {
  readonly position = new Vector3();
  facing = 0;
  horizontalSpeed = 0;

  face(facing: number): void {
    this.facing = facing;
  }
  carry(position: Vector3, _velocity: Vector3, facing: number): void {
    this.placeAt(position, facing);
  }
  placeAt(position: Vector3, facing: number): void {
    this.position.copy(position);
    this.facing = facing;
  }
  goTo({ x, z }: Spot): void {
    this.position.set(x, 0, z);
  }
}

export interface TradingOptions {
  readonly sells?: boolean;
  readonly saddle?: Saddle | null;
  /** Nobody is there. */
  readonly deserted?: boolean;
  /** Whose spot is empty for now. */
  readonly isOut?: (spot: Spot) => boolean;
}

/** An exchange with somebody at every spot: behind it, seen from the south. */
export function trading({
  sells = true,
  saddle = null,
  deserted = false,
  isOut = () => false,
}: TradingOptions = {}) {
  const events: PastimeEvent[] = [];
  const theirs: Arms = restingArms();
  const dealerAt = ({ x, z }: Spot): Dealer | null =>
    deserted
      ? null
      : {
          post: { x, z: z - 1.6, yaw: Math.PI },
          sells,
          deal: (arms) => Object.assign(theirs, arms),
        };
  const exchange = new Exchange({ dealerAt, isOut, floorAt: () => 0, saddle });
  return { exchange, events, theirs, emit: (event: PastimeEvent) => void events.push(event) };
}

/** Lets a pastime go on until it is over by itself. Returns how long that took, in seconds. */
export function finish(pastime: Pastime, who: Performer, each?: () => void): number {
  for (let step = 0; step < 12 / DT; step += 1) {
    if (!pastime.active) return step * DT;
    pastime.update(DT, who, STILL);
    each?.();
  }
  throw new Error(`${pastime.id} never comes to an end`);
}
