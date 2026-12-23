import { Group } from 'three';
import type { LessonId } from '../data/missions';
import type { PastimeId } from '../data/pastimes';
import { DustPuffs } from '../game/entities/Effects/DustPuffs';
import { DrumView } from '../game/entities/Pastimes/DrumView';
import { FerryView, type FerrymanPose } from '../game/entities/Pastimes/FerryView';
import { FishingView } from '../game/entities/Pastimes/FishingView';
import { KiteView } from '../game/entities/Pastimes/KiteView';
import { SeedlingsView } from '../game/entities/Pastimes/SeedlingsView';
import type { PlayerAnimator } from '../game/entities/Player/PlayerAnimator';
import type { PlayerController } from '../game/entities/Player/PlayerController';
import type { PlayerActions } from '../game/input/PlayerActions';
import type { Spot } from '../game/navigation/Spot';
import { BuffaloRide } from '../game/pastimes/BuffaloRide';
import { Ferry } from '../game/pastimes/Ferry';
import { Fishing } from '../game/pastimes/Fishing';
import { KiteFlying } from '../game/pastimes/KiteFlying';
import type { Pastime, PastimeEvent, Steering } from '../game/pastimes/Pastime';
import { RicePlanting } from '../game/pastimes/RicePlanting';
import { SchoolDrum } from '../game/pastimes/SchoolDrum';
import type { FaunaSystem } from '../game/systems/FaunaSystem';
import { PastimeSystem } from '../game/systems/PastimeSystem';
import type { ProgressSystem } from '../game/systems/ProgressSystem';
import type { RideSystem } from '../game/systems/RideSystem';
import type { Area } from '../game/world/Area';
import { createRandom } from '../utils/createRandom';

/** Fixes what bites, and how drops of water fly. */
const PASTIME_SEED = 31;
/** The colour of splashes: river water with the light in it. */
const SPLASH = '#DDF0EC';

/** What has been learned once a pastime has been done the way it is done. */
export const PASTIME_LESSONS = {
  ferry: 'cross-river',
  fishing: 'catch-fish',
  kite: 'fly-kite',
  drum: 'beat-drum',
  planting: 'plant-rice',
  buffalo: 'ride-buffalo',
} as const satisfies Record<PastimeId, LessonId>;

export interface PastimeSources {
  readonly area: Area;
  readonly player: PlayerController;
  readonly animator: PlayerAnimator;
  readonly ride: RideSystem;
  readonly fauna: FaunaSystem;
  readonly progress: ProgressSystem;
  /** Told what happens, for whoever makes it heard. */
  readonly onEvent: (event: PastimeEvent, id: PastimeId) => void;
}

/**
 * The pastimes in a scene: the system that runs them, and everything that shows them, from the
 * ferry to the float on the water. The scene gives it the player to carry, and asks it who does.
 */
export class PastimeStage {
  readonly object = new Group();
  readonly system: PastimeSystem;
  readonly #sources: PastimeSources;
  readonly #ferry: Ferry | null;
  readonly #ferryView: FerryView | null;
  readonly #fishing: Fishing;
  readonly #fishingView: FishingView;
  readonly #kiteView: KiteView;
  readonly #seedlings: SeedlingsView | null;
  readonly #drumView: DrumView | null;
  readonly #splash: DustPuffs;
  readonly #steering = { moveX: 0, moveY: 0, cameraYaw: 0 };

