import { YARD_DOGS, type YardDogId } from '../../data/dogs';
import { HEIST_CONFIG } from '../../data/heist';
import { PACK_CONFIG } from '../../data/pack';
import { createRandom } from '../../utils/createRandom';
import type { Dog, PlayerPresence } from '../entities/Dog/Dog';
import { createDuty, DUTY, type DogDuty } from '../entities/Dog/dogDuty';
import type { DogState } from '../entities/Dog/DogState';
import type { Spot } from '../navigation/Spot';
import type { HeistPlace } from '../pastimes/heist/HeistPlace';
import type { Bounds } from '../physics/CollisionWorld';
import { napsAt, noticeRate, type Alertness, type Trespass } from './packSenses';

/** How a round of lấy lại dép stands, as far as it is any business of the dogs. */
export interface PackScene {
  /** Which round goes on, and for how many seconds: when the big one nods off goes by that. */
  readonly round: number;
  readonly time: number;
  /** Whether the player of this window is in it: only then is anybody a thief. */
  readonly plays: boolean;
  /** How much they want the fish, from 0 to 1, and from whom; null while nobody is at the gate. */
  readonly appetite: number;
  readonly lurer: Spot | null;
  /** A child of the village who goes for the sandals while the player does something else. */
  readonly thieves: readonly Spot[];
}

/** What each of the dogs of the yard is up to, for whoever keeps an eye on them. */
export const PACK_MINDS = ['asleep', 'calm', 'listens', 'begs', 'after-them'] as const;
export type PackMind = (typeof PACK_MINDS)[number];

export interface PackSources {
  /** The dogs of the yard, by name. */
  readonly dogs: Readonly<Record<YardDogId, Dog>>;
  readonly place: HeistPlace;
  /** One of them has caught sight of the player, or of a child: they are all after them now. */
  readonly onAlarm: (dog: Dog, whom: 'player' | 'thief') => void;
}

/** One of the dogs, and what this window thinks of its mind. */
interface Guard {
  readonly id: YardDogId;
  readonly dog: Dog;
  readonly duty: DogDuty;
  /** How sure it is of the player, and of a child, from 0 to 1. */
  doubt: number;
  child: number;
  /** From where it heard something last; what it is told to heed is this, or the whistle. */
  readonly sound: Spot;
  wants: boolean;
  /** What it did before, and whether it has only lost its temper over the fish. */
  before: DogState;
  bolted: boolean;
  /** Seconds until it comes too, once one of them barks; null if it has nothing to do with that. */
  joins: number | null;
}

const { listens, startled, joins, alarm, rustle, seesOff, treat, whistle } = PACK_CONFIG;
/** Fixes how long each of them takes to get up. */
const PACK_SEED = 41;
/** So little of a step to the side is no step, for a child whose speed goes by its spots. */
const STANDS = 1e-4;

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };

/** What a dog does that is after somebody, or tells everybody that there is somebody. */
const AFTER: readonly DogState[] = ['BARK_REACT', 'CHASE_PLAYER', 'TUG', 'SEARCH', 'SEE_OFF'];

/**
 * The dogs of ông Cửu while somebody tries to get the sandals back: what they hear and see of whoever
 * sneaks through the yard, who follows the fish to the gate, and that one who barks wakes the others.
 * Everybody's window minds its own player; see `shared/village` for who thinks for which dog. Whoever
 * is heard by a dog that another window thinks for asks to have it, as for one that is teased.
 *
 * It decides nothing for a dog but what it has to mind (`DogDuty`), and teases it once it is sure:
 * how it goes about it is the matter of its brain.
 */
