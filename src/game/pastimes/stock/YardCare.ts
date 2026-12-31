import { STOCK_CONFIG as CONFIG, type CareDeed } from '../../../data/livestock';
import type { SoakLevel } from '../../../data/ditch';
import type { PastimeAction } from '../../../data/pastimes';
import type { Word } from '../../../data/words';
import type { BarnHour } from '../../entities/Livestock/Barnyard';
import type { Point3 } from '../../physics/CollisionWorld';
import type { Livestock } from '../../systems/Livestock';
import { away, type OnPastime, type Pastime, type Performer, type Steering } from '../Pastime';
import { Chores } from './Chores';
import { Deed } from './Deed';
import { Leash } from './Leash';
import type { StockShop } from './StockShop';
import { lies, type Yard, type YardLoad, type YardMoment } from './yardDeeds';
import { YardWork, type YardNote } from './yardWork';

export interface YardCareSources {
  readonly livestock: Livestock;
  /** The yard in which somebody at this spot stands; null in none. */
  readonly yardAt: (at: Point3) => Yard | null;
  /** What the hour and the weather are, to an animal. */
  readonly hour: () => BarnHour;
  /** Whether the player would see something at a spot. */
  readonly sees: (x: number, z: number) => boolean;
  /** Whoever takes over a pig on its rope; null where nobody does. */
  readonly shop: StockShop | null;
  /** Whether a pig that has got out comes along behind the bucket. */
  readonly lures: () => boolean;
  /** Whether the player throws themselves at one that is out, or has it in their arms. */
  readonly wrestles: () => boolean;
  /** The player gets wet, or worse. */
  readonly soil: (level: SoakLevel) => void;
  /** Tells a friend what has been done for their animals. */
  readonly tell: (seat: number, deed: CareDeed) => void;
  readonly say: (word: Word, seconds: number) => void;
  readonly emit: OnPastime;
}

/** What has been done for a friend, until their window says so too, or it has taken too long. */
interface Favour {
  readonly yard: Yard;
  readonly deed: CareDeed;
  left: number;
}
/** A friend hears of it within so many seconds, or not at all. */
const HEARD = 8;
const FAVOURS = {
  ...{ chicken: 'feed-chicken', duck: 'feed-duck', pig: 'feed-pig', clean: 'wash-pig' },
} as const satisfies Record<string, CareDeed>;

/**
 * Chăm gà, vịt, heo: the cage is opened, grain strewn, the bucket filled and poured into the trough,
 * eggs are gathered or left under a hen, and a pig is washed and scratched. In the yard of a friend
 * one can feed, wash and scratch for them; the rest is theirs to do.
 */
export class YardCare implements Pastime {
  readonly id = 'yard';
  readonly target: string = 'yard';
  readonly count: number | null = null;
  readonly total: number | null = null;
  readonly gauge: number | null = null;
  readonly #sources: YardCareSources;
  readonly #work: YardWork;
  readonly #chores: Chores;
  readonly #deed = new Deed();
  readonly #leash: Leash;
  readonly #favours: Favour[] = [];
  readonly #state;
  #yard: Yard | null = null;
  /** The bucket in their hands, and the yard to which it belongs. */
  #bucket: 'full' | 'empty' | null = null;
  #from: Yard | null = null;
  /** What there is to say of what has just been done, about whom, and for how much longer. */
  #note: YardNote | null = null;
  #noted: string | null = null;
  #told = 0;
  /** With a pig on the rope: whether they stand before whoever would take it, and close to its sty. */
  #atStall = false;
  #atGap = false;
  #strayNear = false;

