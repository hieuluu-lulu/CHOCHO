import { Group, type Camera, type Color, type DataTexture, type Vector3 } from 'three';
import { FIGURE_LOOKS } from '../../../data/figureLooks';
import { QUALITY_PRESETS } from '../../../data/settings';
import { SPEAKER_LOOKS, type SpeakerId } from '../../../data/story';
import { ViewCuller } from '../../rendering/ViewCuller';
import { Figure } from '../Figure/Figure';
import { holdOut } from '../Figure/dealPoses';
import { lounge } from '../Figure/sleepPoses';
import { createPose, PlayerAnimator, type PlayerPose } from '../Player/PlayerAnimator';
import type { Villager } from './Villager';

interface VillagerView {
  readonly villager: Villager;
  readonly figure: Figure;
  readonly animator: PlayerAnimator;
  /** What the animator goes by: they stand, unless they are on their way somewhere. */
  readonly motion: { horizontalSpeed: number; readonly grounded: true };
  /** Whether they are behind the door of their house, in bed. */
  hidden: boolean;
}

/** Where somebody is while they are away from their place, e.g. at the stern of a boat. */
export interface Errand {
  readonly position: Vector3;
  readonly yaw: number;
  /** What they are doing there; as they stand at home if null. */
  readonly pose: PlayerPose | null;
  /** How fast they walk; 0 for whoever stands there. */
  readonly speed?: number;
}

/** Seconds that a fright lasts. */
const STARTLED = 1.1;
/** A person and their shadow fit into a sphere of this size around their feet. */
const CULL_RADIUS = 4;
/** People further away than this are specks in the haze, and not worth their triangles. */
const DRAW_DISTANCE = 60;
/** And a shadow is only cast where the light around the player reaches. */
const SHADOW_DISTANCE = 40;

/**
 * Shows the people of an area: one figure each, breathing, turning to whoever comes near and
 * waving when spoken to. It only reads the villagers.
 */
export class VillagersView {
  readonly object = new Group();
  readonly #views: readonly VillagerView[];
  readonly #pose = createPose();
  readonly #culler = new ViewCuller();
  #time = 0;
  #outlineDistance: number = QUALITY_PRESETS.high.outlineDistance;

  /** `tones` is the shading ramp of whoever shows the people; it stays theirs. */
  constructor(villagers: readonly Villager[], tones: DataTexture) {
    this.object.name = 'villagers';
    this.#views = villagers.map((villager) => {
      const { id } = villager.placement;
      const figure = new Figure(`villager-${id}`, FIGURE_LOOKS[SPEAKER_LOOKS[id]], tones);
      this.object.add(figure.object);
      const motion = { horizontalSpeed: 0, grounded: true } as const;
      return {
        villager,
        figure,
        animator: new PlayerAnimator(),
        motion: { ...motion },
        hidden: false,
      };
    });
  }

  /** People are drawn with their outline up to this far from the camera. */
  setOutlineDistance(distance: number): void {
    this.#outlineDistance = distance;
  }

  /** Somebody greets: a wave, as the player waves. */
  greet(id: SpeakerId): void {
    this.#views.find(({ villager }) => villager.placement.id === id)?.animator.startWave();
  }

  /** Somebody gets a fright, and flails for a moment. */
  startle(id: SpeakerId): void {
    const view = this.#views.find(({ villager }) => villager.placement.id === id);
    view?.animator.startStartle(STARTLED);
  }

  /** Advances the animations by one simulation step. */
  step(dt: number): void {
    this.#time += dt;
    for (const { animator, motion } of this.#views) animator.step(dt, motion);
  }

  /** Writes the villagers, between the last two steps, into the scene graph. */
  interpolate(alpha: number): void {
    for (const view of this.#views) {
      const { villager, figure, animator } = view;
      const { bed } = villager;
      const { x, y = 0, z } = villager.placement;
      const lies = bed?.lies;
      view.hidden = bed !== null && lies === undefined;
      if (view.hidden) continue;
      figure.setAsleep(lies !== undefined);
      figure.setSandals(lies === undefined ? 2 : 0);
      figure.object.position.set(x, y + (lies ?? 0), z);
      figure.object.rotation.y = villager.facingAt(alpha);
      const pose = this.#poseOf(villager, animator);
      if (lies !== undefined) lounge(pose, this.#time);
      figure.applyPose(pose);
    }
  }

  /** The pose of somebody at their place, for whatever they hold; the same object every time. */
  poseOf(villager: Villager): PlayerPose | null {
    const view = this.#views.find((each) => each.villager === villager);
    return view ? this.#poseOf(villager, view.animator) : null;
  }

  #poseOf({ headYaw, arms }: Villager, { pose }: PlayerAnimator): PlayerPose {
    Object.assign(this.#pose, pose);
    this.#pose.headYaw = headYaw;
    holdOut(this.#pose, arms);
    return this.#pose;
  }

  /** Shows somebody elsewhere than at their place, unless null. Call after `interpolate`. */
  send(id: SpeakerId, errand: Errand | null): void {
    const view = this.#views.find(({ villager }) => villager.placement.id === id);
    if (!view) return;
    const { object } = view.figure;
    view.motion.horizontalSpeed = errand?.speed ?? 0;
    if (!errand) return;
    view.hidden = false;
    object.position.copy(errand.position);
    object.rotation.y = errand.yaw;
    if (errand.pose) view.figure.applyPose(errand.pose);
  }

  /** Lights whoever stands under a lamp. Call after `interpolate` and `send`. */
  shine(lightAt: (spot: Vector3) => Color): void {
    for (const { figure } of this.#views) figure.setLight(lightAt(figure.object.position));
  }

  /** Leaves out whoever the camera cannot see. Call after the camera has been placed. */
  cull(camera: Camera): void {
    this.#culler.set(camera);
    for (const { figure, hidden } of this.#views) {
      const { position } = figure.object;
      const away = position.distanceTo(camera.position);
      figure.object.visible =
        !hidden && away < DRAW_DISTANCE && this.#culler.sees(position, CULL_RADIUS);
      figure.setDetail(away < this.#outlineDistance, away < SHADOW_DISTANCE);
    }
  }

  /** Releases what `disposeObject3D` cannot reach: the skeletons. */
  dispose(): void {
    for (const { figure } of this.#views) figure.dispose();
  }
}
