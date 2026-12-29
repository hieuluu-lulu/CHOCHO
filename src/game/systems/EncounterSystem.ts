import type { RunId } from '../../data/collectibles';
import { ENCOUNTER_CONFIG, type EncounterConfig } from '../../data/encounters';
import type { BicyclePlacement } from '../entities/Bicycle/Bicycle';
import type { Dog } from '../entities/Dog/Dog';
import type { TransitionReason } from '../entities/Dog/DogBrain';
import type { DogState } from '../entities/Dog/DogState';
import { isSuccess, type EncounterOutcome, type EncounterResult } from '../GameplayHud';
import type { Spot } from '../navigation/Spot';
import type { Bounds, Point3 } from '../physics/CollisionWorld';

/** Where a dog runs when the player is to follow it, and how long the player has for it. */
export interface PursuitRoute {
  /** Passed in this order, by the dog and then by the player. The last one is the finish. */
  readonly markers: readonly Spot[];
  readonly timeLimit: number;
}

/** A run against the clock along markers, without a dog. It is started at its post. */
export interface RunRoute {
  readonly id: RunId;
  readonly start: Spot;
  /** Passed in this order; the last one is the finish. */
  readonly markers: readonly Spot[];
  readonly timeLimit: number;
  /** Where the bicycle is lent for it, for a run that is ridden. */
  readonly bicycle?: BicyclePlacement;
  /** Whether a marker is not collected by passing it, but by ringing the bell at it. */
  readonly bell?: boolean;
}

/** What an area adds to the rules of the chase games. */
export interface EncounterRules {
  /** Where no dog follows: reaching one ends a chase in the player's favour. */
  readonly safeZones: readonly Bounds[];
  /** Routes of the dogs that have one, by dog id. */
  readonly pursuits: Readonly<Record<string, PursuitRoute>>;
  /** Runs that can be started here. */
  readonly runs?: readonly RunRoute[];
}

export const NO_ENCOUNTER_RULES: EncounterRules = { safeZones: [], pursuits: {} };

/** What a won game was worth. */
export interface ChallengeRecord {
  /** Points it added to the player's score. */
  readonly points: number;
  /** The best score in this challenge, this game included. */
  readonly best: number;
}

/** Keeps the best score of every challenge. The games judge; the ledger decides what that pays. */
export interface ChallengeLedger {
  recordChallenge(id: string, score: number): ChallengeRecord;
}

/**
 * `escape`: a dog is after the player. `pursuit`: the player follows a dog along its route.
 * `run`: the player runs, or rides, along markers against the clock.
 */
export type EncounterKind = 'none' | 'escape' | 'pursuit' | 'run';

const NO_MARKERS: readonly Spot[] = [];
const NO_RUNS: readonly RunRoute[] = [];

/**
 * The two chase games and the runs, played on top of what the dogs do by themselves. It listens
 * to the dogs' changes of state and watches the player; it decides when a game starts, how it
 * ends and how well it was played. One game runs at a time. Simulation only: the HUD and the
 * markers read it.
 *
 * Getting away (`escape`) starts when a dog gives chase after its warning and ends with the dog:
 * tired, shaken off, left behind, taken in by a sandal, or the player caught. A safe zone ends it
 * at once, and nothing starts for a player who stands in one. Following (`pursuit`) starts when a
 * dog with a route bolts: it runs from marker to marker, waiting for the player now and then, and
 * the player has to pass every marker in order before the time is up. A run (`run`) is the same
 * without a dog, started at its post; on one of them the bell has to be rung at every marker.
 * Dogs that come after somebody on a run do so on their own account: it goes on.
 *
 * A win scores by its time: how long the player held out, or how much was left on the clock. The
 * ledger pays only what beats the record, so setting a dog off over and over earns nothing.
 */
