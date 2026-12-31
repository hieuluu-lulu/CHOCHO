import { Group, type Camera, type Object3D } from 'three';
import { BIRDS_HOME, isWithin, type VillageHour } from '../../data/evening';
import type { SoakLevel } from '../../data/ditch';
import {
  CARE_DEEDS,
  STOCK_CONFIG as CONFIG,
  STOCK_IDS,
  type Cage,
  type CareDeed,
} from '../../data/livestock';
import type { LessonId } from '../../data/missions';
import type { Word } from '../../data/words';
import { Barnyard, type BarnHour } from '../../game/entities/Livestock/Barnyard';
import { LivestockView } from '../../game/entities/Livestock/LivestockView';
import type { ToldPig } from '../../game/entities/Livestock/LoosePig';
import type { OnCall, Visitor } from '../../game/entities/Fauna/AnimalBody';
import type { PlayerAnimator } from '../../game/entities/Player/PlayerAnimator';
import type { PlayerController } from '../../game/entities/Player/PlayerController';
import type { Tool } from '../../game/entities/Player/HandTools';
import type { Spot } from '../../game/navigation/Spot';
import type { Exchange } from '../../game/pastimes/Exchange';
import type { OnPastime, Pastime } from '../../game/pastimes/Pastime';
import { Breakout } from '../../game/pastimes/stock/Breakout';
import { Flocking } from '../../game/pastimes/stock/Flocking';
import { Runaway } from '../../game/pastimes/stock/Runaway';
import type { StockPlace } from '../../game/pastimes/stock/StockPlace';
import { StockShop } from '../../game/pastimes/stock/StockShop';
import { YardCare } from '../../game/pastimes/stock/YardCare';
import { YardNotice } from '../../game/pastimes/stock/yardBoard';
import {
  lies,
  type Yard,
  type YardBoard,
  type YardMoment,
} from '../../game/pastimes/stock/yardDeeds';
import type { CollisionWorld, Point3 } from '../../game/physics/CollisionWorld';
import type { Hush } from '../../game/systems/Hush';
import type { ProgressSystem } from '../../game/systems/ProgressSystem';
import type { Residence } from '../../game/systems/Residence';
import type { Company } from '../../net/Company';
import { createRandom } from '../../utils/createRandom';
import type { StockActing } from '../../game/entities/Player/StockGestures';
import { floorOf } from '../floorOf';
import type { Hear } from '../heist/HeistSounds';
import { FriendYards, type StockFriend } from './FriendYards';
import { HelpingHands } from './HelpingHands';
import { StockTalk } from './StockTalk';
import type { Dealers } from '../Dealers';
import type { Counter } from '../TradeView';
import { StallShow } from './StallShow';
import { StockShow } from './StockShow';

/** Fixes what the animals do at random. */
const STOCK_SEED = 211;

/** What of a room it takes to look after each other's animals. */
export type StockRoom = Pick<Company, 'care' | 'nextCare'>;

export type { StockFriend };

export interface StockSources {
  readonly place: StockPlace | null;
  readonly residence: Residence;
  readonly world: CollisionWorld;
  readonly progress: ProgressSystem;
  readonly exchange: Exchange;
  readonly hush: Hush;
  readonly hour: () => VillageHour | null;
  readonly player: PlayerController;
  readonly animator: PlayerAnimator;
  readonly room: StockRoom | null;
  /** Everybody else in the room, also those in a menu: their animals are there all the same. */
  readonly friends: () => readonly StockFriend[];
  readonly hear: Hear;
  readonly call: OnCall;
  readonly say: (word: Word, seconds: number) => void;
  /** Whether the player is in the middle of something else; and whether a dog is after them. */
  readonly busy: () => boolean;
  readonly hunted: () => boolean;
  /** They get wet, or muddy, from a pig. */
  readonly soil: (level: SoakLevel) => void;
  readonly emit: OnPastime;
  /** The basket of the bicycle that the player rides, as it is drawn; null on foot. */
  readonly basket: () => Object3D | null;
  /** Whoever sells at a spot, null while nobody does; and their hands as they are drawn. */
  readonly dealers: Pick<Dealers, 'at' | 'handsOf'>;
  /** Whether the player goes as somebody else, and nothing of theirs is to be seen. */
  readonly disguised: () => boolean;
}

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };

