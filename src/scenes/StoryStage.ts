import type { ExpressionId } from '../data/expressions';
import type { Spot } from '../game/navigation/Spot';
import type { Approach } from '../data/waking';
import { Group, type Camera, type Color, type Vector3 } from 'three';
import type { SpeakerId, StoryEvent, StoryThing } from '../data/story';
import { createToneRamp } from '../game/entities/celShading';
import { StoryView } from '../game/entities/Story/StoryView';
import type { PlayerPose } from '../game/entities/Player/PlayerAnimator';
import type { Villager } from '../game/entities/Villager/Villager';
import { VillagersView, type Errand } from '../game/entities/Villager/VillagersView';
import type { PlayerActions } from '../game/input/PlayerActions';
import type { Point3 } from '../game/physics/CollisionWorld';
import type { Hush } from '../game/systems/Hush';
import type { Homeward } from '../game/systems/VillagerRounds';
import type { ProgressSystem } from '../game/systems/ProgressSystem';
import { StorySystem, type AreaStory, type StoryListener } from '../game/systems/StorySystem';
import { AT_ONCE, type Works } from '../utils/Works';

interface StoryStageOptions {
  /** Something happens in the story: for whoever makes it heard, or hands over a postcard. */
  readonly onEvent?: (event: StoryEvent) => void;
  /** The player has reached something of the story. */
  readonly onFound?: (thing: StoryThing) => void;
  /** Knows when everybody goes to bed. */
  readonly hush?: Hush;
  /** How they get home; without it that is where nobody looks. */
  readonly homeward?: Homeward | null;
  /** What does not have to be made in the same breath as the rest. */
  readonly works?: Works;
}

/**
 * The story in a scene: the system that tells it, the people who stand in the area, and what the
 * story leaves lying about. The scene asks it who listens and tells it when to break a talk off.
 */
export class StoryStage {
  readonly object = new Group();
  readonly system: StorySystem;
  // Made before anybody looks, see `works`.
  #villagers!: VillagersView;
  #view!: StoryView;
  /** The shading ramp that the people and the story's things share. */
  readonly #tones = createToneRamp();
  readonly #hush: Hush | null;

  constructor(progress: ProgressSystem, story: AreaStory, options: StoryStageOptions = {}) {
    const listener: StoryListener = {
      onEvent: (event) => {
        if (event === 'wind') this.#view.gust();
        // Ú's bark makes Tí jump, and with that the page falls out.
        if (event === 'bark') this.#villagers.startle('ti');
        options.onEvent?.(event);
      },
      onFound: (thing) => options.onFound?.(thing),
      onGreeting: (id) => {
        this.#villagers.greet(id);
      },
    };
    const { hush, homeward, works = AT_ONCE } = options;
    this.#hush = hush ?? null;
    this.system = new StorySystem(progress, story, listener, hush, homeward);
    this.object.name = 'story-stage';
    works.soon(() => {
      this.#villagers = new VillagersView(this.system.villagers, this.#tones);
      this.object.add(this.#villagers.object);
    });
    works.soon(() => {
      this.#view = new StoryView(this.system, this.#tones, story.festival);
      this.object.add(this.#view.object);
    });
  }

  /**
   * Lets the player follow a talk: "interact" goes on to the next line, "skip" to the end.
   * Returns whether they were listening when the step began, in which case they do nothing else
   * in it.
   */
  listen(actions: PlayerActions): boolean {
    const story = this.system;
    // Whoever wakes somebody up waits until they are awake.
    if (story.rousing) return true;
    if (!story.active) return false;
    if (actions.skipPressed) story.skip();
    else if (actions.interactPressed) story.advance();
    return true;
  }

  /**
   * Begins the talk that somebody has for the player, or wakes them up for it. Returns the way the
   * player turns to face them, and what they do; null if there is nobody of that name here, or a
   * talk is going on already.
   */
  talkTo(id: string, from: Point3): { readonly yaw: number; readonly how: Approach } | null {
    const villager = this.system.villagers.find(({ placement }) => placement.id === id);
    const how = villager && this.system.approach(villager.placement.id satisfies SpeakerId, from);
    if (!villager || !how) return null;
    const { x, z } = villager.placement;
    return { yaw: Math.atan2(from.x - x, from.z - z), how };
  }

  /** The pose of somebody at their place; null if they are not here. */
  poseOf(villager: Villager): PlayerPose | null {
    return this.#villagers.poseOf(villager);
  }

  /** How far from the camera people and things are drawn with their outline. */
  setOutlineDistance(distance: number): void {
    this.#villagers.setOutlineDistance(distance);
    this.#view.setOutlineDistance(distance);
  }

  /** One simulation step: people look at the player, and things are picked up. */
  step(dt: number, player: Point3): void {
    this.system.update(dt, player);
    this.#villagers.step(dt, this.#hush?.clap ?? 0);
  }

  /**
   * Writes everything, between the last two steps, into the scene graph. `cameraYaw` is the way
   * the camera looks.
   */
  interpolate(alpha: number, time: number, cameraYaw: number): void {
    this.#villagers.speak(this.system.dialogue);
    this.#villagers.interpolate(alpha);
    this.#view.update(time, cameraYaw);
  }

  /** For as long as this lasts it is to be read in somebody's face; null puts an end to it. */
  express(id: SpeakerId, expression: ExpressionId | null): void {
    this.#villagers.express(id, expression);
  }

  /** Something over there is very funny, to whoever is so near, for so long. */
  amuse(at: Spot, reach: number, seconds: number): void {
    this.#villagers.amuse(at, reach, seconds);
  }

  /** What is to be read in somebody's face right now; null if they are not here. */
  expressionOf(id: SpeakerId): ExpressionId | null {
    return this.#villagers.expressionOf(id);
  }

  /** Shows somebody elsewhere than at their place; null puts them back. Call after `interpolate`. */
  send(id: SpeakerId, errand: Errand | null): void {
    this.#villagers.send(id, errand);
  }

  /** Lights whoever stands under a lamp. Call after `interpolate` and `send`. */
  shine(lightAt: (spot: Vector3) => Color): void {
    this.#villagers.shine(lightAt);
  }

  /** Leaves out whoever the camera cannot see. Call after the camera has been placed. */
  cull(camera: Camera): void {
    this.#villagers.cull(camera);
    this.#view.cull(camera);
  }

  /** Releases what `disposeObject3D` cannot reach: the shading ramp and the skeletons. */
  dispose(): void {
    this.#villagers.dispose();
    this.#view.dispose();
    this.#tones.dispose();
  }
}
