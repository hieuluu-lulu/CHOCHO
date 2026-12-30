import { Vector3 } from 'three';
import { HEIST_RULES } from '../../shared/sandalHeist';
import { DOG_PROFILES, YARD_DOGS, type YardDogId } from '../../src/data/dogs';
import { HEIST_CONFIG as CONFIG } from '../../src/data/heist';
import type { Spot } from '../../src/game/navigation/Spot';
import type { Fellow } from '../../src/game/pastimes/group/Fellow';
import type { HeistRoom } from '../../src/game/pastimes/heist/HeistTable';
import { isWithin } from '../../src/game/pastimes/heist/PostKeeper';
import { SandalHeist, type Pack } from '../../src/game/pastimes/heist/SandalHeist';
import type { PastimeEvent, Performer } from '../../src/game/pastimes/Pastime';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import type { BoxSolid } from '../../src/game/physics/Solid';
import type { PackMind, PackScene } from '../../src/game/systems/PackWatch';
import { HEIST_PLACE as place } from '../../src/game/world/countryside/dogYardLayout';
import { createRandom } from '../../src/utils/createRandom';

export const STEP = 1 / 30;
const WALK = 3.2;

/** How dogs hear in a test, per second: somebody on tiptoe, who stands there, or who runs. */
const HEARS = { creeping: 0.16, still: 0.05, running: 1.5, forget: 0.25, child: 0.7 } as const;
/** The big one sleeps for so long out of so many seconds. */
const NAP = { of: 26, asleep: 15 } as const;
/** They run after somebody for so long, and have them after that if they are still in the yard. */
const HUNT = { time: 6, bites: 2.6 } as const;

/**
 * The three dogs of ông Cửu as a game has to know them, without any legs: they beg while they want
 * the fish, hear whoever is in the yard, and are after them then. A round can be won and lost.
 */
export class FakePack implements Pack {
  doubt = 0;
  child = 0;
  hunt = 0;
  rustles = 0;
  readonly whistles: Spot[] = [];
  readonly bolts: Spot[] = [];
  readonly treats: Spot[] = [];
  scene: PackScene | null = null;
  /** What the test says that a dog is up to, whatever it would do by itself. */
  readonly told = new Map<YardDogId, PackMind>();
  onAlarm: (whom: 'player' | 'thief', dog: string) => void = () => undefined;
  onBite: () => void = () => undefined;
  #turned = 0;
  #caught = 0;

  get hunting(): boolean {
    return this.hunt > 0;
  }

  readonly holds = false;

  mindOf(dog: YardDogId): PackMind {
    const told = this.told.get(dog);
    if (told) return told;
    if (this.hunt > 0) return 'after-them';
    const { appetite = 0, lurer = null, time = 0 } = this.scene ?? {};
    if (lurer && appetite >= CONFIG.wants[dog]) return 'begs';
    if (dog === 'ven' && time % NAP.of < NAP.asleep) return 'asleep';
    return Math.max(this.doubt, this.child) > 0.3 && this.#turned <= 0 ? 'listens' : 'calm';
  }

  rustle(): void {
    this.rustles += 1;
  }

