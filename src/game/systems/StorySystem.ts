import {
  DIALOGUE_LINES,
  DIALOGUES,
  type DialogueLine,
  type StoryDialogue,
} from '../../data/dialogues';
import {
  DOGS_AT_EASE,
  EVENING,
  STORY_CONFIG,
  STORY_THINGS,
  type SpeakerId,
  type StoryCondition,
  type StoryEvent,
  type StoryThing,
  type StoryThingFlag,
  type StoryThingKind,
} from '../../data/story';
import type { StoryFlag } from '../../data/storyFlags';
import { Villager, type VillagerPlacement } from '../entities/Villager/Villager';
import type { DialogueView } from '../GameplayHud';
import type { Spot } from '../navigation/Spot';
import type { Point3 } from '../physics/CollisionWorld';
import type { ProgressView } from '../ProgressView';
import type { ProgressSystem } from './ProgressSystem';

/** Where something of the story lies in an area. */
export interface StoryThingPlacement {
  readonly flag: StoryThingFlag;
  readonly x: number;
  /** Height of what it lies on; the ground if left out. */
  readonly y?: number;
  readonly z: number;
  /** The way an arrow points, around Y; 0 is along negative Z. */
  readonly yaw?: number;
  /** Where it comes flying or rolling from when it turns up before the player's eyes. */
  readonly from?: Point3;
}

/** What the story puts into an area: who stands where, and what lies about. */
export interface AreaStory {
  readonly villagers: readonly VillagerPlacement[];
  readonly things: readonly StoryThingPlacement[];
  /** Mực's paw prints, from one end to the other: they lead to where it hides what it finds. */
  readonly trail: readonly Spot[];
  /** Where the finished list is pinned up at the end; null in an area the story does not reach. */
  readonly board: (Point3 & { readonly yaw: number }) | null;
}

export const NO_STORY: AreaStory = { villagers: [], things: [], trail: [], board: null };

/** Something of the story in the world, and whether it is there now. */
export interface PlacedThing {
  readonly placement: StoryThingPlacement;
  readonly kind: StoryThingKind;
  readonly shown: boolean;
}

/** Told what the story does to the world. */
export interface StoryListener {
  /** A talk has ended in something that happens. */
  readonly onEvent?: (event: StoryEvent) => void;
  /** Somebody has noticed the player coming, or begins to speak to them. */
  readonly onGreeting?: (id: SpeakerId) => void;
  /** The player has reached something of the story. */
  readonly onFound?: (kind: StoryThingKind) => void;
}

const LINES = new Map(DIALOGUE_LINES.map((line) => [line.id, line]));
const TALKS: readonly StoryDialogue[] = DIALOGUES;
const THINGS: readonly StoryThing[] = STORY_THINGS;
/** From how far each kind counts as reached; an arrow is passed, not picked up. */
const REACH: Readonly<Record<StoryThingKind, number>> = {
  page: STORY_CONFIG.pickupRadius,
  hat: STORY_CONFIG.pickupRadius,
  ball: STORY_CONFIG.pickupRadius,
  stash: 1.5,
  arrow: 1.6,
};
/** From at most this far above or below. */
const REACH_HEIGHT = 1;

/**
 * Tells the story: who has what to say, the talk that is going on, what lies about to be found,
 * and whether evening has come. It decides nothing about dogs and never starts a chase; what has
 * happened is kept by the `ProgressSystem` as flags, so the story goes on where it was after a
 * reload. Simulation only.
 */
