import { LOAN_ASKED, LOAN_RIDDEN, loanOfSeat } from '../../../shared/loans';
import { BORROW_CONFIG as CONFIG } from '../../data/borrowing';
import type { BicyclePlacement } from '../entities/Bicycle/Bicycle';
import type { Spot } from '../navigation/Spot';
import { away } from '../pastimes/Pastime';
import type { Rider, RidersRoom, SaysLoan } from './Loans';
import type { RideSystem } from './RideSystem';

/** Farther than this from where it was taken it is brought back there, if nobody sees it. */
const OUT_OF_THE_WAY = 6;

export interface LendingSources {
  readonly ride: RideSystem;
  readonly room: RidersRoom;
  readonly seen: (spot: Spot) => boolean;
  readonly says: SaysLoan;
}

/**
 * The player's own bicycle, as friends borrow it. This window decides who gets it, so that no two
 * of them ever do; it follows it wherever it goes, and has it back when it is given back, when the
 * player gets on it, or when whoever has it is gone.
 */
export class Lending {
  readonly #sources: LendingSources;
  /** To whom it is lent: their place in the room, and one more; 0: to nobody. */
  #lent = 0;
  /** Whether they have got onto it: from then on it is where their window says. */
  #out = false;
  /** Where it stood when they asked for it. */
  #from: Required<BicyclePlacement> | null = null;
  /** For how long nothing has been heard of them, and for how long they have left it alone. */
  #gone = 0;
  #left = 0;

  constructor(sources: LendingSources) {
    this.#sources = sources;
  }

  get lent(): number {
    return this.#lent;
  }

  /** Whether somebody else has it: then it is drawn as their window tells. */
  get out(): boolean {
    return this.#out;
  }

  step(dt: number): void {
    const { ride, room } = this.#sources;
    const { bicycle } = ride;
    if (!bicycle) return;
    if (this.#lent === 0) {
      if (room.seat === null || room.open || bicycle.ridden || bicycle.loaded) return;
      const asker = this.#asker(loanOfSeat(room.seat));
      if (asker) this.#lend(asker);
      return;
    }
    if (bicycle.ridden || bicycle.loaded) {
      // The player is on it again themselves.
      this.reset();
      return;
    }
    const borrower = room.riders.find(({ seat }) => seat === this.#lent - 1);
    this.#gone = borrower?.present === true ? 0 : this.#gone + dt;
    if (!borrower || room.seat === null || room.open || this.#gone > CONFIG.glance) this.#fetch();
    else if (borrower.loan !== loanOfSeat(room.seat)) this.#regain(borrower);
    else if (borrower.loanState !== LOAN_ASKED) this.#follow(dt, borrower);
  }

  /** It is the player's alone again, and stands where it is. */
  reset(): void {
    if (this.#lent !== 0) this.#sources.ride.regain();
    this.#lent = 0;
    this.#out = false;
  }

  describe(info: Record<string, number | string | boolean>): void {
    info.lent = this.#lent;
    info['lent.out'] = this.#out;
  }

  /** Whoever asks for it; of two, the one with the lower place in the room. */
  #asker(loan: number): Rider | null {
    let first: Rider | null = null;
    for (const rider of this.#sources.room.riders) {
      if (rider.loan !== loan || rider.loanState !== LOAN_ASKED || !rider.present) continue;
      if (!first || rider.seat < first.seat) first = rider;
    }
    return first;
  }

  #lend({ seat, name }: Rider): void {
    const { ride, says } = this.#sources;
    const { bicycle } = ride;
    if (!bicycle) return;
    const { x, y, z } = bicycle.position;
    this.#from = { x, y, z, yaw: bicycle.facing };
    this.#lent = seat + 1;
    this.#gone = this.#left = 0;
    says('self', 'bike-lent', CONFIG.says.tells, name);
  }

  #follow(dt: number, borrower: Rider): void {
    const { ride, seen } = this.#sources;
    const { loanAt, loanFacing, loanState, feet } = borrower;
    this.#out = true;
    const rides = loanState === LOAN_RIDDEN;
    ride.follow(loanAt, loanFacing, rides);
    const { away: far, fetched } = CONFIG.left;
    this.#left = !rides && away(feet, loanAt) > far ? this.#left + dt : 0;
    if (this.#left > fetched && this.#from && !seen(loanAt) && !seen(this.#from)) this.#fetch();
  }

  /** They have no more use for it, or have thought better of it. */
  #regain({ name }: Rider): void {
    const { ride, says, seen } = this.#sources;
    const [out, from, at] = [this.#out, this.#from, ride.bicycle?.position];
    this.reset();
    if (!out) return;
    says('self', 'bike-back', CONFIG.says.tells, name);
    if (from && at && away(at, from) > OUT_OF_THE_WAY && !seen(at)) ride.regain(from);
  }

  /** It is back where it was, without anybody who could bring it. */
  #fetch(): void {
    const { ride, says } = this.#sources;
    const [out, from] = [this.#out, this.#from];
    this.reset();
    if (!out || !from) return;
    ride.regain(from);
    says('self', 'bike-home', CONFIG.says.tells);
  }
}