  constructor(sources: PastimeSources) {
    this.#sources = sources;
    const { area, ride, fauna, progress } = sources;
    const { ferry, boat, fishing, kites, drum, planting } = area.pastimes;
    const random = createRandom(PASTIME_SEED);
    this.#splash = new DustPuffs(random, SPLASH);
    this.#fishing = new Fishing(fishing, random, this.#onEvent);
    const kite = new KiteFlying(kites, this.#onEvent);
    const all: Pastime[] = [this.#fishing, kite];
    this.#ferry = ferry
      ? new Ferry(ferry, ride, () => progress.hasLesson(PASTIME_LESSONS.ferry), this.#onEvent)
      : null;
    const beaten = drum ? new SchoolDrum(drum, this.#onEvent) : null;
    const paddy = planting ? new RicePlanting(planting, this.#onEvent) : null;
    for (const pastime of [this.#ferry, beaten, paddy]) if (pastime) all.push(pastime);
    all.push(new BuffaloRide(fauna.buffaloes, area.world, this.#onEvent));
    this.system = new PastimeSystem(all);

    this.#ferryView = this.#ferry && boat ? new FerryView(this.#ferry, boat) : null;
    this.#fishingView = new FishingView(this.#fishing);
    this.#kiteView = new KiteView(kite);
    this.#seedlings = paddy ? new SeedlingsView(paddy) : null;
    this.#drumView = beaten ? new DrumView(beaten) : null;
    this.object.name = 'pastimes';
    for (const view of [
      this.#ferryView,
      this.#fishingView,
      this.#kiteView,
      this.#seedlings,
      this.#drumView,
      this.#splash,
    ]) {
      if (view) this.object.add(view.object);
    }
  }

  /** Whether the player goes along with something, and leaves their own feet out of it. */
  get carrying(): boolean {
    return this.system.carries !== null;
  }

  /** The way the boat goes while the player is in it, for the camera; null on land. */
  get course(): number | null {
    return this.#ferry?.active === true ? this.#ferry.headingAt(1) : null;
  }

  /** Where one goes to learn something that a pastime teaches. */
  spotsFor(lesson: LessonId): readonly Spot[] {
    const { ferry, fishing, kites, drum, planting } = this.#sources.area.pastimes;
    switch (lesson) {
      case 'cross-river':
        return ferry ? [ferry.village.board] : [];
      case 'catch-fish':
        return fishing;
      case 'fly-kite':
        return kites;
      case 'beat-drum':
        return drum ? [drum.stand] : [];
      case 'plant-rice':
        return planting
          ? [{ x: (planting.minX + planting.maxX) / 2, z: (planting.minZ + planting.maxZ) / 2 }]
          : [];
      case 'ride-buffalo':
        return this.#sources.fauna.buffaloes.map(({ body }) => body);
      case 'walk':
      case 'look':
      case 'sprint':
      case 'jump':
      case 'greet':
      case 'ride':
      case 'throw':
      case 'ring':
      case 'lure':
        return [];
    }
  }

  interact(): void {
    this.system.interact(this.#sources.player);
  }

  /** One simulation step, after the player has moved, unless they are carried. */
  step(dt: number, { moveX, moveY }: PlayerActions, cameraYaw: number): void {
    const steering = this.#steering;
    [steering.moveX, steering.moveY, steering.cameraYaw] = [moveX, moveY, cameraYaw];
    this.system.update(dt, this.#sources.player, steering satisfies Steering);
    this.#splash.step(dt);
  }

  /** Poses everything between the last two steps. */
  update(alpha: number, time: number): void {
    const { player } = this.#sources;
    const { position } = player;
    this.#ferryView?.update(alpha, time);
    this.#fishingView.update(position, player.facing, time);
    this.#kiteView.update(position, player.facingAt(alpha), alpha, time);
    this.#seedlings?.update();
    this.#drumView?.update();
    this.#splash.update();
  }

  /** Where the ferryman stands while he is with his boat; null while he waits on the landing. */
  ferryman(alpha: number, time: number): FerrymanPose | null {
    return this.#ferryView?.ferryman(alpha, time) ?? null;
  }

  readonly #onEvent = (event: PastimeEvent, id: PastimeId): void => {
    const { animator, player, progress, onEvent } = this.#sources;
    const { x, y, z } = player.position;
    const [ahead, aside] = [-Math.sin(player.facing), -Math.cos(player.facing)];
    switch (event) {
      case 'bail':
        // Over the side with it.
        animator.startThrow();
        this.#splash.burst(x + aside * 1.5, 0.1, z - ahead * 1.5, 7, 0.34);
        break;
      case 'cast':
      case 'tug':
      case 'beat':
      case 'plant':
        animator.startThrow();
        if (event === 'plant')
          this.#splash.burst(x + ahead * 0.5, y + 0.1, z + aside * 0.5, 4, 0.2);
        break;
      case 'plop':
      case 'bite':
      case 'catch':
      case 'miss': {
        const { float } = this.#fishing;
        this.#splash.burst(float.x, float.y, float.z, event === 'catch' ? 8 : 4, 0.26);
        if (event === 'catch') animator.startWave();
        break;
      }
      case 'done':
        progress.learn(PASTIME_LESSONS[id]);
        break;
      case 'cast-off':
      case 'moored':
      case 'nibble':
      case 'launch':
      case 'landed':
      case 'perch':
      case 'tune':
        break;
    }
    onEvent(event, id);
  };
}
