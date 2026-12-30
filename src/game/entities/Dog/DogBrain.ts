import { DOG_AI_CONFIG, type DogProfile } from '../../../data/dogs';
import { PLAYER_CONFIG } from '../../../data/playerConfig';
import type { Spot } from '../../navigation/Spot';
import { DUTY, orderOf, type DogDuty } from './dogDuty';
import type { DogIntent, DogMood, DogSenses, DogTerrain, TransitionListener } from './dogFsm';
import type { TransitionReason } from './dogFsm';
import type { TravelStatus } from './DogNavigator';
import type { DogState } from './DogState';

export {
  DOG_TRANSITIONS,
  type DogIntent,
  type DogMood,
  type DogSenses,
  type DogTerrain,
  type TransitionListener,
  type TransitionReason,
} from './dogFsm';

/** Asleep it only notices whoever comes this much closer than otherwise. */
const DROWSY = 0.55;
/** After losing interest a dog does not notice the player again for this long. */
const REFRACTORY = 1;
/** The single yelp of a dog that runs from a player who is already too close. */
const STARTLED_BARK = 0.2;
/** Speed of an unhurried trot, as a multiple of walking speed. */
const TROT = 1.8;
/** A chasing dog aims to stop this much inside the distance at which it has caught the player. */
const CATCH_OVERLAP = 0.1;
/** A fleeing dog passes this close to the spot it retreats to before picking the next one. */
const RETREAT_REACH = 0.6;
/** Shortest time between two changes of mind about where to retreat to. */
const RETREAT_RETHINK = 0.5;
/** A dog that leads the player along a route has passed a marker when it is this close to it. */
const MARKER_REACH = 0.6;
/** A rider who gets nearer more slowly than this, in meters per second, is as near as they get. */
const APPROACH_RATE = 1;
/** A dog stops this far from a sandal it has come to look at: nose over it, paws beside it. */
const SANDAL_REACH = 0.55;
/**
 * A dog that is after somebody who falls into a ditch comes this close to the edge, and does not
 * go on for longer than this, in seconds, wherever it has got to.
 */
const BANK = { reach: 0.5, patience: 2 } as const;

/** So far outside of its home ground a dog that lies about does not lie down. */
const BED = 0.6;
/** What it does with its eyes on something else than the player. */
const MINDFUL: readonly DogState[] = ['BEG', 'LISTEN', 'SEE_OFF'];
/** With one of the pack at the player's shorts, the others sit down to watch from this close. */
const SPECTATOR = 2.4;

/**
 * What a dog goes on with when its thinking changes from one window to another. What it was up to
 * with somebody else is over; but one that begs, listens or eats does not even look up.
 */
function resumed(state: DogState): DogState {
  switch (state) {
    case 'IDLE':
    case 'WANDER':
      return 'IDLE';
    case 'COOLDOWN':
    case 'BEG':
    case 'LISTEN':
    case 'EAT':
      return state;
    case 'NOTICE_PLAYER':
    case 'BARK_REACT':
    case 'CHASE_PLAYER':
    case 'TUG':
    case 'FLEE_PLAYER':
    case 'SEARCH':
    case 'INSPECT_SANDAL':
    case 'RETURN_HOME':
    case 'SEE_OFF':
      return 'RETURN_HOME';
  }
}

/**
 * Decides what a dog does: a finite-state machine over `DogState`. Each step it takes what the dog
 * senses and how its travels are going, changes state at most once, and leaves what it wants to do
 * in `intent`. It moves nothing itself and is deterministic for a given random source.
 *
 * Hysteresis: a dog notices inside `detectionRadius` but only loses the player beyond
 * `loseSightRadius` or after `sightMemory` without a line of sight. Every reaction ends in
 * COOLDOWN and RETURN_HOME. A dog that chases ignores the player in both; one that runs stays on
 * its guard there and bolts again, unless it is spent, and it can only get back to either by
 * losing sight of the player for `sightMemory`. So no two states can alternate rapidly.
 *
 * A dog that has had its run takes no notice of the same player again until they have gone away:
 * someone who stays next to it cannot set it off over and over. Nor does it take notice of a
 * player who is `familiar`, until they tease it.
 *
 * A dog by the wayside with an `ambush` notices a rider from afar and barks for as long as they
 * come nearer; when they have gone by, it is after them.
 *
 * Two things come from outside, for the chase games. `tease` sets off a dog that has not run
 * yet, wherever the player stands: after its bark it reacts as if they had come too close.
 * `leadAlong` gives a dog that runs a route to run instead of picking its own retreats: it waits
 * for a player who falls behind, and at the end, until `callOff`. `inspect` shows it a sandal that
 * has landed near it: a dog that chases lets the player go for it, sniffs at it and has had its
 * run; a dog that runs fetches it and bolts.
 *
 * No dog jumps into a ditch after somebody. It comes to the edge, looks down at them, and has had
 * its fun.
 *
 * A dog with a `duty` guards a yard while somebody is after what lies in there. It does not notice
 * anybody by how near they are: whoever keeps the watch says what it pricks up its ears at
 * (LISTEN), whom it follows to the gate for a bit of fish (BEG), which child it runs out of the yard
 * (SEE_OFF), and teases it once it is sure of the player. With `treat` it is given something (EAT).
 *
 * Among friends who play together only one window thinks for a dog. In the others its brain
 * decides nothing and takes over what it is told (`mirror`), until it has to think again
 * (`awake`).
 */
