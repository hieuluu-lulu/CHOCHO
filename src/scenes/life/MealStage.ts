import { Group, Vector3 } from 'three';
import { APPETITE_CONFIG, DINNER } from '../../data/appetite';
import { FIGURE_LOOKS } from '../../data/figureLooks';
import type { TableSight } from '../../game/camera/TableSight';
import { FeastView } from '../../game/entities/Pastimes/FeastView';
import type { PlayerPose } from '../../game/entities/Player/PlayerAnimator';
import type { Errand } from '../../game/entities/Villager/VillagersView';
import type { Villager } from '../../game/entities/Villager/Villager';
import type { Spot } from '../../game/navigation/Spot';
import { Feast } from '../../game/pastimes/Feast';
import type { OnPastime, Performer } from '../../game/pastimes/Pastime';
import type { Voices } from '../../game/systems/Voices';
import type { HomeMeal } from '../../game/world/AreaLife';
import type { LifePart } from './LifePart';
import { TableMate } from './TableMate';

/** So high over the table one looks at it: over the bowls, under the ceiling. */
const ROUND = { pitch: 0.72, lift: -0.55 } as const;

export interface MealStageSources {
  /** The table where the player lives: it may come to say something else, once they have `moved`. */
  readonly place: HomeMeal;
  /** Mother, wherever she is; null in an area without her. */
  readonly mother: Villager | null;
  /** Whether she could leave what she does: up, at her place, and in no talk. */
  readonly motherIsFree: () => boolean;
  readonly player: { readonly position: Vector3; readonly facingAt: (alpha: number) => number };
  readonly pose: PlayerPose;
  readonly asleep: () => boolean;
  readonly voices: Voices;
  readonly emit: OnPastime;
}

/**
 * Cơm nhà, in a scene: the player sits down at the table in the kitchen, and mother comes, sits
 * down with them, and puts things into their bowl. At night it has been kept for them. Nobody
 * sits down here but whoever lives here.
 */
export class MealStage implements LifePart {
  readonly object = new Group();
  readonly pastimes: readonly [Feast];
  readonly #sources: MealStageSources;
  readonly #view: FeastView;
  readonly #mother: TableMate | null;
  /** The middle of the table, and how it is seen from each stool. */
  readonly #middle = new Vector3();
  readonly #sights: { readonly middle: Vector3; yaw: number; pitch: number; lift: number }[];
  #said = false;

  constructor(sources: MealStageSources) {
    this.#sources = sources;
    const { place, mother, emit } = sources;
    const { stools, seats, views } = place;
    const feast = new Feast(stools, emit, undefined, undefined, DINNER);
    this.pastimes = [feast];
    this.#view = new FeastView(feast);
    this.#sights = views.map((yaw) => ({ middle: this.#middle, yaw, ...ROUND }));
    this.object.name = 'meal';
    this.object.add(this.#view.object);
    this.#mother = mother
      ? new TableMate({
          post: postOf(mother),
          floor: stools[0]?.floor ?? 0,
          ...{ seats, dishes: feast.dishes, scale: FIGURE_LOOKS.mother.scale },
        })
      : null;
    if (this.#mother) this.object.add(this.#mother.object);
    this.moved();
  }

  /** The table, for whoever is hungry and looks for the way home. */
  get spots(): readonly Spot[] {
    return this.#sources.place.stools;
  }

  /** From where the player sees the table, and mother at it; null while they do not eat. */
  get sight(): TableSight | null {
    const { spot } = this.pastimes[0];
    return spot ? (this.#sights[this.#sources.place.stools.indexOf(spot)] ?? null) : null;
  }

  /** Whether mother is anywhere but at her own place. */
  get motherAway(): boolean {
    return this.#mother?.away ?? false;
  }

  /** The player gets up from the table, if they sit at it. */
  clear(player: Performer): void {
    this.pastimes[0].getUp(player);
    this.reset();
  }

  /** The table, and mother with it, are somewhere else from now on. */
  moved(): void {
    const { place, mother } = this.#sources;
    const { floor = 0, table } = place.stools[0] ?? { table: { x: 0, z: 0 } };
    this.#middle.set(table.x, floor, table.z);
    this.#sights.forEach((sight, index) => {
      sight.yaw = place.views[index] ?? sight.yaw;
    });
    if (mother) this.#mother?.moved(postOf(mother));
  }

  step(dt: number): void {
    const [feast] = this.pastimes;
    const { asleep, motherIsFree, voices } = this.#sources;
    const table = feast.spot;
    if (!table) this.#said = false;
    else if (!this.#said) {
      this.#said = true;
      const line = asleep() || !this.#mother || !motherIsFree() ? 'kept' : 'dinner';
      voices.say({ who: 'me', line, tone: 'kind' }, APPETITE_CONFIG.says);
    }
    this.#mother?.step(dt, table, motherIsFree(), feast.phase === 'serving');
  }

  update(alpha: number): void {
    const { player, pose } = this.#sources;
    this.#view.update(player.position, player.facingAt(alpha), pose);
    this.#mother?.update(alpha);
  }

  /** Where mother is to be shown while she eats along; null while she is at her place. */
  get mother(): Errand | null {
    return this.#mother?.errand ?? null;
  }

  cull(): void {
    // It is no larger than a bowl.
  }

  describe(info: Record<string, number | string | boolean>): void {
    info['meal.mother'] = this.motherAway;
    info['meal.company'] = this.#mother?.seated ?? false;
  }

  reset(): void {
    this.#mother?.reset();
    this.#said = false;
  }

  dispose(): void {
    // Everything here goes with the scene.
  }
}

/** Where she stands on any other day. */
function postOf({ post }: Villager): { x: number; z: number; facing: number } {
  return { x: post.x, z: post.z, facing: post.yaw };
}
