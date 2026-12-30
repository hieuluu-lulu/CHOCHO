import { Group, Vector3, type Camera, type Color, type Object3D } from 'three';
import type { MatchSide } from '../../shared/footballMatch';
import { LOAN_ASKED, lenderOf, loanOfSeat, standOf } from '../../shared/loans';
import type { Motion } from '../../shared/motion';
import { REPORT_RATE } from '../../shared/protocol';
import { FERRY, SEAT_COUNT } from '../../shared/village';
import { seatOf, type Team } from '../data/company';
import { timeAt, type Hold } from '../data/day';
import { STORY_THINGS, type StoryThingFlag } from '../data/story';
import { PLAYER_CONFIG } from '../data/playerConfig';
import type { FriendSpot } from '../game/CompassView';
import type { Scraps } from '../game/entities/Cloth/Scraps';
import type { Dog } from '../game/entities/Dog/Dog';
import type { Craft } from '../game/entities/Fair/CraftView';
import type { DogPackView } from '../game/entities/Dog/DogPackView';
import type { DogState } from '../game/entities/Dog/DogState';
import { FriendView } from '../game/entities/Friend/FriendView';
import { SpeechBubble } from '../game/entities/Friend/SpeechBubble';
import type { FriendPlight } from '../game/GameplayHud';
import type { Spot } from '../game/navigation/Spot';
import type { FerryCompany } from '../game/pastimes/Ferry';
import type { BoatRace } from '../game/pastimes/race/BoatRace';
import { rackIn, seatIn } from '../game/pastimes/BoatLift';
import type { CollisionWorld, Point3 } from '../game/physics/CollisionWorld';
import type { DogKeeping } from '../game/systems/DogAISystem';
import type { PillionSystem } from '../game/systems/PillionSystem';
import type { Company, Friend } from '../net/Company';
import { DRAWN } from '../net/crowd';
import { PAINT } from '../game/entities/Bicycle/bicycleModel';
import { disposeObject3D } from '../utils/disposeObject3D';
import { Companions, type Companion } from './Companions';
import { FriendTugs } from './FriendTugs';
import { PackKeeper } from './PackKeeper';
import { ReportWriter, type ReportSources } from './ReportWriter';
import type { DayCompany } from './DayStage';
import type { StormCompany } from './life/StormStage';
import type { RiverCompany, RiverStage } from './RiverStage';

/** What of the player and of the place the stage tells the others, and shows them on. */
export interface CompanySources extends ReportSources {
  readonly company: Company;
  readonly world: CollisionWorld;
  readonly pillion: PillionSystem;
  readonly river: RiverStage | null;
  /** The race on the river, which says who sits where in its boats. */
  readonly race: BoatRace | null;
  readonly dogViews: DogPackView;
  readonly scraps: Scraps;
  /** The bicycle that the player rides, as it is drawn. */
  readonly rack: () => Object3D | null;
  /** The colours of the bicycles that stand about in the village, by their order there. */
  readonly paints: readonly string[];
  /** The player as they are drawn: what they say hangs over them. */
  readonly figure: Object3D;
  /**
   * Whether whoever has this place in the room is in a house there that each of them has for
   * themselves, as all have among strangers: then the player does not see them.
   */
  readonly apart: (spot: Point3, seat: number) => boolean;
  /** Whether whoever has this place hides from the player, who must not be told where. */
  readonly hidesFrom: (seat: number) => boolean;
  /** Which vest whoever has this place wears for football; null for none. */
  readonly bibOf: (seat: number) => MatchSide | null;
  /** A friend rings the bell of their bicycle, here. */
  readonly onRing: (spot: Spot) => void;
  /** A friend of this name has found something of the story. */
  readonly onFind: (flag: StoryThingFlag, name: string) => void;
}

/** A friend this far off the ground has jumped, or stands on something: look no further down. */
const STEP_UP = 0.3;
/** What the player says hangs so high over their feet: right over the hat. */
const BUBBLE_HEIGHT = 1.52;
/** So far away a friend may still make out a boat, or whoever is in it. */
const NOTICED = 60;
/** Of strangers only the nearest few are on the compass, and of friends as many as are listed. */
const ON_COMPASS = { strangers: 5, friends: 8 } as const;
/** From this close the names of strangers are read. */
const NAMED = 40;
/** So many friends have their own place aboard everything, and are there as soon as they come. */
const FEW = 4;
/** What somebody is aboard of: nothing, the ferry, or else a boat of the river, by its number. */
const ON_LAND = 0;
const ON_FERRY = -1;

