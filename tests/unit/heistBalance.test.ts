import { describe, expect, it } from 'vitest';
import type { YardDogId } from '../../src/data/dogs';
import type { Dog, PlayerPresence } from '../../src/game/entities/Dog/Dog';
import type { Spot } from '../../src/game/navigation/Spot';
import { DogAISystem } from '../../src/game/systems/DogAISystem';
import { PackWatch, type PackMind, type PackScene } from '../../src/game/systems/PackWatch';
import { createCountryDogs } from '../../src/game/world/countryside/countryDogs';
import { HEIST_PLACE as place } from '../../src/game/world/countryside/dogYardLayout';
import {
  heistField,
  humanly,
  lureWell,
  playRound,
  sneakWell,
  watchWell,
  type Field,
  type FieldPack,
} from './heistField';
import { createYardWorld } from './packField';

const WORLD = createYardWorld();
const PLACEMENTS = createCountryDogs(WORLD).slice(-3);
/** Enough of them to tell a game that is hard from one that cannot be won. */
const ROUNDS = 60;

/** The three dogs of ông Cửu themselves, with everything that they hear and see. */
class YardPack implements FieldPack {
  onAlarm: FieldPack['onAlarm'] = () => undefined;
  onBite: FieldPack['onBite'] = () => undefined;
  holds = false;
  readonly #dogs: DogAISystem;
  readonly #watch: PackWatch;

  constructor(seed: number) {
    const [first] = PLACEMENTS;
    if (!first?.nav) throw new Error('No way through the yard');
    this.#dogs = new DogAISystem(WORLD, first.nav, PLACEMENTS, seed, (_, from, to) => {
      if (from === 'TUG') this.holds = false;
      if (to !== 'TUG') return;
      this.holds = true;
      this.onBite();
    });
    const byName = (id: YardDogId): Dog => {
      const dog = this.#dogs.dogs.find(({ profile }) => profile.id === id);
      if (!dog) throw new Error(`No ${id}`);
      return dog;
    };
    this.#watch = new PackWatch({
      dogs: { ven: byName('ven'), khoang: byName('khoang'), coc: byName('coc') },
      place,
      onAlarm: (dog, whom) => {
        this.onAlarm(whom, dog.profile.displayName);
      },
    });
  }

  get doubt(): number {
    return this.#watch.doubt;
  }

  get hunting(): boolean {
    return this.#watch.hunting;
  }

  mindOf(dog: YardDogId): PackMind {
    return this.#watch.mindOf(dog);
  }

  rustle(): void {
    this.#watch.rustle();
  }

  whistle(from: Spot): void {
    this.#watch.whistle(from);
  }

  bolt(player: Spot): void {
    this.#watch.bolt(player);
  }

  treat(at: Spot): void {
    this.#watch.treat(at);
  }

  step(dt: number, scene: PackScene | null, player: PlayerPresence): void {
    const presence = { ...player, held: this.holds };
    this.#watch.step(dt, scene, presence);
    this.#dogs.update(dt, presence, null);
  }
}

/** Plays so many rounds alone with the two children, and tells how they went. */
function play(each: (field: Field) => void, attentive = true) {
  const sum = { won: 0, alarms: 0, basket: 0 };
  for (let seed = 1; seed <= ROUNDS; seed += 1) {
    const field: Field = heistField<FieldPack>({ seed, pack: new YardPack(seed), world: WORLD });
    const ending = playRound(field, attentive ? humanly(each, seed * 77) : each);
    sum.won += ending === 'full' ? 1 / ROUNDS : 0;
    sum.alarms += (field.heist.state?.alarms.count ?? 0) / ROUNDS;
    sum.basket += field.basket / ROUNDS;
  }
  return sum;
}

/** Goes to a post, and does nothing there. */
const standAt =
  (post: 'lures' | 'watches', spot: Spot) =>
  (field: Field): void => {
    if (field.heist.post !== post && field.arrived) field.go([spot]);
  };

describe('a round against the dogs of ông Cửu, alone with the children', () => {
  it('is won about two times in three by a thief who pays attention, with an alarm or two', () => {
    const { won, alarms } = play(sneakWell);
    expect(won).toBeGreaterThan(0.45);
    expect(won).toBeLessThan(0.85);
    expect(alarms).toBeGreaterThan(1);
    expect(alarms).toBeLessThan(2.6);
  });

  it('is won more often than not from the gate and from the bricks', () => {
    expect(play(lureWell).won).toBeGreaterThan(0.7);
    expect(play(watchWell).won).toBeGreaterThan(0.7);
  });

  it('is hardly ever won by standing about, wherever it is', () => {
    expect(play(() => undefined, false)).toEqual({ won: 0, alarms: 0, basket: 0 });
    expect(play(standAt('lures', place.lure), false).basket).toBe(0);
    const { won, alarms } = play(standAt('watches', place.lookout), false);
    // Nobody whistles, the child is seen, and does not dare to go in again so soon.
    expect(won).toBeLessThan(0.3);
    expect(alarms).toBeGreaterThan(0.6);
  });
});
