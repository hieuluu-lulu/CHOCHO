import { HEIST_CONFIG } from '../../src/data/heist';
import { DOG_AI_CONFIG, type YardDogId } from '../../src/data/dogs';
import { createRow, type DogRow } from './packRows';
import type { Dog, PlayerPresence } from '../../src/game/entities/Dog/Dog';
import type { DogState } from '../../src/game/entities/Dog/DogState';
import type { Spot } from '../../src/game/navigation/Spot';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import type { BoxSolid } from '../../src/game/physics/Solid';
import {
  DogAISystem,
  type DogKeeping,
  type DogTransitionListener,
} from '../../src/game/systems/DogAISystem';
import { PackWatch, type PackScene } from '../../src/game/systems/PackWatch';
import { spreadWaypoints } from '../../src/game/navigation/spreadWaypoints';
import { NavigationSystem } from '../../src/game/systems/NavigationSystem';
import { HEIST_DOGS } from '../../src/game/world/countryside/countryDogs';
import {
  DOG_YARD,
  DOG_YARD_GATE,
  DOG_YARD_HOLE,
  DOG_YARD_HOUSE,
  HEIST_PLACE,
} from '../../src/game/world/countryside/dogYardLayout';

export const DT = 1 / 60;
const HEDGE = { thick: 0.4, height: 1.35 } as const;

const wall = (x1: number, z1: number, x2: number, z2: number): BoxSolid => ({
  kind: 'box',
  x: (x1 + x2) / 2,
  z: (z1 + z2) / 2,
  halfX: Math.abs(x2 - x1) / 2 + HEDGE.thick,
  halfZ: Math.abs(z2 - z1) / 2 + HEDGE.thick,
  yaw: 0,
  minY: 0,
  maxY: HEDGE.height,
});

/** The yard of ông Cửu on flat ground: its hedge with the gate and the hole, and his house. */
export function createYardWorld(): CollisionWorld {
  const { minX, maxX, minZ, maxZ } = DOG_YARD;
  const [gate, hole] = [DOG_YARD_GATE, DOG_YARD_HOLE];
  const [north, south] = [gate.z - gate.width / 2, gate.z + gate.width / 2];
  const [west, east] = [hole.x - hole.width / 2, hole.x + hole.width / 2];
  const { thick } = HEDGE;
  const house = DOG_YARD_HOUSE;
  return new CollisionWorld(
    [
      wall(minX, minZ, minX, maxZ),
      wall(minX, maxZ, maxX, maxZ),
      wall(maxX, minZ, maxX, north - thick),
      wall(maxX, south + thick, maxX, maxZ),
      wall(minX, minZ, west - thick, minZ),
      wall(east + thick, minZ, maxX, minZ),
      {
        kind: 'box',
        x: (house.minX + house.maxX) / 2,
        z: (house.minZ + house.maxZ) / 2,
        halfX: (house.maxX - house.minX) / 2,
        halfZ: (house.maxZ - house.minZ) / 2,
        yaw: 0,
        minY: 0,
        maxY: 3,
      },
    ],
    { minX: -400, maxX: 400, minZ: -400, maxZ: 400 },
  );
}

const WORLD = createYardWorld();
/** Their ways through the yard, out by the gate and the hole, and round the hedge. */
const PLACEMENTS = HEIST_DOGS.map((placement) => {
  const { id, radius, height } = placement.profile;
  const size = { radius, height, stepHeight: DOG_AI_CONFIG.stepHeight, maxLinkLength: 6 };
  const { ground, hole } = HEIST_PLACE;
  const way = (name: string, { x, z }: Spot) => ({ id: `${id}-${name}`, x, z });
  const waypoints = [
    way('in', { x: DOG_YARD.maxX - 1.4, z: DOG_YARD_GATE.z }),
    way('out', { x: DOG_YARD.maxX + 1.4, z: DOG_YARD_GATE.z }),
    way('hole', hole.inside),
    way('back', hole.outside),
    ...spreadWaypoints(WORLD, { ...size, name: id, bounds: ground, pitch: 3, home: placement }),
  ];
  const area = { minX: -60, maxX: 40, minZ: -110, maxZ: -20 };
  return { ...placement, nav: new NavigationSystem(WORLD, waypoints, { ...size, area }) };
});
const NAV = PLACEMENTS[0]?.nav;

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };

/** A window with the yard in it: its dogs, whoever keeps watch over them, and its player. */
export class YardWindow {
  readonly system: DogAISystem;
  readonly watch: PackWatch;
  readonly log: string[] = [];
  readonly alarms: string[] = [];
  readonly player: { position: { x: number; y: number; z: number } } & Omit<
    Mutable<PlayerPresence>,
    'position'
  > = { position: { x: 60, y: 0, z: 0 }, horizontalSpeed: 0 };
  scene: Mutable<PackScene> | null = {
    ...{ round: 1, time: 0, plays: true, appetite: 0, lurer: null, thieves: [] },
  };
  time = 0;

