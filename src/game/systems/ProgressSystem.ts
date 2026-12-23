import {
  CHALLENGE_IDS,
  EXPLORATION_CONFIG,
  KEEPSAKE_IDS,
  PLACE_IDS,
  type ChallengeId,
  type KeepsakeId,
  type PlaceId,
} from '../../data/collectibles';
import { LESSON_IDS, MISSIONS, type LessonId, type MissionDefinition } from '../../data/missions';
import { DEFAULT_OUTFIT, OUTFITS, type OutfitDefinition, type OutfitId } from '../../data/outfits';
import type {
  MissionState,
  MissionView,
  Objective,
  ProgressNews,
  ProgressView,
  SaveHealth,
} from '../ProgressView';
import type { SaveStore } from '../save/SaveStore';
import { EMPTY_PROGRESS, type SavedProgress } from '../save/saveSchema';
import type { ChallengeLedger, ChallengeRecord } from './EncounterSystem';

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
 *
 * It outlives the scene and saves on every change; those are a few per minute at most.
 */
export class ProgressSystem implements ChallengeLedger {
  readonly #store: SaveStore | undefined;
  readonly #missions: readonly MissionDefinition[];
  readonly #listeners = new Set<() => void>();
  /** What the player has not been told yet. */
  #news: ProgressNews[] = [];
  readonly #keepsakes = new Set<KeepsakeId>();
  readonly #places = new Set<PlaceId>();
  readonly #lessons = new Set<LessonId>();
  readonly #completed = new Set<string>();
  readonly #best = new Map<ChallengeId, number>();
  readonly #outfits = new Set<OutfitId>();
  #worn: OutfitId = DEFAULT_OUTFIT;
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

  /** The next piece of news the player has not been told, in the order in which it happened. */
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
    info['progress.outfit'] = this.#worn;
    info['progress.saving'] = saving;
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

  #stateOf({ id, requires }: MissionDefinition): MissionState {
    if (this.#completed.has(id)) return 'completed';
    return requires === undefined || this.#completed.has(requires) ? 'active' : 'locked';
  }

  #progressOf({ goal }: MissionDefinition): { done: number; total: number } {
    switch (goal.kind) {
      case 'lessons':
        return { done: this.#lessons.size, total: LESSON_IDS.length };
      case 'keepsakes':
        return { done: Math.min(this.#keepsakes.size, goal.count), total: goal.count };
      case 'places':
        return { done: Math.min(this.#places.size, goal.count), total: goal.count };
      case 'challenge': {
        const best = this.#best.get(goal.challenge) ?? 0;
        return { done: best > 0 && best >= (goal.score ?? 0) ? 1 : 0, total: 1 };
      }
    }
  }

  #createView(): ProgressView {
    const { keepsakeScore, placeScore } = EXPLORATION_CONFIG;
    let score = this.#keepsakes.size * keepsakeScore + this.#places.size * placeScore;
    for (const best of this.#best.values()) score += best;
    let objective: Objective | null = null;
    const missions = this.#missions.map((mission): MissionView => {
      const { id, reward, goal } = mission;
      const state = this.#stateOf(mission);
      const { done, total } = this.#progressOf(mission);
      if (state === 'completed') score += reward;
      if (state === 'active' && !objective) {
        const lesson = goal.kind === 'lessons' ? this.#nextLesson() : null;
        objective = { mission: id, done, total, lesson };
      }
      // Once complete it stays so, also if the mission asks for more than it did back then.
      return { id, state, done: state === 'completed' ? total : done, total, reward };
    });
    return {
      score,
      missions,
      objective,
      keepsakes: KEEPSAKE_IDS.map((id) => ({ id, found: this.#keepsakes.has(id) })),
      places: PLACE_IDS.map((id) => ({ id, found: this.#places.has(id) })),
      records: CHALLENGE_IDS.map((id) => ({ challenge: id, score: this.#best.get(id) ?? 0 })),
      outfits: OUTFIT_LIST.map(({ id, mission }) => ({
        id,
        unlocked: this.#isUnlocked(id),
        worn: id === this.#worn,
        mission: mission ?? null,
      })),
      saving: this.#store?.health ?? 'ok',
    };
  }

  #nextLesson(): LessonId | null {
    return LESSON_IDS.find((id) => !this.#lessons.has(id)) ?? null;
  }

  /** Takes over what a save says, as far as this version of the game knows the ids in it. */
  #restore(saved: SavedProgress): void {
    refill(this.#keepsakes, known(saved.discoveredCollectibleIds, KEEPSAKE_IDS));
    refill(this.#places, known(saved.discoveredPlaceIds, PLACE_IDS));
    refill(this.#lessons, known(saved.learnedLessonIds, LESSON_IDS));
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
