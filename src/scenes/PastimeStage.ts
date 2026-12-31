import { Group, Vector3, type Camera, type Object3D } from 'three';
import { EMOTE_STILL } from '../data/emotes';
import { FEAST_OVER, isWithin, LANDING_CLOSED, type VillageHour } from '../data/evening';
import { FARM_CONFIG } from '../data/farm';
import { HERD_CONFIG } from '../data/herd';
import { PETTING_CONFIG } from '../data/petting';
import { GIFTS, type Gift } from '../data/feast';
import type { LessonId } from '../data/missions';
import type { Crafted, LanternKind } from '../data/fair';
import type { PastimeId } from '../data/pastimes';
import type { Landing } from '../data/river';
import type { TableSight } from '../game/camera/TableSight';
import { DustPuffs } from '../game/entities/Effects/DustPuffs';
import { FishView } from '../game/entities/Fauna/FishView';
import { ExchangeView } from '../game/entities/Pastimes/ExchangeView';
import { DrumView } from '../game/entities/Pastimes/DrumView';
import { FeastView } from '../game/entities/Pastimes/FeastView';
import { FerryCrewView } from '../game/entities/Pastimes/FerryCrewView';
import { FerryView, type FerrymanPose } from '../game/entities/Pastimes/FerryView';
import { FishingView } from '../game/entities/Pastimes/FishingView';
import { HandPaddle } from '../game/entities/Pastimes/HandPaddle';
import { GiftView, hasHandFor } from '../game/entities/Pastimes/GiftView';
import { KiteView } from '../game/entities/Pastimes/KiteView';
import { SkyKites } from '../game/entities/Pastimes/SkyKites';
import { SeedlingsView } from '../game/entities/Pastimes/SeedlingsView';
import { SpeakerView } from '../game/entities/Pastimes/SpeakerView';
import { WorshipView } from '../game/entities/Pastimes/WorshipView';
import type { Arms } from '../game/entities/Figure/dealPoses';
import { PADDLE_DIP } from '../game/entities/Player/paddlePose';
import type { PlayerAnimator, Posture } from '../game/entities/Player/PlayerAnimator';
import type { PlayerController } from '../game/entities/Player/PlayerController';
import type { Folk } from '../game/entities/Folk/Folk';
import type { PuppyOwner } from '../game/entities/Puppy/PuppyWalker';
import type { PlayerActions } from '../game/input/PlayerActions';
import type { Spot } from '../game/navigation/Spot';
import { BoatLift } from '../game/pastimes/BoatLift';
import { BuffaloRide } from '../game/pastimes/BuffaloRide';
import { Feast, type FeastGuest } from '../game/pastimes/Feast';
import { Exchange } from '../game/pastimes/Exchange';
import { Ferry, type FerryRelief, type FerrySide } from '../game/pastimes/Ferry';
import { Fishing } from '../game/pastimes/Fishing';
import type { Bystander } from '../game/pastimes/football/Ball';
import { GiftGiving } from '../game/pastimes/GiftGiving';
import { GiftShop } from '../game/pastimes/GiftShop';
import { KiteFlying } from '../game/pastimes/KiteFlying';
import type { CrewRoads } from '../game/pastimes/FerryCrew';
import type { Pastime, PastimeEvent, Steering } from '../game/pastimes/Pastime';
import type { Saddle } from '../game/pastimes/bikes/BikeRace';
import type { Pack } from '../game/pastimes/heist/SandalHeist';
import { RicePlanting } from '../game/pastimes/RicePlanting';
import { SchoolDrum } from '../game/pastimes/SchoolDrum';
import type { School } from '../game/school/School';
import { AT_ONCE } from '../utils/Works';
import { SchoolStage } from './SchoolStage';
import { Worship } from '../game/pastimes/Worship';
import type { FairNight } from '../game/systems/FairNight';
import type { FaunaSystem } from '../game/systems/FaunaSystem';
import { FishSystem } from '../game/systems/FishSystem';
import type { Hush } from '../game/systems/Hush';
import type { Passerby } from '../game/systems/Passerby';
import { PastimeSystem } from '../game/systems/PastimeSystem';
import type { Residence } from '../game/systems/Residence';
import type { ProgressSystem } from '../game/systems/ProgressSystem';
import type { RideSystem } from '../game/systems/RideSystem';
import type { Area } from '../game/world/Area';
import { createRandom } from '../utils/createRandom';
import { BoardStage } from './BoardStage';
import type { Dealers } from './Dealers';
import { floorOf } from './floorOf';
import { GamesStage, type GamesFellow, type GamesRoom } from './GamesStage';
import { HomeStage, type Family } from './HomeStage';
import { LifeStage, type LifeHooks } from './life/LifeStage';
import { PuppyStage, type ToldPuppy } from './PuppyStage';
import { RiverStage } from './RiverStage';
import { LanternStage } from './fair/LanternStage';
import { StockStage, type StockFriend, type StockRoom } from './stock/StockStage';
import type { Hear } from './heist/HeistSounds';
import type { OnCall } from '../game/entities/Fauna/AnimalBody';
import type { Craft } from '../game/entities/Fair/CraftView';
import type { MakersStage } from './fair/MakersStage';
import { TetGames } from './TetGames';
import type { TetStage } from './TetStage';
import type { Pet } from './photo/Sitters';
import type { Counter } from './TradeView';
import { plotOf, WorkStage } from './WorkStage';

/** Fixes what bites, and how drops of water fly. */
const PASTIME_SEED = 31;
/** The feet of somebody who gets off the ferry, and how high above the river boards may lie. */
const FOOT = 0.1;
const HEAD_ROOM = 1.6;
/** So long whoever has been found is beside themselves, in seconds. */
const CAUGHT = 0.9;
/** Bờm among those who play football, and among those who race on bicycles. */
const BOM = 1;
const BOM_RIDES = 3;
/** The colour of splashes: river water with the light in it. */
const SPLASH = '#DDF0EC';

/** Somebody at a counter stands on whatever is no higher than this above the land. */
const STEP_UP = 0.9;

/** What teaches nothing: a lift, buying, what one does at home, selling what grows there, a puppy. */
type Idle =
  | 'lift'
  | 'shop'
  | 'sleep'
  | 'wardrobe'
  | 'furnish'
  | 'garden'
  | 'produce'
  | 'litter'
  | 'puppy'
  /** And a game that is played for the fun of it; saying sorry; and one's own field. */
  | 'mandarin'
  | 'sorry'
  | 'farm'
  /** Dinner, a herd that is teased, somebody else's broom, and whatever comes along by chance. */
  | 'meal'
  | 'herd'
  | 'sweep'
  | 'hat'
  | 'oranges'
  | 'tofu'
  | 'cat'
  | 'hens'
  /** And a hand for somebody in a ditch; and the parents of a friend, who are only greeted. */
  | 'rescue'
  | 'visit'
  /** Buying young animals, driving a flock home, and running after a pig. */
  | 'stock-shop'
  | 'flock'
  | 'runaway';
