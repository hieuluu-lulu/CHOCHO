import { Vector3 } from 'three';
import type { Landing } from '../../src/data/river';
import { BoatLift, type RiverBerth } from '../../src/game/pastimes/BoatLift';
import type { Cargo } from '../../src/game/pastimes/Cargo';
import { Ferry } from '../../src/game/pastimes/Ferry';
import type { PastimeEvent, Performer } from '../../src/game/pastimes/Pastime';
import { RiverTraffic } from '../../src/game/river/RiverTraffic';
import { RIVER_BERTHS, RIVER_PLACEMENT } from '../../src/game/world/countryside/riverBerths';
import { NEIGHBORHOOD_PASTIMES } from '../../src/game/world/neighborhood/neighborhoodPastimes';

export const DT = 1 / 60;

/** Somebody who stands where they are put. */
export class Traveller implements Performer {
  readonly position = new Vector3();
  facing = 0;
  readonly horizontalSpeed = 0;

  face(facing: number): void {
    this.facing = facing;
  }

  carry(position: Vector3, _: Vector3, facing: number): void {
    this.placeAt(position, facing);
  }

  placeAt(position: Vector3, facing: number): void {
    this.position.copy(position);
    this.facing = facing;
  }
}

/** A bicycle that is somewhere, and somebody who may be sitting on it. */
export class Wheels implements Cargo {
  riding = false;
  readonly bicycle = { position: new Vector3() };
  readonly heard: string[] = [];

  load(): void {
    this.riding = false;
    this.heard.push('load');
  }

  carry(position: Vector3): void {
    this.bicycle.position.copy(position);
  }

  unload({ x, z }: { x: number; z: number }): void {
    this.bicycle.position.set(x, 0, z);
    this.heard.push('unload');
  }

  lend({ x, z }: { x: number; z: number }): void {
    this.bicycle.position.set(x, 0, z);
    this.riding = true;
    this.heard.push('lend');
  }
}

export function berthOf(landing: Landing): RiverBerth {
  const berth = RIVER_BERTHS.find(({ id }) => id === landing);
  if (!berth) throw new Error(`No berth at ${landing}`);
  return berth;
}

/** The ferry of ông Lái, going back and forth by itself. */
export function launchFerry(): Ferry {
  const { ferry: placement } = NEIGHBORHOOD_PASTIMES;
  if (!placement) throw new Error('No ferry');
  return new Ferry(placement, new Wheels(), { emit: () => undefined, isTight: () => true });
}

/** The river with its boats and, if asked for, the ferry; and somebody who may get into one. */
export function playRiver({ withFerry = false } = {}) {
  const nobody = new Traveller();
  const ferry = withFerry ? launchFerry() : null;
  const traffic = new RiverTraffic(RIVER_PLACEMENT, 7, ferry);
  const heard: PastimeEvent[] = [];
  const cargo = new Wheels();
  const lift = new BoatLift(traffic, RIVER_BERTHS, cargo, (event) => heard.push(event));
  const player = new Traveller();
  const step = (): void => {
    if (lift.called) traffic.call(lift.called, player.position);
    ferry?.update(DT, nobody);
    traffic.update(DT);
    if (ferry) ferry.held = traffic.blocksFerry;
    lift.update(DT, player);
  };
  const run = (seconds: number, each?: () => void): void => {
    for (let time = 0; time < seconds; time += DT) {
      each?.();
      step();
    }
  };
  const until = (what: string, done: () => boolean, seconds: number, each?: () => void): number => {
    for (let time = 0; time < seconds; time += DT) {
      if (done()) return time;
      each?.();
      step();
    }
    throw new Error(`${what}: not within ${String(seconds)} seconds`);
  };
  const standAt = (landing: Landing): void => {
    player.position.copy(berthOf(landing).ashore);
    lift.distanceFrom(player.position);
  };
  return { ferry, traffic, lift, player, cargo, heard, step, run, until, standAt };
}
