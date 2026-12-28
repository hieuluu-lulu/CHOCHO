import { Group, MathUtils, Vector3 } from 'three';
import { APPETITE_CONFIG, DINNER } from '../../data/appetite';
import { FEAST_CONFIG } from '../../data/feast';
import { FIGURE_LOOKS } from '../../data/figureLooks';
import type { TableSight } from '../../game/camera/TableSight';
import { FeastView, type Diner } from '../../game/entities/Pastimes/FeastView';
import { PlayerAnimator, type PlayerPose } from '../../game/entities/Player/PlayerAnimator';
import type { Errand } from '../../game/entities/Villager/VillagersView';
import type { Villager } from '../../game/entities/Villager/Villager';
import type { Spot } from '../../game/navigation/Spot';
import { Feast } from '../../game/pastimes/Feast';
import type { OnPastime } from '../../game/pastimes/Pastime';
import { MealCompany } from '../../game/systems/MealCompany';
import type { Voices } from '../../game/systems/Voices';
import type { AreaLife } from '../../game/world/AreaLife';
import type { LifePart } from './LifePart';

/** So high over the table one looks at it: over the bowls, under the ceiling. */
const ROUND = { pitch: 0.72, lift: -0.55 } as const;
/** Her arm goes out to the dish while something flies into the player's bowl. */
const SERVES = { arm: 1.45, elbow: 0.25, spread: -0.1, lean: 0.3 } as const;

export interface MealStageSources {
  readonly place: NonNullable<AreaLife['meal']>;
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
 * down with them, and puts things into their bowl. At night it has been kept for them.
 */
export class MealStage implements LifePart {
  readonly object = new Group();
  readonly pastimes: readonly [Feast];
  readonly #sources: MealStageSources;
  readonly #view: FeastView;
  readonly #company: MealCompany | null;
  readonly #motherView: FeastView | null;
  readonly #animator = new PlayerAnimator();
  readonly #motion: {
    horizontalSpeed: number;
    readonly grounded: true;
    posture: 'dining' | null;
  } = { horizontalSpeed: 0, grounded: true, posture: null };
  /** Where she is while she is away from her place; the same object every time. */
  readonly #errand: { position: Vector3; yaw: number; pose: PlayerPose; speed: number };
  /** What she has in her bowl, for whoever shows it. */
  readonly #diner: Diner;
  readonly #floor: number;
  readonly #sights: readonly TableSight[];
  #chewing = 0;
  #served = 0;
  #said = false;

  constructor(sources: MealStageSources) {
    this.#sources = sources;
    const { place, mother, emit } = sources;
    const { stools, seats } = place;
    const feast = new Feast(stools, emit, undefined, undefined, DINNER);
    this.pastimes = [feast];
    this.#view = new FeastView(feast);
    this.#floor = stools[0]?.floor ?? 0;
    const { x, z } = stools[0]?.table ?? { x: 0, z: 0 };
    const middle = new Vector3(x, this.#floor, z);
    this.#sights = place.views.map((yaw) => ({ middle, yaw, ...ROUND }));
    this.#errand = {
      ...{ position: new Vector3(), yaw: 0, speed: 0 },
      pose: this.#animator.pose,
    };
    this.object.name = 'meal';
    this.object.add(this.#view.object);
    const [chewing, company] = [
      (): number => this.#chewing,
      (): MealCompany | null => this.#company,
    ];
    this.#diner = {
      get active() {
        return company()?.seated ?? false;
      },
      get chewing() {
        return chewing();
      },
      ...{ phase: 'eating', spot: null, dish: 'soup', dishes: feast.dishes, gauge: 1, served: 1 },
    };
    this.#company = mother
      ? new MealCompany({ y: this.#floor, ...spotOf(mother) }, seats, () => {
          this.#chewing = 1;
          this.#animator.startBite();
        })
      : null;
    this.#motherView = this.#company ? new FeastView(this.#diner, FIGURE_LOOKS.mother.scale) : null;
    if (this.#motherView) this.object.add(this.#motherView.object);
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
    return this.#company?.away ?? false;
  }

  step(dt: number): void {
    const [feast] = this.pastimes;
    const { asleep, motherIsFree, voices } = this.#sources;
    this.#chewing = Math.max(this.#chewing - dt / FEAST_CONFIG.chew, 0);
    const company = this.#company;
    const table = feast.spot;
    if (!table) this.#said = false;
    else if (!this.#said) {
      this.#said = true;
      const line = asleep() || !company || !motherIsFree() ? 'kept' : 'dinner';
      voices.say({ who: 'me', line, tone: 'kind' }, APPETITE_CONFIG.says);
    }
    if (!company) return;
    company.step(dt, table, motherIsFree());
    const motion = this.#motion;
    motion.horizontalSpeed = company.speed;
    motion.posture = company.sits > 0.4 ? 'dining' : null;
    this.#animator.step(dt, motion);
    const serves = feast.phase === 'serving' && company.seated ? 1 : 0;
    this.#served = MathUtils.damp(this.#served, serves, 9, dt);
  }

  update(alpha: number): void {
    const { player, pose } = this.#sources;
    this.#view.update(player.position, player.facingAt(alpha), pose);
    const [company, view] = [this.#company, this.#motherView];
    if (!company?.away || !view) {
      if (view) view.object.visible = false;
      return;
    }
    const errand = this.#errand;
    errand.position.set(
      MathUtils.lerp(company.previousX, company.x, alpha),
      this.#floor + company.height,
      MathUtils.lerp(company.previousZ, company.z, alpha),
    );
    errand.yaw = company.yaw;
    errand.speed = company.speed;
    const mine = this.#animator.pose;
    mine.rightArm = MathUtils.lerp(mine.rightArm, SERVES.arm, this.#served);
    mine.rightElbow = MathUtils.lerp(mine.rightElbow, SERVES.elbow, this.#served);
    mine.rightArmSpread = MathUtils.lerp(mine.rightArmSpread, SERVES.spread, this.#served);
    mine.lean = MathUtils.lerp(mine.lean, SERVES.lean, this.#served);
    view.update(errand.position, errand.yaw, mine);
  }

  /** Where mother is to be shown while she eats along; null while she is at her place. */
  get mother(): Errand | null {
    return this.motherAway ? this.#errand : null;
  }

  cull(): void {
    // It is no larger than a bowl.
  }

  describe(info: Record<string, number | string | boolean>): void {
    info['meal.mother'] = this.motherAway;
    info['meal.company'] = this.#company?.seated ?? false;
  }

  reset(): void {
    this.#company?.reset();
    this.#said = false;
  }

  dispose(): void {
    // Everything here goes with the scene.
  }
}

/** Where she stands on any other day. */
function spotOf({ placement }: Villager): Spot & { readonly facing: number } {
  const { x, z, facing } = placement;
  return { x, z, facing };
}
