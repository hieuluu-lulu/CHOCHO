import { Group, type Camera, type Vector3 } from 'three';
import type { LessonId } from '../data/missions';
import type { PastimeId } from '../data/pastimes';
import { DustPuffs } from '../game/entities/Effects/DustPuffs';
import { FishView } from '../game/entities/Fauna/FishView';
import { DrumView } from '../game/entities/Pastimes/DrumView';
import { FeastView } from '../game/entities/Pastimes/FeastView';
import { FerryView, type FerrymanPose } from '../game/entities/Pastimes/FerryView';
import { FishingView } from '../game/entities/Pastimes/FishingView';
import { FootballView } from '../game/entities/Pastimes/FootballView';
import { KiteView } from '../game/entities/Pastimes/KiteView';
import { SkyKites } from '../game/entities/Pastimes/SkyKites';
import { SeedlingsView } from '../game/entities/Pastimes/SeedlingsView';
import { WorshipView } from '../game/entities/Pastimes/WorshipView';
import type { PlayerAnimator } from '../game/entities/Player/PlayerAnimator';
import type { PlayerController } from '../game/entities/Player/PlayerController';
import type { PlayerActions } from '../game/input/PlayerActions';
import type { Spot } from '../game/navigation/Spot';
import { BuffaloRide } from '../game/pastimes/BuffaloRide';
import { Feast } from '../game/pastimes/Feast';
import { Ferry } from '../game/pastimes/Ferry';
import { Fishing } from '../game/pastimes/Fishing';
import type { Bystander } from '../game/pastimes/football/Ball';
import { Football } from '../game/pastimes/football/Football';
import { KiteFlying } from '../game/pastimes/KiteFlying';
import type { Pastime, PastimeEvent, Steering } from '../game/pastimes/Pastime';
import { RicePlanting } from '../game/pastimes/RicePlanting';
import { SchoolDrum } from '../game/pastimes/SchoolDrum';
import { Worship } from '../game/pastimes/Worship';
import type { FaunaSystem } from '../game/systems/FaunaSystem';
import { FishSystem } from '../game/systems/FishSystem';
import { PastimeSystem } from '../game/systems/PastimeSystem';
import type { ProgressSystem } from '../game/systems/ProgressSystem';
import type { RideSystem } from '../game/systems/RideSystem';
import type { Area } from '../game/world/Area';
import { createRandom } from '../utils/createRandom';

/** Fixes what bites, and how drops of water fly. */
const PASTIME_SEED = 31;
/** Fixes how the others on the football field play. */
const FOOTBALL_SEED = 10;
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
  football: 'play-football',
  feast: 'join-feast',
  worship: 'visit-pagoda',
} as const satisfies Record<PastimeId, LessonId>;

export interface PastimeSources {
  readonly area: Area;
  readonly player: PlayerController;
  readonly animator: PlayerAnimator;
  readonly ride: RideSystem;
  readonly fauna: FaunaSystem;
  /** Where the dogs are: a ball leaves them alone, as it does every other animal. */
  readonly dogs: readonly Bystander[];
  readonly progress: ProgressSystem;
  /** Told what happens, for whoever makes it heard, and where, if not where the player is. */
  readonly onEvent: (event: PastimeEvent, id: PastimeId, spot: Spot | null) => void;
  /** A fish has jumped, or fallen back into the water, here. */
  readonly onFish: (spot: Spot, fell: boolean) => void;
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
  readonly #kite: KiteFlying;
  readonly #kiteView: KiteView;
  readonly #skyKites: SkyKites;
  readonly #seedlings: SeedlingsView | null;
  readonly #drumView: DrumView | null;
  readonly #football: FootballView | null;
  readonly #ball: Spot | null;
  readonly #feastView: FeastView;
  readonly #worship: Worship;
  readonly #worshipView: WorshipView;
  readonly #splash: DustPuffs;
  readonly #fish: FishSystem;
  readonly #fishView: FishView;
  readonly #steering = { moveX: 0, moveY: 0, cameraYaw: 0 };

