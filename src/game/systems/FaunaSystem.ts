import {
  ANIMAL_CONFIG,
  type AnimalKind,
  type AnimalPlacement,
  type HerdPlacement,
} from '../../data/animals';
import { BIRDS_HOME, BIRDS_LINGER, isWithin, type VillageHour } from '../../data/evening';
import { createRandom } from '../../utils/createRandom';
import type { AnimalBody, Dusk, OnCall, Visitor } from '../entities/Fauna/AnimalBody';
import { Buffalo } from '../entities/Fauna/Buffalo';
import { Cat } from '../entities/Fauna/Cat';
import { DuckLine } from '../entities/Fauna/DuckLine';
import { EgretFlock } from '../entities/Fauna/EgretFlock';
import { Roost } from '../entities/Fauna/Roost';
import { Skein } from '../entities/Fauna/Skein';
import { Hen } from '../entities/Fauna/Hen';
import { RoamMap } from '../entities/Fauna/RoamMap';
import type { CollisionWorld } from '../physics/CollisionWorld';
import { CockCrow } from './CockCrow';
import type { Bystander } from './SandalSystem';

/** Fixes everything the animals do at random, and when each flock goes home. */
const FAUNA_SEED = 12;
const DUSK_SEED = 58;
/** Cattle and cats have a chance of their own. */
const YARD_SEED = 73;
/** A buffalo can be walked round: this much room is left between it and anything solid. */
const BUFFALO_ROOM = 1.5;
const COATS = 4;

/** An animal with whoever moves it, and how far off it may be and still be worth moving. */
interface Mover {
  readonly bodies: readonly AnimalBody[];
  /** Moves however far off the player is: it comes round to them again. */
  readonly roving?: boolean;
  /** Whether it is gone at night: to its coop, or to trees somewhere else. */
  readonly leaves?: boolean;
  /** Whether it does not mind the rain. */
  readonly dry?: boolean;
  update(dt: number, visitor: Visitor, dusk?: Dusk): void;
}

/** One of them, and how long it takes its time in the evening before it goes. */
interface Leaver {
  readonly mover: Mover;
  readonly lingers: number;
  /** Whether it is on its way home, or there. */
  home: boolean;
}

/**
 * The animals of an area: buffaloes, cattle, hens, ducks, egrets and cats that go about their day
 * and make way for the player. They run in fixed steps with chance from a seed, like the dogs, but
 * nothing hangs on them: no score, no mission, and nobody can hurt one. In the evening the birds go
 * home, the egrets on their wings and before everybody's eyes, the others once nobody looks.
 */
export class FaunaSystem {
  /** The buffaloes themselves, for whoever climbs onto one. */
  readonly buffaloes: readonly Buffalo[];
  /** They and the cattle, for whoever waves a red cloth at one. */
  readonly grazers: readonly Buffalo[];
  /** The cats and the hens, for whoever is good to them. */
  readonly cats: readonly Cat[];
  readonly hens: readonly Hen[];
  /** Every animal there is, for whatever must pass beside them. */
  readonly bystanders: readonly Bystander[];
  readonly #movers: readonly Leaver[];
  readonly #bodies: Readonly<Record<AnimalKind, readonly AnimalBody[]>>;
  readonly #cocks: readonly Hen[];
  readonly #morning: CockCrow;
  readonly #onCall: OnCall;

  /** What the animals are told of the evening; the same object for all of them. */
  readonly #dusk: { home: boolean; sees: Dusk['sees'] } = { home: false, sees: () => false };

