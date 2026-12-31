import { Vector3 } from 'three';
import { STOCK_CONFIG } from '../../../data/livestock';
import type { Spot } from '../../navigation/Spot';
import type { BackyardPlace } from '../HomePlaces';
import { away, type Performer } from '../Pastime';
import { yawAt } from './Deed';
import { lies } from './yardDeeds';

const { far, high, flight, sprawl } = STOCK_CONFIG.chase;
const STILL = new Vector3();
/** Nobody comes closer than this to a wall; and the way there is looked over in steps of so much. */
const CLEAR = 0.3;
const STEP = 0.1;

/**
 * Nhào vô: arms first through the air, at a pig, and flat into the mud if one has not got it. One
 * does not fly over the hedge, nor into the pond, nor through the coop.
 */
export class Lunge {
  /** How far each of the two has got, from 0 to 1. */
  share = 0;
  readonly #from = new Vector3();
  readonly #to = new Vector3();
  readonly #at = new Vector3();
  #yaw = 0;
  #time = 0;

  begin({ position, facing }: Performer, pig: Spot, place: BackyardPlace): void {
    this.#from.copy(position);
    this.#to.copy(position);
    this.#yaw = yawAt(position, pig, facing);
    const [x, z] = [-Math.sin(this.#yaw), -Math.cos(this.#yaw)];
    const most = Math.min(away(position, pig), far);
    for (let on = STEP; on <= most; on += STEP) {
      const next = { x: position.x + x * on, z: position.z + z * on };
      if (!isClear(next, place)) break;
      [this.#to.x, this.#to.z] = [next.x, next.z];
    }
    this.#time = this.share = 0;
  }

  /** One step through the air. Returns whether they have come down. */
  fly(dt: number, player: Performer): boolean {
    this.#run(dt, flight);
    const { share } = this;
    this.#at.lerpVectors(this.#from, this.#to, share);
    this.#at.y += high * 4 * share * (1 - share);
    player.carry(this.#at, STILL, this.#yaw);
    if (share < 1) return false;
    this.#time = this.share = 0;
    return true;
  }

  /** One step in the mud. Returns whether they are up again. */
  lie(dt: number, player: Performer): boolean {
    this.#run(dt, sprawl);
    player.carry(this.#to, STILL, this.#yaw);
    return this.share >= 1;
  }

  #run(dt: number, seconds: number): void {
    this.#time += dt;
    this.share = Math.min(this.#time / seconds, 1);
  }
}

function isClear(spot: Spot, { bounds, solid }: BackyardPlace): boolean {
  return lies(spot, bounds, -CLEAR) && !solid.some((each) => lies(spot, each, CLEAR));
}
