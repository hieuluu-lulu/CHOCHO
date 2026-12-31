import { MathUtils } from 'three';
import type { OnCall } from '../Fauna/AnimalBody';
import type { Critter, Stance } from './Critter';
import type { StyFloor } from './StyFloor';

export type TreatKind = 'wash' | 'scratch';

/**
 * When a hand scrubs or scratches it, as shares of the whole: see `YardWork`. And from when on it
 * shakes itself after a wash, and how long it takes to get up again after the other.
 */
const HANDS = { wash: [0.28, 0.45, 0.62], scratch: [0.18, 0.43, 0.68] } as const;
const SHAKES = 0.79;
const GETS_UP = 0.6;

/** What somebody does to a pig, for so long, and how it likes that. */
export class PigTreat {
  readonly how: TreatKind;
  readonly seconds: number;
  /** Whether it has come to whoever does it: from then on it stays where it is. */
  isThere = false;
  /** How many times it has felt a hand. */
  #felt = 0;

  constructor(how: TreatKind, seconds: number) {
    [this.how, this.seconds] = [how, seconds];
  }

  /** One step of it. */
  step(dt: number, critter: Critter, floor: StyFloor, stance: Stance, call: OnCall): void {
    const share = critter.done / this.seconds;
    const hands = HANDS[this.how];
    if (share >= (hands[this.#felt] ?? Infinity)) {
      this.#felt += 1;
      call('grunt', critter.body);
    }
    // It feels each of them for a moment longer.
    const last = hands[this.#felt - 1] ?? Infinity;
    const thrill = Math.max(1 - Math.abs(share - last) * 5, 0);
    if (this.how === 'wash') this.#lather(dt, critter, floor, stance, share, thrill);
    else this.#flop(dt, critter, floor, stance, thrill);
  }

  /** Eyes shut and leaning into the brush, whiter with every stroke of it; and then off with it. */
  #lather(
    dt: number,
    { body, gait }: Critter,
    floor: StyFloor,
    stance: Stance,
    share: number,
    thrill: number,
  ): void {
    const isShaking = share > SHAKES;
    body.turn(floor.yawOut + 0.5, gait.turn * dt);
    const foam = isShaking ? 0 : this.#felt / HANDS.wash.length;
    body.foam = MathUtils.damp(body.foam, foam, isShaking ? 9 : 5, dt);
    body.bank = MathUtils.damp(body.bank, isShaking ? 0 : thrill * 0.14, 9, dt);
    stance.shake = isShaking ? 1 : 0;
    stance.shut = !isShaking && this.#felt > 0;
    stance.bow = isShaking ? 0 : 0.2;
    stance.wag = 0.3 + thrill * 0.7;
  }

  /** At the first touch it falls over, all legs out, and at each of them they go. */
  #flop(dt: number, critter: Critter, floor: StyFloor, stance: Stance, thrill: number): void {
    const { body, gait } = critter;
    body.turn(floor.yawAcross(critter), gait.turn * dt);
    const lies = this.#felt > 0 && critter.left > GETS_UP;
    stance.lie = lies ? 1 : 0;
    body.flop = MathUtils.damp(body.flop, lies ? floor.sideOf(critter) : 0, 8, dt);
    body.kick = MathUtils.damp(body.kick, lies ? thrill * 0.45 : 0, 10, dt);
    stance.shut = lies;
    stance.wag = 1;
  }
}
