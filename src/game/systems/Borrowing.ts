import { MathUtils, Vector3 } from 'three';
import {
  LOAN_ASKED,
  LOAN_LEFT,
  LOAN_NONE,
  LOAN_RIDDEN,
  lenderOf,
  loanOfSeat,
  loanOfStand,
  standOf,
} from '../../../shared/loans';
import { BICYCLE_CONFIG } from '../../data/bicycle';
import { BORROW_CONFIG as CONFIG, LENDING_WORDS } from '../../data/borrowing';
import type { WordLine } from '../../data/words';
import type { BicycleStand } from '../entities/Bicycle/BicycleStand';
import { wrapAngle } from '../entities/Fauna/AnimalBody';
import type { Spot } from '../navigation/Spot';
import { away } from '../pastimes/Pastime';
import type { Point3 } from '../physics/CollisionWorld';
import type { Lender, Loans, Rider, RidersRoom, SaysLoan } from './Loans';
import type { RideSystem } from './RideSystem';
import { alongWay, lengthOf, type WayHome } from './wayHome';

/** How far up or down from the player a bicycle can stand that they reach. */
const REACH_UP = 0.5;
/** The handlebar is so far before the middle of a bicycle. */
const BAR = 0.3;

export interface BorrowingSources {
  readonly stands: readonly BicycleStand[];
  readonly ride: RideSystem;
  readonly player: {
    readonly position: Readonly<Vector3>;
    readonly facing: number;
    face(yaw: number): void;
    carry(position: Vector3, velocity: Vector3, facing: number): void;
  };
  readonly room: RidersRoom;
  /** Whoever is about and nearest to a spot; null if there is nobody to ask. */
  readonly lenderNear: (spot: Spot) => Lender | null;
  /** Whether the player has other worries: a dog after them, somebody who carries them. */
  readonly busy: () => boolean;
  /** Whether anybody would see what happens at a spot. */
  readonly seen: (spot: Spot) => boolean;
  /** How the player, from where they are, can wheel it to its stand; null if they cannot. */
  readonly wayHome: (
    bicycle: Readonly<Vector3>,
    stand: Readonly<Vector3>,
    yaw: number,
  ) => WayHome | null;
  /** Whether it stands in water, or in the mud of a paddy. */
  readonly isWet: (spot: Point3) => boolean;
  readonly random: () => number;
  readonly says: SaysLoan;
  /** What is to be seen of the player: they ask, find nobody, or say thank you. */
  readonly acts: (what: 'asks' | 'calls' | 'shrugs' | 'thanks') => void;
  /** They wheel it along with both hands, for so long. */
  readonly wheels: (seconds: number) => void;
  /** It was left where it does not belong. */
  readonly onWet: (spot: Spot) => void;
}

/** What the others are told of it. The same object, written anew every step. */
export interface ToldLoan {
  loan: number;
  state: number;
  readonly at: Vector3;
  facing: number;
}

type Phase = 'none' | 'asks' | 'has' | 'returns';

/**
 * Mượn xe, as the player does it. They ask, somebody of the village turns round and says yes, and
 * off they ride; got off where it belongs, it is pushed back onto its stand, with thanks. Left
 * somewhere else it is asked after, and in the end fetched home while nobody looks. With nobody
 * about to ask it stays where it is. That of a friend is theirs to give: their own window says yes,
 * and has it back whenever it wants. Of two who want the same one of the village, whoever has it
 * keeps it; at the same moment, whoever has the lower place in the room.
 */
export class Borrowing implements Loans {
  readonly told: ToldLoan = { loan: LOAN_NONE, state: LOAN_ASKED, at: new Vector3(), facing: 0 };
  readonly #sources: BorrowingSources;
  #phase: Phase = 'none';
  /** Whose it is that they have, or ask for; see `shared/loans`. */
  #loan = LOAN_NONE;
  /** Whose is in reach. */
  #offer = LOAN_NONE;
  #lender: Lender | null = null;
  /** Seconds in this phase. */
  #time = 0;
  #answered = false;
  /** Where it belongs. */
  readonly #home = new Vector3();
  #homeYaw = 0;
  /** How it is wheeled there, in how many seconds, and which way it looked before that. */
  #way: WayHome | null = null;
  #lasts = 1;
  #fromYaw = 0;
  readonly #at = new Vector3();
  readonly #feet = new Vector3();
  readonly #pace = new Vector3();
  /** Whether they sat on it in the last step. */
  #rode = false;
  /** For how long they have been far away from it, and what has been said about it. */
  #left = 0;
  #missed = false;
  #scolded = false;
  /** It is as good as back, and will be put away as soon as nobody looks. */
  #handed = false;