  constructor(sources: YardCareSources) {
    this.#sources = sources;
    const { livestock, soil, emit, sees, hour, shop } = sources;
    this.#chores = new Chores(livestock);
    this.#leash = new Leash(sees);
    this.#work = new YardWork({
      ...{ livestock, soil },
      emit: (event) => {
        emit(event, this.id);
      },
      note: (note) => {
        this.#say(note);
      },
      help: (yard, deed) => {
        this.#help(yard, deed);
      },
      bucket: (state) => {
        this.#bucket = state === 'away' ? null : state;
        this.#from = this.#yard;
      },
      rope: (player, slot, on) => {
        if (on && this.#yard) this.#leash.take(player, this.#yard, slot);
        else this.#leash.reset();
      },
    });
    const care = {
      bucket: () => this.#bucket !== null,
      full: () => this.#bucket === 'full',
      pigOut: () => this.#yard?.barn.pig.slot != null,
    };
    this.#state = {
      get bucket() {
        return care.bucket();
      },
      get full() {
        return care.full();
      },
      get hour() {
        return hour();
      },
      get pigOut() {
        return care.pigOut();
      },
      get market() {
        return shop?.open === true;
      },
      helped: (what: keyof typeof FAVOURS) =>
        this.#yard?.host != null && this.hasHelped(this.#yard.host.seat, FAVOURS[what]),
    };
  }

  get active(): boolean {
    return this.#deed.active || (this.load !== null && !this.#isInTheWay);
  }

  get attended(): boolean {
    return this.#told > 0 || (this.#chores.line !== null && !this.active);
  }

  get carries(): 'standing' | null {
    return this.#deed.active ? 'standing' : null;
  }

  /** What the player carries about for it. */
  get load(): Exclude<YardLoad, 'pole'> | null {
    if (this.#leash.pig) return 'rope';
    return this.#bucket ? 'bucket' : null;
  }

  /**
   * Whether they have a bucket in their hand that is no use against the pig that runs about here: an
   * empty one, or any at a friend's. It keeps nobody from going after that pig.
   */
  get #isInTheWay(): boolean {
    const pig = this.#yard?.barn.pig;
    if (!this.#bucket || this.#leash.pig || !this.#yard || pig?.slot == null) return false;
    return this.#bucket === 'empty' || this.#yard.host !== null;
  }

  /** Whether there is bran in the bucket. */
  get full(): boolean {
    return this.#bucket === 'full';
  }

  /** How fast they go with that; null at their own pace. */
  get pace(): { readonly walk: number; readonly run: number } | null {
    const { pace, rope } = CONFIG;
    if (this.#leash.tight) return { walk: rope.tight, run: rope.tight };
    if (this.#leash.pig) return pace.rope;
    return this.#bucket === 'full' ? pace.bucket : null;
  }

  /** What they are in the middle of; null for nothing. */
  get moment(): YardMoment | null {
    return this.#deed.moment;
  }

  get action(): PastimeAction | null {
    if (this.#deed.active) return null;
    if (this.#leash.pig) {
      if (this.#atGap) return 'letIn';
      return this.#atStall && this.#sources.shop?.open === true ? 'givePig' : null;
    }
    return this.#strayNear ? 'leadPig' : this.#chores.action;
  }

  get amount(): number | null {
    return this.action === 'givePig' ? (this.#sources.shop?.worthOfPig ?? null) : null;
  }

  get other(): PastimeAction | null {
    if (this.#deed.active) return null;
    return this.#leash.pig ? 'dropRope' : this.#chores.offers;
  }

  /** What the other key does here while they are free. */
  get offers(): PastimeAction | null {
    return this.active ? null : this.#chores.offers;
  }

  get subject(): string | null {
    return this.#told > 0 ? this.#noted : null;
  }

  get line(): string {
    const { moment } = this.#deed;
    if (moment?.deed === 'wash' || moment?.deed === 'scratch') return moment.deed;
    if (this.#told > 0 && this.#note) return this.#note;
    if (this.#leash.pig) return this.#atStall && this.#sources.shop?.open !== true ? 'late' : 'led';
    if (this.#bucket) return this.#bucketLine;
    return this.#chores.line ?? 'look';
  }

  /** Whether the player has just done that for a friend, whose window does not say so yet. */
  hasHelped(seat: number, deed: CareDeed): boolean {
    return this.#favours.some((each) => each.yard.host?.seat === seat && each.deed === deed);
  }

  distanceFrom(_player: Point3, riding: boolean): number {
    if (riding) return Infinity;
    if (this.active) return 0;
    return this.#strayNear ? 1 : this.#chores.distance;
  }

  interact(player: Performer): void {
    this.#do(this.action, player);
  }

  interactOther(player: Performer): void {
    this.#do(this.other, player);
  }

  update(dt: number, player: Performer, steering: Steering): void {
    this.#told = Math.max(this.#told - dt, 0);
    this.#leash.step(player);
    this.#hearThanks(dt);
    if (this.#deed.active) {
      this.#deed.step(dt, player, steering);
      this.#chores.clear();
      return;
    }
    const { position } = player;
    this.#yard = this.#sources.yardAt(position);
    // Out of the hand it flies when they throw themselves into the mud.
    if (this.#bucket && this.#sources.wrestles()) this.#putBucketBack();
    if (this.#from && !lies(position, this.#from.barn.place.bounds, CONFIG.strays)) {
      this.#putBucketBack();
      this.#say('left');
    }
    const { shop } = this.#sources;
    const { pig } = this.#leash;
    this.#strayNear = pig === null && this.#bucket === null && this.#leash.within(player);
    this.#atStall = pig !== null && shop?.isNear(position) === true;
    this.#atGap = pig !== null && this.#yard?.barn.pig === pig && this.#isAtGap(position);
    if (this.#yard && !pig) this.#chores.look(position, this.#yard, this.#state);
    else this.#chores.clear();
  }

  /** Whatever is in their hands is let go of: the bucket stands by its jar, a pig walks home. */
  leave(): void {
    this.#deed.leave();
    this.#putBucketBack();
    if (this.#leash.drop()) this.#say('strayed');
  }

  /** The player is put elsewhere, or lives elsewhere now. */
  reset(): void {
    this.leave();
    this.#leash.reset();
    this.#chores.clear();
    this.#favours.length = 0;
    this.#yard = null;
    this.#told = 0;
    this.#atStall = this.#atGap = this.#strayNear = false;
  }

  #do(action: PastimeAction | null, player: Performer): void {
    const { shop, emit } = this.#sources;
    if (action === null || this.#deed.active) return;
    if (action === 'givePig') {
      if (shop?.takePig(player)) this.#leash.handOver();
    } else if (action === 'dropRope') {
      this.#leash.drop();
      this.#say('strayed');
      emit('take', this.id);
    } else if (action === 'putBran') {
      this.#putBucketBack();
      emit('take', this.id);
    } else if (action === 'leadPig' && this.#strayNear) {
      this.#leash.pickUp(player);
      emit('take', this.id);
    } else if (this.#yard) {
      const plan = this.#work.plan(action, this.#yard, player, this.#chores);
      if (!plan) return;
      this.#told = 0;
      this.#deed.begin(player, plan);
    }
  }

  /** What one does with a bucket: bran is good for the trough, and for a pig that is out. */
  get #bucketLine(): string {
    if (this.#bucket === 'empty') return 'empty';
    if (this.#sources.lures()) return 'lured';
    return this.#from && !this.#from.host && this.#from.barn.pig.slot !== null ? 'bait' : 'bucket';
  }

  #isAtGap(at: Point3): boolean {
    const gap = this.#yard?.barn.place.sty.gap;
    return gap !== undefined && away(at, gap) <= CONFIG.reach;
  }

  #putBucketBack(): void {
    this.#bucket = this.#from = null;
  }

  #help(yard: Yard, deed: CareDeed): void {
    const { host } = yard;
    if (!host || this.#favours.some((each) => each.yard === yard && each.deed === deed)) return;
    this.#favours.push({ yard, deed, left: HEARD });
    this.#noted = host.name;
    this.#sources.tell(host.seat, deed);
  }

  /** Once it has been done over there as well, the friend is glad of it. */
  #hearThanks(dt: number): void {
    for (let index = this.#favours.length - 1; index >= 0; index -= 1) {
      const favour = this.#favours[index];
      if (!favour) continue;
      favour.left -= dt;
      const done = isDone(favour);
      if (done && favour.yard.host)
        this.#sources.say(
          { who: 'friend', line: 'stock-thanks', tone: 'kind', child: favour.yard.host.name },
          CONFIG.told,
        );
      if (done || favour.left <= 0) this.#favours.splice(index, 1);
    }
  }

  #say(note: YardNote): void {
    this.#note = note;
    this.#told = CONFIG.told;
    if (note !== 'helped') this.#noted = null;
  }
}

/** Whether it is to be seen in the yard of a friend that they have had it done. */
function isDone({ yard, deed }: Favour): boolean {
  const { pens, clean } = yard.barn.look;
  switch (deed) {
    case 'feed-chicken':
      return pens.chicken.fed;
    case 'feed-duck':
      return pens.duck.fed;
    case 'feed-pig':
      return pens.pig.fed;
    case 'wash-pig':
      return clean;
    case 'scratch-pig':
    case 'catch-pig':
      return false;
  }
}
