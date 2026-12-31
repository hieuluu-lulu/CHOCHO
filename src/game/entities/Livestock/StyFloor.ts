import { MathUtils } from 'three';
import type { Spot } from '../../navigation/Spot';
import type { BackyardPlace } from '../../pastimes/HomePlaces';
import type { Bounds } from '../../physics/CollisionWorld';
import { yawTowards } from '../Fauna/AnimalBody';
import type { BarnGround, MutableSpot } from './BarnGround';
import type { Critter } from './Critter';
import type { StockShape } from './StockBody';

/** Its middle keeps so far from the walls, by how long it is; and from the trough. */
const WALLS = { piglet: 0.24, shoat: 0.4, pig: 0.52 } as const;
/** At the trough its middle is so far behind the middle of that; and two of them are so far apart. */
const REACHES = { piglet: 0.4, shoat: 0.56, pig: 0.66 } as const;
const BESIDE = 0.27;
/** Up on its hind legs it comes so much closer, and has the other two on the wall, or on the rim. */
const LEANS = { piglet: 0.16, shoat: 0.46, pig: 0.54 } as const;
/** Closer to a wall than this nobody gets, however hard the other one pushes. */
const PUSHED = 0.24;
/** Seen from above it is two circles, so far before its middle and behind it, and so wide. */
const ENDS = [1, -1] as const;
const LONG = 0.85;
const STOUT = 0.72;
/** Somebody who lies this close to a place in the straw has it. */
const TAKEN = 0.6;
/** How high the straw and the concrete lie over the yard. */
const FLOOR = 0.05;

/** The inside of a sty, as pigs know it: whoever stands before it looks in over its trough. */
export class StyFloor {
  readonly #sty: BackyardPlace['sty'];
  readonly #ground: BarnGround;
  /** From the yard into the sty, past the trough. */
  readonly inX: number;
  readonly inZ: number;

  constructor(ground: BarnGround) {
    this.#ground = ground;
    this.#sty = ground.place.sty;
    const { stand, trough } = this.#sty;
    const [dx, dz] = [trough.x - stand.x, trough.z - stand.z];
    const isAcross = Math.abs(dx) > Math.abs(dz);
    this.inX = isAcross ? Math.sign(dx) : 0;
    this.inZ = isAcross ? 0 : Math.sign(dz);
  }

  get height(): number {
    const { gap } = this.#sty;
    return this.#ground.heightAt(gap.x, gap.z) + FLOOR;
  }

  /** Looking out over the wall by the trough. */
  get yawOut(): number {
    return yawTowards(-this.inX, -this.inZ);
  }

  /** Along that wall, one of them this way and the other that. */
  yawAcross({ slot }: Critter): number {
    return this.yawOut + (slot % 2 ? -Math.PI / 2 : Math.PI / 2);
  }

  /** It falls over with its legs towards the front, where one can reach them. */
  sideOf({ slot }: Critter): number {
    return slot % 2 ? -1 : 1;
  }

  bedOf({ slot }: Critter): Spot {
    const { beds, gap } = this.#sty;
    return beds[slot % beds.length] ?? gap;
  }

  /** The closest place in the straw in which none of the others lies, or is about to. */
  bedFor(critter: Critter, flock: readonly Critter[], out: number | null): Spot {
    let best = this.bedOf(critter);
    let least = Infinity;
    for (const bed of this.#sty.beds) {
      let far = critter.distanceTo(bed);
      for (const other of flock) {
        if (other === critter || other.slot === out || other.doing !== 'rests') continue;
        const { x, z } = other.body.lie > 0.3 ? other.body : other.goal;
        if (Math.hypot(x - bed.x, z - bed.z) < TAKEN) far += 10;
      }
      if (far < least) [best, least] = [bed, far];
    }
    return best;
  }

  holds({ x, z }: Spot): boolean {
    const { minX, maxX, minZ, maxZ } = this.#sty.floor;
    return x > minX && x < maxX && z > minZ && z < maxZ;
  }

