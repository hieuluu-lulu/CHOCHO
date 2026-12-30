import type { Spot } from '../navigation/Spot';
import type { Boat } from './Boat';

/** A boat that rests keeps its place for so many seconds more, over and over. */
const HOLD = 4;
/** A landing is free if no other boat is within so many meters of it. */
const CLEAR = 4;
/** In the morning they cast off one after the other, within so many seconds. */
const MORNING = { least: 3, spread: 45 } as const;
/** Those that are out in the haze for the night lie so many meters apart. */
const ROW = 9;
/** If the player looks at an empty boat for so many seconds in the morning, it is manned anyway. */
const STARE = 12;
/** A round is searched for its farthest end every so many meters. */
const STEP = 4;

/** Where a round leads farthest away from the landings: out there nobody is seen any more. */
function farEndOf({ round }: Boat): number {
  const spot: Spot = { x: 0, z: 0 };
  let [best, farthest] = [0, -Infinity];
  for (let along = 0; along < round.length; along += STEP) {
    round.at(along, spot);
    if (Math.abs(spot.z) > farthest) [best, farthest] = [along, Math.abs(spot.z)];
  }
  return best;
}

/**
 * The night on the river: whoever puts in once it is evening ties up and goes home, and whoever
 * finds no place at the landings of their round goes home up or down the river. In the morning
 * they are back, and cast off one after the other. Where the player does not look all of that has
 * happened already. In a storm they do the same, but whoever rows stays with their boat, under an
 * umbrella, and whoever has not got in by then waits out on the river.
 */
export class NightRest {
  /** Whether the landings are closed for the night; whoever knows the hour sets it. */
  closed = false;
  /** Whether a storm comes up, or is there: then nobody sets out either. Whoever knows sets it. */
  stormy = false;
  /** Whether the player would see it if a boat or somebody in it came or went there. */
  isSeen: (x: number, z: number) => boolean = () => false;
  readonly #boats: readonly Boat[];
  readonly #random: () => number;
  /** How far along its round each of them spends a night out in the haze. */
  readonly #ends: readonly number[];
  /** For how long each of them has waited for its rower this morning. */
  readonly #waits: number[];
  readonly #spot: Spot = { x: 0, z: 0 };
  /** Whether they were shut in the last step, and which boats had somebody aboard then. */
  #wasShut = false;
  readonly #carried: boolean[];

  constructor(boats: readonly Boat[], random: () => number) {
    this.#boats = boats;
    this.#random = random;
    this.#waits = boats.map(() => 0);
    this.#carried = boats.map(() => false);
    this.#ends = boats.map((boat) => {
      const others = boats.slice(0, boats.indexOf(boat));
      const row = others.filter(({ round }) => round === boat.round).length;
      return farEndOf(boat) + row * ROW;
    });
  }

  /** Whether nobody sets out now, for whatever reason. */
  get shut(): boolean {
    return this.closed || this.stormy;
  }

  /** Whether a boat that puts in now stays there. Whoever has called gets away before it is dark. */
  keeps(boat: Boat): boolean {
    return this.shut && !boat.laden && (this.stormy || !boat.errand);
  }

  /** One step, before the boats go on. */
  update(dt: number): void {
    if (this.shut && !this.#wasShut)
      // Whoever lies at home already stays there.
      for (const boat of this.#boats)
        boat.rests = boat.moored && !boat.laden && (this.stormy || (!boat.strays && !boat.errand));
    this.#wasShut = this.shut;
    this.#boats.forEach((boat, index) => {
      // Whoever has taken somebody over through the storm stays there with them.
      const landed = this.#carried[index] === true && !boat.laden && boat.moored;
      if (landed && this.stormy) boat.rests = true;
      this.#carried[index] = boat.laden;
      if (this.shut) this.#turnIn(boat, this.#ends[index] ?? 0);
      else this.#turnOut(boat);
      this.#man(boat);
      const waits = !this.shut && !boat.manned ? (this.#waits[index] ?? 0) + dt : 0;
      this.#waits[index] = waits;
      // Or else nobody would get away from a landing for as long as they stare at it.
      if (waits > STARE) boat.manned = true;
    });
  }

  /** Somebody cannot get past a boat that is tied up: it goes on, if there is anybody to row it. */
  rouse(boat: Boat): void {
    if (boat.manned || !this.isSeen(boat.x, boat.z)) boat.rests = false;
  }

  /** Another window has the boats: what it does not tell can be seen from what they do. */
  follow(): void {
    this.#boats.forEach((boat, index) => {
      boat.rests = this.shut && boat.moored && !boat.laden;
      const end = this.#ends[index] ?? 0;
      boat.round.at(end, this.#spot);
      const { x, z } = this.#spot;
      boat.away = this.shut && !boat.moored && Math.hypot(boat.x - x, boat.z - z) < 1;
      this.#man(boat);
    });
  }

  #turnIn(boat: Boat, end: number): void {
    if (boat.away) return;
    if (boat.laden || (boat.errand && !(this.stormy && boat.rests))) {
      boat.rests = false;
      return;
    }
    if (boat.rests) boat.stay = Math.max(boat.stay, HOLD);
    if (boat.rests || boat.strays || this.isSeen(boat.x, boat.z)) return;
    // Nobody sees where it has got to: it lies at one of its landings, or has gone home.
    // Not where it lies, if it lies anywhere: from there it has just been sent on.
    const berth = boat.stops.find(({ along }) => {
      return !(boat.moored && Math.abs(boat.along - along) < 1) && this.#isFree(boat, along);
    });
    if (!berth) {
      if (this.#isOutOfSight(boat, end)) boat.leaveFor(end);
    } else if (this.#isOutOfSight(boat, berth.along)) {
      boat.turnInto(boat.round, berth.along);
      boat.moor(HOLD);
      boat.rests = true;
      boat.remember();
    }
  }

  #turnOut(boat: Boat): void {
    if (boat.away) {
      boat.away = false;
      boat.pace = 0;
    }
    if (!boat.rests) return;
    // Nobody casts off without somebody to row.
    boat.stay = Math.max(boat.stay, HOLD);
    if (!boat.manned) return;
    boat.rests = false;
    boat.stay = MORNING.least + this.#random() * MORNING.spread;
  }

  /** Whoever rows goes home once the boat is tied up, and is back in the morning. */
  #man(boat: Boat): void {
    const wanted = !(this.closed && boat.rests);
    if (boat.manned !== wanted && !this.isSeen(boat.x, boat.z)) boat.manned = wanted;
  }

  #isOutOfSight(boat: Boat, along: number): boolean {
    boat.round.at(along, this.#spot);
    return !this.isSeen(this.#spot.x, this.#spot.z);
  }

  #isFree(boat: Boat, along: number): boolean {
    boat.round.at(along, this.#spot);
    const { x, z } = this.#spot;
    return this.#boats.every(
      (other) => other === boat || Math.hypot(other.x - x, other.z - z) > CLEAR,
    );
  }
}
