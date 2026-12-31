import { STOCK_CONFIG as CONFIG } from '../../../data/livestock';
import type { Barnyard } from '../../entities/Livestock/Barnyard';
import type { Spot } from '../../navigation/Spot';
import type { Livestock } from '../../systems/Livestock';
import { away } from '../Pastime';
import { Homing } from './Homing';
import { lies } from './yardDeeds';

/** A friend in the room, and where they stand. */
export interface Catcher {
  readonly seat: number;
  readonly feet: Spot;
  readonly yaw: number;
}

export interface BreakoutSources {
  readonly livestock: Livestock;
  readonly barn: () => Barnyard;
  /** Whether it may happen now: by day, in the dry, with its owner at home and free to run. */
  readonly quiet: () => boolean;
  /** Whether it is time for every animal to be in. */
  readonly late: () => boolean;
  readonly sees: (x: number, z: number) => boolean;
  readonly random: () => number;
  /** One is out; and it is in again: thanks to a friend, or, with null, because it has had enough. */
  readonly onOut: () => void;
  readonly onIn: (by: Catcher | null) => void;
}

/** A friend who stands at the gap with it for so long has put it in, even if that is never heard. */
const PUTS_IN = 2.4;

/**
 * Heo sổng chuồng, as its owner's window decides it: whether a pig gets out today and when, whether
 * a friend has got hold of it, and when it goes home by itself. Whoever does not feel like running
 * after it loses nothing: after a while it has had enough.
 */
export class Breakout {
  readonly #sources: BreakoutSources;
  readonly #homing: Homing;
  /** The friend who has it in their arms, and where that is: written anew, step by step. */
  readonly #arms = { x: 0, z: 0, facing: 0 };
  #barn: Barnyard | null = null;
  #wait: number | null = null;
  #alone = 0;
  #holder: Catcher | null = null;
  #grip = 0;
  #atGap = 0;

  constructor(sources: BreakoutSources) {
    this.#sources = sources;
    this.#homing = new Homing(sources.sees);
  }

  /** Which one is out, by its place in the sty; null for none. */
  get slot(): number | null {
    return this.out ? (this.#barn?.pig.slot ?? null) : null;
  }

  /** Whether one is out, in somebody's arms or not. One that is on its way home is not. */
  get out(): boolean {
    return this.#barn !== null && this.#homing.pig === null;
  }

  /** Whether one could throw oneself at it. */
  get loose(): boolean {
    return this.out && this.#barn?.pig.doing !== 'held';
  }

  /** One step, before that of the pig. `friends`: everybody else who may be in the yard. */
  step(dt: number, player: Spot, friends: readonly Catcher[]): void {
    const barn = this.#barn;
    if (!barn) {
      this.#brew(dt);
      return;
    }
    // The player has moved out, and it has moved along with them.
    if (barn !== this.#sources.barn() || barn.pig.slot === null) {
      this.reset();
      return;
    }
    if (this.#homing.pig) {
      if (this.#homing.step(player)) this.#end(null);
      return;
    }
    if (this.#holder) this.#hold(dt, friends);
    else this.#tire(dt, barn, player, friends);
  }

  /**
   * A friend says that they have thrown themselves at it; or, with it in their arms, that they have
   * put it down in its sty.
   */
  help(by: Catcher): void {
    const barn = this.#barn;
    if (!barn || !this.out) return;
    if (this.#holder) {
      if (this.#holder.seat === by.seat) this.#end(by);
      return;
    }
    if (barn.pig.doing === 'held') return;
    this.#carry(by);
    if (barn.pig.grab(this.#arms) !== 'held') return;
    this.#holder = by;
    this.#grip = this.#atGap = 0;
  }

  /** The player has put it back into its sty. */
  penned(): void {
    this.#barn?.pig.home();
    this.#barn = null;
  }

  /** The player is put elsewhere, or lives elsewhere: nothing has happened. */
  reset(): void {
    this.#homing.finish();
    this.#barn?.pig.home();
    this.#barn = this.#holder = this.#wait = null;
  }

  /** It makes up its mind while everything is quiet; whatever comes up in between puts it off. */
  #brew(dt: number): void {
    const { livestock, barn, quiet, random, onOut } = this.#sources;
    const slot = livestock.restless;
    const yard = barn();
    if (slot === null || yard.pig.slot !== null || !quiet()) return;
    const { least, spread } = CONFIG.restless;
    this.#wait ??= least + random() * spread;
    this.#wait -= dt;
    if (this.#wait > 0) return;
    this.#wait = null;
    this.#barn = yard;
    this.#alone = 0;
    const growth = livestock.growth('pig', slot) ?? 'half';
    livestock.escaped();
    yard.pig.breakOut(slot, growth);
    onOut();
  }

  /** Nobody runs after it any more: that is no fun. */
  #tire(dt: number, barn: Barnyard, player: Spot, friends: readonly Catcher[]): void {
    const { pig, place } = barn;
    const { near, alone, left } = CONFIG.bored;
    const minded = pig.doing === 'held' || pig.doing === 'led';
    let company = lies(player, place.bounds);
    let close = away(player, pig.body) < near;
    for (const { feet } of friends) {
      company ||= lies(feet, place.bounds);
      close ||= away(feet, pig.body) < near;
    }
    this.#alone = minded || (company && close) ? 0 : this.#alone + dt;
    if (minded) return;
    if (this.#alone >= (company ? alone : left) || this.#sources.late())
      this.#homing.send(pig, place);
  }

  /** In the arms of a friend, for as long as they are strong enough. */
  #hold(dt: number, friends: readonly Catcher[]): void {
    const holder = friends.find(({ seat }) => seat === this.#holder?.seat);
    const barn = this.#barn;
    if (!barn) return;
    if (!holder || this.#grip >= CONFIG.chase.grip || !lies(holder.feet, barn.place.bounds, 1)) {
      this.#holder = null;
      barn.pig.follow(null);
      return;
    }
    this.#holder = holder;
    this.#carry(holder);
    const there = away(holder.feet, barn.place.sty.gap) <= CONFIG.reach;
    // While it is being put down it does not get away any more: that takes its time.
    if (!there) this.#grip += dt;
    this.#atGap = there ? this.#atGap + dt : 0;
    if (this.#atGap >= PUTS_IN) this.#end(holder);
  }

  #carry({ feet, yaw }: Catcher): void {
    [this.#arms.x, this.#arms.z, this.#arms.facing] = [feet.x, feet.z, yaw];
  }

  /** It is in again: thanks to a friend, or by itself. */
  #end(by: Catcher | null): void {
    this.#barn?.pig.home();
    this.#barn = this.#holder = null;
    this.#sources.onIn(by);
  }
}