  /** Writes down where one of them stands at the trough, or leans over it; so far back from there. */
  atTrough({ slot, body }: Critter, isAlone: boolean, back: number, spot: MutableSpot): void {
    const { trough } = this.#sty;
    const kind = kindOf(body.shape);
    const reach = REACHES[kind] - LEANS[kind] * body.rear + back;
    const aside = isAlone ? 0 : slot % 2 ? BESIDE : -BESIDE;
    spot.x = trough.x + this.inX * reach + this.inZ * aside;
    spot.z = trough.z + this.inZ * reach + this.inX * aside;
  }

  /** Writes down where one is through the gap, and clear of the walls. */
  behindGap(spot: MutableSpot): void {
    const { gap, floor } = this.#sty;
    spot.x = MathUtils.clamp(gap.x, floor.minX + 0.5, floor.maxX - 0.5);
    spot.z = MathUtils.clamp(gap.z, floor.minZ + 0.5, floor.maxZ - 0.5);
  }

  /** Writes down some spot where one can stand whichever way it looks, and not at the trough. */
  anywhere({ body }: Critter, random: () => number, spot: MutableSpot): void {
    const { trough, floor } = this.#sty;
    const wall = WALLS[kindOf(body.shape)];
    const reach = REACHES[kindOf(body.shape)];
    const { minX, maxX, minZ, maxZ } = floor;
    // Behind the trough there is less room.
    const lowX = this.inX > 0 ? trough.x + reach : minX + wall;
    const highX = this.inX < 0 ? trough.x - reach : maxX - wall;
    const lowZ = this.inZ > 0 ? trough.z + reach : minZ + wall;
    const highZ = this.inZ < 0 ? trough.z - reach : maxZ - wall;
    spot.x = MathUtils.lerp(Math.min(lowX, highX), highX, random());
    spot.z = MathUtils.lerp(Math.min(lowZ, highZ), highZ, random());
  }

  /** Off the others of `flock` but the one in the place `out`, within the walls, and on the floor. */
  keepIn(critter: Critter, flock: readonly Critter[], out: number | null, dt: number): void {
    const { body } = critter;
    if (body.lie < 0.5)
      for (const other of flock) {
        if (other === critter || other.slot === out) continue;
        // They are long: neither end of one comes into either end of the other.
        for (const end of ENDS)
          for (const otherEnd of ENDS) push(critter, end, other, otherEnd, dt);
      }
    const { minX, maxX, minZ, maxZ }: Bounds = this.#sty.floor;
    body.x = MathUtils.clamp(body.x, minX + PUSHED, maxX - PUSHED);
    body.z = MathUtils.clamp(body.z, minZ + PUSHED, maxZ - PUSHED);
    const floor = this.height;
    body.y = Math.abs(body.y - floor) > 0.5 ? floor : MathUtils.damp(body.y, floor, 12, dt);
  }
}

/** One end of a pig keeps off one end of another: this one gives way by half. */
function push(critter: Critter, end: number, other: Critter, otherEnd: number, dt: number): void {
  const { body, gait } = critter;
  const [long, otherLong] = [gait.radius * LONG * end, other.gait.radius * LONG * otherEnd];
  const dx =
    body.x - Math.sin(body.yaw) * long - other.body.x + Math.sin(other.body.yaw) * otherLong;
  const dz =
    body.z - Math.cos(body.yaw) * long - other.body.z + Math.cos(other.body.yaw) * otherLong;
  const away = Math.hypot(dx, dz);
  const least = (gait.radius + other.gait.radius) * STOUT;
  if (away >= least) return;
  const share = ((least - away) * Math.min(dt * 5, 0.5)) / Math.max(away, 0.05);
  body.x += dx * share;
  body.z += (dz || 0.02) * share;
}

const kindOf = (shape: StockShape): keyof typeof WALLS =>
  shape === 'piglet' || shape === 'shoat' ? shape : 'pig';