export class DogBrain {
  readonly intent: DogIntent = {
    action: 'rest',
    x: 0,
    z: 0,
    speed: 0,
    arrive: 0,
    standOff: 0,
    leadSpeed: 0,
  };
  /** Whether it is night: it stays where it is, sleeps, and has to be woken. */
  drowsy = false;
  /** What it has to mind while it guards a yard; null for a dog that has nothing to guard now. */
  duty: DogDuty | null = null;
  readonly #profile: DogProfile;
  readonly #home: Readonly<Spot>;
  readonly #terrain: DogTerrain;
  readonly #random: () => number;
  readonly #onTransition: TransitionListener | undefined;
  /** Player's centre to dog's centre when a chase counts as won. */
  readonly #catchDistance: number;
  #state: DogState = 'IDLE';
  #reason: TransitionReason | null = null;
  #stateTime = 0;
  #restTime: number;
  /** Where the dog strolls to. */
  readonly #stroll: Spot = { x: 0, z: 0 };
  /** Where the player was when last seen. */
  readonly #lastSeen: Spot = { x: 0, z: 0 };
  #seesPlayer = false;
  /** How far the player was a step ago, and whether they are coming nearer. */
  #lastDistance = Infinity;
  #approached = false;
  #unseenTime = Infinity;
  #refractory = 0;
  /** For how long the player it is after has been in a ditch. */
  #bankTime = 0;
  /** Time spent on the current pursuit, searching included. */
  #pursuitTime = 0;
  #searchOver = false;
  readonly #retreat: Spot = { x: 0, z: 0 };
  #hasRetreat = false;
  #retreatTimer = 0;
  /** Whether a fleeing dog has stopped to look back. */
  #lookingBack = false;
  /** A dog that ran until it tired or was caught does not run again before it has been home. */
  #spent = false;
  /**
   * Set by a chase or a flight, and cleared once the player is out of the detection radius or out
   * of sight for `sightMemory`. While it is set the dog does not notice the player.
   */
  #usedToPlayer = false;
  /** Whether the bark it is in was asked for: it then reacts however far the player is. */
  #teased = false;
  /** Whether another dog of its pack has had the player by the shorts: once is enough for all. */
  #spares = false;
  /** Whether it is in its place at the gate. */
  #settled = false;
  /** Whether it has chased or fled since it last rested at home. */
  #hasRun = false;
  /** Whether it has a scrap of the player's shorts in its mouth. */
  #trophy = false;
  /** The route to lead the player along while it flees, and the marker it runs to next. */
  #route: readonly Spot[] | null = null;
  #routeIndex = 0;
  /** The sandal it is going to look at, and for how long it has had its nose on it. */
  readonly #sandal: Spot = { x: 0, z: 0 };
  #sniffTime = 0;
  /** Its place at a meal, and what is served there; for how long it has been at it, and so on. */
  readonly #meal: Spot = { x: 0, z: 0 };
  readonly #dish: Spot = { x: 0, z: 0 };
  #fed = 0;
  #invited = 0;
  #content = 0;
  /** What it has its eyes on, while that is not the player it knows of by itself. */
  readonly #focus: Spot = { x: 0, z: 0 };
  /** Whether it is told what to do, and whether it was told that it can be set off. */
  #mirrored = false;
  #loose = false;

  constructor(
    profile: DogProfile,
    home: Readonly<Spot>,
    terrain: DogTerrain,
    random: () => number,
    onTransition?: TransitionListener,
  ) {
    this.#profile = profile;
    this.#home = home;
    this.#terrain = terrain;
    this.#random = random;
    this.#onTransition = onTransition;
    this.#catchDistance = profile.radius + PLAYER_CONFIG.radius + DOG_AI_CONFIG.catchGap;
    this.#restTime = this.#drawRestTime();
  }