/** What has been learned once a pastime has been done. */
export const PASTIME_LESSONS = {
  ferry: 'cross-river',
  fishing: 'catch-fish',
  kite: 'fly-kite',
  drum: 'beat-drum',
  planting: 'plant-rice',
  buffalo: 'ride-buffalo',
  football: 'play-football',
  trade: 'sell-fish',
  delivery: 'deliver-parcel',
  tea: 'pick-tea',
  'swim-ring': 'float',
  gift: 'bring-offering',
  feast: 'join-feast',
  worship: 'visit-pagoda',
  hide: 'hide-and-seek',
  raid: 'raid-garden',
  tug: 'tug-of-war',
  race: 'boat-race',
  bikes: 'race-bikes',
  choi: 'play-choi',
  heist: 'sandal-heist',
  lantern: 'carry-lantern',
  yard: 'raise-animals',
  wish: 'wish-new-year',
  cake: 'wrap-cake',
  lion: 'treat-lion',
} as const satisfies Record<Exclude<PastimeId, Idle>, LessonId>;

/** What needs somebody at the other end, who goes home in the evening. */
const DEALS: readonly LessonId[] = [
  ...(['sell-fish', 'pick-tea', 'deliver-parcel'] as const),
  ...(['plant-rice', 'bring-offering', 'float', 'raise-animals'] as const),
];

const landingOf = (side: FerrySide): Landing =>
  side === 'village' ? 'ferry-village' : 'ferry-islet';

export interface PastimeSources {
  readonly area: Area;
  readonly player: PlayerController;
  readonly animator: PlayerAnimator;
  readonly ride: RideSystem;
  readonly fauna: FaunaSystem;
  /** Where the dogs are: a ball leaves them alone, as it does every other animal. */
  readonly dogs: readonly Bystander[];
  readonly progress: ProgressSystem;
  /** Knows when everybody goes to bed. */
  readonly hush: Hush;
  /** What time it is; null where the day stands still. */
  readonly hour: () => VillageHour | null;
  /** The ways by which those who cross with the ferry go home; null where none are known. */
  readonly homeward: CrewRoads | null;
  /** Who buys and sells in the village. */
  readonly dealers: Dealers;
  /** Whether a friend could make out what happens at a spot. */
  readonly isFriendNear: (x: number, z: number) => boolean;
  /** Whether somebody of the village is talking to the player. */
  readonly talking: () => boolean;
  /** Who else lives through the same day, for whoever goes to bed. */
  readonly household: Family;
  /** Where the player lives; null where nobody does. */
  readonly residence: Residence | null;
  /** Everybody in the streets, the room, and whoever else is seen in it: for the games. */
  readonly folk: readonly Folk[];
  readonly room: (GamesRoom & StockRoom) | null;
  readonly fellows: () => readonly GamesFellow[];
  /** Friends who live here too, with their animals; nobody among strangers. */
  readonly keepers: () => readonly StockFriend[];
  /** An animal behind one of the houses is heard. */
  readonly onCall: OnCall;
  /** What goes on for Tết; null where nothing does. */
  readonly tet: () => TetStage | null;
  /** Whether there is a fair, and how far it has got; and who makes lanterns there. */
  readonly night: FairNight;
  readonly makers: () => MakersStage | null;
  /** The lanterns that friends make on the mat. */
  readonly crafts: () => readonly Craft[];
  /** The basket of the player's bicycle, as it is drawn; null without one. */
  readonly basket: () => Object3D | null;
  /** Told what happens, for whoever makes it heard, and where, if not where the player is. */
  readonly onEvent: (event: PastimeEvent, id: PastimeId, spot: Spot | null) => void;
  /** A fish has jumped, or fallen back into the water, here. */
  readonly onFish: (spot: Spot, fell: boolean) => void;
  /** Somebody rows past, close by. */
  readonly onOar: (spot: Spot) => void;
  /** Somebody who hides toots, over there. */
  readonly onToot: (spot: Spot) => void;
  /** Bà Tám has seen somebody in her garden, from over there. */
  readonly onAlarm: (spot: Spot) => void;
  /** Something of a game is heard, over there. */
  readonly hear: Hear;
  /** The dogs of ông Cửu, as far as they mind whoever is after the sandals. */
  readonly pack: Pack | null;
  /** The player's bicycle, for a race on it. */
  readonly saddle: Saddle;
  /** A bell in the race, over there; and somebody races past those who stand by the road. */
  readonly onBell: (spot: Spot) => void;
  readonly onRacedBy: (spot: Spot) => void;
  /** What everyday life in the village has to know, and does to the player. */
  readonly life: LifeHooks;
}

/**
 * The pastimes in a scene: the system that runs them, and everything that shows them, from the
 * ferry to the float on the water. The scene gives it the player to carry, and asks it who does.
 */
export class PastimeStage {
  readonly object = new Group();
  readonly system: PastimeSystem;
  readonly #sources: PastimeSources;
  readonly #ferry: Ferry | null;
  readonly #ferryView: FerryView | null;
  // Some of what is only looked at is made after all this, but before anybody looks: see `works`.
  #ferryCrew: FerryCrewView | null = null;
  readonly #fishing: Fishing;
  #fishingView!: FishingView;
  readonly #kite: KiteFlying;
  readonly #kiteView: KiteView;
  readonly #skyKites: SkyKites;
  readonly #seedlings: SeedlingsView | null;
  readonly #drumView: DrumView | null;
  readonly #school: SchoolStage | null;
  readonly #feastView: FeastView;
  readonly #exchange: Exchange;
  readonly #exchangeView: ExchangeView;
  readonly #shop: GiftShop;
  readonly #gift: GiftGiving;
  readonly #giftView: GiftView;
  readonly #speaker: SpeakerView | null;
  readonly #worship: Worship;
  #worshipView!: WorshipView;
  /** The paddle of whoever sits in a boat of the river. */
  readonly #paddle = new HandPaddle();
  readonly #blade = new Vector3();
  readonly #feet = new Vector3();
  /** Whether the blade is still to go into the water in this stroke. */
  #dips = false;
  readonly #splash: DustPuffs;
  readonly #fish: FishSystem;
  readonly #fishView: FishView;
  readonly #river: RiverStage | null;
  readonly #lift: BoatLift | null;
  readonly #work: WorkStage;
  readonly #home: HomeStage | null;
  readonly #puppy: PuppyStage | null;
  readonly #board: BoardStage | null;
  /** Trốn tìm, hái trộm rau, kéo co, đá banh, đua ghe and đua xe đạp: what is played together. */
  readonly games: GamesStage;
  /** Chúc Tết, gói bánh chưng and lì xì for the lion; null where Tết is not celebrated. */
  readonly #tet: TetGames | null;
  /** The lantern that the player makes at the fair. */
  readonly #lantern: LanternStage | null;
  /** The animals behind the houses; null where nobody lives. */
  readonly stock: StockStage | null;
  /** Being told off, dinner, fields of one's own, and whatever comes along by chance. */
  readonly life: LifeStage;
  readonly #steering = { moveX: 0, moveY: 0, cameraYaw: 0 };

