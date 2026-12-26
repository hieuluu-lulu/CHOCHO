import { MathUtils } from 'three';
import { createFolkLook } from '../data/folk';
import { FIGURE_LOOKS } from '../data/figureLooks';
import { SPEAKER_LOOKS } from '../data/story';
import { EXCHANGE_CONFIG as CONFIG } from '../data/work';
import { wrapAngle } from '../game/entities/Fauna/AnimalBody';
import { Hands } from '../game/entities/Figure/Hands';
import { Folk } from '../game/entities/Folk/Folk';
import { createFolkPose, poseFolk } from '../game/entities/Folk/folkPoses';
import { Villager } from '../game/entities/Villager/Villager';
import type { Spot } from '../game/navigation/Spot';
import type { Dealer } from '../game/pastimes/Exchange';
import type { FolkSystem } from '../game/systems/FolkSystem';
import type { StoryStage } from './StoryStage';

type Person = Folk | Villager;

/**
 * Who does business in an area: at every spot where something is bought, sold or handed in stands
 * one of the crowd, or somebody of the village. It finds them there, and knows where their hands
 * are when they are drawn.
 */
export class Dealers {
  readonly #folk: FolkSystem;
  readonly #story: Pick<StoryStage, 'system' | 'poseOf'>;
  /** Who trades at a spot does not change. */
  readonly #known = new Map<Spot, Person | null>();
  readonly #hands = new Map<Person, Hands>();
  readonly #pose = createFolkPose();

  constructor(folk: FolkSystem, story: Pick<StoryStage, 'system' | 'poseOf'>) {
    this.#folk = folk;
    this.#story = story;
  }

  /** Whoever stands at a spot and looks at it; null for nobody, or while they are out. */
  readonly at = (spot: Spot): Dealer | null => (this.isOut(spot) ? null : this.#whoseIs(spot));

  /** Whether whoever trades at a spot is somewhere else for the evening, or in bed. */
  readonly isOut = (spot: Spot): boolean => {
    const person = this.#whoseIs(spot);
    return person instanceof Villager ? !person.isHome : person?.atWork === false;
  };

  /** Where their hands are, as they are drawn `alpha` of the way between the last two steps. */
  handsOf(dealer: Dealer, alpha: number, time: number): Hands | null {
    if (dealer instanceof Folk) {
      const hands = this.#handsFor(dealer, () => createFolkLook(dealer.placement).scale);
      const { x, y, z, yaw, previousX, previousY, previousZ, previousYaw } = dealer;
      const { position, rotation } = hands.object;
      position.set(
        MathUtils.lerp(previousX, x, alpha),
        MathUtils.lerp(previousY, y, alpha),
        MathUtils.lerp(previousZ, z, alpha),
      );
      rotation.y = previousYaw + wrapAngle(yaw - previousYaw) * alpha;
      poseFolk(dealer, this.#pose, time);
      hands.take(this.#pose);
      return hands;
    }
    if (!(dealer instanceof Villager)) return null;
    const pose = this.#story.poseOf(dealer);
    if (!pose) return null;
    const { id, x, y = 0, z } = dealer.placement;
    const hands = this.#handsFor(dealer, () => FIGURE_LOOKS[SPEAKER_LOOKS[id]].scale);
    hands.object.position.set(x, y, z);
    hands.object.rotation.y = dealer.facingAt(alpha);
    hands.take(pose);
    return hands;
  }

  #whoseIs(spot: Spot): Person | null {
    let person = this.#known.get(spot);
    if (person === undefined) {
      person = this.#find(spot);
      this.#known.set(spot, person);
    }
    return person;
  }

  #handsFor(person: Person, scale: () => number): Hands {
    let hands = this.#hands.get(person);
    if (!hands) {
      hands = new Hands(scale());
      this.#hands.set(person, hands);
    }
    return hands;
  }

  #find(spot: Spot): Person | null {
    const crowd = this.#folk.groups.flatMap(({ people }) =>
      people.filter(({ walking }) => !walking),
    );
    let nearest: number = CONFIG.near;
    let found: Person | null = null;
    for (const person of [...crowd, ...this.#story.system.villagers]) {
      const { x, z, yaw } = person.post;
      const distance = Math.hypot(spot.x - x, spot.z - z);
      const off = wrapAngle(Math.atan2(x - spot.x, z - spot.z) - yaw);
      if (distance >= CONFIG.near || Math.abs(off) > CONFIG.facing) continue;
      // Whoever sells there is meant, also when a customer of theirs stands nearer and looks on.
      const sooner = person.sells === found?.sells ? distance < nearest : person.sells;
      if (found !== null && !sooner) continue;
      [nearest, found] = [distance, person];
    }
    return found;
  }
}
