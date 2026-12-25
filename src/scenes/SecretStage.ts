import { BICYCLE_RIDDEN, LOAD_BASKET, LOAD_RING, type Motion } from '../../shared/motion';
import { BOAT_COUNT } from '../../shared/village';
import { GIFTS } from '../data/feast';
import { STORY_THINGS } from '../data/story';
import type { StoryFlag } from '../data/storyFlags';
import type { PlayerController } from '../game/entities/Player/PlayerController';
import type { PillionSystem } from '../game/systems/PillionSystem';
import type { ProgressSystem } from '../game/systems/ProgressSystem';
import type { RideSystem } from '../game/systems/RideSystem';
import type { SandalSystem } from '../game/systems/SandalSystem';
import {
  createDoings,
  SecretSystem,
  type Doings,
  type SecretPlaces,
  type SecretSources,
} from '../game/systems/SecretSystem';
import type { Companion } from './Companions';
import type { PastimeStage } from './PastimeStage';

const FLOWERS = GIFTS.indexOf('flowers') + 1;
/** Whoever leaves the ground faster than this, in meters per second, has jumped off it. */
const JUMP = 1;
/** The boats that take guests are numbered from 1 on, and after them comes the ferry. */
const ON_FERRY = BOAT_COUNT + 1;

interface SecretStageOptions {
  readonly progress: ProgressSystem;
  readonly places: SecretPlaces;
  readonly people: SecretSources['people'];
  readonly player: PlayerController;
  readonly ride: RideSystem;
  readonly pillion: PillionSystem;
  readonly sandals: SandalSystem;
  readonly pastimes: PastimeStage;
}

/**
 * The hidden missions in a scene: it tells the system what the player is up to, and what friends
 * are, as their windows report it. It also counts what those windows are told in return: how
 * often the player has waved, and what of the story they have found with their own eyes.
 */
export class SecretStage {
  readonly system: SecretSystem;
  readonly #options: SecretStageOptions;
  readonly #me = createDoings();
  readonly #friends = new Map<number, Doings>();
  #grounded = true;
  #finds = 0;

  constructor(options: SecretStageOptions) {
    this.#options = options;
    this.system = new SecretSystem(options);
  }

  /** How often the player has waved in this visit. */
  get waves(): number {
    return this.#me.waves;
  }

  /** What of the story they have found themselves in this visit: a bit for each thing. */
  get finds(): number {
    return this.#finds;
  }

  waved(): void {
    this.#me.waves += 1;
  }

  rang(): void {
    this.#me.bells += 1;
  }

  found(flag: StoryFlag): void {
    for (const [index, thing] of STORY_THINGS.entries())
      if (thing.flag === flag) this.#finds |= 1 << index;
  }

  /** One step. `friends` are the others in the room, and `seat` is the player's place in it. */
  step(dt: number, friends: readonly Companion[], seat: number | null): void {
    this.#watchPlayer(friends, seat);
    for (const known of this.#friends.keys())
      if (!friends.some((friend) => friend.seat === known && isThere(friend)))
        this.#friends.delete(known);
    for (const friend of friends) {
      if (!isThere(friend)) continue;
      let doings = this.#friends.get(friend.seat);
      if (!doings) this.#friends.set(friend.seat, (doings = createDoings()));
      const carries = friends.some((one) => one.behind === friend.seat);
      const { behind } = this.#options.pillion;
      watchFriend(friend, carries || behind === friend.seat, doings);
    }
    this.system.update(dt, this.#me, this.#friends);
  }

  restart(): void {
    this.#finds = 0;
    this.system.restart();
  }

  #watchPlayer(friends: readonly Companion[], seat: number | null): void {
    const { player, ride, pillion, sandals, pastimes } = this.#options;
    const me = this.#me;
    const { load } = pastimes.work;
    const rides = ride.riding;
    me.x = player.position.x;
    me.z = player.position.z;
    const onFoot = !rides && !pillion.riding && !pastimes.carrying;
    if (onFoot && this.#grounded && !player.grounded && player.velocity.y > JUMP) me.hops += 1;
    this.#grounded = player.grounded;
    me.afoot = onFoot && player.grounded;
    me.riding = rides ? Math.abs(ride.bicycle?.speed ?? 0) : 0;
    me.barefoot = sandals.worn === 0;
    me.swimming = player.swimming;
    me.floating = player.swimming && load === 'ring';
    me.basket = load === 'basket';
    me.flowers = pastimes.gift === 'flowers';
    const carries = rides && seat !== null && friends.some((one) => one.behind === seat);
    me.double = pillion.riding || carries;
    me.boat = pastimes.ferry?.active === true ? ON_FERRY : (pastimes.lift?.index ?? -1) + 1;
  }
}

/** Whoever is in a menu, or out of reach, does nothing at all. */
const isThere = ({ known, friend }: Companion): boolean =>
  known && !friend.away && !friend.track.silent;

function watchFriend(friend: Companion, double: boolean, doings: Doings): void {
  const { motion } = friend.moment;
  const rides = motion.bicycle === BICYCLE_RIDDEN;
  doings.x = motion.x;
  doings.z = motion.z;
  doings.waves = motion.waves;
  doings.bells = motion.bells;
  doings.afoot = motion.grounded === 1 && !rides && !isCarried(motion);
  doings.riding = rides ? friend.speed : 0;
  doings.barefoot = motion.sandals === 0;
  doings.swimming = motion.swimming === 1;
  doings.floating = motion.swimming === 1 && motion.load === LOAD_RING;
  doings.basket = motion.load >= LOAD_BASKET;
  doings.flowers = motion.gift === FLOWERS;
  doings.double = double || motion.aboard > 0;
  doings.boat = motion.afloat === 1 ? ON_FERRY : motion.lift;
}

const isCarried = ({ aboard, afloat, lift, settled }: Motion): boolean =>
  aboard > 0 || afloat === 1 || lift > 0 || settled === 1;
