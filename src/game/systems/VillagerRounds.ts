import { FOLK_CONFIG } from '../../data/folk';
import { isHomeTime, outingAt, ROUNDS, sinceSettingOff, type Round } from '../../data/rounds';
import { STORY_CONFIG, type SpeakerId } from '../../data/story';
import {
  VILLAGER_SOLID,
  type Villager,
  type VillagerBed,
  type VillagerPlacement,
} from '../entities/Villager/Villager';
import type { VillagerBodies, Whereabouts } from '../entities/Villager/VillagerBodies';
import { Footway, type Footing } from '../navigation/Footway';
import type { HomeRoads, HouseDoor } from '../navigation/HomeRoads';
import { isCovered } from '../navigation/Shelters';
import type { Spot } from '../navigation/Spot';
import type { CollisionWorld, Point3 } from '../physics/CollisionWorld';
import type { Obstacle } from '../physics/Obstacle';
import { WalkingBody } from '../physics/WalkingBody';
import type { DoorWatch } from './DoorWatch';
import type { Hush } from './Hush';

/** By which door somebody goes home, and what they do behind it if one can go in after them. */
export interface VillagerHome {
  readonly id: SpeakerId;
  readonly door: string;
  /** From the door on through the house, to where they spend the evening. */
  readonly within?: { readonly way: readonly Spot[]; readonly place: VillagerPlacement };
}

/** Where the parents of whoever lives in a house are to be found, by day, in the evening, at night. */
export interface HomeFamily {
  readonly mother: VillagerPlacement;
  readonly beds: readonly VillagerBed[];
  readonly homes: readonly VillagerHome[];
}

/** What there is for walking home: the ways, what is solid beside them, and the doors at the end. */
export interface Homeward {
  readonly world: CollisionWorld;
  readonly roads: HomeRoads;
  readonly doors: DoorWatch;
}

/** Where everybody can be, as an area has it. */
export interface VillagerPlaces {
  /** Where they are by day, in the order of the villagers. */
  readonly posts: readonly VillagerPlacement[];
  readonly gathering: readonly VillagerPlacement[];
  /** Where some of them stand at the fair, in the evening of one. */
  readonly fair: readonly VillagerPlacement[];
  readonly beds: readonly VillagerBed[];
  readonly homes: readonly VillagerHome[];
  readonly bodies: VillagerBodies | undefined;
}

/** What the story knows of this step. */
export interface VillageLife {
  /** The time of the day, in seconds since sunrise. */
  readonly time: number;
  /** Everybody goes down to the river tonight. */
  readonly festive: boolean;
  /** The story keeps people up, or holds the day where it is. */
  readonly wakeful: boolean;
  /** What time it is for the fair while people are out for it; null while they are not. */
  readonly fair?: number | null;
  /** A talk is going on: nobody disappears in the middle of it. */
  readonly active: boolean;
  /** Whom the player talks with. */
  readonly partner: SpeakerId | null;
  /** Whether somebody has something to tell that moves the story on. */
  hasNews(id: SpeakerId): boolean;
  /** Whether somebody is out on an errand that somebody else sees to. */
  isAway(id: SpeakerId): boolean;
  /** Whether they stand about there, out in the open and with a hand free. */
  isIdle?(id: SpeakerId): boolean;
}

type Place = 'post' | 'gathering' | 'fair' | 'house' | 'bed';

/** The way between a house and some other place, there and back. */
interface WayHome {
  readonly home: Footway;
  readonly out: Footway;
  readonly door: HouseDoor;
}

interface Goer {
  readonly villager: Villager;
  post: VillagerPlacement;
  readonly gathering: VillagerPlacement | null;
  readonly fair: VillagerPlacement | null;
  bed: VillagerBed | null;
  home: VillagerHome | null;
  readonly round: Round | null;
  readonly body: WalkingBody | null;
  /** Where they are, or came from if they are on their way. */
  at: Place;
  /** Whether they walk, out of the house or home, and how far they have come. */
  walks: 'out' | 'home' | null;
  /** Between their house and which place that is. */
  far: 'post' | 'fair';
  gone: number;
  /** For how long the player has stood in their way. */
  blocked: number;
  /** Whether they are out of the way of a bicycle just now, and their body with them. */
  beside: boolean;
  /** Nobody has seen them since they moved house: they are where the hour has them. */
  fresh: boolean;
  /** Whether there is a roof over their place; null until it storms for the first time. */
  dry: boolean | null;
  /** Null for whoever cannot get home from there on foot, left out until they try. */
  ways: { post?: WayHome | null; fair?: WayHome | null };
}