export class EncounterSystem {
  readonly #rules: EncounterRules;
  readonly #ledger: ChallengeLedger;
  readonly #config: EncounterConfig;
  readonly #onResult: ((result: EncounterResult) => void) | undefined;
  /** While this is set no game begins: dogs may bark at the player and run along, and that is all. */
  truce = false;
  #time = 0;
  #kind: EncounterKind = 'none';
  #dog: Dog | null = null;
  #run: RunRoute | null = null;
  #bellInReach = false;
  #elapsed = 0;
  #limit = 0;
  /** Set while the system itself ends a chase because the player reached a safe zone. */
  #reachedSafety = false;
  /** Whether the player stood in a safe zone when last looked at. */
  #playerSafe = false;
  #markers: readonly Spot[] = NO_MARKERS;
  #collected = 0;
  #warning: Dog | null = null;
  #result: EncounterResult | null = null;
  #resultTimer = 0;
  /** Per dog id: the time from which it offers its route again, and can be teased again. */
  readonly #routeReadyAt = new Map<string, number>();
  readonly #teaseReadyAt = new Map<string, number>();

  constructor(
    rules: EncounterRules,
    ledger: ChallengeLedger,
    onResult?: (result: EncounterResult) => void,
    config: EncounterConfig = ENCOUNTER_CONFIG,
  ) {
    this.#rules = rules;
    this.#ledger = ledger;
    this.#onResult = onResult;
    this.#config = config;
  }

  get kind(): EncounterKind {
    return this.#kind;
  }

  /** The dog of the running game. */
  get dog(): Dog | null {
    return this.#dog;
  }

  /** The run that is on. */
  get run(): RunRoute | null {
    return this.#run;
  }

  /** The runs that can be started here, each at its post. */
  get runs(): readonly RunRoute[] {
    return this.#rules.runs ?? NO_RUNS;
  }

