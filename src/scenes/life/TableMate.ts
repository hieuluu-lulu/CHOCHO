import { Group, MathUtils, Vector3 } from 'three';
import { FEAST_CONFIG } from '../../data/feast';
import { FeastView, type Diner } from '../../game/entities/Pastimes/FeastView';
import { PlayerAnimator, type PlayerPose } from '../../game/entities/Player/PlayerAnimator';
import type { Errand } from '../../game/entities/Villager/VillagersView';
import type { VillagerPlacement } from '../../game/entities/Villager/Villager';
import type { FeastSpot } from '../../game/pastimes/Feast';
import { MealCompany, type MealSeat } from '../../game/systems/MealCompany';

/** Her arm goes out to the dish while something flies into the bowl of whoever she eats with. */
const SERVES = { arm: 1.45, elbow: 0.25, spread: -0.1, lean: 0.3 } as const;

/** Where she stands on any other day. */
type Post = Pick<VillagerPlacement, 'x' | 'z' | 'facing'>;

export interface TableMateSources {
  readonly post: Post;
  /** How high the floor is, all the way to the table. */
  readonly floor: number;
  /** Where she may sit. The list may come to say something else, once she has `moved`. */
  readonly seats: readonly MealSeat[];
  readonly dishes: Diner['dishes'];
  /** How large she is, for the bowl in her hands. */
  readonly scale: number;
}

/**
 * The mother of a house, as she eats along with her child: she comes to the table, sits down, puts
 * things into the other bowl and eats from her own, and goes back to what she was doing.
 */
export class TableMate {
  readonly object = new Group();
  readonly #from: { x: number; readonly y: number; z: number; facing: number };
  readonly #floor: number;
  readonly #company: MealCompany;
  readonly #view: FeastView;
  readonly #animator = new PlayerAnimator();
  readonly #motion: {
    horizontalSpeed: number;
    readonly grounded: true;
    posture: 'dining' | null;
  } = { horizontalSpeed: 0, grounded: true, posture: null };
  /** Where she is while she is away from her place; the same object every time. */
  readonly #errand: { position: Vector3; yaw: number; pose: PlayerPose; speed: number };
  #chewing = 0;
  #served = 0;

  constructor({ post, floor, seats, dishes, scale }: TableMateSources) {
    const { x, z, facing } = post;
    this.#from = { x, y: floor, z, facing };
    this.#floor = floor;
    this.#errand = {
      ...{ position: new Vector3(), yaw: 0, speed: 0 },
      pose: this.#animator.pose,
    };
    this.#company = new MealCompany(this.#from, seats, () => {
      this.#chewing = 1;
      this.#animator.startBite();
    });
    const [company, chewing] = [this.#company, (): number => this.#chewing];
    const diner: Diner = {
      get active() {
        return company.seated;
      },
      get chewing() {
        return chewing();
      },
      ...{ phase: 'eating', spot: null, dish: 'soup', dishes, gauge: 1, served: 1 },
    };
    this.#view = new FeastView(diner, scale);
    this.object.add(this.#view.object);
  }

  /** Whether she is anywhere but at her own place. */
  get away(): boolean {
    return this.#company.away;
  }

  get seated(): boolean {
    return this.#company.seated;
  }

  /** Where she is to be shown meanwhile; null while she is at her place. */
  get errand(): Errand | null {
    return this.away ? this.#errand : null;
  }

  /** She has another place from now on, and goes back there at once. */
  moved({ x, z, facing }: Post): void {
    Object.assign(this.#from, { x, z, facing });
    this.reset();
  }

  /**
   * One step. `table` is where whoever she eats with sits, null while they do not; `free` whether
   * she could come, and `serves` whether something is on its way into their bowl.
   */
  step(dt: number, table: FeastSpot | null, free: boolean, serves: boolean): void {
    const [company, motion] = [this.#company, this.#motion];
    this.#chewing = Math.max(this.#chewing - dt / FEAST_CONFIG.chew, 0);
    company.step(dt, table, free);
    motion.horizontalSpeed = company.speed;
    motion.posture = company.sits > 0.4 ? 'dining' : null;
    this.#animator.step(dt, motion);
    this.#served = MathUtils.damp(this.#served, serves && company.seated ? 1 : 0, 9, dt);
  }

  update(alpha: number): void {
    const company = this.#company;
    if (!company.away) {
      this.#view.object.visible = false;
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
    const { pose } = this.#animator;
    pose.rightArm = MathUtils.lerp(pose.rightArm, SERVES.arm, this.#served);
    pose.rightElbow = MathUtils.lerp(pose.rightElbow, SERVES.elbow, this.#served);
    pose.rightArmSpread = MathUtils.lerp(pose.rightArmSpread, SERVES.spread, this.#served);
    pose.lean = MathUtils.lerp(pose.lean, SERVES.lean, this.#served);
    this.#view.update(errand.position, errand.yaw, pose);
  }

  reset(): void {
    this.#company.reset();
  }
}
