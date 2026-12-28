import { Group, Vector3 } from 'three';
import type { LessonId } from '../data/missions';
import { TET_CONFIG } from '../data/tet';
import { Confetti } from '../game/entities/Effects/Confetti';
import { DustPuffs } from '../game/entities/Effects/DustPuffs';
import type { TableSight } from '../game/camera/TableSight';
import type { Arms } from '../game/entities/Figure/dealPoses';
import type { Folk } from '../game/entities/Folk/Folk';
import type { PlayerPose } from '../game/entities/Player/PlayerAnimator';
import { CakeView } from '../game/entities/Tet/CakeView';
import { EnvelopeView } from '../game/entities/Tet/EnvelopeView';
import type { Spot } from '../game/navigation/Spot';
import type { Fellow } from '../game/pastimes/group/Fellow';
import type { Exchange } from '../game/pastimes/Exchange';
import type { OnPastime, Pastime } from '../game/pastimes/Pastime';
import { CakeWrapping } from '../game/pastimes/tet/CakeWrapping';
import { eldersAmong, placeBefore } from '../game/pastimes/tet/elders';
import { LionTreat } from '../game/pastimes/tet/LionTreat';
import { NewYearWish } from '../game/pastimes/tet/NewYearWish';
import type { TetPlaces } from '../game/pastimes/tet/TetPlaces';
import type { CollisionWorld } from '../game/physics/CollisionWorld';
import type { Purse } from '../game/systems/Purse';
import { CAKE_POT } from '../game/world/kit/newYear';
import { createRandom } from '../utils/createRandom';
import { CakeSight } from './CakeSight';
import type { TetStage } from './TetStage';

const SEED = 61;
const FOOT = 0.1;
/** Somebody may stand on whatever is no higher than this above the land. */
const STEP_UP = 0.9;
/** Whoever is closer to a seat than this has it. */
const ELBOWS = 0.6;
/** Hot water flies as a cake falls into the pot; and paper as the lion snaps. */
const SPLASH = { count: 9, size: 0.3 } as const;
const CONFETTI = { count: 46, ahead: 0.95, up: 1.15 } as const;

export interface TetGamesSources {
  readonly places: TetPlaces;
  readonly world: CollisionWorld;
  readonly folk: readonly Folk[];
  readonly purse: Purse;
  readonly exchange: Exchange;
  readonly day: () => number;
  /** Whoever else plays here. */
  readonly fellows: () => readonly Fellow[];
  /** What goes on in the village for Tết; null where there is none. */
  readonly tet: () => TetStage | null;
  readonly emit: OnPastime;
}

/** What one does at Tết: chúc Tết, gói bánh chưng, and lì xì for the lion; and what is seen of it. */
export class TetGames {
  readonly object = new Group();
  readonly pastimes: readonly Pastime[];
  readonly wish: NewYearWish;
  readonly cake: CakeWrapping;
  readonly treat: LionTreat;
  readonly #sources: TetGamesSources;
  readonly #cakeView: CakeView;
  readonly #cakeSight: CakeSight;
  readonly #envelope: EnvelopeView;
  readonly #splash: DustPuffs;
  readonly #confetti: Confetti;
  readonly #water: Vector3;

  constructor(sources: TetGamesSources) {
    this.#sources = sources;
    const { places, world, folk, purse, exchange, day, tet } = sources;
    const { pot, seats, mat, bowls } = places;
    const random = createRandom(SEED);
    const floorAt = (x: number, z: number): number =>
      world.groundHeight(x, z, FOOT, world.terrainHeight(x, z) + STEP_UP);
    this.wish = new NewYearWish({
      ...{ purse, exchange, day, emit: this.#emit },
      elders: eldersAmong(folk),
      open: () => tet()?.on ?? false,
      placeBefore: (elder, from) => placeBefore(world, elder, from, floorAt),
    });
    this.cake = new CakeWrapping({
      ...{ seats, mat, floorAt, emit: this.#emit },
      open: () => tet()?.wrapping ?? false,
      taken: ({ x, z }) =>
        sources.fellows().some(({ feet }) => Math.hypot(feet.x - x, feet.z - z) < ELBOWS),
    });
    this.treat = new LionTreat({
      ...{ purse, floorAt, emit: this.#emit },
      lion: () => tet()?.troupe ?? null,
    });
    this.pastimes = [this.wish, this.cake, this.treat];
    this.#water = new Vector3(pot.x, CAKE_POT.foot + CAKE_POT.height - 0.12, pot.z);
    this.#cakeView = new CakeView(this.cake, bowls, this.#water);
    this.#cakeSight = new CakeSight(this.cake, pot);
    this.#envelope = new EnvelopeView(this.treat);
    this.#splash = new DustPuffs(random, '#EAF3E4');
    this.#confetti = new Confetti(random);
    this.object.name = 'tet-games';
    this.object.add(this.#cakeView.object, this.#envelope.object);
    this.object.add(this.#splash.object, this.#confetti.object);
  }

  /** How far the bow is, or the hands over the bowls; null while the player does neither. */
  get gesture(): number | null {
    if (this.wish.active) return this.wish.gesture;
    return this.cake.active ? this.cake.gesture : null;
  }

  /** The cake that the player wraps, for the camera; null while they do not. */
  get sight(): TableSight | null {
    return this.#cakeSight.now;
  }

  /** What the player's arms do who holds something out to the lion; null while they do not. */
  get arms(): Readonly<Arms> | null {
    return this.treat.active ? this.treat.arms : null;
  }

  /** Where one goes for what Tết teaches; null for whatever has nothing to do with it. */
  spotsFor(lesson: LessonId): readonly Spot[] | null {
    const tet = this.#sources.tet();
    if (lesson === 'wish-new-year') return this.wish.left;
    if (lesson === 'wrap-cake') return tet?.wrapping === true ? this.#sources.places.seats : [];
    if (lesson === 'treat-lion') return tet?.troupe?.out === true ? [tet.troupe.front] : [];
    return null;
  }

  step(dt: number): void {
    this.#splash.step(dt);
    this.#confetti.step(dt);
  }

  update(feet: Readonly<Vector3>, yaw: number, pose: PlayerPose): void {
    this.#cakeView.update();
    this.#envelope.update(feet, yaw, pose);
    this.#splash.update();
    this.#confetti.update();
  }

  describe(info: Record<string, number | string | boolean>): void {
    info['tet.elders'] = this.wish.left.length;
    info['tet.cake'] = this.cake.laid;
    info['tet.cakes'] = this.cake.made;
    info['tet.price'] = TET_CONFIG.lion.price;
  }

  readonly #emit: OnPastime = (event, id) => {
    if (event === 'boil') {
      const { x, y, z } = this.#water;
      this.#splash.burst(x, y, z, SPLASH.count, SPLASH.size);
    }
    if (event === 'snap') {
      const lion = this.#sources.tet()?.troupe;
      if (lion) {
        const { front, rear } = lion;
        const long = Math.hypot(front.x - rear.x, front.z - rear.z) || 1;
        const { ahead, up, count } = CONFETTI;
        this.#confetti.burst(
          front.x + ((front.x - rear.x) / long) * ahead,
          up,
          front.z + ((front.z - rear.z) / long) * ahead,
          count,
        );
      }
    }
    this.#sources.emit(event, id);
  };
}
