import type { DayPart, DayTurn, Hold } from '../data/day';
import { Fireflies } from '../game/entities/Night/Fireflies';
import type { FairNight } from '../game/systems/FairNight';
import type { ProgressSystem } from '../game/systems/ProgressSystem';
import type { StorySystem } from '../game/systems/StorySystem';

/**
 * The day obeys the story of a friend after so many seconds of the same day. At first light their
 * window still says what it wanted of the night, and the morning would turn to evening for it.
 */
const HEARSAY = 2;

/** The others in the room, as far as they live through the same day. */
export interface DayCompany {
  /** The time in the window that keeps it for all; null if that is this one. */
  readonly told: number | null;
  /** Whether there is a fair tonight in that window; null if it is this one. */
  readonly fair: boolean | null;
  /** The darkest that the story of any of them wants. */
  readonly hold: Hold;
  /** Whether they are strangers: an evening of the player's own story is then for them alone. */
  readonly open: boolean;
}

export interface DaySources {
  readonly progress: ProgressSystem;
  readonly story: Pick<StorySystem, 'hold' | 'restless' | 'festive'>;
  /** Null for whoever plays alone. */
  readonly company: () => DayCompany | null;
  /** The ground at a spot over which fireflies may fly; null where none do. */
  readonly landAt: (x: number, z: number) => number | null;
  /** Whether it is an evening on which everybody stays up for the fireworks. */
  readonly celebrating: () => boolean;
  /** Whether there is a fair tonight, and whether it keeps the village from going to sleep. */
  readonly fair: Pick<FairNight, 'tonight' | 'staysUp'>;
  /** Told when another part of the day begins, for whoever makes it heard. */
  readonly onTurn: (turn: DayTurn) => void;
}

/**
 * The day in a scene: it lets the clock go on, for all who play together from one of their
 * windows, tells the player when the sun comes up and goes down, and has the fireflies out.
 */
export class DayStage {
  readonly #sources: DaySources;
  readonly #fireflies: Fireflies;
  #part: DayPart;
  /** The darkest that the story of anybody here wants, as of the last step. */
  #hold: Hold = 0;
  /** For how long friends have wanted that, today. */
  #wanted = 0;
  #day = 0;

  constructor(sources: DaySources) {
    this.#sources = sources;
    this.#fireflies = new Fireflies(sources.landAt);
    this.#part = sources.progress.clock.part;
  }

  get object(): Fireflies['object'] {
    return this.#fireflies.object;
  }

  /**
   * Whether the village sleeps: at night, unless it is one of the story's that nobody wants to
   * miss.
   */
  get asleep(): boolean {
    return this.#sources.progress.clock.isNight && !this.wakeful && !this.#sources.fair.staysUp;
  }

  /** Whether the story, or Tết, keeps everybody up, whatever the hour is. */
  get wakeful(): boolean {
    const { story, celebrating } = this.#sources;
    return this.#hold !== 0 || story.festive || celebrating();
  }

  /** One step of play. */
  step(dt: number): void {
    const { progress, story, company } = this.#sources;
    const { clock } = progress;
    const others = company();
    const { hold } = story;
    this.#hold = others && others.hold > hold ? others.hold : hold;
    this.#wanted = this.#hold === hold || clock.day !== this.#day ? 0 : this.#wanted + dt;
    this.#day = clock.day;
    const apart = others?.open === true && hold !== 0;
    if (others && others.told !== null && !apart) clock.follow(dt, others.told);
    else clock.step(dt, this.#wanted > HEARSAY ? this.#hold : hold);
    if (clock.part === this.#part) return;
    this.#part = clock.part;
    this.#announce(clock.part);
  }

  /** The progress has been erased: a first morning, which nobody has to be told of. */
  restart(): void {
    this.#part = this.#sources.progress.clock.part;
  }

  setDusk(dusk: number): void {
    this.#fireflies.setDusk(dusk);
  }

  update(time: number, around: { readonly x: number; readonly z: number }): void {
    this.#fireflies.update(time, around);
  }

  dispose(): void {
    this.#fireflies.dispose();
  }

  #announce(part: DayPart): void {
    const turn = this.#turnOf(part);
    if (turn === null) return;
    const { progress, onTurn } = this.#sources;
    progress.tell({ kind: 'day', turn, day: progress.clock.day });
    onTurn(turn);
  }

  /** An evening of the story has things of its own to tell. */
  #turnOf(part: DayPart): DayTurn | null {
    const { progress, story, fair } = this.#sources;
    if (part === 'morning') return 'morning';
    if (story.hold !== 0 || story.restless) return null;
    // Nobody goes to bed at the hour at which they do otherwise, and dinner waits at home.
    if (fair.tonight) return part === 'evening' ? 'fair' : null;
    // The loudspeaker is what everybody hurries for in the first part of the story: not before it.
    if (part === 'evening') return progress.hasFlag('list-pinned') ? 'dinner' : 'dusk';
    // Whoever sleeps through it need not be told.
    if (part !== 'night' || progress.clock.rushing) return null;
    return this.#sources.celebrating() ? 'fireworks' : 'night';
  }
}