/**
 * Nuôi gà, vịt, heo in a scene: o Lành's cages at the market, everybody who lives behind the
 * player's house and those of their friends, and what one does with them.
 */
export class StockStage {
  readonly pastimes: readonly Pastime[];
  /** For whoever tells the others of a pig that is out; the same object, written anew. */
  readonly toldPig: ToldPig = { pig: 0, x: 0, y: 0, z: 0, facing: 0, doing: 0 };
  readonly shop: StockShop | null;
  readonly care: YardCare;
  readonly flocking: Flocking;
  readonly runaway: Runaway;
  readonly #sources: StockSources;
  readonly #object = new Group();
  readonly #random = createRandom(STOCK_SEED);
  readonly #view = new LivestockView();
  readonly #show: StockShow;
  /** Behind the player's own house, and behind those of friends. */
  #barn: Barnyard;
  #own: Yard;
  readonly #yards: FriendYards;
  readonly #breakout: Breakout;
  readonly #hands: HelpingHands;
  readonly #talk: StockTalk;
  readonly #notice: YardNotice;
  readonly #hour: Mutable<BarnHour> = { home: false, asleep: false };
  /** The player first, and then every friend: whom the animals look out for. */
  readonly #visitors: Mutable<Visitor>[] = [];

  constructor(sources: StockSources) {
    this.#sources = sources;
    const { place, progress, exchange, hush, soil, emit } = sources;
    const { livestock, purse } = progress;
    this.#barn = this.#raise(sources.residence.index);
    this.#own = { barn: this.#barn, host: null };
    const barn = (): Barnyard => this.#barn;
    const yardAt = (at: Point3): Yard | null => this.yardAt(at);
    const hour = (): BarnHour => this.#hour;
    const sees = (x: number, z: number): boolean => hush.sees(x, z);
    const tell = (seat: number, deed: CareDeed): void => {
      sources.room?.care(seat, CARE_DEEDS.indexOf(deed));
    };
    const shop = place
      ? new StockShop({ place, livestock, purse, exchange, pig: () => barn().pig, sees, emit })
      : null;
    this.shop = shop;
    this.#breakout = new Breakout({
      ...{ livestock, barn, sees, random: this.#random },
      quiet: () => this.#isQuiet,
      late: () => this.#hour.home,
      onOut: () => {
        emit('breakOut', this.runaway.id);
      },
      onIn: (by) => {
        this.runaway.over(by ? 'friend' : 'itself');
        const friend = by && sources.friends().find(({ seat }) => seat === by.seat);
        if (friend) this.#talk.helped(friend.name, 'catch-pig');
      },
    });
    this.runaway = new Runaway({
      ...{ breakout: this.#breakout, yardAt, tell, soil, emit },
      lures: () => this.care.full,
    });
    this.care = new YardCare({
      ...{ livestock, yardAt, hour, sees, shop, soil, tell, emit },
      lures: () => this.runaway.lured,
      wrestles: () => this.runaway.active,
      say: sources.say,
    });
    this.flocking = new Flocking({ yardAt, hour, emit });
    this.pastimes = [shop, this.runaway, this.care, this.flocking].filter(
      (pastime) => pastime !== null,
    );
    this.#yards = new FriendYards({
      raise: (house) => this.#raise(house),
      isMine: (seat, deed) => this.care.hasHelped(seat, deed),
    });
    this.#talk = new StockTalk({
      ...{ stall: place?.stall ?? null, say: sources.say, day: () => progress.clock.day },
      calls: () => shop?.open === true && !sources.busy() && !sources.hunted(),
    });
    this.#hands = new HelpingHands({
      ...{ livestock, barn, breakout: this.#breakout },
      onHelp: ({ name }, deed) => {
        this.#talk.helped(name, deed);
      },
    });
    this.#notice = new YardNotice(livestock);
    this.#show = new StockShow({
      ...{
        player: sources.player,
        animator: sources.animator,
        random: createRandom(STOCK_SEED + 1),
      },
      ...{ floorAt: floorOf(sources.world), basket: sources.basket, friends: sources.friends },
      hear: sources.hear,
      moment: () => this.moment,
      load: () => (this.flocking.active ? 'pole' : this.care.load),
      full: () => this.care.full,
      cage: () => this.cage,
      away: () => sources.disguised() || (exchange.open && exchange.involves('cage')),
      own: () => this.#barn,
      barns: () => this.#barns(),
      barnAt: (at) => yardAt({ ...at, y: 0 })?.barn ?? null,
      stall: this.#stallShow(),
    });
    this.#object.name = 'stock-stage';
    this.#object.add(this.#view.object, this.#show.object);
  }

  get object(): Object3D {
    return this.#object;
  }

  /** What the player has in their hand for it. */
  get tool(): Tool | null {
    return this.#show.tool;
  }

  /** What they do with their whole body for it, for their own animation. */
  get acting(): Readonly<StockActing> {
    return this.#show.acting;
  }

  /** Where they stand for something that the camera looks at from beside them; else null. */
  get watched(): Counter | null {
    return this.#show.watched;
  }

  /** The bamboo cage in their other hand, with whoever sits in it; null without one. */
  get cage(): Cage | null {
    return this.#sources.progress.livestock.cage;
  }

  /** What they are in the middle of, for whoever draws it. */
  get moment(): YardMoment | null {
    return this.runaway.moment ?? this.care.moment;
  }

  /** How fast the player walks, and runs, for what they have in their hands; null at their own pace. */
  get stroll(): number | null {
    return this.#pace?.walk ?? null;
  }

  get haste(): number | null {
    return this.#pace?.run ?? null;
  }

  /** What the HUD tells of the yard in which the player stands; null anywhere else. */
  get board(): YardBoard | null {
    return this.#notice.of(this.yardAt(this.#sources.player.position), this.#breakout.out);
  }

  /** The yard in which somebody at a spot stands: the player's own, or that of a friend. */
  yardAt(at: Pick<Point3, 'x' | 'z'>): Yard | null {
    return lies(at, this.#barn.place.bounds) ? this.#own : this.#yards.at(at);
  }

  /**
   * Where one goes to learn it: to o Lành first; home with the cage; and then to whatever it takes
   * to feed whoever has come out of it.
   */
  spotsFor(lesson: LessonId): readonly Spot[] | null {
    if (lesson !== 'raise-animals') return null;
    const { place, progress, residence } = this.#sources;
    const { livestock } = progress;
    const { door, gate, strew, pond, bran, sty } = residence.places.backyard;
    if (livestock.cage) return [door, gate];
    if (STOCK_IDS.every((id) => livestock.count(id) === 0)) return place ? [place.stall] : [];
    const feeding: Spot[] = [];
    if (livestock.isHungry('chicken')) feeding.push(strew);
    if (livestock.isHungry('duck')) feeding.push(pond.stand);
    if (livestock.isHungry('pig')) feeding.push(this.care.full ? sty.stand : bran);
    return feeding;
  }

  /** The player lives somewhere else now, and their animals have come along. */
  moved(): void {
    for (const pastime of this.pastimes) pastime.reset();
    this.#breakout.reset();
    this.#barn = this.#raise(this.#sources.residence.index);
    this.#own = { barn: this.#barn, host: null };
  }

  /** One simulation step, after that of the pastimes. */
  step(dt: number): void {
    const { progress, player, hush, residence, room, friends } = this.#sources;
    const now = this.#sources.hour();
    const others = friends();
    const hour = this.#hour;
    hour.asleep = hush.asleep;
    hour.home = hush.asleep || hush.squall || (now !== null && isWithin(BIRDS_HOME, now));
    this.#gather(others);
    for (let done = room?.nextCare(); done; done = room?.nextCare()) {
      const { seat: from, deed } = done;
      this.#hands.hear(
        deed,
        others.find(({ seat }) => seat === from),
      );
    }
    this.#breakout.step(dt, player.position, others);
    this.#barn.show(progress.livestock.look);
    this.#barn.step(dt, this.#visitors, hour);
    this.#barn.pig.step(dt, this.#visitors);
    this.#barn.pig.tell(this.toldPig);
    const { index: home, homesteads } = residence;
    this.#yards.step(dt, others, this.#visitors, hour, { home, houses: homesteads.length });
    this.#talk.step(player.position);
    this.#show.step(dt);
  }

  /** Poses everything between the last two steps. */
  update(alpha: number, time: number, camera: Camera): void {
    this.#view.update(this.#barns(), alpha, time, camera);
    this.#show.update(alpha, time, camera);
  }

  setOutlineDistance(distance: number): void {
    this.#view.setOutlineDistance(distance);
  }

  describe(info: Record<string, number | string | boolean>): void {
    const { livestock } = this.#sources.progress;
    info['stock.code'] = livestock.code;
    info['stock.cage'] = livestock.cage
      ? `${livestock.cage.id}:${String(livestock.cage.count)}`
      : '';
    info['stock.pig'] = this.#barn.pig.slot === null ? '' : this.#barn.pig.doing;
    info['stock.out'] = this.#breakout.out;
    const { x, z } = this.#barn.pig.body;
    [info['stock.pigX'], info['stock.pigZ']] = [x, z];
    info['stock.friends'] = [...this.#yards.all]
      .map(({ host, code }) => [host?.seat, code].join(':'))
      .join(',');
  }

  dispose(): void {
    this.#view.dispose();
    this.#show.dispose();
  }

  get #pace(): { readonly walk: number; readonly run: number } | null {
    const driving = this.flocking.active ? CONFIG.pace.pole : null;
    return this.runaway.pace ?? this.care.pace ?? driving;
  }

  /**
   * Whether it is a good moment for a pig to get out: a dry day, neither too early nor too late,
   * and its owner at home, with no dog after them and nothing else in their hands.
   */
  get #isQuiet(): boolean {
    const { hour, hush, player, residence, busy, hunted } = this.#sources;
    const now = hour();
    const { from, until } = CONFIG.restless;
    if (!now || now.time < from || now.time > until) return false;
    if (hush.asleep || hush.squall || hush.wet || busy() || hunted()) return false;
    const { position } = player;
    return lies(position, this.#barn.place.bounds) || residence.homestead.house.holds(position);
  }

  #gather(friends: readonly StockFriend[]): void {
    const { player } = this.#sources;
    const { position, facing, horizontalSpeed } = player;
    this.#visitors.length = friends.length + 1;
    this.#write(0, position, facing, horizontalSpeed);
    for (const [index, { feet, yaw, pace }] of friends.entries())
      this.#write(index + 1, feet, yaw, pace);
  }

  #write(index: number, { x, z }: Spot, facing: number, speed: number): void {
    const visitor = (this.#visitors[index] ??= { x, z, facing, speed, riding: false });
    [visitor.x, visitor.z, visitor.facing, visitor.speed] = [x, z, facing, speed];
  }

  /** O Lành among her cages; null where nobody sells young ones. */
  #stallShow(): StallShow | null {
    const { shop } = this;
    const { place, exchange, dealers } = this.#sources;
    if (!shop || !place?.seller) return null;
    return new StallShow({
      ...{ seller: place.seller, stall: place.stall, exchange, shop, cage: () => this.cage },
      dealerAt: dealers.at,
      handsOf: (dealer, alpha, time) => dealers.handsOf(dealer, alpha, time),
    });
  }

  *#barns(): Generator<Barnyard> {
    yield this.#barn;
    for (const { barn } of this.#yards.all) yield barn;
  }

  #raise(house: number): Barnyard {
    const { residence, world, call } = this.#sources;
    const homestead = residence.homesteads[house] ?? residence.homestead;
    return new Barnyard({ place: homestead.places.backyard, world, random: this.#random, call });
  }
}
