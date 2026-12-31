import { SOAK, type SoakLevel } from '../../../data/ditch';
import { PIG_NAMES, STOCK_CONFIG as CONFIG, type CareDeed } from '../../../data/livestock';
import type { PastimeAction } from '../../../data/pastimes';
import type { Point3 } from '../../physics/CollisionWorld';
import { away, type OnPastime, type Pastime, type Performer, type Steering } from '../Pastime';
import type { Breakout } from './Breakout';
import { Deed } from './Deed';
import { Lunge } from './Lunge';
import type { Yard, YardMoment } from './yardDeeds';

export interface RunawaySources {
  /** Whether one of the player's own is out, as their window decides it. */
  readonly breakout: Breakout;
  readonly yardAt: (at: Point3) => Yard | null;
  readonly tell: (seat: number, deed: CareDeed) => void;
  /** Whether the player carries bran: then it comes along by itself. */
  readonly lures: () => boolean;
  /** The player gets muddy. */
  readonly soil: (level: SoakLevel) => void;
  readonly emit: OnPastime;
}

/** In the air, in the mud, with the pig in their arms, or putting it down. */
type Phase = 'lunge' | 'sprawl' | 'hold' | 'push';
type Note = 'slipped' | 'missed' | 'penned' | 'bored';
/** From here on it only trots, and is as good as caught. */
const WORN_OUT = 0.7;
/** At a run one cannot hold it as well. */
const RUNS = 2.2;
/** A pig in one's own arms, as a friend's window tells of it, is no farther off than this. */
const ARMS = 2;
type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };

/**
 * Heo sổng chuồng: a pig is out, and off it goes round the yard. One runs after it until it tires,
 * throws oneself at it, has it slip out of one's arms, and carries it home; or fetches the bucket.
 * With the pig of a friend it is that friend's window that says whether one has got it.
 */
