import type { PlaceId } from '../../data/collectibles';
import { MISSIONS, type LessonId, type MissionDefinition } from '../../data/missions';
import type { StoryFlag } from '../../data/storyFlags';
import {
  NO_COMPASS,
  type CompassFriend,
  type CompassTarget,
  type CompassView,
  type FriendSpot,
} from '../CompassView';
import type { Spot } from '../navigation/Spot';
import type { Bounds, Point3 } from '../physics/CollisionWorld';
import type { ProgressSystem } from './ProgressSystem';

/** What of an area and of the play the guide looks at; systems and placements are all of these. */
export interface GuideSources {
  readonly progress: ProgressSystem;
  /** Where the player goes to sleep; null or left out where they do not live. */
  readonly home?: Spot | null;
  /** Their house, from wall to wall, and the yard before it: the way home leads there. */
  readonly house?: { readonly yard: Spot; readonly room: Bounds } | null;
  /** Whether everybody is asleep; nobody ever is if left out. */
  readonly hush?: { readonly asleep: boolean };
  /** Knows where a thing of the story can be made to happen now. */
  readonly story: { spotOf(flag: StoryFlag): Spot | null };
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
    /** The runs, each with the post it is started at. */
    readonly runs: readonly { readonly id: string; readonly start: Spot }[];
  };
  /** Where a pastime teaches something; and where the player has set out to go, whatever else. */
  readonly pastimes: {
    spotsFor(lesson: LessonId): readonly Spot[];
    readonly errand?: readonly Spot[] | null;
  };
}

/** Angles are told in steps of this size, so that a slow turn is not news thirty times a second. */
const ANGLE_STEP = Math.PI / 60;
/** What is this close is found without a compass. */
const ARRIVED = 2.5;
/** Whoever is in their house, or this close to the front of it, is at home, or before their gate. */
const AT_HOME = 8;

const DEFINITIONS: readonly MissionDefinition[] = MISSIONS;

const stepped = (angle: number): number => Math.round(angle / ANGLE_STEP) * ANGLE_STEP;

const wayTo = (spot: Spot, from: Point3): CompassTarget => ({
  bearing: stepped(Math.atan2(-(spot.x - from.x), -(spot.z - from.z))),
  distance: Math.round(Math.hypot(spot.x - from.x, spot.z - from.z)),
});

const isSameWay = (a: CompassTarget | null, b: CompassTarget | null): boolean =>
  a?.bearing === b?.bearing && a?.distance === b?.distance;

/**
 * Knows where the current mission leads, for the compass: to somebody of the story or to
 * something of it that lies about, to the dog a mission is about, to the post of a run, to the
 * bicycle, to the nearest place not yet discovered, or along a route to its next marker. A mission
 * that is a search, like the keepsakes, or the hidden ones, leads nowhere: finding them is the
 * game. Simulation only; it reads, and changes nothing.
 */
export class GuideSystem {
  readonly #sources: GuideSources;
  #view = NO_COMPASS;

  constructor(sources: GuideSources) {
    this.#sources = sources;
  }

  /** The spot to go to now; null when the mission leads nowhere in particular. */
  target(player: Point3): Spot | null {
    const { encounters, progress, pastimes } = this.#sources;
    // A dog that is being followed is all that matters while it is, and so is the clock on a run.
    if (encounters.kind === 'pursuit' || encounters.kind === 'run')
      return encounters.markers[encounters.collected] ?? null;
    if (encounters.kind !== 'none') return null;
    const { objective } = progress.getSnapshot();
    const mission = DEFINITIONS.find(({ id }) => id === objective?.mission);
    // Whoever has picked something up to bring it somewhere wants to know where that is.
    const { errand } = pastimes;
    const spot = errand
      ? nearest(errand, player)
      : objective?.waits === true
        ? (this.#sources.home ?? null)
        : mission
          ? this.#goalOf(mission, objective?.lesson ?? null, player)
          : null;
    const near = spot && Math.hypot(spot.x - player.x, spot.z - player.z) < ARRIVED;
    return near ? null : spot;
  }

  /**
   * What the compass shows for a camera that looks along `yaw`. The same object for as long as
   * nothing of it has changed by a step.
   */
  view(yaw: number, player: Point3, friends: readonly FriendSpot[] = []): CompassView {
    const heading = stepped(yaw);
    const spot = this.target(player);
    const target = spot ? wayTo(spot, player) : null;
    const home = this.#wayHome(player);
    const company = this.#wayToFriends(friends, player);
    const before = this.#view;
    const same =
      heading === before.heading &&
      isSameWay(target, before.target) &&
      isSameWay(home, before.home) &&
      company === before.friends;
    if (!same) this.#view = { heading, target, home, friends: company };
    return this.#view;
  }

  /** Wherever the mission leads, the way home is always there to be seen. */
  #wayHome(player: Point3): CompassTarget | null {
    const { house } = this.#sources;
    if (!house) return null;
    const { minX, maxX, minZ, maxZ } = house.room;
    const { x, z } = player;
    if (x >= minX && x <= maxX && z >= minZ && z <= maxZ) return null;
    const way = wayTo(house.yard, player);
    return way.distance < AT_HOME ? null : way;
  }

  /** The list as it was, for as long as nobody in it has moved by a step. */
  #wayToFriends(friends: readonly FriendSpot[], player: Point3): readonly CompassFriend[] {
    const before = this.#view.friends;
    const now = friends.map((friend) => ({ seat: friend.seat, ...wayTo(friend, player) }));
    const same =
      now.length === before.length &&
      now.every((friend, index) => {
        const known = before[index];
        return known?.seat === friend.seat && isSameWay(known, friend);
      });
    return same ? before : now;
  }

  /** At night, with nobody up who could teach anything, there is only one place to go. */
  get #bed(): Spot | null {
    const { hush, home } = this.#sources;
    return hush?.asleep === true ? (home ?? null) : null;
  }

  #goalOf(mission: MissionDefinition, lesson: LessonId | null, player: Point3): Spot | null {
    const { progress, story, dogs, places, ride, encounters, pastimes } = this.#sources;
    const { goal } = mission;
    switch (goal.kind) {
      case 'flags':
        return nearest(
          goal.flags.map((flag) => story.spotOf(flag)).filter((spot) => spot !== null),
          player,
        );
      case 'challenge':
        return (
          dogs.find(({ profile }) => profile.id === goal.challenge) ??
          encounters.runs.find(({ id }) => id === goal.challenge)?.start ??
          null
        );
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
        return lesson && (nearest(pastimes.spotsFor(lesson), player) ?? this.#bed);
      case 'keepsakes':
      case 'secrets':
      case 'missions':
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
