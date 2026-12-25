import {
  DIALOGUE_LINES,
  DIALOGUES,
  type DialogueLine,
  type StoryDialogue,
} from '../../data/dialogues';
import {
  DOGS_AT_EASE,
  EVENING,
  FESTIVAL,
  isShared,
  STORY_CONFIG,
  STORY_THINGS,
  type SpeakerId,
  type StoryCondition,
  type StoryEvening,
  type StoryEvent,
  type StoryThing,
  type StoryThingFlag,
  type StoryThingKind,
} from '../../data/story';
import type { Hold } from '../../data/day';
import type { StoryFlag } from '../../data/storyFlags';
import { Villager, type VillagerBed, type VillagerPlacement } from '../entities/Villager/Villager';
import type { VillagerBodies } from '../entities/Villager/VillagerBodies';
import type { DialogueView } from '../GameplayHud';
import type { Spot } from '../navigation/Spot';
import type { Point3 } from '../physics/CollisionWorld';
import type { ProgressView } from '../ProgressView';
import { Hush } from './Hush';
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
  /** Where everybody stands on the night by the river; those who are left out stay at home. */
  readonly gathering?: readonly VillagerPlacement[];
  /** Where everybody sleeps; those who are left out stay up all night. */
  readonly beds?: readonly VillagerBed[];
  /** What is in the way where people stand, if they are to be bumped into. */
  readonly bodies?: VillagerBodies;
  readonly festival?: FestivalPlacement;
}

/** Where the night by the river leaves its light. */
export interface FestivalPlacement {
  /** The old box stands here. */
  readonly box: Point3 & { readonly yaw: number };
  /** Lines with lanterns on them, each between two poles. */
  readonly lines: readonly { readonly from: Spot; readonly to: Spot; readonly height: number }[];
  /** Lanterns drift over this part of the river, at this height, towards positive Z. */
  readonly river: {
    readonly minX: number;
    readonly maxX: number;
    readonly minZ: number;
    readonly maxZ: number;
    readonly y: number;
  };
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
  readonly onFound?: (thing: StoryThing) => void;
}

const LINES = new Map(DIALOGUE_LINES.map((line) => [line.id, line]));
const TALKS: readonly StoryDialogue[] = DIALOGUES;
const THINGS: readonly StoryThing[] = STORY_THINGS;
/** From how far each kind counts as reached; an arrow is passed, not picked up. */
const REACH: Readonly<Record<StoryThingKind, number>> = {
  page: STORY_CONFIG.pickupRadius,
  hat: STORY_CONFIG.pickupRadius,
  ball: STORY_CONFIG.pickupRadius,
  photo: STORY_CONFIG.pickupRadius,
  corner: STORY_CONFIG.pickupRadius,
  box: 1.3,
  key: 1.3,
  carving: 1.5,
  stash: 1.5,
  arrow: 1.6,
  // From the middle of the road, and also from the saddle.
  lamp: 3.6,
};
/** From at most this far above or below. */
const REACH_HEIGHT = 1;

/** An evening of the story, and how many seconds ago its ending was. */
interface Evening {
  readonly rule: StoryEvening;
  since: number;
}

