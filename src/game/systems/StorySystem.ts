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
import type { Approach } from '../../data/waking';
import type { Spot } from '../navigation/Spot';
import type { Point3 } from '../physics/CollisionWorld';
import type { Obstacle } from '../physics/Obstacle';
import type { ProgressView } from '../ProgressView';
import { Hush } from './Hush';
import type { Passerby } from './Passerby';
import { PassingVillager } from './PassingVillager';
import type { ProgressSystem } from './ProgressSystem';
import {
  VillagerRounds,
  type HomeFamily,
  type Homeward,
  type VillageLife,
  type VillagerHome,
} from './VillagerRounds';

/** What somebody of the story stands on is no higher than this over the land. */
const FLOOR = 0.6;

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
  /** Where some of them stand on the evening of a fair. */
  readonly fair?: readonly VillagerPlacement[];
  /** Where everybody sleeps; those who are left out stay up all night. */
  readonly beds?: readonly VillagerBed[];
  /** By which door they go home in the evening; those who are left out stay where they are. */
  readonly homes?: readonly VillagerHome[];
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
  /** Whom the player talks with. */
  #partner: SpeakerId | null = null;
  /** Whether it is only what somebody says first who was called to their door, or met at the fair. */
  #waking = false;
  /** Who has been shaken, or knocked for, and is not awake enough yet to listen. */
  #roused: Villager | null = null;
  #line: DialogueLine | null = null;
  #view: DialogueView | null = null;
  /** Seconds until somebody can be spoken to again: a second tap on "done" is not a new hello. */
  #rest = 0;
  /** How late it is for the fair while people are out for it; null while they are not. */
  fairTime: number | null = null;
  /** Who is not at their place now, like the ferryman out on the river. */
  readonly #out = new Map<SpeakerId, boolean>();
  readonly #evenings: readonly Evening[];
  readonly #rounds: VillagerRounds;
  /** Those who stand about in the open, for a bicycle that rings; empty where there are no roads. */
  readonly passersby: readonly Passerby[];
  readonly #life: VillageLife;

  /** `hush` knows when everybody goes to bed, and `homeward` how they get home. */
  constructor(
    progress: ProgressSystem,
    story: AreaStory,
    listener: StoryListener = {},
    hush = new Hush(),
    homeward: Homeward | null = null,
  ) {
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
    const { villagers: posts, gathering = [], fair = [], beds = [], homes = [], bodies } = story;
    const places = { posts, gathering, fair, beds, homes, bodies };
    this.#rounds = new VillagerRounds(this.villagers, places, hush, homeward);
    this.#life = this.#watchLife();
    const world = homeward?.world;
    const floorAt = (x: number, z: number): number =>
      world?.groundHeight(x, z, 0.1, world.terrainHeight(x, z) + FLOOR) ?? 0;
    this.passersby = (world ? this.villagers : []).map((villager, index) => {
      const isAbout = (): boolean =>
        this.#isAbout(villager) && !(this.active && villager.placement.id === this.#partner);
      return new PassingVillager(villager, index, floorAt, isAbout);
    });
    // What had ended before this visit has lingered long enough.
    this.#evenings = [EVENING, FESTIVAL].map((rule) => ({
      rule,
      since: progress.hasFlag(rule.ending) ? rule.lingers : 0,
    }));
    this.#rounds.restart(this.festive);
    this.#refresh();
  }

  /** Whether somebody is talking: the player listens, and does nothing else. */
  get active(): boolean {
    return this.#line !== null;
  }

  /** Whether a talk can begin: none is going on, and the last one is a moment ago. */
  get ready(): boolean {
    return !this.active && !this.rousing && this.#rest <= 0;
  }

  /** Whether somebody is being woken up: the talk begins once they listen. */
  get rousing(): boolean {
    return this.#roused !== null;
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

  /** Sees to it that somebody is taken to be elsewhere; `idle` if they have a hand free there. */
  setAway(id: SpeakerId, away: boolean, idle = false): void {
    if (away) this.#out.set(id, idle);
    else this.#out.delete(id);
  }

  /** Whether somebody is in bed, and has to be woken up to be spoken to. */
  isAsleep(id: string): boolean {
    return this.villagers.some(({ placement, asleep }) => asleep && placement.id === id);
  }

  /** Whether somebody is at home behind their door, up, and has to be called to it. */
  isIndoors(id: string): boolean {
    return this.villagers.some(({ placement, indoors }) => indoors && placement.id === id);
  }

  /** Whether somebody is at home, up, and says so first: behind their door, or at their table. */
  isAtHome(id: string): boolean {
    return this.villagers.some(
      ({ placement, indoors, atHome }) => (indoors || atHome) && placement.id === id,
    );
  }

  /** Whether somebody has left their place for the day: at home, or on the way there. */
  hasLeft(id: SpeakerId): boolean {
    return this.#rounds.hasLeft(id);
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
   * Speaks to somebody from where the player stands. Returns how one does that, or null unless
   * the story is `ready`: a sleeper has to be shaken first, and somebody behind their door called
   * to it, and only once they are up does the talk begin.
   */
  approach(id: SpeakerId, from: Spot): Approach | null {
    if (!this.ready || this.isAway(id)) return null;
    const villager = this.villagers.find(({ placement }) => placement.id === id);
    if (!villager) return null;
    const { asleep, behindDoor, waking } = villager;
    if (!(asleep || behindDoor) || waking.listens) return this.talkTo(id) ? 'talk' : null;
    villager.rouse(from);
    this.#roused = villager;
    return behindDoor ? 'knock' : 'nudge';
  }

  /**
   * Starts the talk that somebody has to offer now, whether they are awake or not. Returns false
   * unless the story is `ready`. Whoever was woken up for it, called on at home, or met at the fair
   * says so first; with nothing new to tell that is all there is.
   */
  talkTo(id: SpeakerId): boolean {
    if (!this.ready || this.isAway(id)) return false;
    this.#refresh();
    const offer = this.#offers.get(id);
    const where = this.#unusual(id);
    const waking = TALKS.find((talk) => where && talk[where] === true && talk.by.includes(id));
    const talk = waking && offer?.news !== true ? waking : offer?.talk;
    if (!talk) return false;
    this.#talk = talk;
    this.#partner = id;
    this.#waking = waking !== undefined && talk !== waking;
    this.#say(`${(waking ?? talk).id}-1`);
    if (!waking || where === 'outing') this.#listener.onGreeting?.(id);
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
    this.#roused = null;
    this.#talk = null;
    this.#partner = null;
    this.#waking = false;
    this.#line = null;
    this.#view = null;
  }

  /** The player's family lives in another house from now on; whoever talks with them is left there. */
  rehouse(family: HomeFamily, body: Obstacle): void {
    const partner = this.#roused?.placement.id ?? this.#partner;
    if (family.beds.some(({ id }) => id === partner)) this.abort();
    this.#rounds.rehouse(family, body);
  }

  /** The player waves: whoever is near turns to them and waves back. */
  hail(x: number, z: number): void {
    for (const villager of this.villagers) if (this.#isAbout(villager)) villager.hail(x, z);
  }

  /** One step: people look at the player, things are reached by walking up to them. */
  update(dt: number, player: Point3): void {
    this.#rest = Math.max(this.#rest - dt, 0);
    this.#passTime(dt);
    this.#rounds.update(dt, player, this.#life);
    this.#sleep(dt, player);
    for (const villager of this.villagers)
      if (this.#isAbout(villager) && villager.update(dt, player))
        this.#listener.onGreeting?.(villager.placement.id);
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

  /** Whoever is in bed sleeps on, unless they have been woken; and whoever is awake now talks. */
  #sleep(dt: number, player: Point3): void {
    for (const villager of this.villagers) {
      if (!villager.asleep && !villager.behindDoor) continue;
      const { id } = villager.placement;
      villager.slumber(dt, player, villager === this.#roused || id === this.#partner);
    }
    const roused = this.#roused;
    if (!roused) return;
    const up = !roused.asleep && !roused.behindDoor;
    if (!up && !roused.waking.listens) return;
    this.#roused = null;
    this.talkTo(roused.placement.id);
  }

  /** Starts over, after the progress was erased. */
  restart(): void {
    this.abort();
    this.#rest = 0;
    for (const evening of this.#evenings) evening.since = 0;
    this.#rounds.restart(this.festive);
    this.#refresh();
  }

  describe(info: Record<string, number | string | boolean>): void {
    info.dialogue = this.#line?.id ?? '';
    info['story.hold'] = this.hold;
    info['story.festive'] = this.festive;
    const idsOf = (which: (villager: Villager) => boolean): string =>
      this.villagers
        .filter(which)
        .map(({ placement }) => placement.id)
        .join(',');
    info['story.asleep'] = idsOf(({ asleep }) => asleep);
    info['story.roused'] = idsOf(({ waking }) => waking.up > 0);
    info['story.home'] = idsOf(
      ({ placement, walking, atFair }) => !walking && !atFair && this.hasLeft(placement.id),
    );
    info['story.fair'] = idsOf(({ atFair }) => atFair);
    info['story.walking'] = idsOf(({ walking }) => walking);
    info['story.umbrellas'] = idsOf(({ rain }) => rain === 'umbrella');
    info['story.things'] = this.#things
      .filter(({ shown }) => shown)
      .map(({ rule }) => rule.flag)
      .join(',');
    info['story.news'] = idsOf(({ placement }) => this.hasNews(placement.id));
  }

  /** Where somebody is met who says so first; null for whoever is where they always are. */
  #unusual(id: SpeakerId): 'abed' | 'indoors' | 'outing' | null {
    if (this.isAsleep(id)) return 'abed';
    if (this.isAtHome(id)) return 'indoors';
    const isOut = this.villagers.some(({ placement, atFair }) => atFair && placement.id === id);
    return isOut ? 'outing' : null;
  }

  /** Whether somebody is up and about here, and sees whoever comes near. */
  #isAbout({ asleep, indoors, placement }: Villager): boolean {
    return !asleep && !indoors && !this.isAway(placement.id);
  }

  /** What there is to know for whoever sees to it where everybody is; always as of now. */
  #watchLife(): VillageLife {
    const { clock } = this.#progress;
    const isWakeful = (): boolean => this.restless || this.hold !== 0;
    const isFestive = (): boolean => this.festive;
    const isActive = (): boolean => this.active || this.rousing;
    const partnerOf = (): SpeakerId | null => this.#roused?.placement.id ?? this.#partner;
    const fairTimeOf = (): number | null => this.fairTime;
    return {
      get time() {
        return clock.time;
      },
      get festive() {
        return isFestive();
      },
      get wakeful() {
        return isWakeful();
      },
      get fair() {
        return fairTimeOf();
      },
      get active() {
        return isActive();
      },
      get partner() {
        return partnerOf();
      },
      hasNews: (id) => this.hasNews(id),
      isAway: (id) => this.isAway(id),
      isIdle: (id) => this.#out.get(id) === true,
    };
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

  #holds({ after = [], since, done, dark, abed, indoors, outing }: StoryCondition): boolean {
    const progress = this.#progress;
    return (
      abed === undefined &&
      indoors === undefined &&
      outing === undefined &&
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