  /**
   * Whether a run can be started now: not with a dog after the player, nor with one that they
   * teased and that will be in a moment, since its chase would be nobody's game. A dog that runs
   * ahead can be left to it.
   */
  get canStartRun(): boolean {
    if (this.#warning?.teased) return false;
    return this.#kind === 'none' || this.#kind === 'pursuit';
  }

  /** Whether ringing the bell now would collect a marker. */
  get bellInReach(): boolean {
    return this.#bellInReach;
  }

  /** A dog that is barking its warning at the player, while no game runs. */
  get warningDog(): Dog | null {
    return this.#kind === 'none' ? this.#warning : null;
  }

  /**
   * Whether that warning is a promise: the player teased the dog, so it comes whatever they do
   * now. A dog that warns by itself still lets a player go who backs off.
   */
  get warningIsPromise(): boolean {
    return this.warningDog?.teased ?? false;
  }

  /** Whole seconds until the running game ends by itself: it counts down to 1, never to 0. */
  get secondsLeft(): number {
    return Math.max(Math.ceil(this.#limit - this.#elapsed), 1);
  }

  /** Markers of the route being followed, or run; empty while there is none. */
  get markers(): readonly Spot[] {
    return this.#markers;
  }

  /** How many of the markers the player has passed. */
  get collected(): number {
    return this.#collected;
  }

  get result(): EncounterResult | null {
    return this.#result;
  }

  /** Pass this to the `DogAISystem`: it is how the games follow what the dogs do. */
  readonly onDogTransition = (
    dog: Dog,
    from: DogState,
    to: DogState,
    reason: TransitionReason,
  ): void => {
    if (from === 'BARK_REACT' && this.#warning === dog) this.#warning = null;
    // Remembered also while a game runs: that game may be over before the bark is.
    if (to === 'BARK_REACT' && dog.profile.reaction === 'chase') this.#warning = dog;

    if (this.#kind === 'none') {
      // Nothing starts for a player who is safe already: there would be nothing to get away from.
      if (this.#playerSafe || this.truce) return;
      // A chase is a game from its warning on. One that was under way when another game ended,
      // and finds the player again after a search, stays the dog's own business.
      if (to === 'CHASE_PLAYER' && from === 'BARK_REACT') this.#startEscape(dog);
      else if (to === 'FLEE_PLAYER') this.#startPursuit(dog);
      return;
    }
    if (dog !== this.#dog) return;
    if (this.#kind === 'escape') {
      // Searching is still part of the chase: the dog may find the player again.
      if (to === 'SEARCH' || to === 'CHASE_PLAYER') return;
      this.#finish(escapeOutcome(reason, this.#reachedSafety));
    } else if (reason === 'player-safe') {
      this.#finish('forfeit');
    }
    // A dog that has run its route waits at the finish; the player may still get there in time.
  };

  /** One step: timers, safe zones, markers. Call it after the dogs have been stepped. */
  update(dt: number, player: Point3): void {
    this.#time += dt;
    if (this.#result) {
      this.#resultTimer -= dt;
      if (this.#resultTimer <= 0) this.#result = null;
    }
    const safe = this.#isSafe(player);
    this.#playerSafe = safe;
    if (this.#kind === 'none') return;

    this.#elapsed += dt;
    if (this.#kind === 'escape') {
      if (!safe) return;
      // The dog lets go, and its change of state ends the game.
      this.#reachedSafety = true;
      this.#dog?.releasePlayer();
      this.#reachedSafety = false;
      // A dog that had already stopped has nothing to let go of; otherwise the game is over by
      // now and this does nothing.
      this.#finish('escaped-safe');
      return;
    }

    const running = this.#kind === 'run';
    const { bellRadius, rideRadius, markerRadius } = this.#config;
    const reach = this.#run?.bicycle ? rideRadius : markerRadius;
    if (this.#run?.bell) {
      this.#bellInReach = this.#isAtMarker(player, bellRadius);
    } else if (this.#isAtMarker(player, reach) && this.#collect()) {
      return;
    }
    if (safe && !running) this.#finish('pursuit-left');
    else if (this.#elapsed >= this.#limit) {
      this.#finish(running ? 'run-timeout' : 'pursuit-timeout');
    }
  }

  /**
   * Lets a dog that is being followed run on alone, because the player has something else to do.
   * That is no defeat, so no outcome is told. A dog that is after the player cannot be left like
   * that, nor can a run. Returns whether nothing is going on now.
   */
  leaveDog(): boolean {
    const dog = this.#dog;
    if (this.#kind === 'pursuit' && dog) {
      this.#close();
      dog.callOff();
      this.#routeReadyAt.set(dog.profile.id, this.#time + this.#config.teaseCooldown);
    }
    return this.#kind === 'none';
  }

  /** Sets off on a run. Returns false unless `canStartRun`. */
  startRun(run: RunRoute): boolean {
    if (!this.canStartRun || !this.leaveDog()) return false;
    this.#begin('run', null, run.timeLimit);
    this.#run = run;
    this.#markers = run.markers;
    return true;
  }

  /** The bicycle's bell was rung: on a run with the bell, that is what collects a marker. */
  rang(player: Point3): void {
    if (!this.#run?.bell || !this.#isAtMarker(player, this.#config.bellRadius)) return;
    this.#bellInReach = false;
    this.#collect();
  }

  /** A friend's window thinks for this dog now: a game with it is over, without an outcome. */
  lose(dog: Dog): void {
    if (this.#warning === dog) this.#warning = null;
    if (this.#dog === dog) this.#close();
  }

  /** The player was put back at the spawn: a running game is given up. Call before the dogs let go. */
  forfeit(): void {
    if (this.#kind !== 'none') this.#finish('forfeit');
  }

  /** Forgets what has been played: no outcome is shown and no dog needs a rest. */
  restart(): void {
    this.forfeit();
    this.#result = null;
    this.#routeReadyAt.clear();
    this.#teaseReadyAt.clear();
  }

  /** Whether the player may set this dog off now. Not from a safe zone: that would be no game. */
  canTease(dog: Dog): boolean {
    return (
      this.#kind === 'none' &&
      !this.truce &&
      !this.#playerSafe &&
      this.#time >= (this.#teaseReadyAt.get(dog.profile.id) ?? 0) &&
      dog.canBeTeased
    );
  }

  /** Sets a dog off from where the player stands. Returns whether the dog took the bait. */
  tease(dog: Dog, player: Point3): boolean {
    // Asked again for where the player is now: they may have been put there since the last step.
    return !this.#isSafe(player) && this.canTease(dog) && dog.tease(player.x, player.z);
  }

  /** Values for the debug panel. */
  describe(info: Record<string, number | string | boolean>): void {
    const next = this.#markers[this.#collected];
    info.encounter = this.#kind;
    info['encounter.dog'] = this.#dog?.profile.id ?? '';
    info['encounter.run'] = this.#run?.id ?? '';
    info['encounter.left'] = this.#kind === 'none' ? 0 : this.secondsLeft;
    info['encounter.result'] = this.#result?.outcome ?? '';
    info['encounter.points'] = this.#result?.points ?? 0;
    info['encounter.warning'] = this.warningDog?.profile.id ?? '';
    info['markers.collected'] = this.#collected;
    info['markers.total'] = this.#markers.length;
    info['markers.nextX'] = next?.x ?? 0;
    info['markers.nextZ'] = next?.z ?? 0;
  }

  #startEscape(dog: Dog): void {
    this.#begin('escape', dog, dog.profile.chaseDuration);
  }

  #startPursuit(dog: Dog): void {
    const { id } = dog.profile;
    const route = this.#rules.pursuits[id];
    if (!route || this.#time < (this.#routeReadyAt.get(id) ?? 0)) return;
    this.#begin('pursuit', dog, route.timeLimit);
    this.#markers = route.markers;
    dog.leadAlong(route.markers);
  }

  #isAtMarker(player: Point3, radius: number): boolean {
    const next = this.#markers[this.#collected];
    return next !== undefined && Math.hypot(player.x - next.x, player.z - next.z) <= radius;
  }

  /** The next marker is collected. Returns whether it was the last, and the game is won. */
  #collect(): boolean {
    this.#collected += 1;
    if (this.#collected < this.#markers.length) return false;
    this.#finish(this.#kind === 'run' ? 'run-complete' : 'pursuit-complete');
    return true;
  }

  #begin(kind: EncounterKind, dog: Dog | null, limit: number): void {
    this.#kind = kind;
    this.#dog = dog;
    this.#elapsed = 0;
    this.#limit = limit;
    this.#collected = 0;
    // A new game takes the last one's outcome off the screen.
    this.#result = null;
  }

  /** No game is on any more. */
  #close(): void {
    this.#kind = 'none';
    this.#dog = null;
    this.#run = null;
    this.#bellInReach = false;
    this.#markers = NO_MARKERS;
    this.#collected = 0;
  }

  #finish(outcome: EncounterOutcome): void {
    const dog = this.#dog;
    const run = this.#run;
    const id = run?.id ?? dog?.profile.id;
    if (id === undefined) return;
    const kind = this.#kind;
    const score = isSuccess(outcome) ? this.#scoreRun(kind) : 0;
    this.#close();
    // Whatever the dog was still up to for the game ends with it.
    if (kind === 'pursuit') dog?.callOff();

    const config = this.#config;
    const { points, best } =
      score > 0 ? this.#ledger.recordChallenge(id, score) : { points: 0, best: 0 };
    if (score > 0 && kind === 'pursuit') this.#routeReadyAt.set(id, this.#time + config.routeRest);
    if (dog) this.#teaseReadyAt.set(id, this.#time + config.teaseCooldown);
    const name = dog?.profile.displayName ?? '';
    this.#result = { outcome, dog: name, run: run?.id ?? null, score, points, best };
    this.#resultTimer = config.resultDuration;
    this.#onResult?.(this.#result);
  }

  /** What winning the running game now is worth. Only whole seconds count, as on the clock. */
  #scoreRun(kind: EncounterKind): number {
    const { escapeScore, escapeBonus, pursuitScore, pursuitBonus, runScore, runBonus } =
      this.#config;
    // Rounding keeps a sum of steps that ends a hair short of a second from losing it.
    const elapsed = Math.floor(Math.min(this.#elapsed, this.#limit) + 1e-6);
    if (kind === 'escape') return escapeScore + elapsed * escapeBonus;
    const left = Math.floor(this.#limit - this.#elapsed + 1e-6);
    if (kind === 'run') return runScore + left * runBonus;
    return pursuitScore + left * pursuitBonus;
  }

  #isSafe({ x, z }: Point3): boolean {
    for (const zone of this.#rules.safeZones) {
      if (x >= zone.minX && x <= zone.maxX && z >= zone.minZ && z <= zone.maxZ) return true;
    }
    return false;
  }
}

/** How getting away ended, from why the dog stopped. */
function escapeOutcome(reason: TransitionReason, reachedSafety: boolean): EncounterOutcome {
  if (reason === 'caught') return 'caught';
  if (reason === 'tired') return 'escaped-tired';
  if (reason === 'left-territory') return 'escaped-outran';
  if (reason === 'distracted') return 'escaped-distracted';
  if (reason === 'soaked') return 'escaped-soaked';
  if (reason === 'player-safe') return reachedSafety ? 'escaped-safe' : 'forfeit';
  // It gave up looking, or stopped for any other reason of its own.
  return 'escaped-lost';
}
