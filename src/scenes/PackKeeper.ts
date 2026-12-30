import type { DogRow } from '../../shared/village';
import type { Dog } from '../game/entities/Dog/Dog';
import type { FriendPlight } from '../game/GameplayHud';
import type { Point3 } from '../game/physics/CollisionWorld';
import type { DogKeeping } from '../game/systems/DogAISystem';
import type { Company } from '../net/Company';
import type { Companion, Companions } from './Companions';

/**
 * A dog at peace is thought for by the window of whoever is nearest to it, for that is whom it
 * will mind next. It changes hands only for somebody who is this much nearer, within this reach,
 * and is not asked for more often than that. Of two on one bicycle it minds whoever sits behind:
 * their shorts are the ones within its reach.
 */
const CLAIM = { nearer: 3, reach: 30, every: 1, behind: 4 } as const;
/** What dogs are up to with strangers is news as far as one can see it, in meters. */
const HEARD_OF = 45;

/** Shares the dogs of the village with everybody else in the room. */
export class PackKeeper implements DogKeeping {
  readonly others: Point3[] = [];
  readonly #company: Company;
  readonly #companions: Companions;
  readonly #sinceAsked: number[] = [];
  #plight: FriendPlight | null = null;

  constructor(company: Company, companions: Companions) {
    this.#company = company;
    this.#companions = companions;
  }

  /** Whether there is anybody to share them with. */
  get shared(): boolean {
    return this.#company.seat !== null && this.#company.keepers !== null;
  }

  /** The friend that a dog is after, or has hold of, for the news; null while all is well. */
  get plight(): FriendPlight | null {
    return this.#plight;
  }

  isMine(dog: number): boolean {
    const { keepers, seat } = this.#company;
    return keepers === null || keepers[dog] === seat;
  }

  toldOf(dog: number): Readonly<DogRow> | null {
    const moment = this.keeperOf(dog)?.moment;
    return moment?.kept[dog] === true ? (moment.dogs[dog] ?? null) : null;
  }

  take(dog: number): void {
    this.#sinceAsked[dog] = 0;
    this.#company.take(dog);
  }

  lure(dog: number, x: number, z: number): void {
    this.#company.lure(dog, x, z);
  }

  /** The friend whose window thinks for a dog; null if this one does. */
  keeperOf(dog: number): Companion | null {
    const keeper = this.#company.keepers?.[dog];
    return keeper === undefined ? null : this.#companions.at(keeper);
  }

  /** One step, before the dogs' own: who is where, and what this window would rather think for. */
  step(dt: number, dogs: readonly Dog[], player: Point3, pillion: boolean): void {
    this.others.length = 0;
    for (const { known, feet } of this.#companions.all) if (known) this.others.push(feet);
    for (let lure = this.#company.nextLure(); lure; lure = this.#company.nextLure())
      if (this.isMine(lure.dog)) dogs[lure.dog]?.inspect(lure.x, lure.z);

    let plight: FriendPlight | null = null;
    dogs.forEach((dog, index) => {
      const since = (this.#sinceAsked[index] ?? Infinity) + dt;
      this.#sinceAsked[index] = since;
      if (this.isMine(index)) return;
      const keeper = this.keeperOf(index);
      if (keeper && this.#concerns(keeper, player)) plight = worse(plight, dog, keeper);
      // One that has its ears up at somebody stays with them, however far away they are.
      if (!dog.canBeTeased || dog.brain.state === 'LISTEN' || since < CLAIM.every) return;
      const { x, z } = dog.body.position;
      const mine = Math.hypot(player.x - x, player.z - z) - (pillion ? CLAIM.behind : 0);
      if (mine > CLAIM.reach) return;
      const theirs = keeper
        ? Math.hypot(keeper.feet.x - x, keeper.feet.z - z) -
          (keeper.behind === null ? 0 : CLAIM.behind)
        : Infinity;
      if (mine + CLAIM.nearer < theirs) this.take(index);
    });
    this.#tell(plight);
  }

  /** Of friends one hears wherever they are. */
  #concerns({ feet }: Companion, player: Point3): boolean {
    return !this.#company.open || Math.hypot(feet.x - player.x, feet.z - player.z) < HEARD_OF;
  }

  /** The same news stays the same object, so that nobody hears of it twice. */
  #tell(plight: FriendPlight | null): void {
    const before = this.#plight;
    const same =
      before?.kind === plight?.kind &&
      before?.dog === plight?.dog &&
      before?.friend === plight?.friend;
    if (!same) this.#plight = plight;
  }
}

/** Being bitten is worse than being chased, and comes first. */
function worse(so: FriendPlight | null, dog: Dog, { name }: Companion): FriendPlight | null {
  const { state } = dog.brain;
  const { displayName } = dog.profile;
  if (state === 'TUG') return { kind: 'bitten', dog: displayName, friend: name };
  if (state === 'CHASE_PLAYER' && so === null)
    return { kind: 'chased', dog: displayName, friend: name };
  return so;
}