/** So close to the threshold the door is opened; whoever comes out waits a moment for it. */
const DOOR = { near: 2.6, wait: 0.55 } as const;
/** Whatever is no higher than this over the ground is somebody's own head, and no roof. */
const OVER_HEAD = VILLAGER_SOLID.height + 0.05;
/** Out of the rain everybody goes so many times as fast as in the evening. */
const HASTE = 2.1;
/** At night whoever is still on their way is only looked for from so near. */
const STRAGGLER = 26;
/** The player is asked to step aside from so near; after a while they are walked round. */
const { distance: NEAR, patience: PATIENCE } = FOLK_CONFIG.polite;

/**
 * Where the people of the story are, at every hour: at their place by day, down at the river on the
 * night of the lanterns, at home in the evening, and in bed at night. When there is a fair some of
 * them go out to it once they have eaten, and home again when it is over. Where there are roads they
 * walk home and back, and can be spoken to on the way. Everything else happens where nobody looks:
 * nobody is seen to vanish.
 */
export class VillagerRounds {
  readonly #goers: readonly Goer[];
  readonly #hush: Hush;
  readonly #homeward: Homeward | null;
  readonly #bodies: VillagerBodies | undefined;
  readonly #footing: Footing = { x: 0, z: 0, yaw: 0 };

