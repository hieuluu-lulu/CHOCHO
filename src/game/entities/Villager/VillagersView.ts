import {
  Group,
  MathUtils,
  Mesh,
  MeshToonMaterial,
  type Camera,
  type Color,
  type DataTexture,
  Vector3,
} from 'three';
import type { ExpressionId } from '../../../data/expressions';
import { FIGURE_LOOKS, type FigureLook } from '../../../data/figureLooks';
import { QUALITY_PRESETS } from '../../../data/settings';
import { SPEAKER_LOOKS, type Emotion, type SpeakerId } from '../../../data/story';
import { WAKING } from '../../../data/waking';
import type { Spot } from '../../navigation/Spot';
import { hashString } from '../../../utils/hashString';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import { ViewCuller } from '../../rendering/ViewCuller';
import { Figure } from '../Figure/Figure';
import { holdOut } from '../Figure/dealPoses';
import { poseForPhoto, type Sitter } from '../Figure/photoPoses';
import { sitAtEase, type SeatShape } from '../Figure/seatPoses';
import { roar } from '../Figure/laughPoses';
import { braveStorm, holdUmbrella } from '../Figure/stormPoses';
import { lie, rubEye, sitUp } from '../Figure/sleepPoses';
import { bellFace } from '../Folk/bellFace';
import { createPose, PlayerAnimator, type PlayerPose } from '../Player/PlayerAnimator';
import { HAND_DROP } from '../Player/playerRig';
import { Umbrellas } from '../Weather/Umbrellas';
import { createHoe, hoe } from './hoeing';
import type { Villager } from './Villager';

interface VillagerView {
  readonly villager: Villager;
  readonly figure: Figure;
  /** Their size against that of a child, for whatever they sit on. */
  readonly scale: number;
  readonly animator: PlayerAnimator;
  /** What the animator goes by: they stand, unless they are on their way somewhere. */
  readonly motion: { horizontalSpeed: number; readonly grounded: true };
  /** Whether they are behind the door of their house, in bed or not. */
  hidden: boolean;
  /** What they work with, in their right hand. */
  readonly tool: Mesh | null;
  /** How much of them is at work, and how much on the seat that they sat down on last. */
  works: number;
  /** How much they laugh at somebody. */
  mirth: number;
  sits: number;
  seat: SeatShape | null;
  /** How far their hands are over their head in the rain, and how far their umbrella is up. */
  hurried: number;
  shielded: number;
  /** How far they pose for a picture, and how much they laugh about it. */
  posing: number;
  glee: number;
  /** When their face was looked at last, and since when they have been saying what they say. */
  felt: number;
}

/** What somebody says to the player: a new one of these for every line. */
export interface Speech {
  readonly speaker: SpeakerId;
  readonly emotion: Emotion | null;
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

/** So many seconds after the last word the finger comes down again. */
const SCOLDING = 0.2;
/** Seconds that a fright lasts. */
const STARTLED = 1.1;
/** A person and their shadow fit into a sphere of this size around their feet. */
const CULL_RADIUS = 4;
/** People further away than this are specks in the haze, and not worth their triangles. */
const DRAW_DISTANCE = 60;
/** And a shadow is only cast where the light around the player reaches. */
const SHADOW_DISTANCE = 40;
/** Nobody sees somebody blink from farther away than this. */
const FACE_DISTANCE = 26;
/** Somebody says their line for so long, and then waits for an answer. */
const SAYING = 2.6;
/** With nobody near they smile to themselves, for a share of so many seconds. */
const SMILES = { every: 12, share: 0.3 } as const;
/** How somebody looks who speaks in this mood. */
const SPEAKING: Readonly<Record<Emotion, ExpressionId>> = {
  happy: 'happy',
  worried: 'upset',
  surprised: 'surprised',
  annoyed: 'angry',
  curious: 'curious',
};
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
  readonly #umbrellas: Umbrellas;
  readonly #hand = new Vector3();
  /** How much everybody still starts at the last clap, from 1 to 0. */
  #clap = 0;
  /** What the tools are painted with. */
  readonly #paint: MeshToonMaterial;
  #time = 0;
  #speech: Speech | null = null;
  #saidAt = 0;
  /** What somebody feels for a reason of their own, whatever they are doing. */
  #heart: { readonly id: SpeakerId; readonly expression: ExpressionId } | null = null;
  /** For how much longer something is very funny, and how far from where. */
  #joke: { left: number; readonly at: Spot; readonly reach: number } | null = null;
  #outlineDistance: number = QUALITY_PRESETS.high.outlineDistance;