export class StorySystem {
  readonly villagers: readonly Villager[];
  readonly things: readonly PlacedThing[];
  readonly trail: readonly Spot[];
  readonly board: AreaStory['board'];
  readonly #progress: ProgressSystem;
  readonly #listener: StoryListener;
  /** Per person, what they have to say now, and whether it moves the story on. */
  readonly #offers = new Map<string, { talk: StoryDialogue; news: boolean }>();
  readonly #things: readonly {
    readonly placement: StoryThingPlacement;
    readonly rule: StoryThing;
    shown: boolean;
    /** Seconds until it has come to where it lies, if it came before the player's eyes. */
    flight: number;
  }[];
  /** Ids of the dogs that the story leads past, and that let the player pass now. */
  readonly #atEase = new Set<string>();
  /** What the offers and the things were worked out for: a new object after every change. */
  #known: ProgressView | null = null;
  #trailShown = false;
  #talk: StoryDialogue | null = null;
  #line: DialogueLine | null = null;
  #view: DialogueView | null = null;
  /** Seconds until somebody can be spoken to again: a second tap on "done" is not a new hello. */
  #rest = 0;
  /** Who is not at their place now, like the ferryman out on the river. */
  readonly #out = new Set<SpeakerId>();
  /** Whether the story had ended before this visit: then it is a new day. */
  #endedBefore: boolean;
  #dusk: number;

  constructor(progress: ProgressSystem, story: AreaStory, listener: StoryListener = {}) {
    this.#progress = progress;
    this.villagers = story.villagers.map((placement) => new Villager(placement));
    this.trail = story.trail;
    this.board = story.board;
    this.#listener = listener;
    this.#things = story.things.map((placement) => {
      const rule = THINGS.find(({ flag }) => flag === placement.flag);
      if (!rule) throw new Error(`No story thing ${placement.flag}`);
      return { placement, rule, shown: false, flight: 0 };
    });
    const isShown = (thing: { readonly shown: boolean }): boolean => {
      this.#refresh();
      return thing.shown;
    };
    this.things = this.#things.map((thing) => ({
      placement: thing.placement,
      kind: thing.rule.kind,
      get shown() {
        return isShown(thing);
      },
    }));
    this.#endedBefore = progress.hasFlag(EVENING.ending);
    this.#dusk = this.#isEvening ? 1 : 0;
    this.#refresh();
  }

  /** Whether somebody is talking: the player listens, and does nothing else. */
  get active(): boolean {
    return this.#line !== null;
  }

  /** Whether a talk can begin: none is going on, and the last one is a moment ago. */
  get ready(): boolean {
    return !this.active && this.#rest <= 0;
  }

  /** What is being said; the same object until the next line. */
  get dialogue(): DialogueView | null {
    return this.#view;
  }

  /** Whether the paw prints are to be seen. */
  get trailShown(): boolean {
    this.#refresh();
    return this.#trailShown;
  }

  /** Whether the way of the story leads past this dog now, which then lets the player pass. */
  isAtEase(dogId: string): boolean {
    this.#refresh();
    return this.#atEase.has(dogId);
  }

  /** Whether the finished list hangs where everybody can read it. */
  get pinned(): boolean {
    return this.#progress.hasFlag(EVENING.ending);
  }

  /** Whether somebody is somewhere else for the moment, and cannot be spoken to. */
  isAway(id: SpeakerId): boolean {
    return this.#out.has(id);
  }

  setAway(id: SpeakerId, away: boolean): void {
    if (away) this.#out.add(id);
    else this.#out.delete(id);
  }

  /** How far day has turned to evening, from 0 to 1. */
  get dusk(): number {
    return this.#dusk;
  }

  /** Whether talking to somebody would move the story on, which is worth a sign over their head. */
  hasNews(id: string): boolean {
    this.#refresh();
    return this.#offers.get(id)?.news ?? false;
  }

  /**
   * Where something of the story can be made to happen now: where the thing lies that has to be
   * reached, or whoever has it to say. Null while it cannot, or if it has happened.
   */
  spotOf(flag: StoryFlag): Spot | null {
    this.#refresh();
    if (this.#progress.hasFlag(flag)) return null;
    const thing = this.#things.find(({ rule }) => rule.flag === flag);
    if (thing) return thing.shown ? thing.placement : null;
    const talk = TALKS.find(({ grants }) => grants?.includes(flag));
    if (!talk || !this.#holds(talk)) return null;
    const [speaker] = talk.by;
    return this.villagers.find(({ placement }) => placement.id === speaker)?.placement ?? null;
  }

  /** Starts the talk that somebody has to offer now. Returns false unless the story is `ready`. */
  talkTo(id: SpeakerId): boolean {
    if (!this.ready || this.isAway(id)) return false;
    this.#refresh();
    const offer = this.#offers.get(id);
    if (!offer) return false;
    this.#talk = offer.talk;
    this.#say(`${offer.talk.id}-1`);
    this.#listener.onGreeting?.(id);
    return true;
  }

  /** On to the next line; after the last one the talk is over and what it settles is settled. */
  advance(): void {
    const line = this.#line;
    if (!line) return;
    if (line.nextId === undefined) this.#finish();
    else this.#say(line.nextId);
  }

  /** Straight to the end: nothing of the story is lost by not listening. */
  skip(): void {
    if (this.active) this.#finish();
  }

  /** Breaks the talk off, e.g. because a dog gives chase. It settles nothing and can be had again. */
  abort(): void {
    this.#talk = null;
    this.#line = null;
    this.#view = null;
  }

  /** The player waves: whoever is near turns to them and waves back. */
  hail(x: number, z: number): void {
    for (const villager of this.villagers)
      if (!this.isAway(villager.placement.id)) villager.hail(x, z);
  }

  /** One step: people look at the player, things are reached by walking up to them. */
  update(dt: number, player: Point3): void {
    this.#rest = Math.max(this.#rest - dt, 0);
    const change = dt / STORY_CONFIG.duskTime;
    this.#dusk = this.#isEvening
      ? Math.min(this.#dusk + change, 1)
      : Math.max(this.#dusk - change, 0);
    for (const villager of this.villagers) {
      if (this.isAway(villager.placement.id)) continue;
      if (villager.update(dt, player)) this.#listener.onGreeting?.(villager.placement.id);
    }
    this.#refresh();
    for (const thing of this.#things) thing.flight = Math.max(thing.flight - dt, 0);
    if (this.active) return;
    for (const { placement, rule, shown, flight } of this.#things) {
      // Nobody has it out of the air, before they have seen what it is.
      if (!shown || flight > 0) continue;
      if (Math.abs(player.y - (placement.y ?? 0)) > REACH_HEIGHT) continue;
      const away = Math.hypot(player.x - placement.x, player.z - placement.z);
      if (away > REACH[rule.kind]) continue;
      this.#progress.mark(rule.flag);
      this.#listener.onFound?.(rule.kind);
    }
  }

  /** Starts over, after the progress was erased. */
  restart(): void {
    this.abort();
    this.#rest = 0;
    this.#endedBefore = false;
    this.#dusk = 0;
    this.#refresh();
  }

  describe(info: Record<string, number | string | boolean>): void {
    info.dialogue = this.#line?.id ?? '';
    info['story.dusk'] = this.#dusk;
    info['story.things'] = this.#things
      .filter(({ shown }) => shown)
      .map(({ rule }) => rule.flag)
      .join(',');
    info['story.news'] = this.villagers
      .filter(({ placement }) => this.hasNews(placement.id))
      .map(({ placement }) => placement.id)
      .join(',');
  }

  get #isEvening(): boolean {
    return this.#progress.hasFlag(EVENING.from) && !this.#endedBefore;
  }

  /** Works out who has what to say and what lies about, if anything has happened since. */
  #refresh(): void {
    const progress = this.#progress.getSnapshot();
    if (progress === this.#known) return;
    const first = this.#known === null;
    this.#known = progress;
    for (const thing of this.#things) {
      const { shown, placement, rule } = thing;
      thing.shown = !this.#progress.hasFlag(rule.flag) && this.#holds(rule);
      // What a save had lying there is there; the rest comes from somewhere, if it has a place.
      if (thing.shown && !shown && !first && placement.from)
        thing.flight = STORY_CONFIG.arrivalTime;
    }
    this.#atEase.clear();
    for (const [dog, missions] of Object.entries(DOGS_AT_EASE)) {
      const leadsPast = missions.some(
        (id) => this.#progress.isOpen(id) && !this.#progress.isDone(id),
      );
      if (leadsPast) this.#atEase.add(dog);
    }
    this.#trailShown = this.#things.some(({ rule, shown }) => shown && rule.kind === 'stash');
    this.#offers.clear();
    for (const { placement } of this.villagers) {
      const talks = TALKS.filter((talk) => talk.by.includes(placement.id) && this.#holds(talk));
      const news = talks.find(({ grants = [] }) =>
        grants.some((flag) => !this.#progress.hasFlag(flag)),
      );
      // What has been settled is not told again: after it there is chatter.
      const talk = news ?? talks.filter(({ grants }) => grants === undefined).at(-1);
      if (talk) this.#offers.set(placement.id, { talk, news: news !== undefined });
    }
  }

  #holds({ after = [], since, done }: StoryCondition): boolean {
    const progress = this.#progress;
    return (
      after.every((flag) => progress.hasFlag(flag)) &&
      (since === undefined || progress.isOpen(since)) &&
      (done === undefined || progress.isDone(done))
    );
  }

  #say(lineId: string): void {
    const line = LINES.get(lineId);
    if (!line) throw new Error(`No dialogue line ${lineId}`);
    this.#line = line;
    this.#view = {
      speaker: line.speakerId,
      line: line.textKey,
      emotion: line.emotion ?? null,
      last: line.nextId === undefined,
    };
  }

  #finish(): void {
    const talk = this.#talk;
    this.abort();
    if (!talk) return;
    this.#rest = STORY_CONFIG.talkPause;
    for (const flag of talk.grants ?? []) this.#progress.mark(flag);
    if (talk.event) this.#listener.onEvent?.(talk.event);
  }
}
