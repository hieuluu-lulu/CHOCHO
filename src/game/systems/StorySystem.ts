import {
  DIALOGUE_LINES,
  DIALOGUES,
  STORY_CONFIG,
  type DialogueId,
  type DialogueLine,
  type SpeakerId,
  type StoryDialogue,
  type StoryEvent,
} from '../../data/story';
import { Villager, type VillagerPlacement } from '../entities/Villager/Villager';
import type { DialogueView } from '../GameplayHud';
import type { Spot } from '../navigation/Spot';
import type { Point3 } from '../physics/CollisionWorld';
import type { ProgressSystem } from './ProgressSystem';

/** What the story puts into an area: who stands where, and where the lost page comes down. */
export interface AreaStory {
  readonly villagers: readonly VillagerPlacement[];
  /** Where the page that the wind takes comes to lie; null in an area the story does not reach. */
  readonly page: Spot | null;
}

export const NO_STORY: AreaStory = { villagers: [], page: null };

/** Told what the story does to the world. */
export interface StoryListener {
  /** A talk has ended in something that happens. */
  readonly onEvent?: (event: StoryEvent) => void;
  /** Somebody has noticed the player coming, or begins to speak to them. */
  readonly onGreeting?: (id: SpeakerId) => void;
}

const LINES = new Map(DIALOGUE_LINES.map((line) => [line.id, line]));
const TALKS: readonly StoryDialogue[] = DIALOGUES;

/**
 * Tells the story: who has what to say, the talk that is going on, and the page to be found. It
 * decides nothing about dogs and never starts a chase; what has happened is kept by the
 * `ProgressSystem` as flags, so the story goes on where it was after a reload. Simulation only.
 */
export class StorySystem {
  readonly villagers: readonly Villager[];
  readonly #progress: ProgressSystem;
  readonly #page: Spot | null;
  readonly #listener: StoryListener;
  #talk: StoryDialogue | null = null;
  #line: DialogueLine | null = null;
  #view: DialogueView | null = null;
  /** Seconds until somebody can be spoken to again: a second tap on "done" is not a new hello. */
  #rest = 0;

  constructor(progress: ProgressSystem, story: AreaStory, listener: StoryListener = {}) {
    this.#progress = progress;
    this.villagers = story.villagers.map((placement) => new Villager(placement));
    this.#page = story.page;
    this.#listener = listener;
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

  /** Where the page lies that is to be found now; null while there is none to find. */
  get page(): Spot | null {
    const lost = this.#progress.hasFlag('met-friends');
    const found = this.#progress.hasFlag('page-found');
    return lost && !found ? this.#page : null;
  }

  /** Whether talking to somebody would move the story on, which is worth a sign over their head. */
  hasNews(id: SpeakerId): boolean {
    return this.#talkOf(id).grants.some((flag) => !this.#progress.hasFlag(flag));
  }

  /** Starts the talk that somebody has to offer now. Returns false unless the story is `ready`. */
  talkTo(id: SpeakerId): boolean {
    if (!this.ready) return false;
    this.#talk = this.#talkOf(id);
    this.#say(this.#talk.firstLineId);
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

  /** One step: people look at the player, and the page is picked up by walking over it. */
  update(dt: number, player: Point3): void {
    this.#rest = Math.max(this.#rest - dt, 0);
    for (const villager of this.villagers) {
      if (villager.update(dt, player)) this.#listener.onGreeting?.(villager.placement.id);
    }
    const { page } = this;
    if (!page || this.active) return;
    const near = Math.hypot(player.x - page.x, player.z - page.z) <= STORY_CONFIG.pickupRadius;
    if (near && player.y < 1) this.#progress.mark('page-found');
  }

  /** Starts over, after the progress was erased. */
  restart(): void {
    this.abort();
    this.#rest = 0;
  }

  describe(info: Record<string, number | string | boolean>): void {
    info.dialogue = this.#line?.id ?? '';
    info['story.page'] = this.page !== null;
    info['story.news'] = this.villagers
      .filter(({ placement }) => this.hasNews(placement.id))
      .map(({ placement }) => placement.id)
      .join(',');
  }

  /** The talk somebody has for the player, by how far the story has got. */
  #talkOf(id: SpeakerId): StoryDialogue {
    const progress = this.#progress;
    let talk: DialogueId;
    if (id === 'bac-tu') {
      talk = progress.hasFlag('met-bac-tu') ? 'bac-tu-again' : 'bac-tu-hello';
    } else if (!progress.hasFlag('met-friends')) {
      talk = 'intro';
    } else if (!progress.hasFlag('page-found')) {
      talk = id === 'ti' ? 'ti-waiting' : 'na-waiting';
    } else if (!progress.hasFlag('page-returned')) {
      talk = 'page-back';
    } else {
      talk = id === 'ti' ? 'ti-chatter' : 'na-chatter';
    }
    const found = TALKS.find((dialogue) => dialogue.id === talk);
    if (!found) throw new Error(`No dialogue ${talk}`);
    return found;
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
    for (const flag of talk.grants) this.#progress.mark(flag);
    if (talk.event) this.#listener.onEvent?.(talk.event);
  }
}
