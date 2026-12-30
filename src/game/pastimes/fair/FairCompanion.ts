import { FAIR_FOLK } from '../../../data/fairFolk';
import { moveTowardsAngle } from '../../../utils/moveTowardsAngle';
import type { HouseDoor } from '../../navigation/HomeRoads';
import type { CollisionWorld } from '../../physics/CollisionWorld';
import type { Kid } from '../football/Kid';
import type { FairWalker } from './FairErrand';

const CHILD = FAIR_FOLK.child;
const TURN_RATE = 7;
/** How much room a child needs beside whoever it goes with, from this high up. */
const ROOM = { radius: 0.16, from: 0.4, to: 1.1 } as const;

interface FairCompanionSources {
  readonly world: CollisionWorld;
  readonly doorOf: () => HouseDoor | null;
  readonly isGone: () => boolean;
}

/**
 * A child that has come along with somebody: it walks beside them, by the hand, drops behind where
 * there is no room for two, and stands before them at the fair to see something.
 */
export class FairCompanion {
  readonly #body: Kid;
  readonly #leader: FairWalker;
  readonly #sources: FairCompanionSources;
  /** Where it is, seen from whoever it goes with. */
  #x = 0;
  #z = 0;
  #gone = true;
  #narrow = false;
  #untilLook = 0;
  /** Whether it is close enough beside them to be held by the hand. */
  beside = false;

  constructor(body: Kid, leader: FairWalker, sources: FairCompanionSources) {
    this.#body = body;
    this.#leader = leader;
    this.#sources = sources;
  }

  /** One step, after that of whoever it goes with. */
  step(dt: number): void {
    const body = this.#body;
    const { body: leader, mood } = this.#leader;
    const gone = this.#sources.isGone();
    body.remember();
    if (gone) {
      this.#gone = true;
      this.beside = false;
      return;
    }
    const walks = mood === 'running';
    const stands = mood === 'idle' || mood === 'gives' || mood === 'minds';
    if (walks) this.#look(dt);
    const { before, aside, beside, behind, pace } = CHILD;
    // Ahead and to the right of them.
    const [ahead, right] = stands ? [before, aside] : this.#narrow ? [-behind, 0] : [0, beside];
    const [sin, cos] = [Math.sin(leader.facing), Math.cos(leader.facing)];
    const [x, z] = [-sin * ahead + cos * right, -cos * ahead - sin * right];
    const jumped = leader.awayFrom(leader.previousX, leader.previousZ) > 1;
    if (this.#gone || jumped) {
      [this.#x, this.#z, this.#gone] = [x, z, false];
      [body.x, body.z, body.facing] = [leader.x + x, leader.z + z, leader.facing];
      body.remember();
      return;
    }
    // Out of a bicycle's way it goes by itself.
    if (body.aside.active) return;
    [this.#x, this.#z] = [body.x - leader.previousX, body.z - leader.previousZ];
    const [dx, dz] = [x - this.#x, z - this.#z];
    const away = Math.hypot(dx, dz);
    const step = Math.min(pace * dt, away * Math.min(dt * 5, 1));
    if (away > 1e-4) {
      this.#x += (dx / away) * step;
      this.#z += (dz / away) * step;
    }
    [body.x, body.z] = [leader.x + this.#x, leader.z + this.#z];
    this.beside = !stands && !this.#narrow && away < 0.16;
    // It looks where it goes, and from there where they look.
    const runs = step / dt > 0.5;
    const yaw = runs ? Math.atan2(body.previousX - body.x, body.previousZ - body.z) : leader.facing;
    body.facing = moveTowardsAngle(body.facing, yaw, TURN_RATE * dt);
  }

  /** Now and then whether there is room for two abreast. */
  #look(dt: number): void {
    this.#untilLook -= dt;
    if (this.#untilLook > 0) return;
    this.#untilLook = CHILD.looks;
    const { body } = this.#leader;
    const { world, doorOf } = this.#sources;
    const door = doorOf();
    const isNear = (spot: { x: number; z: number } | null): boolean =>
      spot !== null && body.awayFrom(spot.x, spot.z) < CHILD.door;
    if (isNear(door)) {
      this.#narrow = true;
      return;
    }
    const [sin, cos] = [Math.sin(body.facing), Math.cos(body.facing)];
    // A little ahead of where it would be, so that it has dropped back by then.
    const { beside } = CHILD;
    this.#narrow = [0, 0.8].some((ahead) => {
      const [x, z] = [body.x + cos * beside - sin * ahead, body.z - sin * beside - cos * ahead];
      const floor = world.terrainHeight(x, z);
      const level = Math.abs(floor - world.terrainHeight(body.x, body.z)) < 0.25;
      return !level || !world.isCircleFree(x, z, ROOM.radius, floor + ROOM.from, floor + ROOM.to);
    });
  }
}
