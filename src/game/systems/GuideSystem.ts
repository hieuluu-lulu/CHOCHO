import type { PlaceId } from '../../data/collectibles';
import { MISSIONS, type LessonId, type MissionDefinition } from '../../data/missions';
import { FLAG_PLACES } from '../../data/story';
import type { CompassView } from '../CompassView';
import type { Spot } from '../navigation/Spot';
import type { Point3 } from '../physics/CollisionWorld';
import type { ProgressSystem } from './ProgressSystem';

/** What of an area and of the play the guide looks at; systems and placements are all of these. */
export interface GuideSources {
  readonly progress: ProgressSystem;
  readonly story: {
    readonly villagers: readonly { readonly placement: { id: string; x: number; z: number } }[];
    readonly page: Spot | null;
  };
  /** Where each dog lives. */
  readonly dogs: readonly { readonly profile: { readonly id: string }; x: number; z: number }[];
  readonly places: readonly { readonly id: PlaceId; readonly x: number; readonly z: number }[];
  readonly ride: {
    readonly riding: boolean;
    readonly bicycle: { readonly position: Point3 } | null;
  };
  readonly encounters: {
    readonly kind: string;
    readonly markers: readonly Spot[];
    readonly collected: number;
  };
}

/** Angles are told in steps of this size, so that a slow turn is not news thirty times a second. */
const ANGLE_STEP = Math.PI / 60;
/** What is this close is found without a compass. */
const ARRIVED = 2.5;

const DEFINITIONS: readonly MissionDefinition[] = MISSIONS;

const stepped = (angle: number): number => Math.round(angle / ANGLE_STEP) * ANGLE_STEP;

/**
 * Knows where the current mission leads, for the compass: to somebody of the story, to the lost
 * page, to the dog a mission is about, to the bicycle, to the nearest place not yet discovered,
 * or along a route to its next marker. A mission that is a search, like the keepsakes, leads
 * nowhere: finding them is the game. Simulation only; it reads, and changes nothing.
 */
export class GuideSystem {
  readonly #sources: GuideSources;
  #view: CompassView = { heading: 0, target: null };

  constructor(sources: GuideSources) {
    this.#sources = sources;
  }

  /** The spot to go to now; null when the mission leads nowhere in particular. */
  target(player: Point3): Spot | null {
    const { encounters, progress } = this.#sources;
    // A dog that is being followed is all that matters while it is.
    if (encounters.kind === 'pursuit') return encounters.markers[encounters.collected] ?? null;
    if (encounters.kind !== 'none') return null;
    const { objective } = progress.getSnapshot();
    const mission = DEFINITIONS.find(({ id }) => id === objective?.mission);
    if (!mission) return null;
    const spot = this.#goalOf(mission, objective?.lesson ?? null, player);
    const near = spot && Math.hypot(spot.x - player.x, spot.z - player.z) < ARRIVED;
    return near ? null : spot;
  }

  /**
   * What the compass shows for a camera that looks along `yaw`. The same object for as long as
   * nothing of it has changed by a step.
   */
  view(yaw: number, player: Point3): CompassView {
    const heading = stepped(yaw);
    const spot = this.target(player);
    const target = spot
      ? {
          bearing: stepped(Math.atan2(-(spot.x - player.x), -(spot.z - player.z))),
          distance: Math.round(Math.hypot(spot.x - player.x, spot.z - player.z)),
        }
      : null;
    const before = this.#view;
    const same =
      heading === before.heading &&
      target?.bearing === before.target?.bearing &&
      target?.distance === before.target?.distance;
    if (!same) this.#view = { heading, target };
    return this.#view;
  }

  #goalOf(mission: MissionDefinition, lesson: LessonId | null, player: Point3): Spot | null {
    const { progress, story, dogs, places, ride } = this.#sources;
    const { goal } = mission;
    switch (goal.kind) {
      case 'flags': {
        const flag = goal.flags.find((each) => !progress.hasFlag(each));
        if (!flag) return null;
        const where = FLAG_PLACES[flag];
        if (where === 'page') return story.page;
        return story.villagers.find(({ placement }) => placement.id === where)?.placement ?? null;
      }
      case 'challenge':
        return dogs.find(({ profile }) => profile.id === goal.challenge) ?? null;
      case 'places':
        return nearest(
          places.filter(({ id }) => !progress.hasPlace(id)),
          player,
        );
      case 'lessons':
        // The bicycle is somewhere; a dog to ring at or to lure is the one that chases.
        if (lesson === 'ride') return ride.riding ? null : (ride.bicycle?.position ?? null);
        if (lesson === 'ring' || lesson === 'lure')
          return dogs.find(({ profile }) => profile.id === 'vang') ?? nearest(dogs, player);
        return null;
      case 'keepsakes':
        return null;
    }
  }
}

function nearest<T extends Spot>(spots: readonly T[], from: Point3): T | null {
  let best: T | null = null;
  let closest = Infinity;
  for (const spot of spots) {
    const distance = Math.hypot(spot.x - from.x, spot.z - from.z);
    if (distance < closest) [best, closest] = [spot, distance];
  }
  return best;
}