  constructor(sources: PastimeSources) {
    this.#sources = sources;
    const { area, ride, fauna, dogs, progress, residence } = sources;
    const { ferry, boat, fishing, kites, drum, planting, feast, worship } = area.pastimes;
    const { gifts, speaker } = area.pastimes;
    const { purse } = progress;
    const random = createRandom(PASTIME_SEED);
    this.#splash = new DustPuffs(random, SPLASH);
    this.#fishing = new Fishing(fishing, random, purse, this.#onEvent);
    this.#kite = new KiteFlying(kites, this.#onEvent);
    const exchange = new Exchange({
      dealerAt: sources.dealers.at,
      isOut: sources.dealers.isOut,
      floorAt: (x, z) =>
        area.world.groundHeight(x, z, FOOT, area.world.terrainHeight(x, z) + STEP_UP),
      saddle: ride.atHand,
    });
    this.#exchange = exchange;
    this.#gift = new GiftGiving(gifts, purse, this.#onEvent);
    const isGiven = (gift: Gift): boolean => this.#gift.has(gift);
    this.#shop = new GiftShop(gifts.stalls, purse, isGiven, exchange, this.#onEvent);
    const greeting = (): FeastGuest => {
      if (this.#gift.given || progress.hasLesson(PASTIME_LESSONS.gift)) return 'welcome';
      return this.#gift.carried ? 'laden' : 'empty-handed';
    };
    // In the evening the hosts go home, and nothing comes to the tables.
    const meal = new Feast(feast, this.#onEvent, greeting, () => this.#isFeastOver);
    this.#worship = new Worship(worship, this.#onEvent);
    const all: Pastime[] = [this.#fishing, this.#kite, meal, this.#worship];
    this.#ferry = ferry
      ? new Ferry(ferry, ride.atHand, {
          isTight: () => progress.hasLesson(PASTIME_LESSONS.ferry),
          isBusy: sources.talking,
          relief: this.#relief,
          floorAt: (x, z) => area.world.groundHeight(x, z, FOOT, HEAD_ROOM),
          emit: this.#onEvent,
        })
      : null;
    const beaten = drum
      ? new SchoolDrum(drum, this.#onEvent, () => this.#school?.school.drummed() ?? null)
      : null;
    this.#school = area.school
      ? new SchoolStage({
          ...{ plan: area.school, world: area.world, hush: sources.hush, hour: sources.hour },
          ...{ ways: sources.homeward, works: area.works ?? AT_ONCE },
          holiday: () => progress.festive,
          player: () => sources.player.position,
          onStroke: (spot) => {
            beaten?.sound();
            sources.onEvent('beat', 'drum', spot);
          },
          onCheer: (spot) => {
            sources.onEvent('cheer', 'drum', spot);
          },
        })
      : null;
    const paddy = planting ? new RicePlanting(planting, purse, exchange, this.#onEvent) : null;
    const crew = this.#ferry?.crew;
    if (crew) {
      crew.isSeen = (x, z) => sources.hush.sees(x, z);
      crew.isMissed = (x, z) => sources.hush.misses(x, z);
      crew.homeward = sources.homeward;
    }
    if (crew) for (const { solid } of crew.people) area.world.addMover(solid, crew.range);
    for (const pastime of [this.#ferry, beaten, paddy]) if (pastime) all.push(pastime);
    this.#river = area.river
      ? new RiverStage({
          ...{ river: area.river, ferry: this.#ferry, works: area.works ?? AT_ONCE },
          onStroke: sources.onOar,
        })
      : null;
    // A friend at the landing would see it too, and nobody but this window decides about boats.
    if (this.#river)
      this.#river.traffic.night.isSeen = (x, z) =>
        sources.hush.sees(x, z) || sources.isFriendNear(x, z);
    this.#lift =
      this.#river && area.river
        ? new BoatLift(this.#river.traffic, area.river.berths, ride.atHand, this.#onEvent)
        : null;
    if (this.#lift) all.push(this.#lift);
    this.#work = new WorkStage({
      ...{ area, purse, produce: progress.stock, paddy, exchange, emit: this.#onEvent },
      isAfloat: () => sources.player.swimming,
    });
    // Whoever has a gift along is told of the boats and of their work first, and then where it goes.
    all.push(new BuffaloRide(fauna.buffaloes, area.world, this.#onEvent), ...this.#work.pastimes);
    all.push(this.#shop, this.#gift);
    this.#home = residence
      ? new HomeStage({
          ...{ residence, world: area.world, progress, household: sources.household },
          ...{ hush: sources.hush, hour: sources.hour, player: sources.player },
          say: (word, seconds) => {
            this.life.say(word, seconds);
          },
          emit: this.#onEvent,
        })
      : null;
    if (this.#home) all.push(...this.#home.pastimes);
    this.#puppy = residence
      ? new PuppyStage({
          places: residence.places.puppy,
          world: area.world,
          puppy: progress.puppy,
          owner: this.#owner,
          sees: (x, z) => sources.hush.sees(x, z),
          basket: sources.basket,
          friends: () => sources.household.others,
          emit: this.#onEvent,
        })
      : null;
    if (this.#puppy) all.push(...this.#puppy.pastimes);
    this.#board = area.pastimes.board
      ? new BoardStage({
          place: area.pastimes.board,
          ...{ hush: sources.hush, hour: sources.hour, ways: sources.homeward },
          floorAt: floorOf(area.world),
          player: sources.player,
          fellows: () => sources.household.others,
          seat: () => sources.household.seat,
          outfit: () => progress.outfit,
          emit: this.#onEvent,
        })
      : null;
    if (this.#board) all.push(this.#board.pastime);
    this.games = new GamesStage({
      ...{ area, folk: sources.folk, hush: sources.hush, hour: sources.hour },
      ways: sources.homeward,
      ...{ player: sources.player, animator: sources.animator, room: sources.room },
      ...{ fellows: sources.fellows, onToot: sources.onToot, onAlarm: sources.onAlarm },
      ...{ pack: sources.pack, hear: sources.hear },
      say: (word, seconds) => {
        this.life.say(word, seconds);
      },
      animals: [...dogs, ...fauna.bystanders.map(({ body }) => body)],
      ...{ saddle: sources.saddle, times: progress.laps, talking: sources.talking },
      ...{ onBell: sources.onBell, onRacedBy: sources.onRacedBy, night: sources.night },
      wet: () => this.life.weather.rain,
      dusk: () => progress.clock.dusk,
      name: () => sources.household.name,
      seat: () => sources.household.seat,
      outfit: () => progress.outfit,
      emit: this.#onEvent,
    });
    all.push(...this.games.pastimes);
    this.#tet = area.tet
      ? new TetGames({
          ...{ places: area.tet.places, world: area.world, folk: sources.folk, purse, exchange },
          ...{ day: () => progress.clock.day, tet: sources.tet, emit: this.#onEvent },
          fellows: sources.fellows,
        })
      : null;
    if (this.#tet) all.push(...this.#tet.pastimes);
    const { fair } = area.pastimes;
    this.#lantern = fair
      ? new LanternStage({
          ...{ place: fair, world: area.world, night: sources.night },
          ...{ makers: sources.makers, crafts: sources.crafts },
          ...{ fellows: sources.fellows, emit: this.#onEvent },
        })
      : null;
    if (this.#lantern) all.push(...this.#lantern.pastimes);
    this.stock = residence
      ? new StockStage({
          ...{ place: area.pastimes.livestock, residence, world: area.world, progress, exchange },
          ...{ hush: sources.hush, hour: sources.hour, room: sources.room },
          ...{ player: sources.player, animator: sources.animator, friends: sources.keepers },
          ...{ hear: sources.hear, call: sources.onCall, emit: this.#onEvent },
          ...{ busy: () => this.system.active, hunted: sources.life.hunted },
          soil: (level) => {
            sources.life.ditch?.soil(level);
          },
          basket: () => (sources.ride.riding ? sources.basket() : null),
          disguised: () => this.disguised,
          dealers: sources.dealers,
          say: (word, seconds) => {
            this.life.say(word, seconds);
          },
        })
      : null;
    if (this.stock) all.push(...this.stock.pastimes);
    this.life = new LifeStage({
      ...{ area, player: sources.player, animator: sources.animator, fauna, progress, exchange },
      meal: residence?.meal ?? null,
      ...{ hush: sources.hush, night: sources.night, dealers: sources.dealers },
      roads: sources.homeward?.roads ?? null,
      ...{ folk: sources.folk, household: sources.household, talking: sources.talking },
      busy: () => this.system.active,
      asleep: () => this.#home?.asleep ?? false,
      // Nobody is told off for the work they have been sent to do, nor in the middle of a game.
      excused: (crop) =>
        this.games.board !== null ||
        (crop === 'tea' && this.#work.load === 'basket') ||
        (crop === 'rice' && paddy?.attended === true),
      hooks: sources.life,
      lent: () => this.games.choi?.tool ?? this.stock?.tool ?? null,
      emit: this.#onEvent,
    });
    all.push(...this.life.pastimes);
    this.system = new PastimeSystem(all);

    this.#ferryView = this.#ferry && boat ? new FerryView(this.#ferry, boat) : null;
    const works = area.works ?? AT_ONCE;
    if (crew)
      works.soon(() => {
        this.#ferryCrew = new FerryCrewView(crew.passengers, sources.hush);
        this.object.add(this.#ferryCrew.object);
      });
    works.soon(() => {
      this.#fishingView = new FishingView(this.#fishing);
      this.#worshipView = new WorshipView(this.#worship, worship);
      this.object.add(this.#fishingView.object, this.#worshipView.object);
    });
    this.#kiteView = new KiteView(this.#kite);
    this.#skyKites = new SkyKites(kites, sources.hush);
    this.#seedlings = paddy ? new SeedlingsView(paddy) : null;
    this.#drumView = beaten ? new DrumView(beaten) : null;
    this.#feastView = new FeastView(meal);
    this.#giftView = new GiftView(this.#gift);
    this.#exchangeView = new ExchangeView(exchange);
    this.#speaker = speaker ? new SpeakerView(speaker) : null;
    this.#fish = new FishSystem(area.waters, this.#onRipple);
    this.#fishView = new FishView(this.#fish);
    this.object.name = 'pastimes';
    for (const view of [
      this.#ferryView,
      this.#kiteView,
      this.#skyKites,
      this.#seedlings,
      this.#drumView,
      this.#school,
      this.#feastView,
      this.#giftView,
      this.#exchangeView,
      this.#speaker,
      this.#fishView,
      this.#river,
      this.#paddle,
      this.#work,
      this.#home,
      this.#puppy,
      this.#board,
      this.games,
      this.#tet,
      this.#lantern,
      this.stock,
      this.life,
      this.#splash,
    ]) {
      if (view) this.object.add(view.object);
    }
  }

  /** Everybody here with their feet on the ground, for a bicycle that rings. */
  get passersby(): readonly Passerby[] {
    const { world, pastimes } = this.#sources.area;
    const floorAt = floorOf(world);
    return [
      ...(this.#ferry?.crew.passersby ?? []),
      ...(this.#school?.passersby ?? []),
      ...(this.#board && pastimes.board ? [this.#board.pastime.keeper.passer(floorAt)] : []),
      ...this.games.passersby,
      ...this.life.passersby,
    ];
  }

  /** The ferry, for whoever shares it with friends; null where there is none. */
  get ferry(): Ferry | null {
    return this.#ferry;
  }

  /** The boats of the river, and the seat that the player has in one; null where there are none. */
  get river(): RiverStage | null {
    return this.#river;
  }

  get lift(): BoatLift | null {
    return this.#lift;
  }

  /**
   * The gift for the feast that the player has in their hand; null with none, and while it stands
   * beside them.
   */
  get gift(): Gift | null {
    if (this.disguised) return null;
    return hasHandFor(this.#posture) && !this.#exchange.open ? this.#gift.carried : null;
  }

  /** What the player's arms do while something goes from hand to hand; null while nothing does. */
  get arms(): Readonly<Arms> | null {
    return this.#exchange.open ? this.#exchange.mine : (this.#tet?.arms ?? null);
  }

  /** How fast the player walks, and runs, for what they do just now; null at their own pace. */
  get stroll(): number | null {
    return this.games.stroll ?? this.life.stroll ?? this.stock?.stroll ?? null;
  }

  get haste(): number | null {
    return this.games.haste ?? this.life.haste ?? this.stock?.haste ?? null;
  }

  /** Where the player stands at somebody's counter, for the camera; null at none. */
  get dealing(): Counter | null {
    return this.#exchange.place;
  }

  /** How the player sits or stands at what they are doing. */
  get #posture(): Posture | null {
    const { carries } = this.system;
    return carries === 'standing' ? null : carries;
  }

  /** The player gets on the ferry along with a friend. */
  joinFerry(): void {
    if (!this.#ferry || this.system.active) return;
    this.#ferry.joinIn(this.#sources.player);
    this.system.join(this.#ferry);
  }

  /** Whether the player goes along with something, and leaves their own feet out of it. */
  get carrying(): boolean {
    return this.system.carries !== null;
  }

  /** The way the boat goes while the player is in it, for the camera; null on land. */
  get course(): number | null {
    if (this.#lift?.active === true) return this.#lift.course;
    return this.#ferry?.active === true ? this.#ferry.course : null;
  }

  /** Where whoever is at a rite looks, for the camera: at the burner or an altar. */
  get devotion(): number | null {
    const { active, place } = this.#worship;
    if (this.#gift.active) return this.#gift.altar?.yaw ?? null;
    return active && place ? place.yaw : null;
  }

  /** The player is about to move out: whatever they do at home is over, and they are on their feet. */
  moveOut(): void {
    const { player } = this.#sources;
    this.#home?.clear(player);
    this.life.clear(player);
    for (const pastime of this.#home?.pastimes ?? []) pastime.leave();
  }

  /** And lives somewhere else now: so do their puppy, and whoever cooks for them. */
  moved(): void {
    this.#puppy?.moved();
    this.stock?.moved();
    this.life.moved();
  }

  /** The bed and the wardrobe of the player; null where they do not live. */
  get home(): HomeStage | null {
    return this.#home;
  }

  /** What the others are told of the player's puppy; null where there is none to be had. */
  get puppy(): Readonly<ToldPuppy> | null {
    return this.#puppy?.told ?? null;
  }

  /** The player's puppy, for whoever takes a picture; null where there are none. */
  get pet(): Pet | null {
    return this.#puppy?.pet ?? null;
  }

  /**
   * Where the player stands who looks at a puppy, plays with it, or looks after the animals behind
   * the house, for the camera; else null.
   */
  get watching(): Counter | null {
    return this.#puppy?.watched ?? this.stock?.watched ?? null;
  }

  /** The lantern from the fair that the player carries; null without one. */
  get lantern(): LanternKind | null {
    return this.#lantern?.held ?? null;
  }

  /** The one that has just been lit and is still looked at, on the mat; null without one. */
  get litLantern(): LanternKind | null {
    return this.#lantern?.lit ?? null;
  }

  /** The one that they make just now, and how far it is; null for none. */
  get crafted(): Crafted | null {
    return this.#lantern?.crafted ?? null;
  }

  /** Whether they walk along with the procession. */
  get marches(): boolean {
    return this.#lantern?.walking.beside ?? false;
  }

  /** What the player does at a table, for the camera: on a board, with a cake, or at dinner; else null. */
  get sight(): TableSight | null {
    return this.#board?.sight ?? this.#tet?.sight ?? this.#lantern?.sight ?? this.life.sight;
  }

  /** The game of ô ăn quan under the banyan; null where there is none. */
  get board(): BoardStage | null {
    return this.#board;
  }

  /** Whether the player goes as somebody else, and is not to be seen themselves. */
  get disguised(): boolean {
    return this.games.guise > 0;
  }

  /** The player as their puppy sees them. */
  get #owner(): PuppyOwner {
    const { player, ride, life } = this.#sources;
    const boat = (): boolean => this.course !== null;
    const asleep = (): boolean => this.#home?.asleep ?? false;
    return {
      position: player.position,
      get facing() {
        return player.facing;
      },
      get swimming() {
        return player.swimming;
      },
      get seat() {
        return boat() ? 'boat' : ride.riding ? 'basket' : null;
      },
      get asleep() {
        return asleep();
      },
      get tumbled() {
        return life.ditch?.falling === true;
      },
    };
  }

  /** The kite that the player flies, for the camera; null while there is none. */
  get flying(): Vector3 | null {
    return this.#kite.active ? this.#kite.position : null;
  }

  /** At an altar: how deep the player bows, or how high they raise what they bring. On a rope: how
   * hard they pull. */
  get gesture(): number {
    const gesture = this.games.gesture ?? this.#tet?.gesture ?? this.#lantern?.gesture ?? null;
    if (gesture !== null) return gesture;
    return this.#gift.active ? this.#gift.gesture : this.#worship.gesture;
  }

  /** The jobs, and what the player has on their back for them. */
  get work(): WorkStage {
    return this.#work;
  }

  /**
   * Where the player has set out to go, whatever the mission is: with a parcel, with their gift,
   * with a basket of tea, or to earn the money for a gift; null if nowhere.
   */
  get errand(): readonly Spot[] | null {
    const { errand, load } = this.#work;
    // Whoever is worn out has to eat first.
    if (this.life.errand) return this.#onThisSide(this.life.errand);
    if (errand && load !== 'basket') return this.#onThisSide(errand);
    if (this.#gift.carried) return this.spotsFor(PASTIME_LESSONS.gift);
    if (errand) return this.#onThisSide(errand);
    if (this.stock?.shop?.wished) return this.#onThisSide(this.#work.wages);
    return this.#shop.wished ? this.spotsFor(PASTIME_LESSONS.gift) : null;
  }

  /** Those on the player's side of the river; with none there, the landing to get across from. */
  #onThisSide(spots: readonly Spot[]): readonly Spot[] {
    const ferry = this.#ferry;
    const landings = this.#sources.area.pastimes.ferry;
    if (!ferry || !landings || spots.length === 0) return spots;
    const side = ferry.sideOf(this.#sources.player.position);
    const near = spots.filter((spot) => ferry.sideOf(spot) === side);
    return near.length > 0 ? near : [landings[side].board];
  }

  /** Where one goes to learn something that a pastime teaches; nowhere while whoever does sleeps. */
  spotsFor(lesson: LessonId): readonly Spot[] {
    const spots =
      this.games.spotsFor(lesson) ??
      this.#tet?.spotsFor(lesson) ??
      this.stock?.spotsFor(lesson) ??
      this.#spotsFor(lesson);
    const { asleep } = this.#sources.hush;
    if (lesson === 'join-feast' && this.#isFeastOver) return [];
    if (!asleep && !DEALS.includes(lesson)) return spots;
    return spots.filter((spot) => !this.#exchange.isDeserted(spot));
  }

  get #isFeastOver(): boolean {
    const { hush, hour } = this.#sources;
    const now = hour();
    return hush.asleep || (now?.wakeful === false && isWithin(FEAST_OVER, now));
  }

  #spotsFor(lesson: LessonId): readonly Spot[] {
    const { ferry, fishing, kites, drum, feast, worship, bathing } = this.#sources.area.pastimes;
    switch (lesson) {
      case 'cross-river':
        return ferry ? [ferry.village.board] : [];
      case 'catch-fish':
        return fishing;
      case 'fly-kite':
        return kites;
      case 'beat-drum':
        return drum ? [drum.stand] : [];
      case 'plant-rice':
        return plotOf(this.#sources.area.pastimes);
      case 'ride-buffalo':
        return this.#sources.fauna.buffaloes.map(({ body }) => body);
      case 'join-feast':
        // First over the river, for whoever is still on the other side of it.
        return this.#onThisSide(feast);
      case 'carry-lantern':
        return this.#lantern?.spots ?? [];
      case 'bring-offering': {
        const { stalls, altar } = this.#sources.area.pastimes.gifts;
        if (this.#gift.carried) return altar ? this.#onThisSide([altar]) : [];
        return this.#onThisSide(this.#shop.affordable ? stalls : this.#work.wages);
      }
      case 'sell-fish':
      case 'pick-tea':
      case 'deliver-parcel':
        return this.#onThisSide(this.#work.spotsFor(lesson));
      case 'float':
        return bathing ? [bathing.rings] : [];
      case 'swim':
      case 'jump-in':
        return bathing ? [bathing.jetty] : [];
      case 'visit-pagoda':
        // What is still to be done there.
        return worship.filter(({ rite }) => !this.#worship.has(rite));
      case 'walk':
      case 'look':
      case 'sprint':
      case 'jump':
      case 'greet':
      case 'ride':
      case 'throw':
      case 'ring':
      case 'lure':
      case 'group-photo':
        return [];
      // Where the games are played they know themselves.
      case 'hide-and-seek':
      case 'raid-garden':
      case 'tug-of-war':
      case 'play-football':
      case 'boat-race':
      case 'race-bikes':
      case 'play-choi':
      case 'sandal-heist':
      case 'raise-animals':
      case 'wish-new-year':
      case 'wrap-cake':
      case 'treat-lion':
        return [];
    }
  }

  interact(): void {
    this.system.interact(this.#sources.player);
    this.#handOver();
  }

  /** What the button that throws sandals does while the hands are full. */
  interactOther(): void {
    this.system.interactOther(this.#sources.player);
    this.#handOver();
  }

  /** Whoever leads a pig to the market goes on from there with whoever takes it over. */
  #handOver(): void {
    for (const pastime of this.stock?.pastimes ?? []) this.system.join(pastime);
  }

  /** One simulation step, after the player has moved, unless they are carried. */
  step(dt: number, { moveX, moveY }: PlayerActions, cameraYaw: number): void {
    const steering = this.#steering;
    [steering.moveX, steering.moveY, steering.cameraYaw] = [moveX, moveY, cameraYaw];
    this.#closeLandings();
    // First the boats: whoever sits in one is where it has got to.
    this.#river?.step(dt, this.#sources.player.position, this.#lift?.called);
    this.system.update(dt, this.#sources.player, steering satisfies Steering);
    this.#home?.step(dt);
    this.#puppy?.step(dt);
    this.#board?.step(dt);
    this.#school?.step(dt);
    this.games.step(dt);
    this.life.step(dt);
    this.stock?.step(dt);
    // In a room it is the room that lets one in, a moment after one has asked.
    for (const game of this.games.pastimes) this.system.join(game);
    this.#play(dt);
  }

  /** What goes on by itself behind the title: the fish, the boats on the river, and a puppy. */
  idle(dt: number): void {
    this.#closeLandings();
    this.#river?.step(dt, this.#sources.player.position);
    this.#puppy?.step(dt);
    this.#play(dt);
  }

  /**
   * In the evening the boats put in, and are tied up until the morning; and so they are from the
   * first dark cloud until the storm is over.
   */
  #closeLandings(): void {
    const { hush, hour } = this.#sources;
    const now = hour();
    const closed = hush.asleep || (now?.wakeful === false && isWithin(LANDING_CLOSED, now));
    if (this.#ferry) [this.#ferry.hushed, this.#ferry.stormy] = [closed, hush.squall];
    if (!this.#river) return;
    const { traffic } = this.#river;
    [traffic.night.closed, traffic.night.stormy] = [closed, hush.squall];
    traffic.pours = hush.wet;
  }

  #play(dt: number): void {
    this.#tet?.step(dt);
    this.#lantern?.step(dt);
    this.#splash.step(dt);
    this.#work.step(dt);
    this.#fish.update(dt, this.#sources.player.position, this.#fishing.bait);
  }

  /** Poses everything between the last two steps. */
  update(alpha: number, time: number): void {
    const { player, animator } = this.#sources;
    const { position } = player;
    this.#ferryView?.update(alpha, time);
    this.#fishingView.update(position, player.facing, time);
    this.#feastView.update(position, player.facingAt(alpha), animator.pose);
    this.#worshipView.update(position, player.facingAt(alpha), animator.pose, time);
    this.#showPaddle(alpha);
    this.#feet.lerpVectors(player.previousPosition, position, alpha);
    const yaw = player.facingAt(alpha);
    const { open, dealer } = this.#exchange;
    // At a counter both hands are needed: what is not dealt with is put down beside them.
    const place = this.disguised
      ? 'hidden'
      : !open
        ? 'hand'
        : this.#exchange.involves(...GIFTS)
          ? 'hidden'
          : 'beside';
    this.#giftView.update(this.#feet, yaw, animator.pose, this.#posture, place);
    const hands = dealer ? this.#sources.dealers.handsOf(dealer, alpha, time) : null;
    this.#exchangeView.update(this.#feet, yaw, animator.pose, hands, time);
    this.#tet?.update(this.#feet, yaw, animator.pose);
    this.#lantern?.update(this.#feet, yaw, animator.pose);
    this.#speaker?.update(time, position);
    this.#kiteView.update(position, player.facingAt(alpha), alpha, time);
    this.#seedlings?.update();
    this.#drumView?.update();
    this.#work.update(time);
    this.#home?.update(alpha, time);
    this.#puppy?.update(alpha, time);
    // It would give the player away.
    if (this.#puppy) this.#puppy.object.visible = !this.disguised;
    this.#board?.update(time);
    this.games.update(alpha, time);
    this.life.update(alpha, time);
    this.#splash.update();
  }

  /** In the hands of whoever sits in a boat; where its blade goes in, water splashes. */
  #showPaddle(alpha: number): void {
    const { player, animator } = this.#sources;
    const port = this.games.race?.pastime.port ?? null;
    this.#paddle.object.visible = this.#lift?.active === true || port !== null;
    if (!this.#paddle.object.visible) return;
    this.#blade.lerpVectors(player.previousPosition, player.position, alpha);
    this.#paddle.hold(this.#blade, player.facingAt(alpha), animator.pose, port === true);
    if (!this.#dips || animator.stroke < PADDLE_DIP.from) return;
    this.#dips = false;
    const { x, z } = this.#paddle.tip(this.#blade);
    this.#splash.burst(x, 0.06, z, 5, 0.22);
    this.#river?.ripple(x, z);
  }

  /** Leaves out what the camera cannot see. Call after it has been placed. */
  cull(alpha: number, time: number, camera: Camera): void {
    this.#worshipView.drift(this.#sources.player.position, time, camera);
    this.#fishView.update(alpha, time, camera);
    this.#skyKites.update(time, camera);
    this.#ferryCrew?.update(alpha, time, camera);
    this.#river?.draw(alpha, time, camera);
    this.#home?.cull(camera);
    this.#puppy?.cull(camera);
    this.#board?.cull(alpha, camera);
    this.#school?.cull(alpha, camera);
    // Bờm is in his goal, or on his bicycle.
    const { football, bikes } = this.games;
    if (football) football.absent = bikes?.isOut(BOM_RIDES) === true ? BOM : null;
    this.games.cull(alpha, time, camera);
    this.life.cull(camera);
    this.stock?.update(alpha, time, camera);
  }

  setOutlineDistance(distance: number): void {
    this.#home?.setOutlineDistance(distance);
    this.#school?.setOutlineDistance(distance);
    this.games.setOutlineDistance(distance);
    this.stock?.setOutlineDistance(distance);
  }

  describe(info: Record<string, number | string | boolean>): void {
    this.system.describe(info);
    this.#fish.describe(info);
    this.#river?.describe(info);
    this.#work.describe(info);
    this.#home?.describe(info);
    this.#puppy?.describe(info);
    this.#board?.describe(info);
    this.#school?.describe(info);
    this.games.describe(info);
    this.life.describe(info);
    this.#tet?.describe(info);
    this.#lantern?.describe(info);
    this.stock?.describe(info);
  }

  dispose(): void {
    this.#ferryCrew?.dispose();
    this.#paddle.dispose();
    this.#river?.dispose();
    this.#kiteView.dispose();
    this.#skyKites.dispose();
    this.#fishView.dispose();
    this.#worshipView.dispose();
    this.#exchangeView.dispose();
    this.#work.dispose();
    this.#home?.dispose();
    this.#puppy?.dispose();
    this.#board?.dispose();
    this.#school?.dispose();
    this.games.dispose();
    this.#lantern?.dispose();
    this.stock?.dispose();
    this.life.dispose();
  }

  /** The player waves: whoever waits for the ferry, sits in it, rows past or plays waves back. */
  hail(x: number, z: number): void {
    this.#ferry?.crew.hail(x, z);
    this.#river?.hail(x, z);
    this.#school?.school.hail(x, z);
  }

  /** The village school and all who belong to it; null where there is none. */
  get school(): School | null {
    return this.#school?.school ?? null;
  }

  /** Whether the ferryman is anywhere but at his place on the landing. */
  get ferrymanAway(): boolean {
    return this.#ferry?.crew.home === false;
  }

  /** Whether he sits in his boat with his hands free, for an umbrella. */
  get ferrymanIdle(): boolean {
    return this.#ferry?.crossing === false;
  }

  /** Whether the ferryman lies in bed: then nobody bumps into him on his landing. */
  set ferrymanAbed(abed: boolean) {
    if (this.#ferry) this.#ferry.crew.ferryman.abed = abed;
  }

  /** Where the ferryman is while he is with his boat; null while he waits on the landing. */
  ferryman(alpha: number): FerrymanPose | null {
    return this.#ferryView?.ferryman(alpha) ?? null;
  }

  /** The other boats of the river help the ferryman out: whichever is nearest comes. */
  readonly #relief: FerryRelief = {
    isComing: (side) => {
      const landing = landingOf(side);
      return this.#lift?.called === landing || !!this.#river?.traffic.lyingAt(landing);
    },
    hail: (side, seconds) => {
      const landing = landingOf(side);
      if (!this.#lift || !this.#river || this.#river.traffic.arrivalAt(landing) >= seconds)
        return false;
      this.#lift.hailFrom(landing);
      return true;
    },
    dismiss: (side) => {
      this.#lift?.dismiss(landingOf(side));
    },
  };

  /** Water flies where a fish jumps, and more of it where it falls back in. */
  readonly #onRipple = (x: number, y: number, z: number, fell: boolean): void => {
    this.#fishView.ripple(x, y, z, fell);
    this.#splash.burst(x, y, z, fell ? 5 : 3, fell ? 0.22 : 0.15);
    this.#sources.onFish({ x, z }, fell);
  };

  readonly #onEvent = (event: PastimeEvent, id: PastimeId): void => {
    const { animator, player, progress, onEvent } = this.#sources;
    const { x, y, z } = player.position;
    const [ahead, aside] = [-Math.sin(player.facing), -Math.cos(player.facing)];
    switch (event) {
      case 'bail':
        // Over the side with it.
        animator.startThrow();
        this.#splash.burst(x + aside * 1.5, 0.1, z - ahead * 1.5, 7, 0.34);
        break;
      case 'hail':
        animator.startWave();
        this.hail(x, z);
        break;
      case 'paddle':
        animator.startStroke();
        this.#dips = true;
        break;
      case 'cast':
      case 'tug':
      case 'reel':
      case 'beat':
        animator.startThrow();
        break;
      case 'plant':
        animator.startStoop();
        this.#splash.burst(x + ahead * 0.5, y + 0.1, z + aside * 0.5, 4, 0.2);
        break;
      case 'pluck':
        animator.startPluck();
        this.#work.scatter();
        break;
      case 'sow':
      case 'feed':
      case 'pet':
      case 'snatch':
        if (id !== 'heist') animator.startStoop();
        else {
          animator.startHeist('take');
          this.games.heist?.take();
        }
        break;
      case 'dangle':
        animator.startHeist('dangle');
        break;
      case 'whistleOut':
        animator.startHeist('whistle');
        break;
      case 'adopt':
        animator.startEmote('cheer');
        break;
      case 'greet':
        animator.startEmote('greet');
        break;
      case 'command':
        // Up with a finger: now watch.
        animator.startThrow();
        break;
      case 'water':
        // From the ladle, onto the bed before their feet.
        animator.startStoop();
        this.#splash.burst(x + ahead * 0.45, y + 0.3, z + aside * 0.45, 5, 0.16);
        break;
      case 'harvest':
        animator.startPluck();
        break;
      case 'dig':
        animator.startLabour('dig', FARM_CONFIG.dig);
        break;
      case 'pour':
        animator.startLabour('pour', FARM_CONFIG.work);
        break;
      case 'reap':
        animator.startLabour('cut', FARM_CONFIG.work);
        break;
      case 'weed':
      case 'pick':
        animator.startStoop();
        break;
      case 'purr':
        // Down beside it, until the next stroke.
        animator.startLabour('stroke', PETTING_CONFIG.cat.stroke + 0.15);
        break;
      case 'taunt':
        animator.startLabour('taunt', HERD_CONFIG.warns);
        break;
      case 'strew':
        // Behind a house it is a gesture of its own, out of a basket.
        if (id !== 'yard') animator.startThrow();
        break;
      case 'plop':
      case 'bite':
      case 'catch':
      case 'miss': {
        const { float } = this.#fishing;
        this.#splash.burst(float.x, float.y, float.z, event === 'catch' ? 8 : 4, 0.26);
        if (event === 'catch') animator.startWave();
        break;
      }
      case 'eat':
        animator.startBite();
        break;
      case 'swing':
        animator.startKick();
        break;
      case 'callBall':
        animator.startWave();
        break;
      case 'goal':
        // Whoever runs on throws up their arms; whoever stands there jumps for joy.
        if (player.horizontalSpeed < EMOTE_STILL) animator.startEmote('cheer');
        else animator.startWave();
        break;
      case 'dress':
      case 'wake':
        // In other clothes, and to stretch: up go the arms.
        animator.startWave();
        break;
      case 'won':
        // On the football field the whole team cheers; on a stool one claps.
        if (id === 'mandarin') animator.startEmote('clap');
        if (id === 'hide' || id === 'raid' || id === 'tug' || id === 'football' || id === 'race')
          animator.startEmote('cheer');
        if (id === 'heist') animator.startEmote('cheer');
        break;
      case 'conceded':
      case 'lost':
        // Oh no: both hands on the head. At the other games they have more to do.
        if (id === 'football' || id === 'heist') animator.startEmote('slump');
        break;
      case 'applaud':
        // For whoever has won, by whoever stands beside them on the podium.
        if (this.games.bikes?.pastime.honoured != null) animator.startEmote('clap');
        break;
      case 'done':
        if (id in PASTIME_LESSONS) progress.learn(PASTIME_LESSONS[id as Exclude<PastimeId, Idle>]);
        if (id === 'puppy') animator.startEmote('clap');
        break;
      case 'stroke':
        for (const side of [-1, 1] as const) {
          const blade = this.#ferryView?.bladeAt(side);
          if (!blade) continue;
          this.#splash.burst(blade.x, 0.02, blade.z, 3, 0.2);
          this.#river?.ripple(blade.x, blade.z);
        }
        break;
      case 'point':
        animator.startPoint();
        break;
      case 'caught':
        animator.startStartle(CAUGHT);
        break;
      case 'nab':
        animator.startScold();
        break;
      case 'disguise':
      case 'toot':
      case 'mistaken':
      case 'spotted':
      case 'cast-off':
      case 'moored':
      case 'take':
      case 'serve':
      case 'nibble':
      case 'launch':
      case 'landed':
      case 'perch':
      case 'tune':
      case 'whistle':
      case 'kick':
      case 'touch':
      case 'post':
      case 'save':
      case 'light':
      case 'shake':
      case 'burn':
      case 'bow':
      case 'raise':
      case 'offer':
      case 'ask':
      case 'coins':
      case 'lie':
      case 'yip':
      case 'scoop':
      case 'stone':
      case 'gather':
      case 'begin':
      case 'unload':
      case 'alarm':
      case 'chant':
      case 'thump':
      case 'heave':
      case 'topple':
      case 'fold':
      case 'boil':
      case 'snap':
      case 'cheer':
      case 'forgiven':
      case 'charge':
      case 'toss':
      case 'broom':
      case 'give':
      case 'gate':
      case 'ribbon':
      case 'rung':
      case 'strike':
      case 'tap':
      case 'uncage':
      case 'ladle':
      case 'bran':
      case 'egg':
      case 'scrub':
      case 'scratch':
      case 'shakeOff':
      case 'breakOut':
      case 'lunge':
      case 'slip':
      case 'hold':
      case 'penned':
        break;
    }
    this.life.happened(event, id);
    onEvent(event, id, this.#whereabouts(id));
  };

  /**
   * Where something happens that also goes on while the player is somewhere else: the football
   * match, the ferry on its way back and forth, a game between friends. Null where the player is.
   */
  #whereabouts(id: PastimeId): Spot | null {
    if (id === 'football') return this.games.football?.pastime.shownBall.position ?? null;
    if (id === 'mandarin') return this.#sources.area.pastimes.board;
    if (id === 'tug') return this.#sources.area.pastimes.tug?.drum ?? null;
    if (id === 'race') return this.games.race?.loudest ?? null;
    if (id === 'choi') return this.games.choi?.loudest ?? null;
    if (id === 'bikes' && this.games.bikes?.pastime.active !== true)
      return this.#sources.area.pastimes.bikes?.drum ?? null;
    if (id !== 'ferry' || this.#ferry?.active === true) return null;
    return this.#ferry?.position ?? null;
  }
}
