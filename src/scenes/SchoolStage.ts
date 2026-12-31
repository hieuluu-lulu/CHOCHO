import { Group, Vector3, type Camera } from 'three';
import type { VillageHour } from '../data/evening';
import { SCHOOL } from '../data/school';
import { createToneRamp } from '../game/entities/celShading';
import { SchoolPeopleView } from '../game/entities/School/SchoolPeopleView';
import { SchoolThingsView } from '../game/entities/School/SchoolThingsView';
import type { Spot } from '../game/navigation/Spot';
import type { WaysHome } from '../game/pastimes/group/Homegoers';
import { passersOf } from '../game/pastimes/group/PassingBody';
import type { CollisionWorld } from '../game/physics/CollisionWorld';
import { School } from '../game/school/School';
import type { SchoolPlan } from '../game/school/SchoolPlan';
import type { Hush } from '../game/systems/Hush';
import type { Passerby } from '../game/systems/Passerby';
import { MovingPosts } from './MovingPosts';
import { AT_ONCE, type Works } from '../utils/Works';

/** From farther away than this nobody of the school is seen, nor whether they have a shadow. */
const SIGHT = { drawn: 125, shadow: 34 } as const;
/** Some of them hear a bell sooner than others. */
const PASSING_SEED = 61;
/** Nobody of them stands on a bench, or on anything else that is higher than a step. */
const STEP = 0.3;

export interface SchoolStageSources {
  readonly plan: SchoolPlan;
  readonly world: CollisionWorld;
  readonly hush: Hush;
  readonly ways: WaysHome | null;
  readonly hour: () => VillageHour | null;
  /** Whether it is Tết, and nobody has to go to school. */
  readonly holiday: () => boolean;
  readonly player: () => Spot;
  readonly onStroke: (spot: Spot) => void;
  readonly onCheer: (spot: Spot) => void;
  /** What does not have to be made in the same breath as the rest. */
  readonly works?: Works;
}

/** Trường làng in a scene: its pupils and whoever looks after them, and all they have with them. */
export class SchoolStage {
  readonly object = new Group();
  readonly school: School;
  readonly #sources: SchoolStageSources;
  readonly #tones = createToneRamp();
  // Made before anybody looks, see `works`.
  #people!: SchoolPeopleView;
  #things!: SchoolThingsView;
  readonly #posts: MovingPosts;
  readonly #middle: Vector3;
  /** Everybody of the school, for a bicycle that rings: in class one gets up only for the wheel. */
  readonly passersby: readonly Passerby[];

  constructor(sources: SchoolStageSources) {
    this.#sources = sources;
    const { plan, world, hush, ways, onStroke, onCheer } = sources;
    this.school = new School({ plan, world, hush, ways, onStroke, onCheer });
    const { room, yard, games, keeper } = plan;
    const floorAt = (x: number, z: number): number => {
      const { minX, maxX, minZ, maxZ } = room.within;
      if (x > minX && x < maxX && z > minZ && z < maxZ) return room.floor;
      return world.groundHeight(x, z, 0.1, world.terrainHeight(x, z) + STEP);
    };
    const seats = { room: room.seat, bench: games.bench.seat, stool: keeper.seat };
    (sources.works ?? AT_ONCE).soon(() => {
      this.#people = new SchoolPeopleView(this.school, seats, this.#tones, floorAt);
      this.#things = new SchoolThingsView(this.school, plan, this.#people, this.#tones, floorAt);
      this.object.add(this.#people.object, this.#things.object);
    });
    this.#posts = new MovingPosts(world, yard, SCHOOL.pupils.length + 2);
    this.passersby = passersOf(this.school.everybody, {
      ...{ seed: PASSING_SEED, floorAt },
      gone: (index) => this.school.isAway(index),
      ease: { lesson: 'settled', teach: 'settled', read: 'settled', rest: 'settled' },
    });
    this.#middle = new Vector3((yard.minX + yard.maxX) / 2, 1, (yard.minZ + yard.maxZ) / 2);
    this.object.name = 'school';
  }

  setOutlineDistance(distance: number): void {
    this.#people.setOutlineDistance(distance);
  }

  step(dt: number): void {
    const { school } = this;
    const { hour, holiday, player } = this.#sources;
    school.step(dt, holiday() ? SCHOOL.holiday : (hour()?.time ?? 0), player());
    this.#people.step(dt);
    school.everybody.forEach(({ body, mood }, index) => {
      // Whoever sits is no more in the way than what they sit on, and nobody bumps into a runner.
      const passes = ['running', 'lesson', 'read', 'chase', 'rest'].includes(mood);
      this.#posts.put(index, body, !passes && !school.isAway(index));
    });
  }

  /** Shows them all, as far as the camera sees them. Call after it has been placed. */
  cull(alpha: number, camera: Camera): void {
    const away = this.#middle.distanceTo(camera.position);
    this.object.visible = away < SIGHT.drawn;
    if (!this.object.visible) return;
    this.#people.update(alpha, camera);
    this.#things.setShadow(away < SIGHT.shadow);
    this.#things.update();
  }

  describe(info: Record<string, number | string | boolean>): void {
    const { school } = this;
    info['school.part'] = school.part;
    info['school.present'] = school.pupils.filter((_, index) => !school.isAway(index)).length;
    info['school.moods'] = school.pupils.map(({ mood }) => mood).join(' ');
    info['school.teacher'] = school.teacher.mood;
    info['school.keeper'] = school.keeper.walker.mood;
    info['school.stage'] = school.classwork.stage.what;
    info['school.greeting'] = school.classwork.greeting < Infinity;
  }

  dispose(): void {
    this.#people.dispose();
    this.#things.dispose();
    this.#tones.dispose();
  }
}