export class PackWatch {
  readonly #sources: PackSources;
  readonly #guards: readonly Guard[];
  readonly #random = createRandom(PACK_SEED);
  /** A whistle: from where, and for how much longer it holds their heads. */
  readonly #whistle: Spot = { x: 0, z: 0 };
  #whistled = 0;
  /** For how much longer the heap rustles, and for how long the player has stood by it. */
  #rustling = 0;
  #stood = 0;
  /** One of them has barked: for how long, and who it was. Null while all is quiet. */
  #alarm: number | null = null;
  #loudest: Guard | null = null;
  #mercy = 0;
  /** The child that was noticed, as an index among the thieves, and since when it is off the yard. */
  #caught = -1;
  #away = 0;
  readonly #quarry: Spot = { x: 0, z: 0 };
  /** Where each child was a step ago. */
  readonly #trail: Spot[] = [];
  /** Somebody as a dog has them, and the dog; written anew for each of them. */
  readonly #who: Mutable<Trespass> = {
    ...{ speed: 0, taking: false, distance: 0, aside: 0, visible: false },
  };
  readonly #mind: Mutable<Alertness> = {
    ...{ sight: 0, ears: 0, asleep: false, round: false, begs: false, whistled: false },
  };

  constructor(sources: PackSources) {
    this.#sources = sources;
    this.#guards = YARD_DOGS.map((id): Guard => {
      const dog = sources.dogs[id];
      const none = { doubt: 0, child: 0, wants: false, bolted: false, joins: null };
      const before = dog.brain.state;
      return { id, dog, duty: createDuty(), sound: { x: 0, z: 0 }, before, ...none };
    });
  }

  /** How sure they are that the player is there, from 0 to 1. */
  get doubt(): number {
    if (this.hunting) return 1;
    let most = 0;
    for (const { doubt } of this.#guards) most = Math.max(most, doubt);
    return most;
  }

  /** Whether one of them is after the player. What a friend's window has a dog do is about the friend. */
  get hunting(): boolean {
    for (const { dog } of this.#guards) {
      if (dog.mirrored) continue;
      const { state } = dog.brain;
      if (state === 'CHASE_PLAYER' || state === 'TUG' || (state === 'BARK_REACT' && dog.teased))
        return true;
    }
    return false;
  }

  mindOf(id: YardDogId): PackMind {
    const dog = this.#sources.dogs[id];
    if (dog.asleep) return 'asleep';
    const { state } = dog.brain;
    if (AFTER.includes(state)) return 'after-them';
    if (state === 'LISTEN' || state === 'NOTICE_PLAYER') return 'listens';
    return state === 'BEG' ? 'begs' : 'calm';
  }

  /**
   * Somebody whistles over there: they all look that way for a moment, and forget the rest. To be
   * told to every window, for each has its own player to be forgotten.
   */
  whistle(from: Spot): void {
    this.#whistle.x = from.x;
    this.#whistle.z = from.z;
    this.#whistled = whistle.lasts;
    for (const guard of this.#guards) {
      guard.doubt *= whistle.leaves;
      guard.child *= whistle.leaves;
    }
  }

  /** The player takes a pair out of the heap. Without being told it goes by how they stand there. */
  rustle(): void {
    this.#rustling = rustle.lasts;
  }

  /** The player has waved the fish once too often: whichever of them is nearest has had enough. */
  bolt(player: Spot): void {
    let [nearest, least]: [Guard | null, number] = [null, Infinity];
    for (const guard of this.#guards) {
      const { dog } = guard;
      if (dog.brain.state !== 'BEG' || !dog.canBeTeased) continue;
      const { x, z } = dog.body.position;
      const away = Math.hypot(player.x - x, player.z - z);
      if (away < least) [nearest, least] = [guard, away];
    }
    if (nearest?.dog.tease(player.x, player.z)) nearest.bolted = true;
  }

  /**
   * The fish is theirs, over there: they go and eat it, and have nothing against anybody for a while.
   * To be told to every window: each sees to the dogs that it thinks for.
   */
  treat(at: Spot): void {
    this.#guards.forEach(({ dog }, index) => {
      const angle = (index / this.#guards.length) * Math.PI * 2;
      const place = {
        x: at.x + Math.cos(angle) * treat.ring,
        z: at.z + Math.sin(angle) * treat.ring,
      };
      dog.releasePlayer();
      dog.treat(place, at, treat.content);
    });
  }

  /** One step, before that of the dogs. Null while no round goes on: then it is a yard like any. */
  step(dt: number, scene: PackScene | null, player: PlayerPresence): void {
    if (!scene) {
      this.#dismiss();
      return;
    }
    this.#whistled = Math.max(this.#whistled - dt, 0);
    this.#mercy = Math.max(this.#mercy - dt, 0);
    this.#hearHeap(dt, player);
    this.#minds(scene);
    this.#raise(dt, scene, player);
    if (this.#alarm === null && this.#mercy === 0 && scene.plays) {
      this.#notice(dt, player);
      this.#noticeChildren(dt, scene.thieves);
    }
    this.#remember(scene.thieves);
    for (const guard of this.#guards) this.#heed(guard);
  }

  /** The round is over: they are dogs of a yard like any, who bark at whoever comes in. */
  #dismiss(): void {
    for (const guard of this.#guards) {
      guard.dog.duty = null;
      guard.before = guard.dog.brain.state;
      guard.doubt = guard.child = 0;
      guard.wants = guard.bolted = false;
      guard.joins = null;
    }
    this.#alarm = null;
    this.#loudest = null;
    this.#caught = -1;
    this.#mercy = 0;
    this.#whistled = 0;
  }

  /** What they have to mind whatever happens: the big one its nap, and all of them the fish. */
  #minds({ round, time, appetite, lurer }: PackScene): void {
    const { begging } = this.#sources.place;
    for (const guard of this.#guards) {
      const { id, dog, duty } = guard;
      dog.duty = duty;
      duty.lies = id === 'ven';
      duty.naps =
        id === 'ven' && this.#alarm === null && this.#whistled === 0 && napsAt(round, time);
      const enough = HEIST_CONFIG.wants[id] - (guard.wants ? PACK_CONFIG.appetite : 0);
      guard.wants = lurer !== null && appetite >= enough && appetite > 0;
      duty.begs = guard.wants && this.#alarm === null ? begging[id] : null;
      if (lurer) [duty.fish.x, duty.fish.z] = [lurer.x, lurer.z];
    }
  }

  /** A pair that is taken rustles; whoever has just stopped by the heap is about to take one. */
  #hearHeap(dt: number, { position, horizontalSpeed }: PlayerPresence): void {
    this.#rustling = Math.max(this.#rustling - dt, 0);
    const stands = horizontalSpeed <= PACK_CONFIG.pace.still;
    this.#stood = stands && this.#isAtHeap(position) ? this.#stood + dt : 0;
  }

  #isAtHeap({ x, z }: Spot): boolean {
    for (const pair of this.#sources.place.heap)
      if (Math.hypot(pair.x - x, pair.z - z) < rustle.within) return true;
    return false;
  }

  /** What each of them hears and sees of the player. */
  #notice(dt: number, player: PlayerPresence): void {
    const { position, horizontalSpeed } = player;
    const trespasses = this.#isTrespass(position);
    const taking = this.#rustling > 0 || (this.#stood > 0 && this.#stood < rustle.lasts);
    for (const guard of this.#guards) {
      const { dog } = guard;
      const rate =
        trespasses && dog.canBeTeased
          ? this.#rateOf(guard, position, horizontalSpeed, taking, dog.brain.seesPlayer)
          : 0;
      guard.doubt = doubted(guard.doubt, rate, dt);
      if (rate > 0) [guard.sound.x, guard.sound.z] = [position.x, position.z];
      if (guard.doubt < 1 || !this.#isSure(guard)) continue;
      if (!dog.tease(position.x, position.z)) continue;
      this.#sound(guard);
      this.#sources.onAlarm(dog, 'player');
      return;
    }
  }

  /** And of the children, who are better at it. */
  #noticeChildren(dt: number, thieves: readonly Spot[]): void {
    if (this.#alarm !== null) return;
    for (const guard of this.#guards) {
      let [most, who] = [0, -1];
      thieves.forEach((spot, index) => {
        if (!guard.dog.canBeTeased || !this.#isTrespass(spot)) return;
        const last = this.#trail[index] ?? spot;
        const step = Math.hypot(spot.x - last.x, spot.z - last.z);
        // A child that has just been put somewhere else has not run there.
        const speed = step < STANDS || step > 1 ? 0 : step / dt;
        const taking = speed === 0 && this.#isAtHeap(spot);
        const rate = this.#rateOf(guard, spot, speed, taking, true) * PACK_CONFIG.child;
        if (rate > most) [most, who] = [rate, index];
      });
      guard.child = doubted(guard.child, most, dt);
      const child = thieves[who];
      if (!child) continue;
      if (guard.child > guard.doubt) [guard.sound.x, guard.sound.z] = [child.x, child.z];
      if (guard.child < 1 || !this.#isSure(guard) || !guard.dog.mind()) continue;
      this.#caught = who;
      this.#away = 0;
      this.#sound(guard);
      this.#sources.onAlarm(guard.dog, 'thief');
      return;
    }
  }

  #rateOf(guard: Guard, spot: Spot, speed: number, taking: boolean, visible: boolean): number {
    const { dog } = guard;
    const { x, z } = dog.body.position;
    const [who, mind] = [this.#who, this.#mind];
    who.speed = speed;
    who.taking = taking;
    who.visible = visible;
    who.distance = Math.hypot(spot.x - x, spot.z - z);
    who.aside = dog.body.bearingTo(spot.x, spot.z);
    const { sight, ears } = PACK_CONFIG.dogs[guard.id];
    mind.sight = sight;
    mind.ears = ears;
    mind.asleep = dog.asleep;
    mind.round = dog.lies;
    mind.begs = dog.brain.state === 'BEG';
    mind.whistled = this.#whistled > 0;
    return noticeRate(who, mind);
  }

  /** Its ears have been up long enough for everybody to have seen it. */
  #isSure({ dog }: Guard): boolean {
    return dog.brain.state === 'LISTEN' && dog.brain.stateTime >= startled;
  }

  /** In the yard, or at the hole in its hedge; whoever has the fish may put a foot in the gate. */
  #isTrespass({ x, z }: Spot): boolean {
    const { yard, lure, hole } = this.#sources.place;
    if (Math.hypot(lure.x - x, lure.z - z) < HEIST_CONFIG.lure) return false;
    const { outside } = hole;
    return (
      beyond(yard, x, z) <= 0 || Math.hypot(outside.x - x, outside.z - z) < PACK_CONFIG.doorstep
    );
  }

  /** One of them is sure, and says so. */
  #sound(guard: Guard): void {
    this.#alarm = 0;
    this.#loudest = guard;
    for (const other of this.#guards) {
      other.joins =
        other === guard ? null : this.#random() * (joins.most - joins.least) + joins.least;
      other.doubt = 0;
      other.child = 0;
    }
  }

  /** One barks, here or in a friend's window: the others come too, each in its own time. */
  #raise(dt: number, scene: PackScene, player: PlayerPresence): void {
    let racket = false;
    for (const guard of this.#guards) {
      const { state } = guard.dog.brain;
      const after = AFTER.includes(state);
      if (!after) guard.bolted = false;
      // Straight from the fish into a rage: that is between the two of them.
      else if (guard.before === 'BEG' && this.#alarm === null) guard.bolted = true;
      if (after && !guard.bolted) {
        racket = true;
        if (this.#alarm === null) this.#sound(guard);
      }
      guard.before = state;
    }
    if (this.#alarm === null) return;
    this.#alarm += dt;
    this.#chaseChild(dt, scene.thieves);
    const { position } = player;
    const near =
      scene.plays && beyond(this.#sources.place.yard, position.x, position.z) <= PACK_CONFIG.after;
    for (const guard of this.#guards) {
      if (guard.joins === null) continue;
      guard.joins -= dt;
      const { dog } = guard;
      // Whoever thinks for it has the first word: it may be after somebody else.
      if (guard.joins > (dog.mirrored ? -joins.abroad : 0)) continue;
      const late = this.#alarm > joins.within;
      if (late || (near && dog.tease(position.x, position.z))) guard.joins = null;
    }
    if (racket || this.#alarm < alarm.least || this.#caught >= 0) return;
    this.#alarm = null;
    this.#loudest = null;
    this.#mercy = alarm.mercy;
  }

  /** The child that was noticed runs for it, and the dog behind it as far as the hedge. */
  #chaseChild(dt: number, thieves: readonly Spot[]): void {
    const child = thieves[this.#caught];
    if (!child || (this.#alarm ?? 0) > DUTY.seesOff.longest) {
      this.#caught = -1;
      return;
    }
    const { yard } = this.#sources.place;
    const { inside, after } = seesOff;
    this.#quarry.x = Math.min(Math.max(child.x, yard.minX + inside), yard.maxX - inside);
    this.#quarry.z = Math.min(Math.max(child.z, yard.minZ + inside), yard.maxZ - inside);
    this.#away = beyond(yard, child.x, child.z) > 0 ? this.#away + dt : 0;
    if (this.#away > after) this.#caught = -1;
  }

  /** Has a dog prick up its ears at what it has heard, run a child off, or do as it likes. */
  #heed(guard: Guard): void {
    const { dog, duty, sound } = guard;
    const { state } = dog.brain;
    duty.quarry = this.#caught >= 0 && this.#isOff(guard) ? this.#quarry : null;
    const doubt = Math.max(guard.doubt, guard.child);
    const heard = doubt >= (state === 'LISTEN' ? listens.until : listens.from);
    if (this.#whistled > 0) duty.heeds = this.#whistle;
    else if (this.#alarm !== null && this.#loudest !== guard && this.#loudest) {
      const { position } = this.#loudest.dog.body;
      [sound.x, sound.z] = [position.x, position.z];
      duty.heeds = sound;
    } else duty.heeds = heard ? sound : null;
    // Whoever is heard by a dog has to do with it from then on; unless it listens to a friend.
    if (heard && this.#alarm === null && dog.mirrored && state !== 'LISTEN') dog.mind();
  }

  /** The one that has noticed the child runs it off; the others too, if the player is not there. */
  #isOff(guard: Guard): boolean {
    return guard === this.#loudest || (guard.joins !== null && guard.joins <= 0);
  }

  #remember(thieves: readonly Spot[]): void {
    thieves.forEach(({ x, z }, index) => {
      const last = this.#trail[index];
      if (last) [last.x, last.z] = [x, z];
      else this.#trail[index] = { x, z };
    });
  }
}

/** How far a spot is outside of a piece of ground; 0 in it. */
function beyond({ minX, maxX, minZ, maxZ }: Bounds, x: number, z: number): number {
  return Math.hypot(Math.max(minX - x, 0, x - maxX), Math.max(minZ - z, 0, z - maxZ));
}

/** Doubt after a step: it grows with what is noticed, and fades with nothing. */
function doubted(before: number, rate: number, dt: number): number {
  return Math.min(Math.max(before + (rate > 0 ? rate : -PACK_CONFIG.forgets) * dt, 0), 1);
}