  /**
   * `tones` is the shading ramp of whoever shows the people; it stays theirs. `lookOf` is what
   * they look like, for people who are not those of the story.
   */
  constructor(
    villagers: readonly Villager[],
    tones: DataTexture,
    lookOf?: (id: SpeakerId) => FigureLook | undefined,
  ) {
    this.object.name = 'villagers';
    this.#paint = new MeshToonMaterial({ vertexColors: true, gradientMap: tones });
    this.#views = villagers.map((villager) => {
      const { id } = villager.placement;
      const look = lookOf?.(id) ?? FIGURE_LOOKS[SPEAKER_LOOKS[id]];
      const figure = new Figure(`villager-${id}`, look, tones);
      this.object.add(figure.object);
      const motion = { horizontalSpeed: 0, grounded: true } as const;
      return {
        villager,
        figure,
        scale: look.scale,
        animator: new PlayerAnimator(),
        motion: { ...motion },
        hidden: false,
        tool: villager.placement.work === undefined ? null : this.#handTool(figure),
        ...{ works: 0, mirth: 0, posing: 0, glee: 0, sits: 0, seat: null },
        ...{ hurried: 0, shielded: 0, felt: 0 },
      };
    });
    this.#umbrellas = new Umbrellas(villagers.length, tones);
    this.object.add(this.#umbrellas.object);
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

  /** Somebody says something to the player, or null when the talk is over. */
  speak(speech: Speech | null): void {
    if (speech === this.#speech) return;
    this.#speech = speech;
    this.#saidAt = this.#time;
  }

  /** For as long as this lasts it is to be read in somebody's face; null puts an end to it. */
  express(id: SpeakerId, expression: ExpressionId | null): void {
    if (expression === null && this.#heart?.id !== id) return;
    this.#heart = expression && { id, expression };
  }

  /** Somebody has fallen into a ditch: whoever is so near laughs for so long. */
  amuse(at: Spot, reach: number, seconds: number): void {
    this.#joke = { left: seconds, at, reach };
    for (const { villager } of this.#views) if (this.#laughs(villager)) villager.watch(seconds);
  }

  #laughs(villager: Villager): boolean {
    const joke = this.#joke;
    if (!joke || villager.bed || villager.behindDoor || villager.rain !== null) return false;
    const { x, z } = villager.placement;
    return Math.hypot(x - joke.at.x, z - joke.at.z) < joke.reach;
  }

  /** What is to be read in somebody's face right now; null if they are not here. */
  expressionOf(id: SpeakerId): ExpressionId | null {
    return (
      this.#views.find(({ villager }) => villager.placement.id === id)?.figure.expression ?? null
    );
  }

  /** Advances the animations by one simulation step; `clap` is what is left of a near thunder. */
  step(dt: number, clap = 0): void {
    this.#time += dt;
    this.#clap = clap;
    if (this.#joke) this.#joke.left -= dt;
    if (this.#joke && this.#joke.left <= 0) this.#joke = null;
    for (const view of this.#views) {
      const { villager, animator, motion, scale } = view;
      // For as long as it is on their heart, and hardly longer.
      if (this.#scolds(villager)) animator.startScold(SCOLDING);
      animator.step(dt, motion);
      const { seat } = villager.placement;
      if (seat && view.seat === null)
        view.seat = { height: seat.height / scale, behind: seat.behind / scale };
      view.sits = MathUtils.damp(view.sits, seat ? 1 : 0, SETTLING, dt);
      const { rain } = villager;
      const works = villager.working && rain === null;
      view.mirth = MathUtils.damp(view.mirth, this.#laughs(villager) ? 1 : 0, 8, dt);
      view.works = MathUtils.damp(view.works, works ? 1 : 0, SETTLING, dt);
      const { posing } = villager;
      view.posing = MathUtils.damp(view.posing, posing ? 1 : 0, SETTLING, dt);
      view.glee = MathUtils.damp(view.glee, posing === 'laughs' ? 1 : 0, SETTLING, dt);
      view.hurried = MathUtils.damp(view.hurried, rain === 'runs' ? 1 : 0, SETTLING, dt);
      view.shielded = MathUtils.damp(view.shielded, rain === 'umbrella' ? 1 : 0, SETTLING, dt);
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
      if (view.posing > 0.01) poseForPhoto(pose, this.#sitter(view), view.posing, view.glee);
      if (!behindDoor && lies === undefined) this.#shelter(view, pose);
      if (view.mirth > 0.01) {
        const seed = hashString(placement.id);
        const how = { mirth: view.mirth, clock: this.#time + seed / 97, seed, child: false };
        roar(pose, { ...how, seated: view.sits > 0.5, free: 'both' });
      }
      if (lies !== undefined) {
        const { headYaw } = villager;
        lie(pose, this.#time, 1);
        sitUp(pose, this.#time, up, headYaw);
      } else if (behindDoor) rubEye(pose, this.#time, 1 - MathUtils.smoothstep(up, 0.9, 1));
      figure.applyPose(pose);
      const { id } = placement;
      const talks = this.#speech?.speaker === id && this.#time - this.#saidAt < SAYING;
      const speaks = talks || this.#scolds(villager);
      figure.feel(this.#feelingOf(view), this.#time - view.felt, speaks);
      view.felt = this.#time;
    }
  }

  /** Somebody before a camera, as they are known in the village. */
  #sitter({ villager, tool }: VillagerView): Sitter {
    const { id, seat } = villager.placement;
    const child = FIGURE_LOOKS[SPEAKER_LOOKS[id]].headScale >= 1;
    return {
      ...{ seed: hashString(id) % 97, clock: this.#time, devout: false },
      ...{ child, old: !child, seated: seat !== undefined, free: tool?.visible ? 'left' : 'both' },
    };
  }

  /** Out in the rain: hands over the head, or an umbrella. */
  #shelter({ villager, hurried, shielded }: VillagerView, pose: PlayerPose): void {
    const clock = this.#time + hashString(villager.placement.id) / 97;
    if (shielded > 0.01) holdUmbrella(pose, clock, shielded);
    const fright = villager.busy ? 0 : this.#clap * (1 - shielded);
    if (hurried + fright < 0.01) return;
    braveStorm(pose, { seed: clock, clock, hurried, waiting: 0, fright, free: 'both' });
  }

  /** Whether somebody is giving the player a piece of their mind. */
  #scolds({ placement }: Villager): boolean {
    return this.#heart?.id === placement.id && this.#heart.expression === 'scolding';
  }

  /** What is on somebody's mind: whatever they are told or say first, and their work last. */
  #feelingOf({ villager, animator, works, mirth }: VillagerView): ExpressionId {
    const { aside, bed, behindDoor, busy, waking, walking } = villager;
    const { id } = villager.placement;
    if (bed || behindDoor) return waking.up < 1 ? 'sleepy' : 'curious';
    if (this.#heart?.id === id) return this.#heart.expression;
    const speech = this.#speech;
    if (speech?.speaker === id) return speech.emotion ? SPEAKING[speech.emotion] : 'chatting';
    const startled = bellFace(aside, true);
    if (startled) return startled;
    if (villager.posing) return villager.posing === 'laughs' ? 'laughing' : 'beaming';
    if (mirth > 0.3) return 'laughing';
    if (villager.rain === 'runs') return 'straining';
    if (this.#clap > 0.3) return 'scared';
    // A fright, a wave.
    if (animator.expression !== 'calm') return animator.expression;
    if (works > 0.5) return 'busy';
    if (busy) return 'happy';
    const { every, share } = SMILES;
    const smiles = (this.#time / every + hashString(id) / 97) % 1 < share;
    return smiles && !walking ? 'happy' : 'calm';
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
      figure.setDetail(away < this.#outlineDistance, away < SHADOW_DISTANCE, away < FACE_DISTANCE);
    }
    this.#umbrellas.begin();
    this.#views.forEach(({ figure, shielded }, index) => {
      if (shielded < 0.02 || !figure.object.visible) return;
      const { object } = figure;
      object.updateWorldMatrix(true, true);
      figure.spotOn('left-forearm', this.#hand.set(0, -HAND_DROP, 0));
      this.#umbrellas.hold(index, this.#hand, object.rotation.y, this.#time, shielded);
    });
    this.#umbrellas.end();
  }

  /** Releases what `disposeObject3D` cannot reach: the skeletons, and a tool put away. */
  dispose(): void {
    this.#paint.dispose();
    this.#umbrellas.dispose();
    for (const { figure } of this.#views) figure.dispose();
  }
}