export class Runaway implements Pastime {
  readonly id = 'runaway';
  readonly target: string = 'pig';
  readonly count = null;
  readonly total = null;
  readonly #sources: RunawaySources;
  readonly #lunge = new Lunge();
  readonly #push = new Deed();
  readonly #me = { x: 0, z: 0, facing: 0 };
  readonly #moment: Mutable<YardMoment> = {
    ...{ deed: 'lunge', share: 0, at: { x: 0, z: 0 }, slot: 0 },
  };
  #phase: Phase | null = null;
  /** Whether it is down in its sty already. */
  #isIn = false;
  /** The yard in which they are, and whose pig it is all about. */
  #yard: Yard | null = null;
  /** How much longer a friend's window may take to say whether they have it. */
  #asked = 0;
  #grip = 0;
  #near = false;
  #atGap = false;
  #lured = false;
  #note: Note | null = null;
  #told = 0;
  #name: string = PIG_NAMES[0];

  constructor(sources: RunawaySources) {
    this.#sources = sources;
  }

  /** Whether the player has it in their arms, or lies in the mud. */
  get active(): boolean {
    return this.#phase !== null;
  }

  /** Whether it trots along behind the bucket. */
  get lured(): boolean {
    return this.#lured;
  }

  get attended(): boolean {
    return !this.active && (this.#told > 0 || this.#sources.breakout.out || this.#isLoose);
  }

  get carries(): 'standing' | null {
    return this.#phase === null || this.#phase === 'hold' ? null : 'standing';
  }

  /** How fast they go with it in their arms; null at their own pace. */
  get pace(): { readonly walk: number; readonly run: number } | null {
    return this.#phase === 'hold' ? CONFIG.pace.pig : null;
  }

  get moment(): YardMoment | null {
    if (this.#phase === 'push') return this.#push.moment;
    const pig = this.#yard?.barn.pig;
    if (!this.#phase || !pig) return null;
    const moment = this.#moment;
    moment.deed = this.#phase;
    moment.share = this.#phase === 'hold' ? this.#grip : this.#lunge.share;
    [moment.at, moment.slot] = [pig.body, pig.slot ?? 0];
    return moment;
  }

  /** How worn out it is, and in one's arms how much longer; null where only a friend knows. */
  get gauge(): number | null {
    if (this.#phase === 'hold') return 1 - this.#grip;
    return this.#tired;
  }

  get subject(): string {
    return this.#name;
  }

  get action(): PastimeAction | null {
    if (this.#phase === 'hold') return this.#atGap ? 'pushIn' : null;
    return this.#phase === null && this.#near ? 'grabPig' : null;
  }

  get line(): string {
    if (this.#phase === 'hold' || (this.#phase === 'push' && !this.#isIn)) return 'held';
    if (this.#told > 0 && this.#note) return this.#note;
    if (this.#lured) return 'lured';
    const { out, loose } = this.#sources.breakout;
    if (out && !loose && !this.active) return 'caught';
    return (this.#tired ?? 0) >= WORN_OUT ? 'tired' : 'out';
  }

  distanceFrom(_player: Point3, riding: boolean): number {
    return !riding && this.action ? 0 : Infinity;
  }

  interact(player: Performer): void {
    const { action } = this;
    const yard = this.#yard;
    if (!yard || !action) return;
    const { pig, place } = yard.barn;
    if (action === 'grabPig') {
      this.#phase = 'lunge';
      this.#told = 0;
      this.#lunge.begin(player, pig.body, place);
      this.#sources.emit('lunge', this.id);
      return;
    }
    this.#phase = 'push';
    this.#isIn = false;
    this.#push.begin(player, {
      ...{ deed: 'push', seconds: CONFIG.push, at: place.sty.gap, slot: pig.slot ?? 0 },
      beats: [
        {
          at: 0.72,
          happens: () => {
            this.#putIn(yard);
          },
        },
      ],
    });
  }

  update(dt: number, player: Performer, steering: Steering): void {
    const { position, facing } = player;
    [this.#me.x, this.#me.z, this.#me.facing] = [position.x, position.z, facing];
    this.#told = Math.max(this.#told - dt, 0);
    this.#asked = Math.max(this.#asked - dt, 0);
    switch (this.#phase) {
      case 'lunge':
        if (this.#lunge.fly(dt, player)) this.#land();
        break;
      case 'sprawl':
        if (this.#lunge.lie(dt, player)) this.#phase = null;
        this.#hear();
        break;
      case 'hold':
        this.#hold(dt, player);
        break;
      case 'push':
        this.#push.step(dt, player, steering);
        // Whoever walks off before it is down still has it.
        if (!this.#push.active) this.#phase = this.#isIn ? null : 'hold';
        break;
      case null:
        this.#yard = this.#sources.yardAt(position);
        this.#look(position);
    }
  }

  /** One of the player's own has gone home, or been brought there by a friend. */
  over(by: 'itself' | 'friend'): void {
    this.#lured = false;
    this.#say(by === 'itself' ? 'bored' : 'penned');
  }

  /** It is let go of, and runs off again. */
  leave(): void {
    if (this.#phase === 'hold' || this.#phase === 'push') this.#letGo();
    this.#push.leave();
    this.#phase = null;
  }

  reset(): void {
    this.leave();
    this.#yard = null;
    this.#told = this.#asked = 0;
    this.#near = this.#lured = false;
  }

  get #tired(): number | null {
    const { breakout } = this.#sources;
    return breakout.out && !this.#yard?.host ? (this.#yard?.barn.pig.tired ?? null) : null;
  }

  /** Whether the one of this yard runs about, with nobody who holds it, or leads it. */
  get #isLoose(): boolean {
    const yard = this.#yard;
    if (!yard) return false;
    if (!yard.host) return this.#sources.breakout.loose;
    const { slot, doing } = yard.barn.pig;
    return slot !== null && doing !== 'held' && doing !== 'led';
  }

  #look(position: Point3): void {
    const pig = this.#yard?.barn.pig;
    const loose = this.#isLoose;
    const distance = pig && loose ? away(position, pig.body) : Infinity;
    // One does not throw oneself at a pig that comes along by itself.
    this.#near = !this.#lured && distance <= CONFIG.chase.near;
    const slot = this.#yard?.host ? pig?.slot : this.#sources.breakout.slot;
    if (slot != null) this.#name = PIG_NAMES[slot] ?? PIG_NAMES[0];
    this.#lead(distance);
  }

  /** Bran under its nose: it forgets everything else, and trots along into its sty. */
  #lead(distance: number): void {
    const { breakout, lures } = this.#sources;
    const { from, to, gap } = CONFIG.lure;
    const yard = this.#yard;
    const comes = yard !== null && !yard.host && breakout.loose && lures();
    const wants = comes && distance <= (this.#lured ? to : from);
    if (wants !== this.#lured) {
      this.#lured = wants;
      if (breakout.loose) yard?.barn.pig.follow(wants ? this.#me : null);
    }
    if (!this.#lured || !yard) return;
    const { pig, place } = yard.barn;
    if (away(pig.body, place.sty.gap) <= gap) this.#putIn(yard);
  }

  /** Down they come, on top of it or beside it. */
  #land(): void {
    const yard = this.#yard;
    this.#phase = 'sprawl';
    if (!yard) return;
    if (yard.host) {
      this.#asked = CONFIG.verdict;
      this.#sources.tell(yard.host.seat, 'catch-pig');
      return;
    }
    const got = this.#sources.breakout.loose ? yard.barn.pig.grab(this.#me) : 'missed';
    if (got === 'held') this.#take();
    else this.#fall(got === 'slips' ? 'slipped' : 'missed');
  }

  /** What the window of the friend whose pig it is has to say. */
  #hear(): void {
    const yard = this.#yard;
    if (this.#asked === 0 || !yard?.host) return;
    const { pig } = yard.barn;
    if (pig.doing === 'held' && away(this.#me, pig.body) <= ARMS) this.#take();
    else if (pig.doing === 'slips') this.#fall('slipped');
    // Not a word until now.
    else if (this.#lunge.share * CONFIG.chase.sprawl >= CONFIG.verdict - 0.1) this.#fall('missed');
  }

  #take(): void {
    this.#phase = 'hold';
    this.#grip = this.#asked = 0;
    this.#sources.emit('hold', this.id);
  }

  #fall(note: Note): void {
    this.#asked = 0;
    this.#sources.soil(SOAK.muddy);
    this.#sources.emit('slip', this.id);
    this.#say(note);
  }

  /** It wriggles, and more so if one runs. */
  #hold(dt: number, player: Performer): void {
    const yard = this.#yard;
    const { chase, reach } = CONFIG;
    if (!yard) return;
    const { pig, place } = yard.barn;
    const hurry = player.horizontalSpeed > RUNS ? chase.hasty : 1;
    this.#grip = Math.min(this.#grip + (dt * hurry) / chase.grip, 1);
    this.#atGap = away(player.position, place.sty.gap) <= reach;
    if (this.#grip < 1 && pig.doing === 'held') return;
    this.leave();
    this.#sources.emit('slip', this.id);
    this.#say('slipped');
  }

  #letGo(): void {
    const yard = this.#yard;
    if (yard && !yard.host && yard.barn.pig.doing === 'held') yard.barn.pig.follow(null);
  }

  #putIn({ host }: Yard): void {
    const { breakout, tell, emit } = this.#sources;
    this.#isIn = true;
    this.#lured = false;
    if (host) tell(host.seat, 'catch-pig');
    else breakout.penned();
    emit('penned', this.id);
    this.#say('penned');
  }

  #say(note: Note): void {
    this.#note = note;
    this.#told = CONFIG.told;
  }
}