  whistle(from: Spot): void {
    this.whistles.push({ ...from });
    [this.doubt, this.child, this.#turned] = [0, 0, 3];
  }

  bolt(player: Spot): void {
    this.bolts.push({ ...player });
    [this.hunt, this.#caught] = [HUNT.time, 0];
  }

  treat(at: Spot): void {
    this.treats.push({ ...at });
  }

  step(dt: number, scene: PackScene | null, player: { position: Spot; horizontalSpeed: number }) {
    // The game has the same object for every step.
    this.scene = scene && { ...scene };
    this.#turned = Math.max(this.#turned - dt, 0);
    if (!scene?.plays) {
      [this.doubt, this.child, this.hunt] = [0, 0, 0];
      return;
    }
    const inside = isWithin(place.yard, player.position);
    if (this.hunt > 0) {
      this.hunt = Math.max(this.hunt - dt, 0);
      this.#caught = inside ? this.#caught + dt : 0;
      if (this.#caught > HUNT.bites) {
        this.hunt = 0;
        this.onBite();
      }
      return;
    }
    const awake = YARD_DOGS.filter((dog) => !['begs', 'asleep'].includes(this.mindOf(dog))).length;
    const speed = player.horizontalSpeed;
    const pace =
      speed > 2.5 ? HEARS.running : speed > 0.2 ? HEARS.creeping * awake : HEARS.still * awake;
    this.doubt = this.#hear(dt, this.doubt, inside ? pace : 0);
    const children = scene.thieves.length > 0 ? HEARS.creeping * HEARS.child * awake : 0;
    this.child = this.#hear(dt, this.child, children);
    for (const whom of ['player', 'thief'] as const) {
      if ((whom === 'player' ? this.doubt : this.child) < 1) continue;
      [this.doubt, this.child, this.hunt, this.#caught] = [0, 0, HUNT.time, 0];
      this.onAlarm(whom, DOG_PROFILES.coc.displayName);
      return;
    }
  }

  #hear(dt: number, doubt: number, rate: number): number {
    const change = rate > 0 && this.#turned <= 0 ? rate : -HEARS.forget;
    return Math.min(Math.max(doubt + change * dt, 0), 1);
  }
}

/** Somebody who walks, tiptoes and runs through the yard as the game lets them. */
export class Thief implements Performer {
  readonly position = new Vector3(place.meeting.x, 0, place.meeting.z);
  facing = 0;
  horizontalSpeed = 0;

  face(facing: number): void {
    this.facing = facing;
  }

  carry(): void {
    throw new Error('Nobody is carried in this game');
  }

  placeAt(position: Vector3, facing: number): void {
    this.position.copy(position);
    this.facing = facing;
  }
}

/** The dogs of a field: these, or others that a test has a better use for. */
export interface FieldPack extends Pack {
  onAlarm: FakePack['onAlarm'];
  onBite: FakePack['onBite'];
  /** Whether one of them has the player by the shorts. */
  readonly holds: boolean;
}

export interface FieldOptions<Dogs extends FieldPack = FakePack> {
  readonly pack?: Dogs;
  readonly seed?: number;
  readonly room?: HeistRoom | null;
  readonly seat?: () => number | null;
  readonly name?: string;
  readonly fellows?: () => readonly Fellow[];
  readonly world?: CollisionWorld;
}

/** Flat ground, and round the yard the hedge with its gate and its hole. */
export function createHedge(): CollisionWorld {
  const { yard, hole, lure } = place;
  const { minX, maxX, minZ, maxZ } = yard;
  const wall = (x1: number, z1: number, x2: number, z2: number): BoxSolid => ({
    ...{ kind: 'box', x: (x1 + x2) / 2, z: (z1 + z2) / 2, yaw: 0, minY: 0, maxY: 1.3 },
    halfX: Math.max((x2 - x1) / 2, 0.2),
    halfZ: Math.max((z2 - z1) / 2, 0.2),
  });
  const { x } = hole.inside;
  return new CollisionWorld(
    [
      wall(minX, minZ, minX, maxZ),
      wall(minX, maxZ, maxX, maxZ),
      wall(maxX, minZ, maxX, lure.z - 1.4),
      wall(maxX, lure.z + 1.4, maxX, maxZ),
      wall(minX, minZ, x - 0.75, minZ),
      wall(x + 0.75, minZ, maxX, minZ),
    ],
    place.ground,
  );
}

/** A window with nothing but the game in it: a player, the fake dogs, and flat ground. */
export function heistField<Dogs extends FieldPack = FakePack>({
  seed = 1,
  name = 'Tí',
  ...options
}: FieldOptions<Dogs> = {}) {
  const pack = (options.pack ?? new FakePack()) as Dogs;
  const player = new Thief();
  const heard: PastimeEvent[] = [];
  const sky = { open: true, seen: true, storm: false };
  const { world = createHedge(), room = null } = options;
  const heist = new SandalHeist({
    ...{ place, world, room, pack },
    random: createRandom(seed),
    seat: options.seat ?? (() => null),
    name: () => name,
    fellows: options.fellows ?? (() => []),
    open: () => sky.open,
    hush: {
      ...{ asleep: false, blind: false, clap: 0, sees: () => sky.seen },
      get storm() {
        return sky.storm;
      },
    },
    ways: null,
    emit: (event) => heard.push(event),
  });
  pack.onAlarm = (whom, dog) => {
    heist.raise(whom, dog);
  };
  pack.onBite = () => {
    heist.suffer();
  };
  /** Where they go next in this step, and whether at a run. */
  let [way, sprint]: [Spot[], boolean] = [[], false];
  /** How much of their pace they get out of their legs. */
  let legs = 1;
  const step = (): void => {
    const [to] = way;
    const { position } = player;
    player.horizontalSpeed = 0;
    if (to && !pack.holds) {
      const left = Math.hypot(to.x - position.x, to.z - position.z);
      const pace = (sprint ? (heist.haste ?? CONFIG.run) : (heist.stroll ?? WALK)) * legs;
      const share = Math.min((pace * STEP) / Math.max(left, 1e-6), 1);
      position.x += (to.x - position.x) * share;
      position.z += (to.z - position.z) * share;
      player.horizontalSpeed = pace;
      if (left <= pace * STEP) way.shift();
    }
    heist.update(STEP, player);
    pack.step(STEP, heist.scene, player);
  };
  const run = (seconds: number): void => {
    for (let time = 0; time < seconds; time += STEP) step();
  };
  const until = (what: string, so: () => boolean, limit = 30): void => {
    for (let time = 0; !so(); time += STEP) {
      if (time > limit) throw new Error(`Never happened: ${what} (${heist.line})`);
      step();
    }
  };
  const go = (to: readonly Spot[], runs = false): void => {
    [way, sprint] = [[...to], runs];
  };
  const begin = (): void => {
    step();
    heist.interact(player);
    until('everybody goes to their post', () => heist.state?.phase === 'ready', 2);
  };
  return {
    ...{ heist, pack, player, heard, sky, step, run, until, go, begin },
    press: () => {
      heist.interact(player);
    },
    get legs() {
      return legs;
    },
    set legs(share: number) {
      legs = share;
    },
    get arrived() {
      return way.length === 0;
    },
    get phase() {
      return heist.state?.phase ?? null;
    },
    get basket() {
      return heist.state?.basket.length ?? 0;
    },
  };
}

export type Field = ReturnType<typeof heistField<FieldPack>>;

const { hole, basket, lure, lookout } = place;
const HEAP = place.heap[5] ?? hole.inside;
/** Round the corner of the hedge, from the basket to the hole; into the yard, and out again. */
const CORNER: Spot = { x: basket.x - 2, z: hole.outside.z };
const ROUND: readonly Spot[] = [CORNER, hole.outside];
const IN: readonly Spot[] = [hole.inside, HEAP];
const OUT: readonly Spot[] = [hole.inside, hole.outside];
const BACK: readonly Spot[] = [CORNER, basket];

/** At the gate: keeps the dogs' appetite where all three of them beg. */
export function lureWell(field: Field): void {
  const { heist, player, pack } = field;
  if (heist.post !== 'lures') {
    if (field.arrived) field.go([lure], true);
    return;
  }
  if (pack.hunting) return;
  if (heist.appetite < CONFIG.wants.ven + 0.06) heist.interact(player);
}

/** On the bricks: whistles as soon as a dog listens. */
export function watchWell(field: Field): void {
  const { heist, player } = field;
  if (heist.post !== 'watches') {
    if (field.arrived) field.go([lookout], true);
    return;
  }
  if (heist.board?.heist?.minds.some(({ mind }) => mind === 'listens')) heist.interact(player);
}

/**
 * Goes for the sandals as somebody does who minds what they are told: waits at the hole until the
 * children have the dogs at the gate, stands still when one listens, and runs when one comes.
 */
export function sneakWell(field: Field): void {
  const { heist, player, pack } = field;
  if (field.phase !== 'heist') return;
  const { x, z } = player.position;
  const inside = isWithin(place.yard, player.position);
  const near = (to: Spot, reach: number): boolean => Math.hypot(to.x - x, to.z - z) < reach;
  if (pack.hunting) {
    if (inside) field.go(OUT, true);
    return;
  }
  if (heist.load >= HEIST_RULES.arms || (heist.load > 0 && !inside)) {
    if (field.arrived || near(HEAP, 1)) field.go(inside ? OUT : BACK, !inside);
    return;
  }
  const heard = inside && (heist.gauge ?? 0) > CONFIG.noticed.listens;
  if (heard && heist.load > 0) {
    if (field.arrived || near(HEAP, 1)) field.go(OUT);
  } else if (heard) field.go([]);
  else if (heist.action === 'takeSandals') heist.interact(player);
  else if (inside && field.arrived && !near(HEAP, 0.8)) field.go([HEAP]);
  else if (!inside && !near(hole.outside, 0.5) && field.arrived) field.go(ROUND, true);
  else if (
    !inside &&
    near(hole.outside, 0.5) &&
    heist.appetite > CONFIG.wants.khoang &&
    ['asleep', 'begs'].includes(pack.mindOf('ven'))
  )
    field.go(IN);
}

/**
 * How often somebody who pays attention looks what to do next, in seconds; now and then later. Nor
 * do they go straight as an arrow.
 */
const HEED = { legs: 0.85, least: 0.4, spread: 1, late: { chance: 0.15, spread: 2.5 } } as const;

/** The same as somebody plays it who has to look, think, and find the button first. */
export function humanly(each: (field: Field) => void, seed: number): (field: Field) => void {
  const random = createRandom(seed);
  let wait = 0;
  return (field) => {
    field.legs = HEED.legs;
    wait -= STEP;
    if (wait > 0) return;
    wait = HEED.least + random() * HEED.spread;
    if (random() < HEED.late.chance) wait += random() * HEED.late.spread;
    each(field);
  };
}

/** Plays one round to its end. Returns how it went. */
export function playRound(field: Field, each: (field: Field) => void): string {
  field.begin();
  field.until(
    'the end of the round',
    () => {
      if (field.phase === 'heist' || field.phase === 'ready') each(field);
      return field.phase === 'gather';
    },
    HEIST_RULES.ready + HEIST_RULES.heist + 2,
  );
  return field.heist.state?.ending ?? '';
}