  constructor(
    villagers: readonly Villager[],
    { posts, gathering, fair, beds, homes, bodies }: VillagerPlaces,
    hush: Hush,
    homeward: Homeward | null,
  ) {
    this.#hush = hush;
    this.#homeward = homeward;
    this.#bodies = bodies;
    this.#goers = villagers.map((villager, index) => {
      const post = posts[index] ?? villager.placement;
      const isTheirs = ({ id }: { readonly id: SpeakerId }): boolean => id === post.id;
      const home = homeward ? (homes.find(isTheirs) ?? null) : null;
      return {
        villager,
        post,
        gathering: gathering.find(isTheirs) ?? null,
        fair: fair.find(isTheirs) ?? null,
        bed: beds.find(isTheirs) ?? null,
        home,
        round: ROUNDS[post.id] ?? null,
        body: homeward && home ? new WalkingBody(homeward.world, VILLAGER_SOLID) : null,
        ...{ at: 'post', walks: null, far: 'post', gone: 0, blocked: 0, beside: false },
        ...{ fresh: true, dry: null, ways: {} },
      };
    });
  }

  /** Whether somebody has left their place for the day: they are at home, or on the way there. */
  hasLeft(id: SpeakerId): boolean {
    const goer = this.#goers.find(({ post }) => post.id === id);
    if (!goer) return false;
    return goer.walks !== null || (goer.at !== 'post' && goer.at !== 'gathering');
  }

  /** Starts over, with nobody there to see it: the next step has everybody where the hour does. */
  restart(festive: boolean): void {
    for (const goer of this.#goers) {
      const place = festive && goer.gathering ? 'gathering' : 'post';
      if (goer.at !== place || goer.walks !== null) this.#settle(goer, place);
      goer.fresh = true;
    }
  }

  /**
   * A family lives in another house from now on: whoever is at home, or on the way there, is so in
   * that one, and `body` is what one bumps into where mother stands.
   */
  rehouse({ mother, beds, homes }: HomeFamily, body: Obstacle): void {
    this.#bodies?.rehouse(mother.id, body);
    for (const goer of this.#goers) {
      const { id } = goer.post;
      const bed = beds.find((each) => each.id === id);
      if (!bed) continue;
      goer.bed = bed;
      if (goer.home) goer.home = homes.find((each) => each.id === id) ?? null;
      [goer.ways, goer.dry, goer.fresh] = [{}, null, true];
      if (id === mother.id) {
        goer.post = mother;
        goer.villager.rehouse(mother);
      }
      if (goer.walks === null && goer.at !== 'gathering') this.#settle(goer, goer.at);
    }
  }

  /** One step, before anybody looks up. */
  update(dt: number, player: Point3, life: VillageLife): void {
    for (const goer of this.#goers) {
      goer.villager.rain = null;
      if (life.isAway(goer.post.id)) {
        // Whoever is called away gets up at once; from a gathering they come back to it.
        const stays = goer.at === 'post' || goer.at === 'gathering';
        if (!stays || goer.walks !== null) this.#settle(goer, 'post');
        if (this.#hush.wet && life.isIdle?.(goer.post.id)) goer.villager.rain = 'umbrella';
        continue;
      }
      // Whoever makes way for a bicycle goes on with everything else when it has passed.
      if (this.#isBeside(goer)) continue;
      const goal = this.#goalOf(goer, life);
      if (goal !== goer.at || goer.walks !== null) this.#send(goer, goal, player, life);
      if (goer.walks !== null) this.#walk(dt, goer, player, life);
      if (this.#hush.storm) this.#shield(goer);
    }
    for (const goer of this.#goers) goer.fresh = false;
  }

  /**
   * In a storm whoever is out in the open runs, and puts an umbrella up once it rains, or stands
   * there with one.
   */
  #shield(goer: Goer): void {
    const { villager, at, walks } = goer;
    if (walks !== null) villager.rain = walks === 'home' && !this.#hush.wet ? 'runs' : 'umbrella';
    else if (at === 'gathering' || (at === 'post' && !this.#isDry(goer)))
      villager.rain = 'umbrella';
  }

  /** Whether somebody has a roof over their head at their place. */
  #isDry(goer: Goer): boolean {
    const world = this.#homeward?.world;
    const { x, z } = goer.post;
    return (goer.dry ??= !world || isCovered(world, x, z, OVER_HEAD));
  }

  /** Whether they are out of somebody's way; if so, what one bumps into is where they are. */
  #isBeside(goer: Goer): boolean {
    const { villager, body, beside } = goer;
    const { active } = villager.aside;
    if (active) {
      const { x, y = 0, z } = villager.placement;
      if (!beside) this.#embody(goer, 'bed');
      body?.follow(x, y, z);
    } else if (beside && goer.walks === null) this.#ground(goer);
    goer.beside = active;
    return active;
  }

  /** Where they ought to be. */
  #goalOf(goer: Goer, life: VillageLife): Place {
    const { bed, gathering, fair, home, round } = goer;
    const { id } = goer.post;
    if (bed && this.#hush.asleep) return 'bed';
    if (life.festive && gathering) return 'gathering';
    const free = !life.wakeful && !life.festive;
    const calm = !life.hasNews(id);
    if (free && home && round) {
      const outing = fair && outingAt(round, life.fair ?? null);
      if (outing) return outing;
      if (isHomeTime(round, life.time, calm)) return 'house';
      // Whoever has something to tell stays where they are found, under an umbrella.
      if (this.#hush.storm && calm && !this.#isDry(goer)) return 'house';
    }
    return 'post';
  }

  #send(goer: Goer, goal: Place, player: Point3, life: VillageLife): void {
    const { at, walks, villager, post } = goer;
    const under = walks !== null;
    // To the river, and back from there, only while the player is far from both.
    if (goal === 'gathering' || (at === 'gathering' && goal !== 'bed')) {
      if (at === 'bed') this.#rise(goer, life);
      else if (this.#isFar(goer, goal, player)) this.#settle(goer, goal);
      return;
    }
    if (life.active && life.partner === post.id) return;
    const { blind } = this.#hush;
    if (goal === 'bed') {
      if (this.#canLieDown(goer, player, life)) this.#settle(goer, 'bed');
      else if (walks === 'out') this.#turnRound(goer);
      else if (!under && (at === 'post' || at === 'fair') && !villager.busy)
        this.#setOff(goer, 'home', at);
      return;
    }
    if (at === 'bed' && !under) {
      if (goal === 'post') this.#rise(goer, life);
      else if (this.#isUnseen(goer, goal)) this.#settle(goer, goal);
      return;
    }
    if (blind || goer.fresh) {
      if (!goer.fresh || goal !== 'house' || !this.#catchUp(goer, life.time))
        this.#settle(goer, goal);
      return;
    }
    if (under) {
      if ((walks === 'out') !== (goal === goer.far)) this.#turnRound(goer);
      return;
    }
    if (villager.busy) return;
    // From one place to another one goes home first.
    const leaves = at === 'post' || at === 'fair';
    const far = leaves ? at : goal === 'fair' ? goal : 'post';
    if (!this.#setOff(goer, leaves ? 'home' : 'out', far) && this.#isUnseen(goer, goal))
      this.#settle(goer, goal);
  }

  /** Has whoever set off only a moment ago be as far on their way as they are by now. */
  #catchUp(goer: Goer, time: number): boolean {
    const { round } = goer;
    if (!round || !this.#setOff(goer, 'home', 'post')) return false;
    goer.gone = sinceSettingOff(round, time) * round.pace;
    return goer.gone < (goer.ways.post?.home.length ?? 0);
  }

  /** Up in the morning: out by the door, or, for whoever has no way to go, once nobody looks. */
  #rise(goer: Goer, life: VillageLife): void {
    if (life.active) return;
    const { blind } = this.#hush;
    const { bed, home } = goer;
    const isHidden = bed?.lies === undefined;
    // One can be seen in bed, and at the seat that one gets up to.
    const begin = home?.within?.place;
    const seen = !isHidden && [bed, begin].some((spot) => spot && this.#hush.sees(spot.x, spot.z));
    if (!blind && !goer.fresh && !life.festive && !seen && this.#setOff(goer, 'out', 'post'))
      return;
    if (blind || goer.fresh || (!seen && !this.#hush.sees(goer.post.x, goer.post.z)))
      this.#settle(goer, 'post');
  }

  /** Whether they can be in bed from now on: nobody lies down, or vanishes, before one's eyes. */
  #canLieDown(goer: Goer, player: Point3, life: VillageLife): boolean {
    if (life.active) return false;
    const { bed, villager, walks, at } = goer;
    const { placement } = villager;
    const isIn = at === 'house' && walks === null;
    const spots: Spot[] = isIn && villager.indoors ? [] : [placement];
    if (bed?.lies !== undefined) spots.push(bed);
    if (spots.some(({ x, z }) => this.#hush.sees(x, z))) return false;
    if (walks === null || this.#hush.blind) return true;
    return Math.hypot(placement.x - player.x, placement.z - player.z) > STRAGGLER;
  }

  #isUnseen(goer: Goer, goal: Place): boolean {
    const { x, z } = goer.villager.placement;
    const there = this.#placeOf(goer, goal);
    return !this.#hush.sees(x, z) && !this.#hush.sees(there.x, there.z);
  }

  #isFar(goer: Goer, goal: Place, player: Point3): boolean {
    return [goer.villager.placement, this.#placeOf(goer, goal)].every(
      ({ x, z }) => Math.hypot(player.x - x, player.z - z) >= STORY_CONFIG.unseen,
    );
  }

  #placeOf({ post, gathering, fair, bed, home }: Goer, place: Place): VillagerPlacement {
    switch (place) {
      case 'post':
        return post;
      case 'gathering':
        return gathering ?? post;
      case 'fair':
        return fair ?? post;
      case 'house':
        return home?.within?.place ?? bed ?? post;
      case 'bed':
        return bed ?? post;
    }
  }

  /** They are there now; `walked` for whoever has got there on foot. */
  #settle(goer: Goer, place: Place, walked = false): void {
    const { villager, bed, home } = goer;
    const there = this.#placeOf(goer, place);
    if (place === 'bed' && bed) villager.goToBed(bed);
    else if (place === 'house' && bed && !home?.within) villager.goInside(bed);
    else if (walked) villager.arriveAt(there);
    else villager.moveTo(there);
    villager.atHome = place === 'house' && !villager.indoors;
    villager.atFair = place === 'fair';
    goer.at = place;
    goer.walks = null;
    this.#ground(goer);
  }

  /** What one bumps into is where they stand now: at the fair they take it along. */
  #ground(goer: Goer): void {
    const { at, body } = goer;
    const { x, y = 0, z } = this.#placeOf(goer, at);
    if (at === 'fair') body?.follow(x, y, z);
    else body?.leave();
    this.#embody(goer, at === 'post' ? 'home' : at === 'gathering' ? at : 'bed');
  }

  #embody({ post }: Goer, place: Whereabouts): void {
    this.#bodies?.move(post.id, place);
  }

  /** Off they go, between their house and the `far` end of a way. Returns whether there is one. */
  #setOff(goer: Goer, direction: 'out' | 'home', far: Goer['far']): boolean {
    const { villager, at, body } = goer;
    if (!goer.home) return false;
    // Nobody finds the way out of their own body.
    this.#embody(goer, 'bed');
    body?.leave();
    const way = (goer.ways[far] ??= this.#findWay(goer, far));
    if (!way) {
      if (at === 'post' || at === 'fair') this.#ground(goer);
      return false;
    }
    goer.far = far;
    const from = direction === 'out' && !goer.home.within ? -DOOR.wait : 0;
    [goer.walks, goer.gone, goer.blocked] = [direction, from, 0];
    way[direction].at(0, this.#footing);
    const { y = 0 } = this.#placeOf(goer, direction === 'out' ? 'house' : far);
    villager.setOut(this.#footing, y);
    return true;
  }

  #findWay(goer: Goer, far: Goer['far']): WayHome | null {
    const { home, ways } = goer;
    if (ways[far] !== undefined || !home || !this.#homeward) return null;
    const trip = this.#homeward.roads.leadTo(home.door, this.#placeOf(goer, far));
    if (!trip?.door) return null;
    const corners = [...trip.way.corners, ...(home.within?.way ?? [])];
    return {
      home: new Footway(corners),
      out: new Footway([...corners].reverse()),
      door: trip.door,
    };
  }

  #turnRound(goer: Goer): void {
    const { walks, far } = goer;
    const way = goer.ways[far];
    if (!way || walks === null) return;
    goer.gone = way.home.length - Math.max(goer.gone, 0);
    goer.walks = walks === 'out' ? 'home' : 'out';
  }

  #walk(dt: number, goer: Goer, player: Point3, life: VillageLife): void {
    const { villager, walks, far, round, body, post } = goer;
    const way = goer.ways[far];
    if (!way || walks === null || !this.#homeward) return;
    const { world, doors } = this.#homeward;
    const footing = this.#footing;
    const line = way[walks];
    const { x, y = 0, z } = villager.placement;
    line.at(goer.gone, footing);
    const [dx, dz] = [player.x - x, player.z - z];
    const ahead = -dx * Math.sin(footing.yaw) - dz * Math.cos(footing.yaw);
    const blocks = Math.hypot(dx, dz) < NEAR && ahead > 0;
    goer.blocked = blocks ? goer.blocked + dt : 0;
    // Whoever comes out waits behind the door until it is open.
    const waits = goer.gone < 0 || (blocks && goer.blocked < PATIENCE);
    const stops = waits || villager.busy || life.partner === post.id;
    const pace = stops
      ? 0
      : (round?.pace ?? 1) *
        (this.#hush.storm ? HASTE : 1) *
        Math.max(Math.cos(footing.yaw - villager.facing), 0.15);
    goer.gone = goer.gone < 0 ? Math.min(goer.gone + dt, 0) : goer.gone + pace * dt;
    line.at(goer.gone, footing);
    if (footing.x !== x || footing.z !== z) {
      const floor = world.groundHeight(footing.x, footing.z, 0.1, y + FOLK_CONFIG.step);
      villager.walkTo(footing, floor, pace);
    } else villager.walkTo(footing, y, 0);
    const isNear = Math.hypot(footing.x - way.door.x, footing.z - way.door.z) < DOOR.near;
    if (isNear) doors.open(way.door);
    body?.follow(footing.x, villager.placement.y ?? 0, footing.z);
    if (goer.gone >= line.length) this.#settle(goer, walks === 'out' ? far : 'house', true);
  }
}