  constructor(seed = 4, onTransition?: DogTransitionListener) {
    if (!NAV) throw new Error('No way through the yard');
    this.system = new DogAISystem(WORLD, NAV, PLACEMENTS, seed, (dog, from, to, reason) => {
      onTransition?.(dog, from, to, reason);
      this.log.push(`${dog.profile.id} ${from}>${to}`);
      if (to === 'TUG') this.player.held = true;
      if (from === 'TUG') this.player.held = false;
    });
    const [ven, khoang, coc] = this.system.dogs;
    if (!ven || !khoang || !coc) throw new Error('Not all of them are at home');
    this.watch = new PackWatch({
      dogs: { ven, khoang, coc },
      place: HEIST_PLACE,
      onAlarm: (dog, whom) => this.alarms.push(`${dog.profile.id} ${whom}`),
    });
  }

  dog(id: YardDogId): Dog {
    const found = this.system.dogs.find(({ profile }) => profile.id === id);
    if (!found) throw new Error(`No ${id}`);
    return found;
  }

  state(id: YardDogId): DogState {
    return this.dog(id).brain.state;
  }

  /** The player goes towards a spot at a speed; returns whether they are there. */
  walk(to: Spot, speed: number): boolean {
    const { position } = this.player;
    const [dx, dz] = [to.x - position.x, to.z - position.z];
    const left = Math.hypot(dx, dz);
    const stride = Math.min(speed * DT, left);
    if (left > 1e-6) {
      position.x += (dx / left) * stride;
      position.z += (dz / left) * stride;
    }
    this.player.horizontalSpeed = stride / DT;
    return left - stride < 1e-6;
  }

  put({ x, z }: Spot): void {
    Object.assign(this.player.position, { x, z });
    this.player.horizontalSpeed = 0;
  }

  step(keeping: DogKeeping | null = null): void {
    if (this.scene) this.scene.time += DT;
    this.time += DT;
    this.watch.step(DT, this.scene, this.player);
    this.system.update(DT, this.player, keeping);
  }

  run(seconds: number, each: () => void = () => undefined): void {
    for (let i = 0; i < Math.round(seconds / DT); i += 1) {
      each();
      this.step();
    }
  }

  /** Somebody dangles the fish at the gate from now on, so that they want it this much. */
  lure(appetite: number, from: Spot = HEIST_PLACE.lure): void {
    if (this.scene) Object.assign(this.scene, { appetite, lurer: from });
  }
}

/**
 * Two windows that share the dogs, as a room has them do: what one tells the other hears a few
 * steps later, and a dog changes hands only while it is loose.
 */
export function shareYard(delay = 5) {
  const windows = [new YardWindow(4), new YardWindow(9)] as const;
  const keepers = [0, 0, 0];
  const told: DogRow[][] = [[], [], []];
  const wishes: { dog: number; by: number; left: number }[] = [];
  const keeping = (me: number): DogKeeping => ({
    isMine: (dog) => keepers[dog] === me,
    toldOf: (dog) => told[dog]?.[0] ?? null,
    take: (dog) => {
      wishes.push({ dog, by: me, left: delay });
    },
    lure: () => undefined,
    get others() {
      return [windows[1 - me === 0 ? 0 : 1].player.position];
    },
  });
  const kept = [keeping(0), keeping(1)] as const;
  const step = (): void => {
    for (const wish of [...wishes]) {
      wish.left -= 1;
      if (wish.left > 0) continue;
      wishes.splice(wishes.indexOf(wish), 1);
      if ((told[wish.dog]?.at(-1)?.loose ?? 0) === 0) continue;
      keepers[wish.dog] = wish.by;
    }
    windows.forEach((window, me) => {
      window.step(kept[me === 0 ? 0 : 1]);
    });
    keepers.forEach((keeper, dog) => {
      const row = createRow(dog);
      windows[keeper === 0 ? 0 : 1].system.dogs[dog]?.describeTo(row);
      const queue = told[dog];
      queue?.push(row);
      if (queue && queue.length > delay) queue.shift();
    });
  };
  const run = (seconds: number, each: () => void = () => undefined): void => {
    for (let i = 0; i < Math.round(seconds / DT); i += 1) {
      each();
      step();
    }
  };
  return { windows, keepers, step, run };
}

/** The way of somebody who goes in by the hole for one pair, and comes out again with it. */
export const HEAP = HEIST_PLACE.heap[5] ?? HEIST_PLACE.hole.inside;
export const { creep: CREEP } = HEIST_CONFIG;
