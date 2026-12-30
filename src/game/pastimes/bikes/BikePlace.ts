import type { CourseId } from '../../../../shared/bikeCourses';
import type { Spot } from '../../navigation/Spot';
import type { Stand } from '../group/Stand';

/** Beside a course, so many meters from the start of a lap. */
export interface RoadsideStand extends Stand {
  readonly gone: number;
}

/** Where the race starts and ends. The road there runs from east to west, as the race does. */
export interface BikePlace {
  /** Where one puts one's name down, before the board. */
  readonly meeting: Spot;
  /** The board with the best times, and which way it looks. */
  readonly board: Stand;
  /** The arch over the line: on its two sides it stands so far north and south. */
  readonly arch: { readonly x: number; readonly north: number; readonly south: number };
  /** The middle of the podium, which looks onto the road. */
  readonly podium: Stand;
  /** Where everybody else stands meanwhile, who has come in fourth and later. */
  readonly beside: readonly Stand[];
  /** Where the bicycles stand then: the player's first. */
  readonly parking: readonly Stand[];
  /** Those of the village wait here until everybody has to get to the line. */
  readonly waiting: readonly Stand[];
  /** Whoever comes, comes out of the gate this way, and goes home by it. */
  readonly gate: readonly Spot[];
  /** Whoever has the flag, whoever beats the drum, and those who look on. */
  readonly flag: Stand;
  /** The one with the flag steps aside, for nobody to stand before the podium. */
  readonly clear: Stand;
  readonly drum: Spot;
  readonly drummer: Stand;
  readonly crowd: readonly Stand[];
  /** The first of those has a tray of nước mía, and brings it here for everybody who is through. */
  readonly serving: Stand;
  /** Those who stand along each course, far from the line. */
  readonly roadside: Readonly<Record<CourseId, readonly RoadsideStand[]>>;
  /** Where each of those who ride along is to be found otherwise. */
  readonly homes: readonly Spot[];
}

/**
 * The steps of the podium, as whoever stands before it sees them: the winner in the middle, and the
 * second to the left of that, at the winner's right hand.
 */
export const STEPS = [
  { aside: 0, height: 0.42 },
  { aside: -0.92, height: 0.28 },
  { aside: 0.92, height: 0.17 },
] as const;
export const CRATE = 0.86;

/** Where whoever has come in at a place stands: on the podium, or beside it. */
export function standOf({ podium, beside }: BikePlace, place: number): Stand & { y: number } {
  const step = STEPS[place - 1];
  if (step) {
    const [cos, sin] = [Math.cos(podium.yaw), Math.sin(podium.yaw)];
    return {
      x: podium.x - cos * step.aside,
      z: podium.z + sin * step.aside,
      yaw: podium.yaw,
      y: step.height,
    };
  }
  const spot = beside[Math.max(place - 1 - STEPS.length, 0) % beside.length] ?? podium;
  return { ...spot, y: 0 };
}
