import { Group, type Camera } from 'three';
import type { SpeakerId, StoryEvent } from '../data/story';
import { createToneRamp } from '../game/entities/celShading';
import { StoryView } from '../game/entities/Story/StoryView';
import { VillagersView } from '../game/entities/Villager/VillagersView';
import type { PlayerActions } from '../game/input/PlayerActions';
import type { Point3 } from '../game/physics/CollisionWorld';
import type { ProgressSystem } from '../game/systems/ProgressSystem';
import { StorySystem, type AreaStory } from '../game/systems/StorySystem';

/** What each thing that happens in the story looks like in the world. */
const EVENTS: Readonly<Record<StoryEvent, (view: StoryView) => void>> = {
  wind(view) {
    view.gust();
  },
};

/**
 * The story in a scene: the system that tells it, the people who stand in the area, and what the
 * story leaves lying about. The scene asks it who listens and tells it when to break a talk off.
 */
export class StoryStage {
  readonly object = new Group();
  readonly system: StorySystem;
  readonly #villagers: VillagersView;
  readonly #view: StoryView;
  /** The shading ramp that the people and the story's things share. */
  readonly #tones = createToneRamp();

  constructor(progress: ProgressSystem, story: AreaStory) {
    this.system = new StorySystem(progress, story, {
      onEvent: (event) => {
        EVENTS[event](this.#view);
      },
      onGreeting: (id) => {
        this.#villagers.greet(id);
      },
    });
    this.#villagers = new VillagersView(this.system.villagers, this.#tones);
    this.#view = new StoryView(this.system, this.#tones);
    this.object.name = 'story-stage';
    this.object.add(this.#villagers.object, this.#view.object);
  }

  /**
   * Lets the player follow a talk: "interact" goes on to the next line, "skip" to the end.
   * Returns whether they were listening when the step began, in which case they do nothing else
   * in it.
   */
  listen(actions: PlayerActions): boolean {
    const story = this.system;
    if (!story.active) return false;
    if (actions.skipPressed) story.skip();
    else if (actions.interactPressed) story.advance();
    return true;
  }

  /**
   * Begins the talk that somebody has for the player. Returns the way the player turns to face
   * them; null if there is nobody of that name here, or a talk is going on already.
   */
  talkTo(id: string, from: Point3): number | null {
    const villager = this.system.villagers.find(({ placement }) => placement.id === id);
    if (!villager || !this.system.talkTo(villager.placement.id satisfies SpeakerId)) return null;
    const { x, z } = villager.placement;
    return Math.atan2(from.x - x, from.z - z);
  }

  /** One simulation step: people look at the player, and the page is picked up. */
  step(dt: number, player: Point3): void {
    this.system.update(dt, player);
    this.#villagers.step(dt);
  }

  /**
   * Writes everything, between the last two steps, into the scene graph. `cameraYaw` is the way
   * the camera looks.
   */
  interpolate(alpha: number, time: number, cameraYaw: number): void {
    this.#villagers.interpolate(alpha);
    this.#view.update(time, cameraYaw);
  }

  /** Leaves out whoever the camera cannot see. Call after the camera has been placed. */
  cull(camera: Camera): void {
    this.#villagers.cull(camera);
  }

  /** Releases what `disposeObject3D` cannot reach: the shading ramp and the skeletons. */
  dispose(): void {
    this.#villagers.dispose();
    this.#tones.dispose();
  }
}
