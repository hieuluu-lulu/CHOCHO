import { Group, Vector3, type Camera } from 'three';
import { createToneRamp } from '../game/entities/celShading';
import { LionView } from '../game/entities/Tet/LionView';
import { TroupeView } from '../game/entities/Tet/TroupeView';
import type { Spot } from '../game/navigation/Spot';
import type { Beat } from '../game/pastimes/tet/drumTune';
import { PassingBody } from '../game/pastimes/group/PassingBody';
import { LionTroupe } from '../game/pastimes/tet/LionTroupe';
import type { ParadeRoute } from '../game/pastimes/tet/parade';
import { PassingLion } from '../game/pastimes/tet/PassingLion';
import type { CollisionWorld } from '../game/physics/CollisionWorld';
import type { Hush } from '../game/systems/Hush';
import type { Ease, Passerby } from '../game/systems/Passerby';
import { MovingPosts } from './MovingPosts';

const SIGHT = 80;
const SHADOW = 30;
const FLOOR = 0.6;
/** How far to either side of its way the troupe may be. */
const ROOM = 6;
/** The two in the lion are broader than others under their cloth. */
const BROAD = 0.42;

export interface LionSources {
  readonly route: ParadeRoute;
  readonly world: CollisionWorld;
  readonly hush: Hush;
  /** Whether it is Tết at all. */
  readonly on: () => boolean;
  readonly onBeat: (what: Beat, spot: Spot) => void;
}

/** Múa lân in a scene: the troupe on its way along the road, and what it looks like. */
export class LionStage {
  readonly object = new Group();
  readonly troupe: LionTroupe;
  readonly #sources: LionSources;
  readonly #tones = createToneRamp();
  readonly #lion: LionView;
  readonly #people: TroupeView;
  readonly #posts: MovingPosts;
  /** The troupe, for a bicycle that rings: it dances on beside the road until that has passed. */
  readonly passersby: readonly Passerby[];
  readonly #middle = new Vector3();
  #outlineDistance = 36;

  constructor(sources: LionSources) {
    this.#sources = sources;
    const { route, world, hush, on, onBeat } = sources;
    this.troupe = new LionTroupe({ route, sees: (x, z) => hush.sees(x, z), onBeat });
    this.#lion = new LionView(this.troupe, this.#tones, this.#floorAt);
    this.#people = new TroupeView(this.troupe, this.#tones, this.#floorAt);
    const { west, east, z } = route;
    const ground = {
      ...{ minX: west - ROOM, maxX: east + ROOM },
      ...{ minZ: z - ROOM, maxZ: z + ROOM },
    };
    // The two in the lion come first.
    this.#posts = new MovingPosts(world, ground, 2 + this.troupe.people.length, (index) =>
      index < 2 ? BROAD : undefined,
    );
    const isOut = (): boolean => on() && this.troupe.out;
    this.passersby = [
      new PassingLion(this.troupe, this.#floorAt, isOut),
      ...this.troupe.people.map((body, index) => {
        const ease = (): Ease | null => (isOut() ? 'nimble' : null);
        return new PassingBody(body, { seed: index + 1, floorAt: this.#floorAt, ease });
      }),
    ];
    this.object.name = 'lion-stage';
    this.object.add(this.#lion.object, this.#people.object);
  }

  setOutlineDistance(distance: number): void {
    this.#outlineDistance = distance;
    this.#people.setOutlineDistance(distance);
  }

  /** The days of Tết are over: nobody bumps into a lion that is not there. */
  leave(): void {
    this.#posts.clear();
  }

  step(dt: number, hour: number): void {
    const { troupe } = this;
    troupe.step(dt, hour);
    const { front, rear, out, people } = troupe;
    this.#posts.put(0, front, out);
    this.#posts.put(1, rear, out);
    people.forEach((person, index) => {
      this.#posts.put(2 + index, person, out);
    });
    if (!out) return;
    this.#lion.step(dt);
    this.#people.step(dt);
  }

  cull(alpha: number, time: number, camera: Camera): void {
    const { front, out } = this.troupe;
    const away = this.#middle.set(front.x, 1, front.z).distanceTo(camera.position);
    this.object.visible = out && away < SIGHT;
    if (!this.object.visible) return;
    this.#lion.setDetail(away < this.#outlineDistance, away < SHADOW);
    this.#lion.update(alpha, time);
    this.#people.update(alpha, camera);
  }

  dispose(): void {
    this.#people.dispose();
    this.#tones.dispose();
  }

  readonly #floorAt = (x: number, z: number): number =>
    this.#sources.world.groundHeight(x, z, 0.1, FLOOR);
}
