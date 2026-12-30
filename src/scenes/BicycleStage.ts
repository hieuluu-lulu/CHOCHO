import { Group, type Camera } from 'three';
import { BORROW_CONFIG } from '../data/borrowing';
import { PLAYER_CONFIG } from '../data/playerConfig';
import type { Word } from '../data/words';
import { occupy, STAND_SOLID, type BicycleStand } from '../game/entities/Bicycle/BicycleStand';
import { PAINT } from '../game/entities/Bicycle/bicycleModel';
import { BicycleView } from '../game/entities/Bicycle/BicycleView';
import { ParkedBicycles } from '../game/entities/Bicycle/ParkedBicycles';
import type { Folk } from '../game/entities/Folk/Folk';
import type { PlayerAnimator } from '../game/entities/Player/PlayerAnimator';
import type { PlayerController } from '../game/entities/Player/PlayerController';
import type { Spot } from '../game/navigation/Spot';
import { away } from '../game/pastimes/Pastime';
import type { CollisionWorld } from '../game/physics/CollisionWorld';
import { Borrowing } from '../game/systems/Borrowing';
import type { Hush } from '../game/systems/Hush';
import { Lending } from '../game/systems/Lending';
import type { Lender, RidersRoom, SaysLoan } from '../game/systems/Loans';
import type { RideSystem } from '../game/systems/RideSystem';
import { wayHome } from '../game/systems/wayHome';
import { createRandom } from '../utils/createRandom';
import { nameOf } from './life/ScoldStage';

/** Fixes in which words people say yes. */
const SEED = 57;
/** Whoever stands behind a wall is asked as if they were so much farther away. */
const BEHIND = 12;
/** That is one, if it is in between at the height of a face. */
const EYES = { from: 1.05, to: 1.25, width: 0.05 } as const;
/** A bicycle is only in the way again once the player has stepped back from it. */
const CLEAR = STAND_SOLID.length / 2 + PLAYER_CONFIG.radius + 0.05;

export interface BicycleStageSources {
  readonly world: CollisionWorld;
  readonly stands: readonly BicycleStand[];
  readonly ride: RideSystem;
  readonly player: PlayerController;
  readonly animator: PlayerAnimator;
  /** Whoever is out and about in the village, and can be asked. */
  readonly elders: readonly Folk[];
  readonly hush: Hush;
  /** The others in the room, and whether one of them could make out what happens at a spot. */
  readonly room: RidersRoom;
  readonly isFriendNear: (x: number, z: number) => boolean;
  /** Whether the player has other worries than a bicycle. */
  readonly busy: () => boolean;
  readonly says: (word: Word, seconds: number) => void;
  /** A bicycle that is not theirs was left in the water, here. */
  readonly onWet: (spot: Spot) => void;
}

/**
 * Every bicycle that the player has to do with, in a scene: their own, the one that they have
 * borrowed, and those that stand about in the village. One that somebody rides, here or in another
 * window, is not on its stand meanwhile; and their own is drawn with whoever has borrowed it.
 */
export class BicycleStage {
  readonly object = new Group();
  /** What the interactions ask, and what the others are told. */
  readonly borrowing: Borrowing;
  readonly lending: Lending;
  readonly #sources: BicycleStageSources;
  readonly #own: BicycleView | null;
  readonly #spare: BicycleView | null;
  readonly #parked: ParkedBicycles;
  /** Which of the stands are in the way just now. */
  readonly #blocked: boolean[];

