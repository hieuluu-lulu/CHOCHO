import {
  Group,
  MathUtils,
  Mesh,
  MeshToonMaterial,
  type Camera,
  type Color,
  type DataTexture,
  type Vector3,
} from 'three';
import { FIGURE_LOOKS } from '../../../data/figureLooks';
import { QUALITY_PRESETS } from '../../../data/settings';
import { SPEAKER_LOOKS, type SpeakerId } from '../../../data/story';
import { WAKING } from '../../../data/waking';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import { ViewCuller } from '../../rendering/ViewCuller';
import { Figure } from '../Figure/Figure';
import { holdOut } from '../Figure/dealPoses';
import { sitAtEase, type SeatShape } from '../Figure/seatPoses';
import { lie, rubEye, sitUp } from '../Figure/sleepPoses';
import { createPose, PlayerAnimator, type PlayerPose } from '../Player/PlayerAnimator';
import { HAND_DROP } from '../Player/playerRig';
import { createHoe, hoe } from './hoeing';
import type { Villager } from './Villager';

interface VillagerView {
  readonly villager: Villager;
  readonly figure: Figure;
  readonly animator: PlayerAnimator;
  /** What the animator goes by: they stand, unless they are on their way somewhere. */
  readonly motion: { horizontalSpeed: number; readonly grounded: true };
  /** Whether they are behind the door of their house, in bed or not. */
  hidden: boolean;
  /** What they work with, in their right hand. */
  readonly tool: Mesh | null;
  /** How much of them is at work, and how much on the seat that they sat down on last. */
  works: number;
  sits: number;
  seat: SeatShape | null;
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
/** How fast somebody sits down, or gets to work. */
const SETTLING = 5;

/**
 * Shows the people of an area: one figure each, breathing, turning to whoever comes near and
 * waving when spoken to. It only reads the villagers.
 */
export class VillagersView {
  readonly object = new Group();
  readonly #views: readonly VillagerView[];
  readonly #pose = createPose();
  readonly #culler = new ViewCuller();
  /** What the tools are painted with. */
  readonly #paint: MeshToonMaterial;
  #time = 0;
  #outlineDistance: number = QUALITY_PRESETS.high.outlineDistance;

  /** `tones` is the shading ramp of whoever shows the people; it stays theirs. */
  constructor(villagers: readonly Villager[], tones: DataTexture) {
    this.object.name = 'villagers';
    this.#paint = new MeshToonMaterial({ vertexColors: true, gradientMap: tones });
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
        tool: villager.placement.work === undefined ? null : this.#handTool(figure),
        ...{ works: 0, sits: 0, seat: null },
      };
    });
  }

  #handTool(figure: Figure): Mesh {
    const tool = new Mesh(mergeColoredParts(createHoe()), this.#paint);
    tool.name = 'hoe';
    tool.castShadow = true;
    tool.position.y = -HAND_DROP;
    figure.attach('right-forearm', tool);
    return tool;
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
    for (const view of this.#views) {
      const { villager, animator, motion } = view;
      animator.step(dt, motion);
      const { seat } = villager.placement;
      const { scale } = FIGURE_LOOKS[SPEAKER_LOOKS[villager.placement.id]];
      if (seat && view.seat === null)
        view.seat = { height: seat.height / scale, behind: seat.behind / scale };
      view.sits = MathUtils.damp(view.sits, seat ? 1 : 0, SETTLING, dt);
      view.works = MathUtils.damp(view.works, villager.working ? 1 : 0, SETTLING, dt);
    }
  }

  /** Writes the villagers, between the last two steps, into the scene graph. */
  interpolate(alpha: number): void {
    for (const view of this.#views) {
      const { villager, figure, animator } = view;
      const { bed, placement } = villager;
      const lies = bed?.lies;
      const { up } = villager.waking;
      const { behindDoor } = villager;
      view.hidden = behindDoor && up < WAKING.door;
      view.motion.horizontalSpeed = villager.speed;
      if (view.hidden) continue;
      // Nobody wears a hat on the settee, or in bed.
      const bare = placement.seat !== undefined || bed !== null || behindDoor;
      figure.setAsleep(lies !== undefined && up < WAKING.eyes, bare);
      figure.setSandals(lies === undefined ? 2 : 0);
      const { position, rotation } = figure.object;
      villager.positionAt(alpha, position);
      position.y += lies ?? 0;
      rotation.y = villager.facingAt(alpha);
      const pose = this.#poseOf(villager, animator);
      if (view.tool) {
        const isOut = placement.work !== undefined || villager.walking;
        view.tool.visible = isOut;
        if (isOut) hoe(pose, this.#time, view.works);
      }
      if (view.seat && view.sits > 0.01) sitAtEase(pose, view.seat, this.#time, view.sits);
      if (lies !== undefined) {
        const { headYaw } = villager;
        lie(pose, this.#time, 1);
        sitUp(pose, this.#time, up, headYaw);
      } else if (behindDoor) rubEye(pose, this.#time, 1 - MathUtils.smoothstep(up, 0.9, 1));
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
    if (!errand) return;
    view.motion.horizontalSpeed = errand.speed ?? 0;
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

  /** Releases what `disposeObject3D` cannot reach: the skeletons, and a tool put away. */
  dispose(): void {
    this.#paint.dispose();
    for (const { figure } of this.#views) figure.dispose();
  }
}
