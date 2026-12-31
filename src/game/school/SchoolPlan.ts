import type { Spot } from '../navigation/Spot';
import type { Stand } from '../pastimes/group/Stand';
import type { Bounds } from '../physics/CollisionWorld';

/** Where the children of a school learn and play, in world coordinates. */
export interface SchoolPlan {
  readonly room: {
    readonly within: Bounds;
    /** How high its floor lies. */
    readonly floor: number;
    /** Before the door, on the veranda, and behind it; from there on one goes along the aisle. */
    readonly porch: Spot;
    readonly entry: Spot;
    /** The head of the aisle, which leads away from it along X. */
    readonly aisle: Spot;
    /** One for each pupil, and which way they look; the seat is this high over the floor. */
    readonly seats: readonly Stand[];
    readonly seat: number;
  };
  /** The ground that they run about on. */
  readonly yard: Bounds;
  /** Out on the road, near and far: from there they come in the morning. */
  readonly approaches: readonly Spot[];
  readonly gate: Spot;
  readonly teacher: Readonly<Record<'board' | 'class' | 'porch' | 'yard', Stand>>;
  /** Whoever beats the drum: on a stool, so high, before the skin, and on the porch in the rain. */
  readonly keeper: {
    readonly stool: Stand;
    readonly seat: number;
    readonly drum: Stand;
    readonly porch: Stand;
  };
  readonly drill: { readonly leader: Stand; readonly rows: readonly Stand[] };
  readonly games: {
    /** Two who turn the rope, and two who jump over it between them. */
    readonly rope: { readonly turners: readonly Stand[]; readonly jumpers: readonly Stand[] };
    /** The middle of the first square, which leads towards +Z, and where the others wait. */
    readonly hopscotch: {
      readonly start: Spot;
      readonly size: number;
      readonly line: readonly Stand[];
    };
    /** A ring, with a shuttlecock in the air. */
    readonly shuttle: readonly Stand[];
    readonly marbles: { readonly hole: Spot; readonly players: readonly Stand[] };
    /** Round and round in a circle. */
    readonly chase: Spot & { readonly radius: number };
    readonly bench: { readonly places: readonly Stand[]; readonly seat: number };
  };
}
