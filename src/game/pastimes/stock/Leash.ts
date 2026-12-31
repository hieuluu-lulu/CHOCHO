import { STOCK_CONFIG as CONFIG } from '../../../data/livestock';
import type { LoosePig } from '../../entities/Livestock/LoosePig';
import type { Performer } from '../Pastime';
import { Homing } from './Homing';
import type { Yard } from './yardDeeds';

/** From here one gets hold of the rope again that hangs from a pig on its way home. */
const PICK_UP = 1.5;

/**
 * The rope with a pig at its other end. It comes along behind whoever has it, and stops where it
 * likes; once it is let go of, it walks home by itself, unless it is caught up with.
 */
export class Leash {
  readonly #homing: Homing;
  readonly #me = { x: 0, z: 0, facing: 0 };
  #pig: LoosePig | null = null;
  #yard: Yard | null = null;

  constructor(sees: (x: number, z: number) => boolean) {
    this.#homing = new Homing(sees);
  }

  /** The pig on the rope; null without one. */
  get pig(): LoosePig | null {
    return this.#pig;
  }

  /** Whether the rope is tight: one goes on once the pig does. */
  get tight(): boolean {
    const { length } = CONFIG.rope;
    return this.#pig !== null && this.#pig.body.distanceTo(this.#me.x, this.#me.z) > length;
  }

  /** Takes one out of its sty by the rope. */
  take(player: Performer, yard: Yard, slot: number): void {
    const { pig } = yard.barn;
    pig.takeOut(slot, 'grown');
    this.#hold(player, pig, yard);
  }

  /** Whether one that walks home by itself is close enough to be led on. */
  within(player: Performer): boolean {
    const { pig } = this.#homing;
    const { x, z } = player.position;
    return pig !== null && pig.body.distanceTo(x, z) <= PICK_UP;
  }

  pickUp(player: Performer): void {
    const { pig } = this.#homing;
    if (!pig || !this.#yard) return;
    this.#homing.stop();
    this.#hold(player, pig, this.#yard);
  }

  /** Lets go of the rope. Returns whether there was one. */
  drop(): boolean {
    const [pig, yard] = [this.#pig, this.#yard];
    this.#pig = null;
    if (!pig || !yard) return false;
    this.#homing.send(pig, yard.barn.place);
    return true;
  }

  /** It is somebody else's now, or back in its sty. */
  handOver(): void {
    this.#pig = null;
  }

  /** Everything is where it belongs, whoever looks. */
  reset(): void {
    this.#pig?.home();
    this.#pig = null;
    this.#homing.finish();
  }

  step(player: Performer): void {
    this.#at(player);
    if (this.#pig?.slot === null) this.#pig = null;
    this.#homing.step(this.#me);
  }

  #hold(player: Performer, pig: LoosePig, yard: Yard): void {
    [this.#pig, this.#yard] = [pig, yard];
    this.#at(player);
    pig.follow(this.#me);
  }

  #at({ position, facing }: Performer): void {
    [this.#me.x, this.#me.z, this.#me.facing] = [position.x, position.z, facing];
  }
}