  constructor(sources: PastimeSources) {
    this.#sources = sources;
    const { area, ride, fauna, dogs, progress } = sources;
    const { ferry, boat, fishing, kites, drum, planting, football, feast, worship } = area.pastimes;
    const random = createRandom(PASTIME_SEED);
    this.#splash = new DustPuffs(random, SPLASH);
    this.#fishing = new Fishing(fishing, random, this.#onEvent);
    this.#kite = new KiteFlying(kites, this.#onEvent);
    const meal = new Feast(feast, this.#onEvent);
    this.#worship = new Worship(worship, this.#onEvent);
    const all: Pastime[] = [this.#fishing, this.#kite, meal, this.#worship];
    this.#ferry = ferry
      ? new Ferry(ferry, ride, () => progress.hasLesson(PASTIME_LESSONS.ferry), this.#onEvent)
      : null;
    const beaten = drum ? new SchoolDrum(drum, this.#onEvent) : null;
    const paddy = planting ? new RicePlanting(planting, this.#onEvent) : null;
    const animals = [...dogs, ...fauna.bystanders.map(({ body }) => body)];
    const match = football
      ? new Football(football, animals, createRandom(FOOTBALL_SEED), this.#onEvent)
      : null;
    if (match) for (const solid of match.solids) area.world.addMover(solid, match.range);
    for (const pastime of [this.#ferry, beaten, paddy, match]) if (pastime) all.push(pastime);
    all.push(new BuffaloRide(fauna.buffaloes, area.world, this.#onEvent));
    this.system = new PastimeSystem(all);

    this.#ferryView = this.#ferry && boat ? new FerryView(this.#ferry, boat) : null;
    this.#fishingView = new FishingView(this.#fishing);
    this.#kiteView = new KiteView(this.#kite);
    this.#skyKites = new SkyKites(kites);
    this.#seedlings = paddy ? new SeedlingsView(paddy) : null;
    this.#drumView = beaten ? new DrumView(beaten) : null;
    this.#ball = match?.ball.position ?? null;
    this.#football = match && football ? new FootballView(match, football) : null;
    this.#feastView = new FeastView(meal);
    this.#worshipView = new WorshipView(this.#worship, worship);
    this.#fish = new FishSystem(area.waters, this.#onRipple);
    this.#fishView = new FishView(this.#fish);
    this.object.name = 'pastimes';
    for (const view of [
      this.#ferryView,
      this.#fishingView,
      this.#kiteView,
      this.#skyKites,
      this.#seedlings,
      this.#drumView,
      this.#football,
      this.#feastView,
      this.#worshipView,
      this.#fishView,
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

  /** Where whoever is at a rite looks, for the camera: at the burner or the altar. */
  get devotion(): number | null {
    const { active, place } = this.#worship;
    return active && place ? place.yaw : null;
  }

  /** The kite that the player flies, for the camera; null while there is none. */
  get flying(): Vector3 | null {
    return this.#kite.active ? this.#kite.position : null;
  }

  /** At the pagoda: how deep the player bows, or how high they raise what they bring. */
  get gesture(): number {
    return this.#worship.gesture;
  }

  /** Where one goes to learn something that a pastime teaches. */
  spotsFor(lesson: LessonId): readonly Spot[] {
    const { ferry, fishing, kites, drum, planting, football, feast, worship } =
      this.#sources.area.pastimes;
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
      case 'play-football':
        return football ? [{ x: football.x, z: (football.north + football.south) / 2 }] : [];
      case 'join-feast':
        // First over the river, for whoever is still on this side of it.
        return ferry && this.#ferry?.side === 'village' ? [ferry.village.board] : feast;
      case 'visit-pagoda':
        // What is still to be done there.
        return worship.filter(({ rite }) => !this.#worship.has(rite));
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

  /** What the button that throws sandals does while the hands are full. */
  interactOther(): void {
    this.system.interactOther(this.#sources.player);
  }

  /** One simulation step, after the player has moved, unless they are carried. */
  step(dt: number, { moveX, moveY }: PlayerActions, cameraYaw: number): void {
    const steering = this.#steering;
    [steering.moveX, steering.moveY, steering.cameraYaw] = [moveX, moveY, cameraYaw];
    this.system.update(dt, this.#sources.player, steering satisfies Steering);
    this.#football?.step(dt);
    this.idle(dt);
  }

  /** What goes on by itself, also behind the title: the fish. */
  idle(dt: number): void {
    this.#splash.step(dt);
    this.#fish.update(dt, this.#sources.player.position, this.#fishing.bait);
  }

  /** Poses everything between the last two steps. */
  update(alpha: number, time: number): void {
    const { player, animator } = this.#sources;
    const { position } = player;
    this.#ferryView?.update(alpha, time);
    this.#fishingView.update(position, player.facing, time);
    this.#feastView.update(position, player.facingAt(alpha), animator.pose);
    this.#worshipView.update(position, player.facingAt(alpha), animator.pose, time);
    this.#kiteView.update(position, player.facingAt(alpha), alpha, time);
    this.#seedlings?.update();
    this.#drumView?.update();
    this.#splash.update();
  }

  /** Leaves out what the camera cannot see. Call after it has been placed. */
  cull(alpha: number, time: number, camera: Camera): void {
    this.#football?.update(alpha, camera);
    this.#worshipView.drift(this.#sources.player.position, time, camera);
    this.#fishView.update(alpha, time, camera);
    this.#skyKites.update(time, camera);
  }

  setOutlineDistance(distance: number): void {
    this.#football?.setOutlineDistance(distance);
  }

  describe(info: Record<string, number | string | boolean>): void {
    this.system.describe(info);
    this.#fish.describe(info);
  }

  dispose(): void {
    this.#football?.dispose();
    this.#kiteView.dispose();
    this.#skyKites.dispose();
    this.#fishView.dispose();
    this.#worshipView.dispose();
  }

  /** Where the ferryman stands while he is with his boat; null while he waits on the landing. */
  ferryman(alpha: number): FerrymanPose | null {
    return this.#ferryView?.ferryman(alpha) ?? null;
  }

  /** Water flies where a fish jumps, and more of it where it falls back in. */
  readonly #onRipple = (x: number, y: number, z: number, fell: boolean): void => {
    this.#fishView.ripple(x, y, z, fell);
    this.#splash.burst(x, y, z, fell ? 5 : 3, fell ? 0.22 : 0.15);
    this.#sources.onFish({ x, z }, fell);
  };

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
      case 'reel':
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
      case 'eat':
        animator.startBite();
        break;
      case 'swing':
        animator.startKick();
        break;
      case 'goal':
        animator.startWave();
        break;
      case 'done':
        progress.learn(PASTIME_LESSONS[id]);
        break;
      case 'stroke':
        for (const side of [-1, 1] as const) {
          const blade = this.#ferryView?.bladeAt(side);
          if (blade) this.#splash.burst(blade.x, 0.02, blade.z, 3, 0.2);
        }
        break;
      case 'cast-off':
      case 'moored':
      case 'serve':
      case 'nibble':
      case 'launch':
      case 'landed':
      case 'perch':
      case 'tune':
      case 'whistle':
      case 'kick':
      case 'touch':
      case 'post':
      case 'save':
      case 'conceded':
      case 'won':
      case 'lost':
      case 'light':
      case 'shake':
      case 'burn':
      case 'bow':
      case 'raise':
      case 'offer':
        break;
    }
    // The others go on playing football while the player is somewhere else.
    onEvent(event, id, id === 'football' ? this.#ball : null);
  };
}
