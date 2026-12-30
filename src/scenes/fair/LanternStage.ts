import { Group, type Vector3 } from 'three';
import type { Crafted, LanternKind } from '../../data/fair';
import type { TableSight } from '../../game/camera/TableSight';
import { CraftView, type Craft } from '../../game/entities/Fair/CraftView';
import { SpareLanterns } from '../../game/entities/Fair/SpareLanterns';
import type { PlayerPose } from '../../game/entities/Player/PlayerAnimator';
import type { Spot } from '../../game/navigation/Spot';
import type { FairPlace } from '../../game/pastimes/fair/FairPlace';
import { LanternMaking } from '../../game/pastimes/fair/LanternMaking';
import { LanternWalking } from '../../game/pastimes/fair/LanternWalking';
import type { Fellow } from '../../game/pastimes/group/Fellow';
import type { OnPastime, Pastime } from '../../game/pastimes/Pastime';
import type { CollisionWorld } from '../../game/physics/CollisionWorld';
import type { FairNight } from '../../game/systems/FairNight';
import { CraftSight } from './CraftSight';
import type { MakersStage } from './MakersStage';

export interface LanternStageSources {
  readonly place: FairPlace;
  readonly world: CollisionWorld;
  readonly night: FairNight;
  /** Those who make lanterns on the mat; null where there are none. */
  readonly makers: () => Pick<MakersStage, 'present' | 'serve' | 'light'> | null;
  readonly fellows: () => readonly Fellow[];
  /** What friends make there. */
  readonly crafts: () => readonly Craft[];
  readonly emit: OnPastime;
}

const ELBOWS = 0.6;
const FOOT = 0.1;
const STEP_UP = 0.9;

/** The lantern that the player makes at the fair, in a scene: the work on the mat, and what it is. */
export class LanternStage {
  readonly object = new Group();
  readonly making: LanternMaking;
  readonly walking: LanternWalking;
  readonly pastimes: readonly Pastime[];
  readonly #sources: LanternStageSources;
  readonly #view: CraftView;
  readonly #sight: CraftSight;
  readonly #spares = new SpareLanterns();

  constructor(sources: LanternStageSources) {
    this.#sources = sources;
    const { place, world, night, makers, fellows, emit } = sources;
    this.making = new LanternMaking({
      ...{ place, night, emit },
      floorAt: (x, z) => world.groundHeight(x, z, FOOT, world.terrainHeight(x, z) + STEP_UP),
      taken: ({ x, z }) =>
        fellows().some(({ feet }) => Math.hypot(feet.x - x, feet.z - z) < ELBOWS),
      helped: () => makers()?.present ?? false,
    });
    this.walking = new LanternWalking({
      ...{ place, night, emit },
      held: () => this.making.held !== null,
    });
    this.pastimes = [this.making, this.walking];
    this.#view = new CraftView(this.making);
    this.#sight = new CraftSight(this.making);
    this.object.name = 'lantern-stage';
    this.object.add(this.#view.object, this.#spares.object);
  }

  /** Which lantern the player has made, and carries; null for none. */
  get held(): LanternKind | null {
    return this.making.held;
  }

  /** The one that they hold up on the mat, once its candle burns; null before and after that. */
  get lit(): LanternKind | null {
    return this.making.lit;
  }

  /** The one that the player makes just now, for those who look on; null for none. */
  get crafted(): Crafted | null {
    const { active, kind, work } = this.making;
    return active ? { kind, work } : null;
  }

  /** What the player's hands do at the work, in steps; null while they do nothing. */
  get gesture(): number | null {
    return this.making.active ? this.making.work : null;
  }

  /** The work, for the camera; null while nobody is at it. */
  get sight(): TableSight | null {
    return this.#sight.now;
  }

  /** Where one goes to make one, or to walk along with the others. */
  get spots(): readonly Spot[] {
    const { place, night } = this.#sources;
    const { front } = this.walking;
    if (this.held !== null && front) return [front];
    return night.open ? place.mat.seats : [];
  }

  step(dt: number): void {
    this.#view.step(dt);
    this.#spares.step(this.making.spares, dt);
    // Whoever sits there has a match held to their candle, a friend as well as the player.
    const friends = this.making.active ? undefined : this.#sources.crafts()[0];
    this.#sources.makers()?.serve(friends ?? this.#view);
  }

  update(feet: Readonly<Vector3>, yaw: number, pose: PlayerPose): void {
    const light = this.#sources.makers()?.light;
    if (light) this.#view.setLight(light);
    this.#view.update(feet, yaw, pose, this.#sight.turned);
  }

  describe(info: Record<string, number | string | boolean>): void {
    info['lantern.held'] = this.held ?? '';
    info['lantern.laid'] = this.making.laid;
    info['lantern.walked'] = this.walking.walked;
  }

  dispose(): void {
    this.#view.dispose();
    this.#spares.dispose();
  }
}