/**
 * The others in the room, in a scene. Before a step it says where they are, so that dogs, the
 * ferry and the bicycles of friends can be shared; after it, it tells them of the player and of
 * whatever this window keeps, some twenty times a second; and it draws every friend as their
 * own window reports them. Friends walk through each other. What is not shared, the people, the
 * errands and the points, is each player's own.
 */
export class CompanyStage {
  readonly object = new Group();
  readonly #sources: CompanySources;
  readonly #companions = new Companions();
  readonly #pack: PackKeeper;
  readonly #writer: ReportWriter;
  readonly #tugs: FriendTugs;
  readonly #views = new Map<Friend, FriendView>();
  /** What the player has just said themselves. */
  readonly #bubble = new SpeechBubble();
  readonly #spots: FriendSpot[] = [];
  /** What each friend had found when it was looked at last. */
  readonly #finds = new WeakMap<Friend, number>();
  readonly #berth = new Vector3();
  readonly #rack = new Vector3();
  readonly #known: Companion[] = [];
  readonly #crafts: Craft[] = [];
  /** How far away everybody is, to draw the nearest; used again for every frame. */
  readonly #distances = new Float64Array(SEAT_COUNT);
  /** What the ferry is told; used again for every step. */
  readonly #crossing: { seat: number; guests: Companion[]; told: FerryCompany['told'] } = {
    seat: 0,
    guests: [],
    told: null,
  };
  /** And what the boats of the river are. */
  readonly #afloat: { guests: Companion[]; told: RiverCompany['told'] } = {
    guests: this.#crossing.guests,
    told: null,
  };
  /** And the clock of the village. */
  readonly #day: { told: number | null; fair: boolean | null; hold: Hold; open: boolean } = {
    told: null,
    fair: null,
    hold: 0,
    open: false,
  };
  /** And its weather. */
  readonly #sky: { follows: boolean; seed: number; at: number } = {
    follows: false,
    seed: 0,
    at: 0,
  };
  #sinceReport = Infinity;
  /** The simulation time that was drawn last. */
  #time = 0;
  #outlineDistance = 60;

  constructor(sources: CompanySources) {
    this.#sources = sources;
    this.#pack = new PackKeeper(sources.company, this.#companions);
    this.#writer = new ReportWriter(sources);
    this.#tugs = new FriendTugs({ dogs: sources.dogViews, scraps: sources.scraps });
    this.object.name = 'company';
    this.object.add(this.#tugs.object);
    if (this.#bubble.object) {
      this.#bubble.object.position.y = BUBBLE_HEIGHT;
      sources.figure.add(this.#bubble.object);
    }
  }

  /** The player's own place in the room; null outside of one. */
  get seat(): number | null {
    return this.#sources.company.seat;
  }

  /** Whether those others are strangers: the story, the house and the bed are each one's own then. */
  get open(): boolean {
    return this.#sources.company.open;
  }

  /** What tells the player from the others in this room; null outside of one. */
  get team(): Team | null {
    const { seat } = this.#sources.company;
    return seat === null ? null : seatOf(seat);
  }

  /** How far from its place in the hamlet the player's bicycle stands, so that all have one. */
  get parking(): number {
    const { seat } = this.#sources.company;
    return seat === null ? 0 : seatOf(seat).parking;
  }

  /** Who thinks for which dog; null while there is nobody to share them with. */
  get keeping(): DogKeeping | null {
    return this.#pack.shared ? this.#pack : null;
  }

  /** The friend whom a dog is after, for the news. */
  get plight(): FriendPlight | null {
    return this.#pack.plight;
  }

  /** Whether a dog has hold of whoever sits behind the player: then nobody rides on. */
  get burdened(): boolean {
    const { seat } = this.#sources.company;
    return seat !== null && this.#companions.all.some((one) => one.behind === seat && one.held);
  }

  /** Everybody else, as they are in this step. */
  get others(): readonly Companion[] {
    return this.#companions.all;
  }

  /** Those of them who are neither in a menu nor out of reach, as of this step. */
  get present(): readonly Companion[] {
    return this.#crossing.guests;
  }

  /** Everybody else of whom it is known where they are, also from a menu. */
  get known(): readonly Companion[] {
    return this.#known;
  }

  /** The lanterns that those make who are drawn. The list is reused. */
  get crafts(): readonly Craft[] {
    this.#crafts.length = 0;
    for (const { craft, object } of this.#views.values())
      if (craft && object.visible) this.#crafts.push(craft);
    return this.#crafts;
  }

  /** What the others have to say about the time of the day. */
  get day(): DayCompany {
    return this.#day;
  }

  /** And about the weather. */
  get sky(): StormCompany {
    return this.#sky;
  }

  /**
   * Where everybody else is who does not hide, for the compass; of many only the nearest. The list
   * is reused.
   */
  get spots(): readonly FriendSpot[] {
    const { hidesFrom, player } = this.#sources;
    const spots = this.#spots;
    spots.length = 0;
    for (const [{ seat, track }, { position, object }] of this.#views)
      if (track.known && object.visible && !hidesFrom(seat))
        spots.push({ seat, x: position.x, z: position.z });
    const most = this.open ? ON_COMPASS.strangers : ON_COMPASS.friends;
    if (spots.length <= most) return spots;
    const { x, z } = player.position;
    const away = (spot: FriendSpot): number => Math.hypot(spot.x - x, spot.z - z);
    spots.sort((one, two) => away(one) - away(two));
    spots.length = most;
    // By their places, so that two who are as near as each other do not take turns in the list.
    return spots.sort((one, two) => one.seat - two.seat);
  }

  /** Whether a friend is so near to a spot that they would see what happens there. */
  isNear(x: number, z: number): boolean {
    for (const [{ track }, { position }] of this.#views)
      if (track.known && Math.hypot(position.x - x, position.z - z) < NOTICED) return true;
    return false;
  }

  /** Whether the friend with this place has got on the ferry. */
  isAfloat(seat: number): boolean {
    return this.#companions.at(seat)?.afloat === true;
  }

  /** Whether the bicycle of the friend with this place has thrown them off, and lies there. */
  hasSpilled(seat: number): boolean {
    return this.#companions.at(seat)?.spilled === true;
  }

  setOutlineDistance(distance: number): void {
    this.#outlineDistance = distance;
  }

  /** Moves a player who has just been put at the spawn aside, so that all find room there. */
  spread(): void {
    const { company, player, world } = this.#sources;
    if (company.seat === null) return;
    const { side, back } = seatOf(company.seat);
    if (side === 0 && back === 0) return;
    const { x, y, z } = player.position;
    const [sin, cos] = [Math.sin(player.facing), Math.cos(player.facing)];
    const spot = new Vector3(x + cos * side + sin * back, 0, z - sin * side + cos * back);
    const { radius } = PLAYER_CONFIG;
    spot.y = world.groundHeight(spot.x, spot.z, radius, y + STEP_UP);
    player.placeAt(spot, player.facing);
  }

  /** A step of play begins, which ends at `time`: this is where everybody else is in it. */
  prepare(dt: number, time: number): void {
    const { company, player, dogs, pillion } = this.#sources;
    const { seat, friends } = company;
    this.#companions.step(dt, Math.max(time - this.#time, 0), friends, seat, pillion.behind);
    pillion.racks = this.#companions.all;
    this.#pack.step(dt, dogs, player.position, pillion.riding);
    this.#crossing.guests.length = 0;
    this.#known.length = 0;
    if (seat !== null)
      for (const one of this.#companions.all) {
        if (!one.known) continue;
        this.#known.push(one);
        if (!one.friend.away) this.#crossing.guests.push(one);
      }
    this.#shareFerry(seat);
    this.#shareRiver(seat);
    this.#shareDay();
    this.#shareSky();
    this.#hearOfFinds();
  }

  /** One step of play is over: tells the others about it, if it is time. */
  step(dt: number, time: number): void {
    const { company } = this.#sources;
    this.#writer.step();
    this.#sinceReport += dt;
    // Half a step early rather than half a step late: steps do not add up to a round number.
    if (company.seat === null || this.#sinceReport < 1 / REPORT_RATE - dt / 2) return;
    this.#sinceReport = 0;
    const isMine = (kept: number): boolean => this.#pack.shared && this.#pack.isMine(kept);
    company.report(this.#writer.write(time, isMine, isMine(FERRY)));
  }

  /** A dog that another window thinks for does something else now. */
  dogTold(dog: Dog, index: number, from: DogState, to: DogState): void {
    const keeper = this.#pack.keeperOf(index);
    const view = keeper && this.#views.get(keeper.friend);
    if (view) this.#tugs.dogChanged(dog, from, to, keeper.seat, view.wearer.shorts);
  }

  /**
   * Shows everybody as they are at `time`, in seconds of simulation, `alpha` of the way between
   * the last two steps. Call it when the player's own bicycle has been posed.
   */
  interpolate(time: number, alpha: number): void {
    const { company, world, player, apart, onRing } = this.#sources;
    const seconds = Math.max(time - this.#time, 0);
    this.#time = time;
    this.#bubble.hear(company.said);
    this.#bubble.update(seconds);
    this.#seat(company.friends);
    const drawn = this.#drawnWithin();
    for (const [friend, view] of this.#views) {
      const { track } = friend;
      view.hear(friend.said);
      track.advance(seconds);
      const { motion } = track;
      const { x, z } = player.position;
      const distance = Math.hypot(motion.x - x, motion.z - z);
      view.object.visible = track.known && distance <= drawn && !apart(motion, friend.seat);
      if (!track.known) continue;
      const { radius } = PLAYER_CONFIG;
      const ground = world.groundHeight(motion.x, motion.z, radius, motion.y + STEP_UP);
      view.away = friend.away;
      const far = company.open && distance > NAMED;
      view.nameless = far || this.#sources.hidesFrom(friend.seat);
      view.side = this.#sources.bibOf(friend.seat);
      this.#lend(friend, view);
      if (view.update(track.shown, track.silent, ground, time, seconds)) onRing(view.position);
    }
    // Once all bicycles and the boat are where they are drawn, whoever sits on them follows.
    for (const [{ seat, track }, view] of this.#views)
      if (track.known) this.#carry(view, seat, track.motion, alpha);
  }

  /** Which bicycles are drawn with a friend: that of somebody else as soon as that is given out. */
  #lend({ seat, track: { motion } }: Friend, view: FriendView): void {
    const lender = lenderOf(motion.loan);
    const stand = standOf(motion.loan);
    if (stand !== null) view.borrows = this.#sources.paints[stand] ?? PAINT;
    else view.borrows = lender !== null && this.#lentBy(lender) === seat + 1 ? PAINT : null;
    view.lends = motion.lent !== 0 && this.#hasLoan(motion.lent - 1, loanOfSeat(seat));
  }

  /** To whom somebody has lent their bicycle, as `lent` has it. */
  #lentBy(seat: number): number {
    if (seat === this.seat) return this.#sources.loans.lent;
    for (const { friend, moment } of this.#companions.all)
      if (friend.seat === seat) return moment.motion.lent;
    return 0;
  }

  /** Whether whoever has this place has got onto the bicycle that they have asked for. */
  #hasLoan(seat: number, loan: number): boolean {
    if (seat === this.seat) {
      const { told } = this.#sources.loans;
      return told.loan === loan && told.state !== LOAN_ASKED;
    }
    for (const { friend, moment } of this.#companions.all)
      if (friend.seat === seat)
        return moment.motion.loan === loan && moment.motion.loanState !== LOAN_ASKED;
    return false;
  }

  /** Lights whoever stands under a lamp. Call after `interpolate`. */
  shine(lightAt: (spot: Readonly<Vector3>) => Color): void {
    for (const view of this.#views.values()) view.setLight(lightAt(view.position));
  }

  /** The bicycle behind whose rider somebody sits, as it is drawn; null if that is not known. */
  rackOf(seat: number): Object3D | null {
    const { company, rack } = this.#sources;
    if (seat === company.seat) return rack();
    for (const [friend, view] of this.#views)
      if (friend.seat === seat && friend.track.known) return view.rack;
    return null;
  }

  /** Stretches the shorts of friends that dogs have hold of, once the dogs are posed as well. */
  tug(time: number): void {
    this.#tugs.update(time, (seat) => {
      for (const [friend, view] of this.#views) if (friend.seat === seat) return view.wearer;
      return null;
    });
  }

  cull(camera: Camera): void {
    for (const view of this.#views.values()) view.cull(camera, this.#outlineDistance);
  }

  describe(info: Record<string, number | string | boolean>): void {
    const { company } = this.#sources;
    info['company.seat'] = company.seat ?? -1;
    info['company.friends'] = this.#views.size;
    info['company.keepers'] = company.keepers?.join(' ') ?? '';
    info['company.plight'] = this.plight ? `${this.plight.kind} ${this.plight.dog}` : '';
    info['company.says'] = this.#bubble.text;
    for (const [{ seat, name, away, track }, view] of this.#views) {
      const key = `friend${String(seat)}`;
      const { motion } = track;
      info[`${key}.name`] = name;
      info[`${key}.away`] = away;
      info[`${key}.says`] = view.says;
      info[`${key}.known`] = track.known;
      info[`${key}.x`] = view.position.x;
      info[`${key}.y`] = view.position.y;
      info[`${key}.z`] = view.position.z;
      info[`${key}.bicycle`] = motion.bicycle;
      info[`${key}.loan`] = motion.loan;
      info[`${key}.loanState`] = motion.loanState;
      info[`${key}.lent`] = motion.lent;
      info[`${key}.lends`] = view.lends;
      info[`${key}.borrows`] = view.borrows ?? '';
      info[`${key}.aboard`] = motion.aboard;
      info[`${key}.soak`] = motion.soak;
      info[`${key}.held`] = motion.held;
      info[`${key}.afloat`] = motion.afloat;
      info[`${key}.lift`] = motion.lift;
      info[`${key}.waves`] = motion.waves;
      info[`${key}.lantern`] = motion.lantern;
      info[`${key}.guise`] = motion.guise;
      info[`${key}.nameless`] = view.nameless;
      info[`${key}.rightArmSpread`] = motion.rightArmSpread;
      info[`${key}.leftArmSpread`] = motion.leftArmSpread;
    }
  }

  dispose(): void {
    for (const view of this.#views.values()) view.dispose();
    this.#views.clear();
    this.#tugs.dispose();
    this.#bubble.object?.removeFromParent();
    this.#bubble.dispose();
  }

  /** Whatever friends have found since the last step. What they had before one met them is theirs. */
  #hearOfFinds(): void {
    if (this.open) return;
    for (const { friend, known, moment } of this.#companions.all) {
      if (!known) continue;
      const { finds } = moment.motion;
      const before = this.#finds.get(friend) ?? finds;
      this.#finds.set(friend, finds);
      const news = finds & ~before;
      if (news === 0) continue;
      for (const [index, { flag }] of STORY_THINGS.entries())
        if ((news & (1 << index)) !== 0) this.#sources.onFind(flag, friend.name);
    }
  }

  /** Tells the ferry with whom it is shared, and where it is if another window keeps it. */
  #shareFerry(seat: number | null): void {
    const { ferry } = this.#sources;
    if (!ferry) return;
    if (seat === null) {
      ferry.company = null;
      return;
    }
    const crossing = this.#crossing;
    const moment = this.#pack.keeperOf(FERRY)?.moment;
    crossing.seat = this.#placeOf(seat, ON_FERRY);
    crossing.told = moment?.hasFerry === true ? moment.ferry : null;
    ferry.company = crossing;
  }

  /** One window keeps the time for all: the one that keeps the ferry. In xóm chung the room does. */
  #shareDay(): void {
    const { clock, open } = this.#sources.company;
    this.#day.open = open;
    const keeper = this.#pack.keeperOf(FERRY);
    this.#day.fair = keeper?.known === true ? keeper.moment.motion.fair === 1 : null;
    if (open) {
      this.#day.told = clock;
      this.#day.hold = 0;
      return;
    }
    this.#day.told = keeper?.known === true ? timeAt(keeper.moment.motion.clock) : null;
    let darkest = 0;
    for (const { moment } of this.present) darkest = Math.max(darkest, moment.motion.hold);
    this.#day.hold = darkest === 0 ? 0 : darkest === 1 ? 1 : 2;
  }

  /** Whoever keeps the ferry decides on the weather for all, also in xóm chung. */
  #shareSky(): void {
    const keeper = this.#pack.keeperOf(FERRY);
    this.#sky.follows = keeper !== null;
    const told = keeper?.known === true ? keeper.moment.motion : null;
    this.#sky.seed = told?.storm ?? 0;
    this.#sky.at = told?.stormAt ?? 0;
  }

  /** The same for the boats of the river, which are kept along with the ferry. */
  #shareRiver(seat: number | null): void {
    const { river, lift } = this.#sources;
    if (lift) lift.seat = seat === null ? 0 : this.#placeOf(seat, (lift.index ?? -1) + 1);
    if (!river) return;
    const moment = this.#pack.keeperOf(FERRY)?.moment;
    this.#afloat.told = moment?.hasBoats === true ? moment.boats : null;
    river.company = seat === null ? null : this.#afloat;
  }

  /**
   * Which place aboard is whose. Each of a few friends keeps their own; of more than there are
   * places, whoever is aboard takes the next one, and moves up when somebody else comes.
   */
  #placeOf(seat: number, vessel: number): number {
    const { company, ferry, lift } = this.#sources;
    if (!company.open && company.friends.length < FEW) return seat;
    if (vessel === ON_LAND) return 0;
    const own = ferry?.active === true ? ON_FERRY : (lift?.index ?? -1) + 1;
    let place = company.seat !== null && company.seat < seat && own === vessel ? 1 : 0;
    for (const { seat: other, moment } of this.#known) {
      const { afloat, lift: boat } = moment.motion;
      if (other < seat && (afloat === 1 ? ON_FERRY : boat) === vessel) place += 1;
    }
    return place;
  }

  /** Up to how far away friends are drawn: of a crowd only the nearest, however close they are. */
  #drawnWithin(): number {
    if (this.#views.size <= DRAWN) return Infinity;
    const { x, z } = this.#sources.player.position;
    let count = 0;
    for (const { track } of this.#views.keys())
      if (track.known)
        this.#distances[count++] = Math.hypot(track.motion.x - x, track.motion.z - z);
    return this.#distances.subarray(0, count).sort()[DRAWN - 1] ?? Infinity;
  }

  /** Puts a friend onto the bicycle, or the boat, that takes them along. */
  #carry(view: FriendView, seat: number, motion: Motion, alpha: number): void {
    const { ferry, boats } = this.#sources;
    const boat = motion.lift === 0 ? undefined : boats[motion.lift - 1];
    const rack = motion.aboard === 0 ? null : this.rackOf(motion.aboard - 1);
    const race = this.#sources.race;
    // They sit where the race has them, not where they were told to be a moment ago.
    const bench = race?.seatOf(seat, motion) ?? null;
    if (race && bench) {
      const heading = race.placeOf(bench, alpha, this.#berth);
      view.rowIn(this.#berth, heading, race.momentOf(bench.side, bench.seat), race.beat);
    } else if (rack) view.sitOn(rack);
    else if (boat) {
      const place = this.#placeOf(seat, motion.lift);
      view.sitIn(
        seatIn(boat, place, this.#berth, alpha),
        rackIn(boat, place, this.#rack, alpha),
        boat.yaw,
        motion,
      );
    } else if (ferry && motion.afloat === 1) {
      const place = this.#placeOf(seat, ON_FERRY);
      view.board(
        ferry.berthOf(place, this.#berth, alpha),
        ferry.rackOf(place, this.#rack, alpha),
        ferry.headingAt(alpha),
        motion,
      );
    }
  }

  /**
   * Makes a figure for whoever has come, and takes away that of whoever has gone. A figure takes a
   * good part of a frame to make: of those who are there when one comes into xóm chung, or who come
   * at once, one is made with each frame.
   */
  #seat(friends: readonly Friend[]): void {
    for (const [friend, view] of this.#views) {
      if (friends.includes(friend)) continue;
      this.#views.delete(friend);
      this.object.remove(view.object);
      view.dispose();
      disposeObject3D(view.object);
    }
    for (const friend of friends) {
      if (this.#views.has(friend)) continue;
      const view = new FriendView(friend.name, seatOf(friend.seat));
      this.#views.set(friend, view);
      this.object.add(view.object);
      if (this.open || friends.length >= FEW) return;
    }
  }
}
