import { ANIMAL_CONFIG, type AnimalKind, type AnimalPlacement } from '../../data/animals';
import { createRandom } from '../../utils/createRandom';
import type { AnimalBody, OnCall, Visitor } from '../entities/Fauna/AnimalBody';
import { Buffalo } from '../entities/Fauna/Buffalo';
import { DuckLine } from '../entities/Fauna/DuckLine';
import { EgretFlock } from '../entities/Fauna/EgretFlock';
import { Roost } from '../entities/Fauna/Roost';
import { Skein } from '../entities/Fauna/Skein';
import { Hen } from '../entities/Fauna/Hen';
import { RoamMap } from '../entities/Fauna/RoamMap';
import type { CollisionWorld } from '../physics/CollisionWorld';
import type { Bystander } from './SandalSystem';

/** Fixes everything the animals do at random. */
const FAUNA_SEED = 12;
/** A buffalo can be walked round: this much room is left between it and anything solid. */
const BUFFALO_ROOM = 1.5;
const COATS = 4;

/** An animal with whoever moves it, and how far off it may be and still be worth moving. */
interface Mover {
  readonly bodies: readonly AnimalBody[];
  /** Moves however far off the player is: it comes round to them again. */
  readonly roving?: boolean;
  update(dt: number, visitor: Visitor): void;
}

/**
 * The animals of an area: buffaloes, hens, ducks and egrets that go about their day and make way
 * for the player. They run in fixed steps with chance from a seed, like the dogs, but nothing
 * hangs on them: no score, no mission, and nobody can hurt one.
 */
export class FaunaSystem {
  /** The buffaloes themselves, for whoever climbs onto one. */
  readonly buffaloes: readonly Buffalo[];
  /** Every animal there is, for whatever must pass beside them. */
  readonly bystanders: readonly Bystander[];
  readonly #movers: readonly Mover[];
  readonly #bodies: Readonly<Record<AnimalKind, readonly AnimalBody[]>>;

  constructor(world: CollisionWorld, placements: readonly AnimalPlacement[], call: OnCall) {
    const random = createRandom(FAUNA_SEED);
    const movers: Mover[] = [];
    const buffaloes: Buffalo[] = [];
    const bodies: Record<AnimalKind, AnimalBody[]> = {
      buffalo: [],
      chicken: [],
      duck: [],
      egret: [],
    };
    // Herds first: their maps are made before anything that moves is solid, and egrets ride them.
    for (const placement of placements) {
      if (placement.kind !== 'buffalo') continue;
      const { range, members } = placement;
      const size = { count: 14, radius: BUFFALO_ROOM, height: 1.4 };
      const map = new RoamMap(world, range, size, random);
      const taken: number[] = [];
      const herd = members.map(({ x, z, scale }) => {
        const at = map.nearest(x, z, taken);
        taken.push(at);
        return new Buffalo(at, scale, world, map, random, call);
      });
      buffaloes.push(...herd);
      for (const buffalo of herd) {
        world.addMover(buffalo.solid, range);
        bodies.buffalo.push(buffalo.body);
        movers.push({
          bodies: [buffalo.body],
          update: (dt, visitor) => {
            buffalo.update(dt, visitor, herd);
          },
        });
      }
    }
    for (const placement of placements) {
      if (placement.kind === 'chicken') {
        for (let index = 0; index < placement.count; index += 1) {
          const rooster = placement.rooster === true && index === 0;
          const coat = rooster ? COATS : Math.floor(random() * COATS);
          const hen = new Hen(placement.range, world, random, call, rooster, coat);
          bodies.chicken.push(hen.body);
          movers.push({
            bodies: [hen.body],
            update: (dt, visitor) => {
              hen.update(dt, visitor);
            },
          });
        }
      } else if (placement.kind === 'duck') {
        const line = new DuckLine(placement, world, random, call);
        bodies.duck.push(...line.bodies);
        movers.push(line);
      } else if (placement.kind === 'egret') {
        const mount =
          placement.riding === undefined ? null : (bodies.buffalo[placement.riding] ?? null);
        const flock = new EgretFlock(placement, mount, world, random, call);
        bodies.egret.push(...flock.bodies);
        movers.push(flock);
      } else if (placement.kind === 'roost') {
        const roost = new Roost(placement, world, random, call);
        bodies.egret.push(...roost.bodies);
        movers.push(roost);
      } else if (placement.kind === 'skein') {
        const skein = new Skein(placement, random);
        bodies.egret.push(...skein.bodies);
        movers.push(skein);
      }
    }
    this.buffaloes = buffaloes;
    const kinds: readonly AnimalKind[] = ['buffalo', 'chicken', 'duck', 'egret'];
    this.bystanders = kinds.flatMap((kind) =>
      bodies[kind].map((body) => {
        const { radius, height } = ANIMAL_CONFIG.size[kind];
        return { body, radius: radius * body.scale, height: height * body.scale };
      }),
    );
    this.#movers = movers;
    this.#bodies = bodies;
  }

  /** All animals of a kind, for the view and for whoever wants to know. */
  of(kind: AnimalKind): readonly AnimalBody[] {
    return this.#bodies[kind];
  }

  /** One step, after the player has moved. */
  update(dt: number, visitor: Visitor): void {
    for (const mover of this.#movers) {
      for (const body of mover.bodies) body.remember();
      const first = mover.bodies[0];
      if (!first) continue;
      const far = first.distanceTo(visitor.x, visitor.z) > ANIMAL_CONFIG.reach;
      if (far && mover.roving !== true) continue;
      mover.update(dt, visitor);
    }
  }

  /** For the debug panel. */
  describe(info: Record<string, number | string | boolean>): void {
    info['fauna.buffaloes'] = this.#bodies.buffalo.length;
    info['fauna.hens'] = this.#bodies.chicken.length;
    info['fauna.ducks'] = this.#bodies.duck.length;
    info['fauna.egrets'] = this.#bodies.egret.length;
  }
}
