import {
  CHALLENGE_IDS,
  EXPLORATION_CONFIG,
  KEEPSAKE_IDS,
  PLACE_IDS,
  type ChallengeId,
  type KeepsakeId,
  type PlaceId,
} from '../../data/collectibles';
import {
  LESSON_IDS,
  MISSIONS,
  type LessonId,
  type MissionDefinition,
  type MissionId,
} from '../../data/missions';
import { DEFAULT_OUTFIT, OUTFITS, type OutfitDefinition, type OutfitId } from '../../data/outfits';
import { SECRET_CONFIG, SECRET_IDS, SECRETS, takesTwo, type SecretId } from '../../data/secrets';
import { STORY_CHAPTERS, type StoryChapter, type StoryThingFlag } from '../../data/story';
import { STORY_FLAGS, type StoryFlag } from '../../data/storyFlags';
import type {
  ChapterView,
  MissionState,
  MissionView,
  Objective,
  ProgressNews,
  ProgressView,
  SaveHealth,
} from '../ProgressView';
import type { SaveStore } from '../save/SaveStore';
import { EMPTY_PROGRESS, type SavedProgress } from '../save/saveSchema';
import { DayClock } from './DayClock';
import type { ChallengeLedger, ChallengeRecord } from './EncounterSystem';
import { Furnishings } from './Furnishings';
import { Farm } from './Farm';
import { Garden } from './Garden';
import { LapTimes } from './LapTimes';
import { Puppy } from './Puppy';
import { Purse } from './Purse';
import { Livestock } from './Livestock';
import { Stock } from './Stock';

interface ProgressOptions {
  /** Without one the progress lives as long as the page, as in the practice yard. */
  readonly store?: SaveStore;
  readonly missions?: readonly MissionDefinition[];
}

const OUTFIT_IDS = OUTFITS.map(({ id }) => id);
const OUTFIT_LIST: readonly (OutfitDefinition & { readonly id: OutfitId })[] = OUTFITS;

/**
 * Everything the player has achieved, and the only owner of the score. It remembers facts: what
 * was found, learned and won, and the best score of each challenge. Missions, points and outfits
 * follow from them. Every fact counts once and a challenge pays only what it adds to its record,
 * so there is nothing to gain from doing the same thing over and over, in one visit or in many.
 * What can be earned again and again is money, which buys things and scores nothing: the purse.
 *
 * It outlives the scene and saves on every change; tea is plucked twice a second, and nothing else
 * changes as often.
 */
export class ProgressSystem implements ChallengeLedger {
  /** The player's money, and what they have on them that is worth some. */
  readonly purse = new Purse((pay) => {
    if (pay) this.#news.push({ kind: 'pay', ...pay });
    this.#commit();
  });
  /** Which day it is in the village, and what time. */
  readonly clock = new DayClock(() => {
    this.#commit();
  });
  /** What they have bought for their home, and where it stands. */
  readonly furnishings = new Furnishings(() => {
    this.#commit();
  });
  /** What grows in the beds of their yard, and the basket with what they have picked. */
  readonly garden = new Garden(
    () => this.clock.day,
    () => {
      this.#commit();
    },
  );
  /** Their own vegetables, rice and tea out in the fields. */
  readonly farm = new Farm(
    () => this.clock.day,
    () => {
      this.#commit();
    },
  );
  /** Their best times on the bicycle. */
  readonly laps = new LapTimes(() => {
    this.#commit();
  });
  /** The hens, ducks and pigs behind their house, and the eggs that they have gathered. */
  readonly livestock = new Livestock(
    () => this.clock.day,
    () => {
      this.#commit();
    },
  );
  /** What there is of all that to be sold. */
  readonly stock = new Stock(this.garden, this.farm, this.livestock);
  /** The puppy that they have taken in, if they have. */
  readonly puppy = new Puppy(
    () => this.clock.day,
    () => {
      this.#commit();
    },
  );
  readonly #store: SaveStore | undefined;
  readonly #missions: readonly MissionDefinition[];
  readonly #listeners = new Set<() => void>();
  /** What the player has not been told yet. */
  #news: ProgressNews[] = [];
  readonly #keepsakes = new Set<KeepsakeId>();
  readonly #places = new Set<PlaceId>();
  readonly #lessons = new Set<LessonId>();
  readonly #flags = new Set<StoryFlag>();
  readonly #secrets = new Set<SecretId>();
  readonly #completed = new Set<string>();
  readonly #best = new Map<ChallengeId, number>();
  readonly #outfits = new Set<OutfitId>();
  #worn: OutfitId = DEFAULT_OUTFIT;
  /** Whether it is Tết, which some missions are for. */
  #festive = false;
  #toldHealth: SaveHealth = 'ok';
  #view: ProgressView;