  get state(): DogState {
    return this.#state;
  }

  /** Seconds spent in the current state. */
  get stateTime(): number {
    return this.#stateTime;
  }

  /** Why the current state was entered; null before the first transition. */
  get reason(): TransitionReason | null {
    return this.#reason;
  }

  /** Whether the dog has the player in sight: in range, with nothing solid in between. */
  get seesPlayer(): boolean {
    return this.#seesPlayer;
  }

  /**
   * Whether the dog has a scrap of cloth in its mouth, torn off the player's shorts. It keeps it
   * while it calms down, carries it home and rests there with it; then it has better things to do.
   */
  get hasTrophy(): boolean {
    return this.#trophy;
  }

  /** Whether another window thinks for it. */
  get mirrored(): boolean {
    return this.#mirrored;
  }

  /** Whether it has run, and whether it has had enough of it, since it last rested at home. */
  get hasRun(): boolean {
    return this.#hasRun;
  }

  get spent(): boolean {
    return this.#spent;
  }

  /** What it looks at if that is not the player: the fish, a sound, a child. Null for nothing. */
  get focus(): Readonly<Spot> | null {
    return MINDFUL.includes(this.#state) ? this.#focus : null;
  }

  /** Whether it has had something good, and is everybody's friend for now. */
  get content(): boolean {
    return this.#content > 0;
  }

  /**
   * Somebody has something for it: it goes to its place at the dish and eats as soon as it can, and
   * minds nobody for so many seconds. In the windows that do not think for it, it is only known to
   * be content.
   */
  treat(place: Readonly<Spot>, dish: Readonly<Spot>, content: number): void {
    this.#meal.x = place.x;
    this.#meal.z = place.z;
    this.#dish.x = dish.x;
    this.#dish.z = dish.z;
    this.#invited = DUTY.eats.timeout;
    this.#content = content;
  }

  /**
   * One step of a dog that another window thinks for: it takes over what that one tells of it,
   * or, while nothing is known yet, stays as it is. Nobody is told of a change of state; it
   * returns the state before it, or null without one. What it senses is still this player.
   */
  mirror(dt: number, mood: DogMood | null, senses: DogSenses): DogState | null {
    this.#mirrored = true;
    this.#stateTime += dt;
    this.#digest(dt);
    this.#seesPlayer = senses.visible && senses.distance <= this.#rangeFor(senses).loseSightRadius;
    this.#loose = mood?.loose ?? false;
    if (!mood) return null;
    this.#trophy = mood.trophy;
    this.#hasRun = mood.ran;
    this.#spent = mood.spent;
    const from = this.#state;
    if (mood.state === from) return null;
    this.#state = mood.state;
    this.#reason = 'told';
    this.#stateTime = 0;
    return from;
  }

  /** It thinks for itself again: whatever it was up to with somebody else is over. */
  awake(): void {
    if (!this.#mirrored) return;
    this.#mirrored = false;
    this.#loose = false;
    this.#usedToPlayer = false;
    this.#unseenTime = Infinity;
    this.#lastDistance = Infinity;
    this.#refractory = 0;
    this.#clearPlans();
    this.#stateTime = 0;
    this.#state = resumed(this.#state);
    if (this.#state === 'IDLE') this.#restTime = this.#drawRestTime();
  }

  /**
   * One step. `x`, `z` is where the dog stands. `travel` is how the journey that the current state
   * asked for is going; `idle` if it has not started one.
   */
  update(dt: number, senses: DogSenses, x: number, z: number, travel: TravelStatus): void {
    this.#stateTime += dt;
    this.#refractory = Math.max(this.#refractory - dt, 0);
    this.#digest(dt);
    const range = this.#rangeFor(senses);
    this.#seesPlayer = senses.visible && senses.distance <= range.loseSightRadius;
    this.#approached = this.#lastDistance - senses.distance > APPROACH_RATE * dt;
    this.#lastDistance = senses.distance;
    if (this.#seesPlayer) {
      this.#lastSeen.x = senses.playerX;
      this.#lastSeen.z = senses.playerZ;
      this.#unseenTime = 0;
    } else {
      this.#unseenTime += dt;
    }
    if (senses.distance > range.detectionRadius || this.#unseenTime >= DOG_AI_CONFIG.sightMemory)
      this.#usedToPlayer = false;
    const before = this.#state;
    this.#decide(dt, senses, x, z, travel);
    // After a change of state the reported journey is the old state's and says nothing any more.
    this.#act(dt, senses, x, z, this.#state === before ? travel : 'idle');
  }

  /**
   * Whether the player can set the dog off: while it is at peace, while it stares or barks its
   * warning, and while it calms down from a warning that the player heeded. Not once it has run.
   */
  get canBeTeased(): boolean {
    if (this.#mirrored) return this.#loose;
    switch (this.#state) {
      case 'IDLE':
      case 'WANDER':
      case 'NOTICE_PLAYER':
      case 'BEG':
      case 'LISTEN':
        return true;
      case 'BARK_REACT':
        return !this.#teased;
      case 'COOLDOWN':
      case 'RETURN_HOME':
        return !this.#hasRun;
      case 'CHASE_PLAYER':
      case 'TUG':
      case 'FLEE_PLAYER':
      case 'SEARCH':
      case 'INSPECT_SANDAL':
      case 'EAT':
      case 'SEE_OFF':
        return false;
    }
  }

  /** Whether the bark it is in was asked for by the player: it will react, whatever they do. */
  get teased(): boolean {
    return this.#teased;
  }

  /**
   * The player, at the given spot, asks for it: the dog turns to them and barks, and then chases
   * or runs as if they had come too close. Returns false if the dog is busy.
   */
  tease(playerX: number, playerZ: number): boolean {
    if (this.#mirrored || !this.canBeTeased) return false;
    this.#lastSeen.x = playerX;
    this.#lastSeen.z = playerZ;
    // A dog that is barking already barks on; its warning has just become a promise.
    if (this.#state !== 'BARK_REACT') this.#enter('BARK_REACT', 'teased');
    this.#teased = true;
    this.#watch(this.#lastSeen);
    return true;
  }

  /**
   * Whether a sandal that lands near the dog takes it off what it is doing: a dog that chases
   * while it is after the player, a dog that runs while it can still be teased.
   */
  get mindsSandals(): boolean {
    if (this.focus) return false;
    if (this.#profile.reaction === 'flee') return this.canBeTeased;
    return this.#state === 'CHASE_PLAYER' || this.#state === 'SEARCH';
  }

  /**
   * A sandal has landed at the given spot, beside the dog. Returns false if the dog does not
   * care for it now.
   */
  inspect(sandalX: number, sandalZ: number): boolean {
    if (this.#mirrored || !this.mindsSandals) return false;
    this.#sandal.x = sandalX;
    this.#sandal.z = sandalZ;
    this.#sniffTime = 0;
    this.#enter('INSPECT_SANDAL', this.#profile.reaction === 'flee' ? 'curious' : 'distracted');
    if (this.#profile.reaction === 'chase') this.#spent = true;
    return true;
  }

  /**
   * Has a dog that is running away run along these spots, in this order, and wait at the last
   * one. Only while it flees; the route is forgotten as soon as it does anything else.
   */
  leadAlong(route: readonly Spot[]): void {
    if (this.#mirrored || this.#state !== 'FLEE_PLAYER') return;
    this.#route = route;
    this.#routeIndex = 0;
  }

  /** Whoever followed the dog along its route is done: it stops running and calms down. */
  callOff(): void {
    if (this.#state !== 'FLEE_PLAYER' || !this.#route) return;
    this.#spent = true;
    this.#enter('COOLDOWN', 'called-off');
  }

  /**
   * The player is out of play for now, e.g. back at the safe spawn: whatever the dog was up to with
   * them ends. What it does on duty is not about them, and that its ears were up for nothing a dog
   * finds out by itself.
   */
  releasePlayer(): void {
    if (this.#mirrored) return;
    switch (this.#state) {
      case 'NOTICE_PLAYER':
      case 'BARK_REACT':
      case 'CHASE_PLAYER':
      case 'TUG':
      case 'FLEE_PLAYER':
      case 'SEARCH':
      case 'INSPECT_SANDAL':
        this.#enter('RETURN_HOME', 'player-safe');
        break;
      case 'IDLE':
      case 'WANDER':
      case 'RETURN_HOME':
      case 'COOLDOWN':
      case 'BEG':
      case 'LISTEN':
      case 'EAT':
      case 'SEE_OFF':
        break;
    }
  }

  /** Changes state if a condition for it holds; at most once per step. */
  #decide(dt: number, senses: DogSenses, x: number, z: number, travel: TravelStatus): void {
    const profile = this.#profile;
    const range = this.#rangeFor(senses);
    const time = this.#stateTime;
    const notices =
      this.#refractory === 0 &&
      !this.#usedToPlayer &&
      !senses.familiar &&
      !this.duty &&
      !this.content &&
      senses.visible &&
      senses.distance <= range.detectionRadius;
    const caught = senses.visible && senses.reachable && senses.distance <= this.#catchDistance;

    switch (this.#state) {
      case 'IDLE':
        if (this.#isCalled()) break;
        if (notices && senses.distance <= range.detectionRadius * (this.drowsy ? DROWSY : 1))
          this.#enter('NOTICE_PLAYER', 'noticed-player');
        else if (this.drowsy) break;
        else if (this.duty?.lies === true) this.#keepToBed(x, z);
        else if (time >= this.#restTime) this.#startStroll();
        break;

      case 'WANDER':
        if (this.#isCalled()) break;
        if (notices) this.#enter('NOTICE_PLAYER', 'noticed-player');
        else this.#finishJourney(travel);
        break;

      case 'NOTICE_PLAYER':
        if (this.duty) {
          // From now on it goes by its ears.
          this.#enter('IDLE', 'lost-interest');
          break;
        }
        if (time < profile.reactionDelay) break;
        if (this.#seesPlayer) {
          this.#enter('BARK_REACT', 'alerted');
        } else if (this.#unseenTime >= DOG_AI_CONFIG.sightMemory) {
          // One missed glimpse is not yet losing interest: it keeps staring for a moment.
          this.#refractory = REFRACTORY;
          this.#enter('IDLE', 'lost-interest');
        }
        break;

      case 'BARK_REACT': {
        const provoked =
          this.#teased ||
          (this.#seesPlayer &&
            !senses.familiar &&
            !this.duty &&
            senses.distance <= range.triggerRadius);
        // A dog that chases barks to the end, which is the player's warning. One that runs does
        // not wait for a player who is already too close.
        const bolts = provoked && profile.reaction === 'flee' && time >= STARTLED_BARK;
        if (time < profile.barkDuration && !bolts) break;
        // Whoever lies in wait for a bicycle lets it come by first.
        if (senses.riding && this.#approached && time < (profile.ambush?.patience ?? 0)) break;
        if (provoked) {
          this.#pursuitTime = 0;
          this.#enter(profile.reaction === 'chase' ? 'CHASE_PLAYER' : 'FLEE_PLAYER', 'provoked');
        } else {
          this.#enter('COOLDOWN', 'kept-distance');
        }
        break;
      }

      case 'CHASE_PLAYER':
        this.#pursuitTime += dt;
        if (senses.bank) {
          this.#bankTime += dt;
          const there = travel === 'arrived' || travel === 'blocked';
          if ((there && this.#bankTime > 0.1) || this.#bankTime >= BANK.patience)
            this.#enter('COOLDOWN', 'soaked');
          break;
        }
        this.#bankTime = 0;
        // Of a pack one has them by the shorts, and the others come to see that.
        if (this.duty && senses.held) this.#spares = true;
        // It takes the player by the seat of their shorts, unless another dog already has.
        if (caught) this.#enter(senses.held ? 'COOLDOWN' : 'TUG', 'caught');
        else if (this.#spares && (!senses.held || senses.distance <= SPECTATOR))
          this.#enter('COOLDOWN', 'caught');
        else if (this.#pursuitTime >= profile.chaseDuration) this.#enter('COOLDOWN', 'tired');
        else if (Math.hypot(x - this.#home.x, z - this.#home.z) > profile.leashRadius)
          this.#enter('RETURN_HOME', 'left-territory');
        else if (this.#unseenTime >= DOG_AI_CONFIG.sightMemory) this.#enter('SEARCH', 'lost-sight');
        break;

      case 'TUG':
        if (time < DOG_AI_CONFIG.tugDuration) break;
        // Rrrip: off comes a scrap of cloth, and the dog could not be prouder.
        this.#trophy = true;
        this.#enter('COOLDOWN', 'tore');
        break;

      case 'FLEE_PLAYER':
        // On a route it runs for the player to follow: it does not tire, and nobody catches it.
        if (this.#route) break;
        if (time >= profile.fleeDuration || caught) {
          this.#spent = true;
          this.#enter('COOLDOWN', caught ? 'caught' : 'tired');
        } else if (this.#unseenTime >= DOG_AI_CONFIG.sightMemory) {
          // Out of sight it stays where it is for a while before it dares to go back.
          this.#enter('COOLDOWN', 'shaken-off');
        }
        break;

      case 'SEARCH':
        this.#pursuitTime += dt;
        if (senses.visible && senses.distance <= range.detectionRadius)
          this.#enter('CHASE_PLAYER', 'found');
        else if (time >= profile.searchDuration || this.#pursuitTime >= profile.chaseDuration)
          this.#enter('RETURN_HOME', 'gave-up');
        break;

      case 'INSPECT_SANDAL': {
        // Once its nose is on it, it stays there, whatever its legs report.
        const there = travel === 'arrived' || this.#sniffTime > 0;
        if (there) this.#sniffTime += dt;
        const stuck = !there && (travel === 'blocked' || time >= DOG_AI_CONFIG.sniffTimeout);
        if (profile.reaction === 'flee') {
          // Got it, or cannot get at it: either way it is off.
          if (there || stuck) {
            this.#pursuitTime = 0;
            this.#enter('FLEE_PLAYER', there ? 'snatched' : 'provoked');
          }
        } else if (this.#sniffTime >= profile.sniffDuration || stuck) {
          this.#enter('COOLDOWN', 'lost-interest-in-sandal');
        }
        break;
      }

      case 'BEG': {
        if (this.#isCalled()) break;
        if (!this.duty?.begs) this.#enter('RETURN_HOME', 'lost-interest');
        break;
      }

      case 'LISTEN':
        if (this.#isCalled()) break;
        if (!this.duty?.heeds) this.#enter('IDLE', 'lost-interest');
        break;

      case 'EAT': {
        const there = travel === 'arrived' || this.#fed > 0;
        if (there) this.#fed += dt;
        const { lasts, timeout } = DUTY.eats;
        if (this.#fed >= lasts || travel === 'blocked' || time >= timeout)
          this.#enter('IDLE', 'fed');
        break;
      }

      case 'SEE_OFF':
        if (!this.duty?.quarry || time >= DUTY.seesOff.longest)
          this.#enter('RETURN_HOME', 'seen-off');
        break;

      case 'RETURN_HOME':
        if (this.#isCalled()) break;
        if (this.#isStartled(senses)) this.#enter('FLEE_PLAYER', 'provoked');
        else this.#finishJourney(travel);
        break;

      case 'COOLDOWN':
        if (this.#isStartled(senses)) this.#enter('FLEE_PLAYER', 'provoked');
        else if (time >= profile.cooldownDuration) this.#enter('RETURN_HOME', 'calmed');
        break;
    }
  }

  /** Writes what the dog wants to do in its current state into `intent`. */
  #act(dt: number, senses: DogSenses, x: number, z: number, travel: TravelStatus): void {
    const profile = this.#profile;
    const { arriveDistance } = DOG_AI_CONFIG;

    switch (this.#state) {
      case 'IDLE':
        this.intent.action = 'rest';
        break;

      case 'COOLDOWN':
        // Down there somebody sits in the water. It has to see that.
        if (this.#reason === 'soaked') this.#watch(this.#lastSeen);
        else this.intent.action = 'rest';
        break;

      case 'WANDER':
        this.#go(this.#stroll, profile.walkSpeed, arriveDistance, 0);
        break;

      case 'NOTICE_PLAYER':
      case 'BARK_REACT':
        this.#watch(this.#lastSeen);
        break;

      case 'CHASE_PLAYER':
        if (senses.bank) {
          this.#go(senses.bank, this.#runSpeed(senses), BANK.reach, 0);
          this.intent.leadSpeed = 0;
          break;
        }
        // Runs for where the player was last seen, which is where the player is while in sight.
        this.#go(
          this.#lastSeen,
          this.#runSpeed(senses),
          this.#catchDistance,
          this.#catchDistance - CATCH_OVERLAP,
        );
        this.intent.leadSpeed = this.#seesPlayer ? senses.playerSpeed : 0;
        break;

      case 'TUG':
        // Digs its paws in where it is; the cloth gives, the dog does not.
        this.#watch(this.#lastSeen);
        break;

      case 'FLEE_PLAYER':
        if (this.#route) this.#lead(this.#route, senses, x, z, travel);
        else this.#flee(dt, senses, x, z, travel);
        break;

      case 'SEARCH':
        // Goes to where the player vanished, then stays there and looks around.
        this.#searchOver ||= travel === 'arrived' || travel === 'blocked';
        if (this.#searchOver) this.intent.action = 'rest';
        else this.#go(this.#lastSeen, profile.walkSpeed * TROT, arriveDistance, 0);
        break;

      case 'INSPECT_SANDAL':
        // Once there it stays, nose down; what the journey says next is of no interest.
        if (this.#sniffTime > 0) this.intent.action = 'rest';
        else this.#go(this.#sandal, profile.runSpeed, SANDAL_REACH, SANDAL_REACH);
        break;

      case 'RETURN_HOME':
        // No fish after all: that takes the spring out of its step.
        this.#go(
          this.#home,
          profile.walkSpeed * (this.#reason === 'lost-interest' ? 1 : TROT),
          arriveDistance,
          0,
        );
        break;

      case 'BEG':
        if (this.duty) this.#beg(this.duty, x, z, travel);
        break;

      case 'LISTEN':
        if (this.duty?.heeds) this.#lookAt(this.duty.heeds);
        this.#watch(this.#focus);
        break;

      case 'EAT':
        // Nose down, and nothing else matters.
        if (this.#fed > 0) this.#watch(this.#dish);
        else this.#go(this.#meal, profile.walkSpeed * TROT, DUTY.eats.reach, DUTY.eats.reach);
        break;

      case 'SEE_OFF': {
        const { bark, behind } = DUTY.seesOff;
        if (this.duty?.quarry) this.#lookAt(this.duty.quarry);
        const near = Math.hypot(this.#focus.x - x, this.#focus.z - z) <= behind;
        if (near || this.#stateTime < bark) this.#watch(this.#focus);
        else this.#go(this.#focus, profile.runSpeed, behind, behind);
        break;
      }
    }
  }

  /** Something that a dog on duty, or a hungry one, does before anything else. */
  #isCalled(): boolean {
    const state = this.#state;
    if (this.#invited > 0) {
      this.#invited = 0;
      this.#enter('EAT', 'treated');
      return true;
    }
    const order = orderOf(this.duty);
    // On its way home it has done its part, and only fish can stop it.
    if (!order || order.state === state) return false;
    if (state === 'RETURN_HOME' && order.state !== 'BEG') return false;
    this.#enter(order.state, order.reason);
    return true;
  }

  /** A dog that lies about all day does so where it lives, and goes back there first. */
  #keepToBed(x: number, z: number): void {
    const home = this.#home;
    if (Math.hypot(home.x - x, home.z - z) <= this.#profile.homeRadius + BED) return;
    this.#stroll.x = home.x;
    this.#stroll.z = home.z;
    this.#enter('WANDER', 'rested');
  }

  /** To its place at the gate, and there it has eyes only for whoever has the fish. */
  #beg(duty: DogDuty, x: number, z: number, travel: TravelStatus): void {
    this.#lookAt(duty.fish);
    const { begs } = duty;
    const { arrive, stays } = DUTY.begs;
    const away = begs ? Math.hypot(begs.x - x, begs.z - z) : 0;
    this.#settled = this.#settled ? away <= stays : away <= arrive || travel === 'blocked';
    if (this.#settled || !begs) this.#watch(this.#focus);
    else this.#go(begs, this.#profile.walkSpeed * TROT, arrive * 0.8, 0);
  }

  #lookAt({ x, z }: Readonly<Spot>): void {
    this.#focus.x = x;
    this.#focus.z = z;
  }

  /** A full belly lasts for a while, and nobody keeps a meal for it for ever. */
  #digest(dt: number): void {
    // Back on duty it is nobody's friend.
    this.#content = this.duty ? 0 : Math.max(this.#content - dt, 0);
    this.#invited = Math.max(this.#invited - dt, 0);
  }

  /** From how far it notices this player, minds them, and loses sight of them. */
  #rangeFor(senses: DogSenses): {
    readonly detectionRadius: number;
    readonly triggerRadius: number;
    readonly loseSightRadius: number;
  } {
    return (senses.riding ? this.#profile.ambush : undefined) ?? this.#profile;
  }

  /** How fast it runs after, or away from, this player. */
  #runSpeed(senses: DogSenses): number {
    return senses.riding ? this.#profile.bicycleRunSpeed : this.#profile.runSpeed;
  }

  /** Runs from waypoint to waypoint away from the player, and stops to look back when far enough. */
  #flee(dt: number, senses: DogSenses, x: number, z: number, travel: TravelStatus): void {
    const { fleeComfortDistance, fleeResumeDistance } = DOG_AI_CONFIG;
    if (senses.distance >= fleeComfortDistance) this.#lookingBack = true;
    else if (senses.distance <= fleeResumeDistance) this.#lookingBack = false;
    if (this.#lookingBack) {
      this.#hasRetreat = false;
      this.#watch(this.#lastSeen);
      return;
    }

    this.#retreatTimer = Math.max(this.#retreatTimer - dt, 0);
    const retreat = this.#retreat;
    const cutOff =
      Math.hypot(senses.playerX - retreat.x, senses.playerZ - retreat.z) <
      Math.hypot(x - retreat.x, z - retreat.z);
    const rethink = (cutOff || travel === 'blocked') && this.#retreatTimer === 0;
    if (!this.#hasRetreat || travel === 'arrived' || rethink) {
      const { x: homeX, z: homeZ } = this.#home;
      this.#hasRetreat = this.#terrain.pickRetreat(
        x,
        z,
        senses.playerX,
        senses.playerZ,
        homeX,
        homeZ,
        this.#profile.leashRadius,
        retreat,
      );
      this.#retreatTimer = RETREAT_RETHINK;
    }
    if (this.#hasRetreat) this.#go(retreat, this.#runSpeed(senses), RETREAT_REACH, -1);
    else this.#watch(this.#lastSeen);
  }

  /**
   * Runs along a route from marker to marker. It stops to look back when the player has fallen
   * behind and runs on when they have caught up; at the last marker it waits.
   */
  #lead(
    route: readonly Spot[],
    senses: DogSenses,
    x: number,
    z: number,
    travel: TravelStatus,
  ): void {
    const { fleeComfortDistance, fleeResumeDistance } = DOG_AI_CONFIG;
    let marker = route[this.#routeIndex];
    // A marker it cannot get to is skipped: the route goes on.
    const passed =
      marker !== undefined &&
      (Math.hypot(marker.x - x, marker.z - z) <= MARKER_REACH || travel === 'blocked');
    if (passed) {
      this.#routeIndex += 1;
      marker = route[this.#routeIndex];
    }
    if (senses.distance >= fleeComfortDistance) this.#lookingBack = true;
    else if (senses.distance <= fleeResumeDistance) this.#lookingBack = false;
    if (!marker || this.#lookingBack) {
      this.#watch(this.#lastSeen);
      return;
    }
    const last = this.#routeIndex === route.length - 1;
    this.#go(marker, this.#runSpeed(senses), MARKER_REACH, last ? 0 : -1);
  }

  /**
   * Whether the player has come too close to a dog that runs while it calms down or goes home.
   * It needs no bark for that: it has been watching all along.
   */
  #isStartled(senses: DogSenses): boolean {
    const { reaction, triggerRadius } = this.#profile;
    return (
      reaction === 'flee' &&
      !this.#spent &&
      !senses.familiar &&
      this.#seesPlayer &&
      senses.distance <= triggerRadius
    );
  }

  #startStroll(): void {
    const { x, z } = this.#home;
    const found = this.#terrain.pickSpotNear(
      x,
      z,
      this.#profile.homeRadius,
      this.#random,
      this.#stroll,
    );
    if (found) {
      this.#enter('WANDER', 'rested');
      return;
    }
    // Nowhere to go this time: rest a little longer.
    this.#stateTime = 0;
    this.#restTime = this.#drawRestTime();
  }

  /** Ends a stroll or a way home, whether it worked out or not. */
  #finishJourney(travel: TravelStatus): void {
    if (travel === 'arrived') this.#enter('IDLE', 'arrived');
    else if (travel === 'blocked') this.#enter('IDLE', 'blocked');
    else if (this.#stateTime >= DOG_AI_CONFIG.travelTimeout) this.#enter('IDLE', 'timed-out');
  }

  #enter(state: DogState, reason: TransitionReason): void {
    const from = this.#state;
    this.#state = state;
    this.#reason = reason;
    this.#stateTime = 0;
    this.#clearPlans();
    if (state !== 'COOLDOWN' && state !== 'RETURN_HOME' && state !== 'IDLE') this.#trophy = false;
    if (state === 'CHASE_PLAYER' || state === 'FLEE_PLAYER' || state === 'INSPECT_SANDAL') {
      this.#usedToPlayer = true;
      this.#hasRun = true;
    }
    if (state === 'IDLE' || state === 'BEG') {
      this.#hasRun = false;
      this.#restTime = this.#drawRestTime();
      this.#spent = false;
    }
    this.#onTransition?.(from, state, reason);
  }

  /** Forgets what it was going to do in the state before. */
  #clearPlans(): void {
    this.#searchOver = false;
    this.#hasRetreat = false;
    this.#lookingBack = false;
    this.#retreatTimer = 0;
    this.#teased = false;
    this.#spares = false;
    this.#settled = false;
    this.#fed = 0;
    this.#route = null;
    this.#routeIndex = 0;
  }

  #drawRestTime(): number {
    const [shortest, longest] = this.content ? DUTY.eats.rests : this.#profile.restTime;
    return shortest + (longest - shortest) * this.#random();
  }

  #watch(spot: Readonly<Spot>): void {
    this.intent.action = 'watch';
    this.intent.x = spot.x;
    this.intent.z = spot.z;
  }

  #go(spot: Readonly<Spot>, speed: number, arrive: number, standOff: number): void {
    const { intent } = this;
    intent.action = 'go';
    intent.x = spot.x;
    intent.z = spot.z;
    intent.speed = speed;
    intent.arrive = arrive;
    intent.standOff = standOff;
    intent.leadSpeed = 0;
  }
}