  constructor(sources: BicycleStageSources) {
    this.#sources = sources;
    const { world, stands, ride, player, room, hush, isFriendNear, busy, onWet } = sources;
    const seen = ({ x, z }: Spot): boolean => hush.sees(x, z) || isFriendNear(x, z);
    this.borrowing = new Borrowing({
      ...{ stands, ride, player, room, busy, seen, onWet, says: this.#say },
      lenderNear: (spot) => this.#lenderNear(spot),
      isWet: (spot) => world.isMire(spot),
      wayHome: (bicycle, stand, yaw) => wayHome(world, bicycle, player.position, stand, yaw),
      wheels: (seconds) => {
        sources.animator.startLabour('wheel', seconds);
      },
      random: createRandom(SEED),
      acts: (what) => {
        this.#act(what);
      },
    });
    this.lending = new Lending({ ride, room, seen, says: this.#say });
    this.#own = ride.bicycle ? new BicycleView(ride.bicycle) : null;
    this.#spare = ride.spare ? new BicycleView(ride.spare) : null;
    this.#parked = new ParkedBicycles(stands);
    this.#blocked = stands.map(() => true);
    this.object.name = 'bicycles';
    this.object.add(this.#parked.object);
    for (const view of [this.#own, this.#spare]) if (view) this.object.add(view.object);
    if (this.#spare) this.#spare.object.visible = false;
  }

  /** The one that the player rides as it is drawn, or else their own; null where there is none. */
  get ridden(): BicycleView | null {
    return this.#sources.ride.borrowed?.ridden === true ? this.#spare : this.#own;
  }

  /** How far the world is drawn. */
  setReach(distance: number): void {
    this.#parked.setReach(distance);
  }

  /** The player asks for the one in reach. */
  ask(): void {
    this.borrowing.ask();
  }

  /** One simulation step, once the player has moved and it is known where the others are. */
  step(dt: number): void {
    this.lending.step(dt);
    this.borrowing.step(dt);
    const { stands, player } = this.#sources;
    for (let index = 0; index < stands.length; index += 1) {
      const stand = stands[index];
      if (!stand) continue;
      const here = !this.borrowing.isTaken(index);
      this.#parked.show(index, here);
      if (here === this.#blocked[index]) continue;
      if (here && away(player.position, stand) < CLEAR) continue;
      this.#blocked[index] = here;
      occupy(stand, here);
    }
  }

  /** Poses them between the last two steps. `time` is simulation time in seconds. */
  update(alpha: number, time: number): void {
    const { ride, stands } = this.#sources;
    const { ridden, borrowed, sinceBell } = ride;
    const own = this.#own;
    if (own) {
      own.object.visible = !this.lending.out;
      own.update(alpha, time, ridden === borrowed ? Infinity : sinceBell);
    }
    const spare = this.#spare;
    if (!spare) return;
    spare.object.visible = borrowed !== null;
    if (!borrowed) return;
    spare.paint(stands[this.borrowing.taken ?? -1]?.color ?? PAINT);
    spare.update(alpha, time, sinceBell);
  }

  cull(camera: Camera): void {
    this.#own?.cull(camera);
    this.#spare?.cull(camera);
    this.#parked.cull(camera);
  }

  /** The player is back where they began. Call it before that of the ride. */
  reset(): void {
    this.borrowing.reset();
    this.lending.reset();
  }

  describe(info: Record<string, number | string | boolean>): void {
    this.borrowing.describe(info);
    this.lending.describe(info);
  }

  dispose(): void {
    this.#own?.dispose();
    this.#spare?.dispose();
    this.#parked.dispose();
  }

  /**
   * Whoever is nearest of those who are up, about, and not in the middle of a prayer; somebody
   * who can be seen from there rather than somebody behind a wall.
   */
  #lenderNear(spot: Spot): Lender | null {
    const { elders, hush } = this.#sources;
    if (hush.asleep || hush.storm) return null;
    let nearest: Folk | null = null;
    let reach = Infinity;
    for (const person of elders) {
      const { ease } = person;
      if (!person.atWork || ease === null || ease === 'rooted') continue;
      const distance = away(person, spot);
      if (distance > BORROW_CONFIG.earshot || distance >= reach) continue;
      const sees = this.#seesFrom(person, spot);
      if (!sees && distance + BEHIND >= reach) continue;
      reach = sees ? distance : distance + BEHIND;
      nearest = person;
    }
    if (!nearest) return null;
    const person = nearest;
    return {
      ...{ x: person.x, z: person.z, voice: nameOf(person) },
      listen: (seconds) => {
        person.listen(seconds);
      },
      wave: () => {
        person.soothe();
      },
    };
  }

  /** Whether nothing solid stands between somebody and a spot; they are not in their own way. */
  #seesFrom({ x, y, z, solid }: Folk, spot: Spot): boolean {
    const top = solid.maxY;
    solid.maxY = -Infinity;
    const { from, to, width } = EYES;
    const { world } = this.#sources;
    const sees = world.isSegmentClear(x, z, spot.x, spot.z, width, y + from, y + to);
    solid.maxY = top;
    return sees;
  }

  /** What is to be seen of the player: with folded arms one asks one's elders, and thanks them. */
  #act(what: 'asks' | 'calls' | 'shrugs' | 'thanks'): void {
    const { animator } = this.#sources;
    if (what === 'calls') animator.startWave();
    else if (what === 'shrugs') animator.startEmote('shrug');
    else animator.startEmote('greet');
  }

  readonly #say: SaysLoan = (who, line, seconds, name) => {
    const tone = who === 'self' ? 'note' : 'kind';
    this.#sources.says({ who, line, tone, ...(name !== undefined && { name }) }, seconds);
  };
}