  constructor({ store, missions = MISSIONS }: ProgressOptions = {}) {
    this.#store = store;
    this.#missions = missions;
    this.#restore(store?.load() ?? EMPTY_PROGRESS);
    this.#reportHealth();
    // Missions may have changed since the save was written, and be complete by now.
    const settled = this.#settle();
    if (settled || store?.health === 'recovered') this.#save();
    this.#view = this.#createView();
  }

  /** The current state; a new object after every change. */
  readonly getSnapshot = (): ProgressView => this.#view;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  get score(): number {
    return this.#view.score;
  }

  get outfit(): OutfitId {
    return this.#worn;
  }

  get festive(): boolean {
    return this.#festive;
  }

  /** It is Tết, or it is over: what can only be done now is told of, or put away until next year. */
  set festive(festive: boolean) {
    if (festive === this.#festive) return;
    this.#festive = festive;
    this.#publish();
  }

  hasKeepsake(id: KeepsakeId): boolean {
    return this.#keepsakes.has(id);
  }

  hasPlace(id: PlaceId): boolean {
    return this.#places.has(id);
  }

  hasLesson(id: LessonId): boolean {
    return this.#lessons.has(id);
  }

  collect(id: KeepsakeId): void {
    if (this.#keepsakes.has(id)) return;
    this.#keepsakes.add(id);
    this.#news.push({
      kind: 'keepsake',
      id,
      points: EXPLORATION_CONFIG.keepsakeScore,
      found: this.#keepsakes.size,
      total: KEEPSAKE_IDS.length,
    });
    this.#commit();
  }

  discover(id: PlaceId): void {
    if (this.#places.has(id)) return;
    this.#places.add(id);
    this.#news.push({ kind: 'place', id, points: EXPLORATION_CONFIG.placeScore });
    this.#commit();
  }

  learn(id: LessonId): void {
    if (this.#lessons.has(id)) return;
    this.#lessons.add(id);
    this.#commit();
  }

  hasSecret(id: SecretId): boolean {
    return this.#secrets.has(id);
  }

  /** A hidden mission was found out, by doing it. */
  uncover(id: SecretId): void {
    if (this.#secrets.has(id)) return;
    this.#secrets.add(id);
    this.#news.push({
      kind: 'secret',
      id,
      points: SECRET_CONFIG.score,
      found: this.#secrets.size,
      total: SECRET_IDS.length,
    });
    this.#commit();
  }

  hasFlag(flag: StoryFlag): boolean {
    return this.#flags.has(flag);
  }

  /** Something has happened in the story. It stays so. */
  mark(flag: StoryFlag): void {
    if (this.#flags.has(flag)) return;
    this.#flags.add(flag);
    this.#commit();
  }

  /** A friend of this name has found something that the player was looking for too. */
  markFor(flag: StoryThingFlag, name: string): void {
    if (this.#flags.has(flag)) return;
    this.#news.push({ kind: 'shared', name, thing: flag });
    this.mark(flag);
  }

  /** Whether a mission can be worked on, or is done already. */
  isOpen(mission: MissionId): boolean {
    const definition = this.#missions.find(({ id }) => id === mission);
    return definition !== undefined && this.#stateOf(definition) !== 'locked';
  }

  isDone(mission: MissionId): boolean {
    return this.#completed.has(mission);
  }

  /** A challenge was won with this score. It pays what it adds to the best one so far. */
  recordChallenge(id: string, score: number): ChallengeRecord {
    const [challenge] = known([id], CHALLENGE_IDS);
    if (!challenge) return { points: 0, best: 0 };
    const previous = this.#best.get(challenge) ?? 0;
    if (score <= previous) return { points: 0, best: previous };
    this.#best.set(challenge, score);
    this.#commit();
    return { points: score - previous, best: score };
  }

  /** What there is to put on, in the order in which it hangs in the wardrobe. */
  get closet(): readonly OutfitId[] {
    return OUTFIT_LIST.map(({ id }) => id).filter((id) => this.#isUnlocked(id));
  }

  /**
   * News that is none of the player's doing, like a new day. It is told before all the rest, and
   * instead of any like it that has not been told yet: in a minute it would be true no more.
   */
  tell(news: ProgressNews): void {
    this.#news = [news, ...this.#news.filter(({ kind }) => kind !== news.kind)];
  }

  /** Puts an outfit on. Returns false if it is still locked. */
  wear(id: OutfitId): boolean {
    if (!this.#isUnlocked(id)) return false;
    if (id === this.#worn) return true;
    this.#worn = id;
    this.#commit();
    return true;
  }

  /** Forgets everything, here and in the browser. */
  reset(): void {
    this.#store?.clear();
    this.#news = [];
    this.#restore(EMPTY_PROGRESS);
    this.#toldHealth = 'ok';
    this.#reportHealth();
    this.#publish();
  }

  /** The next piece of news the player has not been told: what they did, in that order. */
  takeNews(): ProgressNews | null {
    return this.#news.shift() ?? null;
  }

  /** Values for the debug panel. */
  describe(info: Record<string, number | string | boolean>): void {
    const { score, objective, saving } = this.#view;
    info.score = score;
    info['progress.keepsakes'] = this.#keepsakes.size;
    info['progress.places'] = this.#places.size;
    info['progress.missions'] = this.#completed.size;
    info['progress.objective'] = objective?.mission ?? '';
    info['progress.lesson'] = objective?.lesson ?? '';
    info['progress.story'] = [...this.#flags].join(',');
    info['progress.secrets'] = [...this.#secrets].join(',');
    info['progress.outfit'] = this.#worn;
    info['purse.money'] = this.purse.money;
    info['purse.fish'] = this.purse.fish;
    info['purse.gift'] = this.purse.gift ?? '';
    info['home.owned'] = this.furnishings.count;
    info['home.code'] = this.furnishings.code;
    info['garden.code'] = this.garden.code;
    info['garden.produce'] = this.garden.produce;
    info['farm.code'] = this.farm.code;
    info['farm.produce'] = this.farm.produce;
    info['stock.code'] = this.livestock.code;
    info['stock.eggs'] = this.livestock.produce;
    info['puppy.name'] = this.puppy.name;
    info['puppy.stage'] = this.puppy.stage;
    info['puppy.hungry'] = this.puppy.hungry;
    info['puppy.along'] = this.puppy.along;
    info['progress.saving'] = saving;
    this.clock.describe(info);
  }

  /** Something was achieved: see what follows from it, save it and tell whoever shows it. */
  #commit(): void {
    this.#settle();
    this.#save();
    this.#publish();
  }

  #publish(): void {
    this.#view = this.#createView();
    for (const listener of this.#listeners) listener();
  }

  /** Completes missions whose goal is met, which may unlock further ones. */
  #settle(): boolean {
    let changed = false;
    let again = true;
    while (again) {
      again = false;
      for (const mission of this.#missions) {
        if (this.#stateOf(mission) !== 'active') continue;
        const { done, total } = this.#progressOf(mission);
        if (done < total) continue;
        this.#completed.add(mission.id);
        this.#news.push({ kind: 'mission', id: mission.id, points: mission.reward });
        this.#unlockOutfits();
        changed = true;
        again = true;
      }
    }
    return changed;
  }

  #unlockOutfits(): void {
    for (const { id, mission } of OUTFIT_LIST) {
      if (mission === undefined || this.#outfits.has(id) || !this.#completed.has(mission)) continue;
      this.#outfits.add(id);
      this.#news.push({ kind: 'outfit', id });
    }
  }

  /** The one that is there from the start is not remembered: it cannot be lost. */
  #isUnlocked(id: OutfitId): boolean {
    return id === DEFAULT_OUTFIT || this.#outfits.has(id);
  }

  /** Out of season nobody is told of what cannot be done, unless they have done it. */
  #isListed({ id, season }: MissionDefinition): boolean {
    return season === undefined || this.#festive || this.#completed.has(id);
  }

  #stateOf({ id, requires }: MissionDefinition): MissionState {
    if (this.#completed.has(id)) return 'completed';
    const needed: readonly string[] = typeof requires === 'string' ? [requires] : (requires ?? []);
    return needed.every((mission) => this.#completed.has(mission)) ? 'active' : 'locked';
  }

  #progressOf({ goal }: MissionDefinition): { done: number; total: number } {
    switch (goal.kind) {
      case 'lessons': {
        let done = 0;
        for (const lesson of goal.lessons) if (this.#lessons.has(lesson)) done += 1;
        return { done, total: goal.lessons.length };
      }
      case 'keepsakes':
        return { done: Math.min(this.#keepsakes.size, goal.count), total: goal.count };
      case 'places':
        return { done: Math.min(this.#places.size, goal.count), total: goal.count };
      case 'flags': {
        let done = 0;
        for (const flag of goal.flags) if (this.#flags.has(flag)) done += 1;
        return { done, total: goal.flags.length };
      }
      case 'secrets':
        return { done: Math.min(this.#secrets.size, goal.count), total: goal.count };
      case 'challenge': {
        const best = this.#best.get(goal.challenge) ?? 0;
        return { done: best > 0 && best >= (goal.score ?? 0) ? 1 : 0, total: 1 };
      }
      case 'missions': {
        let done = 0;
        for (const mission of goal.missions) if (this.#completed.has(mission)) done += 1;
        return { done, total: goal.missions.length };
      }
    }
  }

  #createView(): ProgressView {
    const { keepsakeScore, placeScore } = EXPLORATION_CONFIG;
    let score =
      this.#keepsakes.size * keepsakeScore +
      this.#places.size * placeScore +
      this.#secrets.size * SECRET_CONFIG.score;
    for (const best of this.#best.values()) score += best;
    let objective: Objective | null = null;
    const listed = this.#missions.filter((mission) => this.#isListed(mission));
    const missions = listed.map((mission): MissionView => {
      const { id, reward, goal } = mission;
      const state = this.#stateOf(mission);
      const { done, total } = this.#progressOf(mission);
      if (state === 'completed') score += reward;
      if (state === 'active' && !objective) {
        const lesson =
          goal.kind === 'lessons'
            ? (goal.lessons.find((id) => !this.#lessons.has(id)) ?? null)
            : null;
        const waits = mission.awaits !== undefined && !this.#flags.has(mission.awaits);
        objective = { mission: id, done, total, lesson, waits };
      }
      // Once complete it stays so, also if the mission asks for more than it did back then.
      return { id, state, done: state === 'completed' ? total : done, total, reward };
    });
    const found = [this.#keepsakes, this.#places, this.#lessons, this.#secrets];
    const facts = [...found, this.#flags, this.#best];
    const { money, fish } = this.purse;
    const grows = !this.garden.isEmpty || !this.farm.isEmpty || !this.livestock.isEmpty;
    const settled = this.furnishings.count > 0 || grows || this.puppy.exists;
    const idle = this.purse.isEmpty && !settled;
    return {
      started: !idle || facts.some(({ size }) => size > 0),
      score,
      money,
      fish,
      produce: this.stock.produce,
      missions,
      objective,
      keepsakes: KEEPSAKE_IDS.map((id) => ({ id, found: this.#keepsakes.has(id) })),
      places: PLACE_IDS.map((id) => ({ id, found: this.#places.has(id) })),
      secrets: SECRETS.map((secret) => ({
        id: secret.id,
        found: this.#secrets.has(secret.id),
        together: takesTwo(secret),
      })),
      records: CHALLENGE_IDS.map((id) => ({ challenge: id, score: this.#best.get(id) ?? 0 })),
      outfits: OUTFIT_LIST.map(({ id, mission }) => ({
        id,
        unlocked: this.#isUnlocked(id),
        worn: id === this.#worn,
        mission: mission ?? null,
      })),
      story: STORY_CHAPTERS.map((chapter) => this.#chapterView(chapter, missions)),
      puppy: this.puppy.exists ? this.puppy.name : null,
      saving: this.#store?.health ?? 'ok',
    };
  }

  /**
   * Where a chapter stands. One whose missions are all locked waits for the chapter before it,
   * whose missions unlock them.
   */
  #chapterView(chapter: StoryChapter, missions: readonly MissionView[]): ChapterView {
    const { id } = chapter;
    const missionIds: readonly string[] = chapter.missionIds;
    const states = missions.filter((mission) => missionIds.includes(mission.id));
    const total = missionIds.length;
    const done = states.filter(({ state }) => state === 'completed').length;
    if (done === total) return { id, state: 'completed', done, total };
    const locked = states.every(({ state }) => state === 'locked');
    return { id, state: locked ? 'locked' : 'active', done, total };
  }

  /** Takes over what a save says, as far as this version of the game knows the ids in it. */
  #restore(saved: SavedProgress): void {
    refill(this.#keepsakes, known(saved.discoveredCollectibleIds, KEEPSAKE_IDS));
    refill(this.#places, known(saved.discoveredPlaceIds, PLACE_IDS));
    refill(this.#lessons, known(saved.learnedLessonIds, LESSON_IDS));
    refill(this.#flags, known(saved.storyFlagIds, STORY_FLAGS));
    refill(this.#secrets, known(saved.foundSecretIds, SECRET_IDS));
    refill(
      this.#completed,
      known(
        saved.completedMissionIds,
        this.#missions.map(({ id }) => id),
      ),
    );
    refill(this.#outfits, known(saved.unlockedCosmeticIds, OUTFIT_IDS));
    this.#best.clear();
    for (const id of CHALLENGE_IDS) {
      const best = saved.bestScores[id] ?? 0;
      if (best > 0) this.#best.set(id, best);
    }
    this.purse.restore(saved.purse);
    this.clock.restore(saved.clock);
    this.furnishings.restore(saved.home);
    this.garden.restore(saved.garden);
    this.farm.restore(saved.farm);
    this.livestock.restore(saved.stock);
    this.laps.restore(saved.bestTimes);
    this.puppy.restore(saved.puppy);
    const [worn] = known([saved.wornCosmeticId], OUTFIT_IDS);
    this.#worn = worn && this.#isUnlocked(worn) ? worn : DEFAULT_OUTFIT;
  }

  #save(): void {
    if (!this.#store) return;
    this.#store.write({
      discoveredCollectibleIds: [...this.#keepsakes],
      discoveredPlaceIds: [...this.#places],
      learnedLessonIds: [...this.#lessons],
      completedMissionIds: [...this.#completed],
      bestScores: Object.fromEntries(this.#best),
      unlockedCosmeticIds: [...this.#outfits],
      wornCosmeticId: this.#worn,
      storyFlagIds: [...this.#flags],
      purse: this.purse.save(),
      foundSecretIds: [...this.#secrets],
      clock: this.clock.save(),
      home: this.furnishings.save(),
      garden: this.garden.save(),
      farm: this.farm.save(),
      stock: this.livestock.save(),
      bestTimes: this.laps.save(),
      puppy: this.puppy.save(),
    });
    this.#reportHealth();
  }

  /** Trouble with saving is news, once. */
  #reportHealth(): void {
    const health = this.#store?.health ?? 'ok';
    if (health === this.#toldHealth) return;
    this.#toldHealth = health;
    if (health !== 'ok') this.#news.push({ kind: 'save', health });
  }
}

function refill<T>(set: Set<T>, values: readonly T[]): void {
  set.clear();
  for (const value of values) set.add(value);
}

/** The ids among `values` that are in the catalogue. */
function known<T extends string>(values: readonly string[], catalogue: readonly T[]): T[] {
  return catalogue.filter((id) => values.includes(id));
}