/**
 * Tells the story: who has what to say, the talk that is going on, what lies about to be found,
 * where everybody is, and on which evenings the day has to stand still. It decides nothing about
 * dogs and never starts a chase; what has happened is kept by the `ProgressSystem` as flags, so the
 * story goes on where it was after a reload. Simulation only.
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
  /** Whether what is being said is only what somebody says who has been woken up for that talk. */
  #waking = false;
  #line: DialogueLine | null = null;
  #view: DialogueView | null = null;
  /** Seconds until somebody can be spoken to again: a second tap on "done" is not a new hello. */
  #rest = 0;
  /** Who is not at their place now, like the ferryman out on the river. */
  readonly #out = new Set<SpeakerId>();
  readonly #evenings: readonly Evening[];
  readonly #gathering: ReadonlyMap<SpeakerId, VillagerPlacement>;
  readonly #beds: ReadonlyMap<SpeakerId, VillagerBed>;
  readonly #homes: readonly VillagerPlacement[];
  readonly #hush: Hush;
  readonly #bodies: VillagerBodies | undefined;

  /** `hush` knows when everybody goes to bed. */
  constructor(
    progress: ProgressSystem,
    story: AreaStory,
    listener: StoryListener = {},
    hush = new Hush(),
  ) {
    this.#progress = progress;
    this.#hush = hush;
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
    this.#homes = story.villagers;
    this.#gathering = new Map((story.gathering ?? []).map((place) => [place.id, place]));
    this.#beds = new Map((story.beds ?? []).map((bed) => [bed.id, bed]));
    this.#bodies = story.bodies;
    // What had ended before this visit has lingered long enough.
    this.#evenings = [EVENING, FESTIVAL].map((rule) => ({
      rule,
      since: progress.hasFlag(rule.ending) ? rule.lingers : 0,
    }));
    this.#gather(null);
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

  /** Whether somebody is in bed, and has to be woken up to be spoken to. */
  isAsleep(id: string): boolean {
    return this.villagers.some(({ placement, asleep }) => asleep && placement.id === id);
  }

  /** How dark the story wants it now, whatever the hour is; 0 leaves the day to itself. */
  get hold(): Hold {
    let darkest: Hold = 0;
    for (const { rule, since } of this.#evenings)
      if (this.#isOn(rule) && since < rule.lingers && rule.dusk > darkest) darkest = rule.dusk;
    return darkest;
  }

  /** Whether the story is in the middle of an evening: nobody goes to bed before its ending. */
  get restless(): boolean {
    return this.#evenings.some(
      ({ rule }) => this.#isOn(rule) && !this.#progress.hasFlag(rule.ending),
    );
  }

  /** Whether it is the night on which everybody goes down to the river. */
  get festive(): boolean {
    return this.#isOn(FESTIVAL);
  }

  /** Whether the old box is open, and lanterns drift on the river. */
  get opened(): boolean {
    return this.festive && this.#progress.hasFlag(FESTIVAL.ending);
  }

  /** Whether something of the story was found, for what is still to be seen of it afterwards. */
  isFound(flag: StoryThingFlag): boolean {
    return this.#progress.hasFlag(flag);
  }

  /**
   * A friend of this name has found something. Whoever is looking for it now has it as well.
   * Returns whether that is so.
   */
  share(flag: StoryThingFlag, name: string): boolean {
    this.#refresh();
    const thing = this.#things.find(({ rule }) => rule.flag === flag);
    if (!thing?.shown || !isShared(thing.rule.kind)) return false;
    this.#progress.markFor(flag, name);
    return true;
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

  /**
   * Starts the talk that somebody has to offer now. Returns false unless the story is `ready`.
   * Whoever is woken up for it says so first; with nothing new to tell that is all there is.
   */
  talkTo(id: SpeakerId): boolean {
    if (!this.ready || this.isAway(id)) return false;
    this.#refresh();
    const offer = this.#offers.get(id);
    const waking = this.isAsleep(id)
      ? TALKS.find(({ abed, by }) => abed === true && by.includes(id))
      : undefined;
    const talk = waking && offer?.news !== true ? waking : offer?.talk;
    if (!talk) return false;
    this.#talk = talk;
    this.#waking = waking !== undefined && talk !== waking;
    this.#say(`${(waking ?? talk).id}-1`);
    if (!waking) this.#listener.onGreeting?.(id);
    return true;
  }

  /** On to the next line; after the last one the talk is over and what it settles is settled. */
  advance(): void {
    const line = this.#line;
    if (!line) return;
    if (this.#waking && this.#talk) {
      this.#waking = false;
      this.#say(`${this.#talk.id}-1`);
    } else if (line.nextId === undefined) this.#finish();
    else this.#say(line.nextId);
  }

  /** Straight to the end: nothing of the story is lost by not listening. */
  skip(): void {
    if (this.active) this.#finish();
  }

  /** Breaks the talk off, e.g. because a dog gives chase. It settles nothing and can be had again. */
  abort(): void {
    this.#talk = null;
    this.#waking = false;
    this.#line = null;
    this.#view = null;
  }

  /** The player waves: whoever is near turns to them and waves back. */
  hail(x: number, z: number): void {
    for (const villager of this.villagers)
      if (!villager.asleep && !this.isAway(villager.placement.id)) villager.hail(x, z);
  }

  /** One step: people look at the player, things are reached by walking up to them. */
  update(dt: number, player: Point3): void {
    this.#rest = Math.max(this.#rest - dt, 0);
    this.#passTime(dt);
    this.#gather(player);
    this.#turnIn();
    for (const villager of this.villagers) {
      if (villager.asleep || this.isAway(villager.placement.id)) continue;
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
      this.#listener.onFound?.(rule);
    }
  }

  /** Starts over, after the progress was erased. */
  restart(): void {
    this.abort();
    this.#rest = 0;
    for (const evening of this.#evenings) evening.since = 0;
    for (const villager of this.villagers) if (villager.asleep) this.#getUp(villager);
    this.#gather(null);
    this.#refresh();
  }

  describe(info: Record<string, number | string | boolean>): void {
    info.dialogue = this.#line?.id ?? '';
    info['story.hold'] = this.hold;
    info['story.festive'] = this.festive;
    info['story.asleep'] = this.villagers
      .filter(({ asleep }) => asleep)
      .map(({ placement }) => placement.id)
      .join(',');
    info['story.things'] = this.#things
      .filter(({ shown }) => shown)
      .map(({ rule }) => rule.flag)
      .join(',');
    info['story.news'] = this.villagers
      .filter(({ placement }) => this.hasNews(placement.id))
      .map(({ placement }) => placement.id)
      .join(',');
  }

  #isOn(rule: StoryEvening): boolean {
    return this.#progress.hasFlag(rule.from) && !this.#progress.hasFlag(rule.over);
  }

  /** An evening that has ended lingers, and is over once the sun is up again. */
  #passTime(dt: number): void {
    for (const evening of this.#evenings) {
      const { ending, over } = evening.rule;
      if (!this.#progress.hasFlag(ending) || this.#progress.hasFlag(over)) continue;
      evening.since += dt;
      if (this.#progress.clock.isDay) this.#progress.mark(over);
    }
  }

  /**
   * On the night of the festival people go down to the river, and home again after it. Nobody is
   * seen to vanish: they go while the player is far from both. With nobody to see it, at once.
   */
  #gather(player: Point3 | null): void {
    if (this.#gathering.size === 0) return;
    const { festive } = this;
    for (const [index, villager] of this.villagers.entries()) {
      const { placement } = villager;
      const home = this.#homes[index];
      const wanted = festive ? (this.#gathering.get(placement.id) ?? home) : home;
      if (!wanted || wanted === placement || villager.asleep) continue;
      const isSeen = [placement, wanted].some(
        ({ x, z }) =>
          player !== null && Math.hypot(player.x - x, player.z - z) < STORY_CONFIG.unseen,
      );
      if (isSeen) continue;
      villager.moveTo(wanted);
      this.#bodies?.move(placement.id, wanted === home ? 'home' : 'gathering');
    }
  }

  /**
   * To bed at night, and up again when it ends. Nobody does that before the player's eyes, or in
   * the middle of a talk; and whoever is called away gets up at once.
   */
  #turnIn(): void {
    if (this.active) return;
    for (const villager of this.villagers) {
      const { placement } = villager;
      const bed = this.#beds.get(placement.id);
      const away = this.isAway(placement.id);
      const sleeps = this.#hush.asleep && !away;
      if (!bed || sleeps === villager.asleep) continue;
      const home = this.villagers.indexOf(villager);
      const seen = [villager.asleep ? this.#homes[home] : placement];
      if (bed.lies !== undefined) seen.push(bed);
      if (!away && seen.some((spot) => spot && this.#hush.sees(spot.x, spot.z))) continue;
      if (sleeps) {
        villager.goToBed(bed);
        this.#bodies?.move(placement.id, 'bed');
      } else this.#getUp(villager);
    }
  }

  #getUp(villager: Villager): void {
    const home = this.#homes[this.villagers.indexOf(villager)];
    if (!home) return;
    villager.moveTo(home);
    this.#bodies?.move(home.id, 'home');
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
    // To Mực's treasure, also when it is the bottom of it that matters.
    this.#trailShown = this.#things.some(
      ({ rule: { kind }, shown }) => shown && (kind === 'stash' || kind === 'key'),
    );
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

  #holds({ after = [], since, done, dark, abed }: StoryCondition): boolean {
    const progress = this.#progress;
    return (
      abed === undefined &&
      after.every((flag) => progress.hasFlag(flag)) &&
      (since === undefined || progress.isOpen(since)) &&
      (done === undefined || progress.isDone(done)) &&
      (dark === undefined || !progress.clock.isDay)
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