  constructor(world: CollisionWorld, placements: readonly AnimalPlacement[], onCall: OnCall) {
    const call: OnCall = (what, body) => {
      if (!body.away) onCall(what, body);
    };
    this.#onCall = onCall;
    const cocks: Hen[] = [];
    const random = createRandom(FAUNA_SEED);
    const movers: Mover[] = [];
    const buffaloes: Buffalo[] = [];
    const cattle: Buffalo[] = [];
    const [cats, hens]: [Cat[], Hen[]] = [[], []];
    const bodies: Record<AnimalKind, AnimalBody[]> = {
      buffalo: [],
      chicken: [],
      duck: [],
      egret: [],
      cow: [],
      cat: [],
    };
    const drive = ({ kind, range, members }: HerdPlacement, chance: () => number): Buffalo[] => {
      const size = { count: 14, radius: BUFFALO_ROOM, height: 1.4 };
      const map = new RoamMap(world, range, size, chance);
      const taken: number[] = [];
      const herd = members.map(({ x, z, scale }, index) => {
        const at = map.nearest(x, z, taken);
        taken.push(at);
        const coat = kind === 'cow' ? index : 0;
        return new Buffalo(at, scale, world, map, chance, call, kind, coat);
      });
      for (const grazer of herd) {
        world.addMover(grazer.solid, range);
        bodies[kind].push(grazer.body);
        movers.push({
          bodies: [grazer.body],
          update: (dt, visitor) => {
            grazer.update(dt, visitor, herd);
          },
        });
      }
      return herd;
    };
    // Herds first: their maps are made before anything that moves is solid, and egrets ride them.
    for (const placement of placements)
      if (placement.kind === 'buffalo') buffaloes.push(...drive(placement, random));
    const luck = createRandom(YARD_SEED);
    for (const placement of placements)
      if (placement.kind === 'cow') cattle.push(...drive(placement, luck));
    const trees = placements.flatMap((each) =>
      each.kind === 'roost' ? each.perches.map(([x, y, z]) => ({ x, y, z })) : [],
    );
    for (const placement of placements) {
      if (placement.kind === 'chicken') {
        for (let index = 0; index < placement.count; index += 1) {
          const rooster = placement.rooster === true && index === 0;
          const coat = rooster ? COATS : Math.floor(random() * COATS);
          const hen = new Hen(placement.range, world, random, call, rooster, coat);
          if (rooster) cocks.push(hen);
          hens.push(hen);
          bodies.chicken.push(hen.body);
          movers.push({
            bodies: [hen.body],
            leaves: true,
            update: (dt, visitor) => {
              hen.update(dt, visitor);
            },
          });
        }
      } else if (placement.kind === 'duck') {
        const line = new DuckLine(placement, world, random, call);
        bodies.duck.push(...line.bodies);
        movers.push({ ...leaving(line), dry: true });
      } else if (placement.kind === 'egret') {
        const mount =
          placement.riding === undefined ? null : (bodies.buffalo[placement.riding] ?? null);
        const flock = new EgretFlock(placement, mount, world, random, call, trees);
        bodies.egret.push(...flock.bodies);
        movers.push(leaving(flock));
      } else if (placement.kind === 'roost') {
        const roost = new Roost(placement, world, random, call);
        bodies.egret.push(...roost.bodies);
        movers.push(roost);
      } else if (placement.kind === 'skein') {
        const skein = new Skein(placement, random);
        bodies.egret.push(...skein.bodies);
        movers.push(leaving(skein, true));
      } else if (placement.kind === 'cat') {
        const cat = new Cat(placement, world, luck, call);
        cats.push(cat);
        bodies.cat.push(cat.body);
        movers.push({
          bodies: [cat.body],
          update: (dt, visitor) => {
            cat.update(dt, visitor);
          },
        });
      }
    }
    this.buffaloes = buffaloes;
    this.grazers = [...buffaloes, ...cattle];
    this.cats = cats;
    this.hens = hens;
    const kinds: readonly AnimalKind[] = ['buffalo', 'chicken', 'duck', 'egret', 'cow', 'cat'];
    this.bystanders = kinds.flatMap((kind) =>
      bodies[kind].map((body) => {
        const { radius, height } = ANIMAL_CONFIG.size[kind];
        return { body, radius: radius * body.scale, height: height * body.scale };
      }),
    );
    const patience = createRandom(DUSK_SEED);
    this.#movers = movers.map((mover) => {
      return { mover, lingers: patience() * BIRDS_LINGER, home: false };
    });
    this.#bodies = bodies;
    this.#cocks = cocks;
    this.#morning = new CockCrow(cocks.map(({ body }) => body));
  }

  /** From the coop, unseen, or out in the yard with his neck stretched. */
  readonly #crow = (index: number): void => {
    const cock = this.#cocks[index];
    if (cock?.body.away === true) this.#onCall('crow', cock.body);
    else cock?.crow();
  };

  /** All animals of a kind, for the view and for whoever wants to know. */
  of(kind: AnimalKind): readonly AnimalBody[] {
    return this.#bodies[kind];
  }

  /**
   * One step, after the player has moved. `hour` is null where the day stands still; `sees` says
   * whether the player would notice if an animal came or went somewhere. In a `storm` the hens and
   * the egrets go home as well; ducks are fond of it.
   */
  update(
    dt: number,
    visitor: Visitor,
    hour: VillageHour | null = null,
    sees: Dusk['sees'] = () => false,
    storm = false,
  ): void {
    const [from, to] = BIRDS_HOME;
    const dusk = this.#dusk;
    dusk.sees = sees;
    if (hour) this.#morning.step(hour.time, visitor, this.#crow);
    for (const each of this.#movers) {
      const { mover, lingers } = each;
      const { bodies } = mover;
      const first = bodies[0];
      if (!first) continue;
      for (const body of bodies) body.remember();
      const late = isWithin([from + lingers, to], hour) || (storm && mover.dry !== true);
      // Whoever is being watched on the way home gets there first: nobody jumps back from it.
      const watched = each.home && bodies.some(({ away, x, z }) => !away && sees(x, z));
      if (each.home && !late && !watched && mover.leaves === true)
        for (const body of bodies) body.away = true;
      each.home = late || (watched && mover.leaves === true);
      dusk.home = each.home;
      const gone = mover.leaves === true && bodies.every(({ away }) => away);
      if (gone && dusk.home) continue;
      const far = first.distanceTo(visitor.x, visitor.z) > ANIMAL_CONFIG.reach;
      if (gone || !far || mover.roving === true) mover.update(dt, visitor, dusk);
      if (mover.leaves !== true) continue;
      // They come back all together, and go one by one.
      if (dusk.home) {
        for (const body of bodies) body.away ||= !sees(body.x, body.z);
      } else if (gone && !bodies.some(({ x, z }) => sees(x, z))) {
        for (const body of bodies) {
          body.away = false;
          body.remember();
        }
      }
    }
  }

  /** For the debug panel. */
  describe(info: Record<string, number | string | boolean>): void {
    info['fauna.buffaloes'] = this.#bodies.buffalo.length;
    info['fauna.hens'] = this.#bodies.chicken.length;
    info['fauna.ducks'] = this.#bodies.duck.length;
    info['fauna.egrets'] = this.#bodies.egret.length;
    info['fauna.cows'] = this.#bodies.cow.length;
    info['fauna.cats'] = this.#bodies.cat.length;
    info['fauna.home'] = Object.values(this.#bodies)
      .flat()
      .filter(({ away }) => away).length;
  }
}

/** Somebody who is gone at night. */
function leaving(mover: Omit<Mover, 'roving' | 'leaves'>, roving = false): Mover {
  return {
    bodies: mover.bodies,
    roving,
    leaves: true,
    update: (dt, visitor, dusk) => {
      mover.update(dt, visitor, dusk);
    },
  };
}