  constructor(sources: BorrowingSources) {
    this.#sources = sources;
  }

  get asking(): boolean {
    return this.#phase === 'asks';
  }

  /** Whether they wheel it to its stand: until that is done they have their hands full. */
  get wheeling(): boolean {
    return this.#phase === 'returns';
  }

  get lender(): string | null {
    const seat = lenderOf(this.#offer);
    return seat === null ? null : (this.#rider(seat)?.name ?? null);
  }

  /** Which of the bicycles of the village the player has taken from its stand; null for none. */
  get taken(): number | null {
    return this.#phase === 'has' || this.#phase === 'returns' ? standOf(this.#loan) : null;
  }

  look(player: Point3): number {
    const { stands, ride, room } = this.#sources;
    this.#offer = LOAN_NONE;
    if (this.#phase === 'asks' || this.#phase === 'returns' || ride.canMount(player))
      return Infinity;
    let nearest: number = BICYCLE_CONFIG.mountRange;
    const offers = (loan: number, spot: Point3): void => {
      const distance = away(player, spot);
      if (distance > nearest || Math.abs(player.y - spot.y) > REACH_UP) return;
      nearest = distance;
      this.#offer = loan;
    };
    for (let index = 0; index < stands.length; index += 1) {
      const stand = stands[index];
      if (stand && !this.isTaken(index)) offers(loanOfStand(index), stand);
    }
    if (room.seat !== null && !room.open)
      for (const rider of room.riders)
        if (rider.present && rider.parked && rider.lent === 0)
          offers(loanOfSeat(rider.seat), rider.ownAt);
    return this.#offer === LOAN_NONE ? Infinity : nearest;
  }

  /** The player asks for the one in reach. */
  ask(): void {
    const { player, says, acts, stands } = this.#sources;
    const loan = this.#offer;
    const stand = stands[standOf(loan) ?? -1];
    const friend = this.#rider(lenderOf(loan));
    const spot = stand ?? friend?.ownAt;
    if (loan === LOAN_NONE || this.#phase === 'asks' || !spot) return;
    const lender = stand ? this.#sources.lenderNear(stand) : null;
    if (stand && !lender) {
      acts('shrugs');
      says('you', 'bike-nobody', CONFIG.says.tells);
      return;
    }
    const faced: Spot = lender ?? friend?.feet ?? spot;
    player.face(Math.atan2(player.position.x - faced.x, player.position.z - faced.z));
    if (this.#phase === 'has') {
      // One at a time: whoever has one brings that back first.
      lender?.listen(CONFIG.says.answers);
      if (lender) says(lender.voice, 'bike-first', CONFIG.says.answers);
      else says('self', 'bike-one', CONFIG.says.tells);
      return;
    }
    this.#phase = 'asks';
    this.#loan = loan;
    this.#lender = lender;
    this.#time = 0;
    this.#answered = false;
    this.#home.set(spot.x, spot.y, spot.z);
    this.#homeYaw = stand?.yaw ?? friend?.ownFacing ?? 0;
    lender?.listen(CONFIG.mounts);
    acts(lender ? 'asks' : 'calls');
    says('you', lender ? 'bike-ask' : 'bike-ask-friend', CONFIG.says.asks, friend?.name);
    this.#tell();
  }

  step(dt: number): void {
    this.#time += dt;
    if (this.#phase === 'asks') this.#wait();
    else if (this.#phase === 'has') this.#keep(dt);
    else if (this.#phase === 'returns') this.#push(dt);
    this.#tell();
  }

  /** The player is back where they began: whatever they had is no longer in their hands. */
  reset(): void {
    this.#phase = 'none';
    this.#loan = this.#offer = LOAN_NONE;
    this.#lender = null;
    this.#tell();
  }

  describe(info: Record<string, number | string | boolean>): void {
    info.loan = this.#loan;
    info['loan.phase'] = this.#phase;
    info['loan.offer'] = this.#offer;
    info['loan.x'] = this.told.at.x;
    info['loan.z'] = this.told.at.z;
    info['loan.left'] = this.#left;
  }

  /** They have asked, and hear what the answer is. */
  #wait(): void {
    const { player, busy, ride, says } = this.#sources;
    if (busy() || ride.riding || away(player.position, this.#home) > CONFIG.strays) {
      this.#end();
      return;
    }
    const seat = lenderOf(this.#loan);
    if (seat !== null) {
      this.#waitForFriend(this.#rider(seat));
      return;
    }
    const rival = this.#rival();
    if (rival) {
      this.#lose('bike-late', rival.name);
      return;
    }
    if (!this.#answered && this.#time >= CONFIG.answers) {
      this.#answered = true;
      const word = LENDING_WORDS[Math.floor(this.#sources.random() * LENDING_WORDS.length)];
      this.#lender?.wave();
      if (this.#lender && word) says(this.#lender.voice, word, CONFIG.says.answers);
    }
    if (this.#time >= CONFIG.mounts) this.#take();
  }

  #waitForFriend(friend: Rider | null): void {
    const { room, says } = this.#sources;
    const mine = (room.seat ?? 0) + 1;
    if (friend?.present !== true || this.#time > CONFIG.patience) {
      this.#end();
      says('self', 'bike-no-answer', CONFIG.says.tells, friend?.name ?? '');
    } else if (friend.lent !== 0 && friend.lent !== mine) {
      this.#lose('bike-late', this.#rider(friend.lent - 1)?.name ?? friend.name);
    } else if (friend.lent === mine && this.#time >= CONFIG.answers) {
      this.#home.copy(friend.ownAt);
      this.#homeYaw = friend.ownFacing;
      this.#take();
    }
  }

  #take(): void {
    this.#phase = 'has';
    this.#time = this.#left = 0;
    this.#missed = this.#scolded = this.#handed = false;
    this.#rode = true;
    this.#sources.ride.borrow({
      ...{ x: this.#home.x, y: this.#home.y, z: this.#home.z },
      yaw: this.#homeYaw,
    });
  }

  /** It is theirs for a while. */
  #keep(dt: number): void {
    const { ride, room } = this.#sources;
    const bicycle = ride.borrowed;
    const seat = lenderOf(this.#loan);
    if (!bicycle) {
      this.#end();
      return;
    }
    if (seat === null) {
      const rival = this.#rival();
      if (rival) {
        this.#lose('bike-late', rival.name);
        return;
      }
    } else {
      const friend = this.#rider(seat);
      if (friend?.lent !== (room.seat ?? 0) + 1) {
        if (bicycle.ridden) this.#lose('bike-recalled', friend?.name ?? '');
        else this.#end();
        return;
      }
    }
    const rode = this.#rode;
    this.#rode = bicycle.ridden || bicycle.loaded;
    if (this.#rode) this.#left = 0;
    else if (rode && !bicycle.falling) this.#getOff(bicycle.position, bicycle.facing);
    else if (seat === null) this.#miss(dt, bicycle.position);
  }

  /** They have got off it: where it belongs, or anywhere else. */
  #getOff(spot: Readonly<Vector3>, facing: number): void {
    const { isWet, onWet } = this.#sources;
    this.#handed = false;
    const friend = this.#rider(lenderOf(this.#loan));
    const level = Math.abs(spot.y - this.#home.y) <= CONFIG.step;
    const isHome = level && away(spot, this.#home) <= CONFIG.home;
    if (friend) {
      // Whoever owns it takes it from there: beside them, or where it was.
      if (isHome || away(spot, friend.feet) <= CONFIG.handed) {
        this.#sources.acts('thanks');
        this.#end();
      }
    } else if (isHome) {
      this.#wheel(spot, facing);
    } else if (!this.#scolded && isWet(spot)) {
      this.#scolded = true;
      onWet(spot);
    }
  }

  /** They take it by the handlebar, for the last few steps; if there is no way, it is well there. */
  #wheel(spot: Readonly<Vector3>, facing: number): void {
    const { ride, wayHome, wheels } = this.#sources;
    const way = wayHome(spot, this.#home, this.#homeYaw);
    if (!way) {
      this.#handed = true;
      this.#thank();
      return;
    }
    const { pace, least, most } = CONFIG.push;
    this.#phase = 'returns';
    this.#time = 0;
    this.#way = way;
    this.#fromYaw = facing;
    const farthest = Math.max(lengthOf(way.bicycle), lengthOf(way.feet));
    this.#lasts = MathUtils.clamp(farthest / pace, least, most);
    // Nobody gets back onto it meanwhile.
    ride.borrowed?.load();
    wheels(this.#lasts);
  }

  /** Step by step onto its stand, and a word of thanks. */
  #push(dt: number): void {
    const { ride, player } = this.#sources;
    const way = this.#way;
    if (!way) return;
    const share = Math.min(this.#time / this.#lasts, 1);
    const at = alongWay(way.bicycle, share, this.#at);
    const yaw = this.#fromYaw + wrapAngle(this.#homeYaw - this.#fromYaw) * share;
    ride.borrowed?.carry(at, yaw);
    const feet = alongWay(way.feet, share, this.#feet);
    const done = share === 1;
    if (done) this.#pace.set(0, 0, 0);
    else this.#pace.subVectors(feet, player.position).divideScalar(dt);
    const [barX, barZ] = [at.x - Math.sin(yaw) * BAR, at.z - Math.cos(yaw) * BAR];
    player.carry(feet, this.#pace, Math.atan2(feet.x - barX, feet.z - barZ));
    if (!done) return;
    this.#end();
    this.#thank();
  }

  /** Whoever is about waves, and says so; and so does the player. */
  #thank(): void {
    const { player, lenderNear, says, acts } = this.#sources;
    const lender = lenderNear(this.#home);
    if (lender) {
      const { x, z } = player.position;
      player.face(Math.atan2(x - lender.x, z - lender.z));
      lender.listen(CONFIG.says.answers);
      lender.wave();
      says(lender.voice, 'bike-thanks', CONFIG.says.answers);
    }
    acts('thanks');
  }

  /** It stands about somewhere, and they are far away from it. */
  #miss(dt: number, spot: Readonly<Vector3>): void {
    const { player, lenderNear, says, seen } = this.#sources;
    const { away: far, missed, fetched } = CONFIG.left;
    if (this.#handed && !seen(spot) && !seen(this.#home)) {
      this.#end();
      return;
    }
    this.#left = away(player.position, spot) > far ? this.#left + dt : 0;
    if (this.#left > missed && !this.#missed && !this.#handed) {
      this.#missed = true;
      const owner = lenderNear(this.#home);
      if (owner) says(owner.voice, 'bike-where', CONFIG.says.tells);
    }
    if (this.#left > fetched && !seen(spot) && !seen(this.#home)) this.#end();
  }

  /** Somebody else has it, or has it back. */
  #lose(line: WordLine, name: string): void {
    this.#end();
    this.#sources.says('self', line, CONFIG.says.tells, name);
  }

  #end(): void {
    this.#sources.ride.giveBack();
    this.#phase = 'none';
    this.#loan = LOAN_NONE;
    this.#lender = null;
    this.#way = null;
    this.#rode = false;
  }

  /**
   * Whoever has the same one of the village, or asks for it, and comes first. Both windows judge
   * it the same way, so that one of the two gives way and not both.
   */
  #rival(): Rider | null {
    const { room } = this.#sources;
    if (room.seat === null) return null;
    const asks = this.#phase === 'asks';
    for (const rider of room.riders) {
      if (rider.loan !== this.#loan) continue;
      const has = rider.loanState !== LOAN_ASKED;
      if (asks && has) return rider;
      if (has !== asks && rider.seat < room.seat) return rider;
    }
    return null;
  }

  /** Whether that one of the village is not on its stand, since somebody has it. */
  isTaken(stand: number): boolean {
    if (this.taken === stand) return true;
    for (const { loan, loanState } of this.#sources.room.riders)
      if (loan === loanOfStand(stand) && loanState !== LOAN_ASKED) return true;
    return false;
  }

  #rider(seat: number | null): Rider | null {
    if (seat === null) return null;
    return this.#sources.room.riders.find((rider) => rider.seat === seat) ?? null;
  }

  /** What was told last of where it was stays: nobody is to see it fly off when it is given back. */
  #tell(): void {
    const { told } = this;
    const bicycle = this.#sources.ride.borrowed;
    told.loan = this.#loan;
    told.state = this.#phase === 'asks' ? LOAN_ASKED : LOAN_LEFT;
    if (this.#phase === 'asks') {
      told.at.copy(this.#home);
      told.facing = this.#homeYaw;
    } else if (this.#phase !== 'none' && bicycle) {
      told.at.copy(bicycle.position);
      told.facing = bicycle.facing;
      if (bicycle.ridden) told.state = LOAN_RIDDEN;
    }
  }
}
