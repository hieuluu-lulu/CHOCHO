import { Group } from 'three';
import type { Scraps } from '../game/entities/Cloth/Scraps';
import { Tug, type Wearer } from '../game/entities/Cloth/Tug';
import { createToneRamp } from '../game/entities/celShading';
import type { Dog } from '../game/entities/Dog/Dog';
import type { DogPackView } from '../game/entities/Dog/DogPackView';
import type { DogState } from '../game/entities/Dog/DogState';

interface TugSources {
  readonly dogs: DogPackView;
  readonly scraps: Scraps;
}

/** A dog that has a friend by the shorts, as their window tells of it. */
interface Hold {
  readonly cloth: Tug;
  dog: Dog | null;
  shorts: string;
}

/** What becomes of the shorts of friends: the cloth in between, and the scrap that is torn off. */
export class FriendTugs {
  readonly object = new Group();
  readonly #sources: TugSources;
  readonly #tones = createToneRamp();
  /** One for each friend who has been bitten so far, by their place in the room. */
  readonly #holds = new Map<number, Hold>();

  constructor(sources: TugSources) {
    this.#sources = sources;
    this.object.name = 'friend-tugs';
  }

  /** A dog that is after the friend at `seat` does something else now. */
  dogChanged(dog: Dog, from: DogState, to: DogState, seat: number, shorts: string): void {
    if (to === 'TUG') {
      const hold = this.#holdOf(seat);
      hold.dog = dog;
      hold.shorts = shorts;
      hold.cloth.dye(shorts);
    } else if (from === 'TUG') {
      for (const hold of this.#holds.values()) if (hold.dog === dog) hold.dog = null;
      if (dog.brain.hasTrophy) this.#sources.scraps.give(dog, shorts);
    }
  }

  /** Poses the cloth, once friends and dogs are posed for the frame. */
  update(time: number, wearerAt: (seat: number) => Wearer | null): void {
    for (const [seat, { cloth, dog }] of this.#holds) {
      const wearer = dog && wearerAt(seat);
      const mouth = dog && this.#sources.dogs.mouthOf(dog);
      if (wearer && mouth && dog.brain.state === 'TUG') cloth.stretch(wearer, mouth, time);
      else cloth.hide();
    }
  }

  /** Releases what `disposeObject3D` cannot reach. */
  dispose(): void {
    this.#tones.dispose();
  }

  #holdOf(seat: number): Hold {
    let hold = this.#holds.get(seat);
    if (!hold) {
      hold = { cloth: new Tug(this.#tones), dog: null, shorts: '' };
      this.#holds.set(seat, hold);
      this.object.add(hold.cloth.object);
    }
    return hold;
  }
}
