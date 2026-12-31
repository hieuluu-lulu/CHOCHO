import { Group, Vector3, type Camera, type Object3D } from 'three';
import { isHelper, type HeistState } from '../../shared/sandalHeist';
import { isWithin, PLAY_OVER, type VillageHour } from '../data/evening';
import { HEIST_VICTIM_LOOKS } from '../data/heistFolk';
import { createToneRamp } from '../game/entities/celShading';
import type { BoneOf } from '../game/entities/Heist/BoneOf';
import { HeistBasket } from '../game/entities/Heist/HeistBasket';
import { HEIST_BASKET } from '../game/entities/Heist/heistBasketShape';
import { HandProps } from '../game/entities/Heist/HandProps';
import { HeistCrewView, LEANS } from '../game/entities/Heist/HeistCrewView';
import { HoleView } from '../game/entities/Heist/HoleView';
import { LureView } from '../game/entities/Heist/LureView';
import { PlayerHands, type PosedFellow } from '../game/entities/Heist/PlayerHands';
import { SandalsView, type SandalHolders } from '../game/entities/Heist/SandalsView';
import type { ShownKid, ShownVictim } from '../game/entities/Heist/ShownCrew';
import { SHOE_TIME } from '../game/entities/Figure/barefootPoses';
import { WHISTLE_TIME } from '../game/entities/Figure/heistPoses';
import { PointMarker } from '../game/entities/Hiding/PointMarker';
import type { HeistActing } from '../game/entities/Player/HeistGestures';
import type { PlayerAnimator } from '../game/entities/Player/PlayerAnimator';
import type { PlayerController } from '../game/entities/Player/PlayerController';
import type { Spot } from '../game/navigation/Spot';
import type { WaysHome } from '../game/pastimes/group/Homegoers';
import { passersOf } from '../game/pastimes/group/PassingBody';
import type { HeistPlace } from '../game/pastimes/heist/HeistPlace';
import type { HeistRoom } from '../game/pastimes/heist/HeistTable';
import { holeShare } from '../game/pastimes/heist/holeShare';
import { SandalHeist, type Pack } from '../game/pastimes/heist/SandalHeist';
import { treatSpot } from '../game/pastimes/heist/PackNews';
import type { OnPastime } from '../game/pastimes/Pastime';
import type { CollisionWorld } from '../game/physics/CollisionWorld';
import type { Hush } from '../game/systems/Hush';
import type { Passerby } from '../game/systems/Passerby';
import { createRandom } from '../utils/createRandom';
import { AT_ONCE, type Works } from '../utils/Works';
import { floorOf } from './floorOf';
import type { GameStage } from './GameStage';
import { HeistSounds, type Hear } from './heist/HeistSounds';
import { HeistTalk, type Say } from './heist/HeistTalk';
import { MovingPosts } from './MovingPosts';

/** Fixes what the children do, and when. */
const HEIST_SEED = 113;
/** From farther away than this nobody sees a sandal, or a line round it. */
const SIGHT = { drawn: 75, line: 28, shadow: 24 } as const;
/** The drop hangs so high over what lies in the heap. */
const OVER = 0.62;
/** Whoever puts a sandal on stamps with it after so long, in seconds. */
const STAMP = SHOE_TIME * 0.74;
/** No picture is longer than this, in seconds, for whatever swings and flies. */
const LONGEST = 0.1;

export interface HeistStageSources {
  readonly place: HeistPlace;
  readonly world: CollisionWorld;
  readonly hush: Hush;
  readonly ways: WaysHome | null;
  readonly hour: () => VillageHour | null;
  readonly player: PlayerController;
  readonly animator: PlayerAnimator;
  readonly name: () => string;
  readonly seat: () => number | null;
  readonly room: HeistRoom | null;
  readonly fellows: () => readonly PosedFellow[];
  readonly emit: OnPastime;
  readonly pack: Pack | null;
  /** Somebody who stands about calls something out. */
  readonly say: Say;
  /** Something is heard from where it happens. */
  readonly hear: Hear;
  /** What does not have to be made in the same breath as the rest. */
  readonly works?: Works;
}

/** Lấy lại dép in a scene: the game, those who help and those who wait, the sandals and the fish. */
export class HeistStage implements GameStage {
  readonly object: Object3D = new Group();
  readonly pastime: SandalHeist;
  /** The children, and those with one bare foot, for a bicycle that rings. */
  readonly passersby: readonly Passerby[];
  readonly #sources: HeistStageSources;
  readonly #tones = createToneRamp();
  readonly #kids: readonly ShownKid[];
  readonly #victims: readonly ShownVictim[];
  // Made before anybody looks, see `works`.
  #crew!: HeistCrewView;
  #sandals!: SandalsView;
  #lure!: LureView;
  readonly #props: HandProps;
  #hole!: HoleView;
  readonly #basket: HeistBasket;
  readonly #hands = new PlayerHands();
  readonly #marker = new PointMarker();
  readonly #posts: MovingPosts;
  readonly #talk: HeistTalk;
  readonly #sounds: HeistSounds;
  readonly #floorAt: (x: number, z: number) => number;
  readonly #middle: Vector3;
  readonly #at = new Vector3();
  readonly #lurers: number[] = [];
  readonly #whistlers: number[] = [];
  readonly #acting = { lures: false, watches: false, crawls: 0, laden: false };
  readonly #holders: SandalHolders;
  #time: number | null = null;
  /** What was so a step ago, to tell what has just happened. */
  #waves = 0;
  #whistles = 0;
  /** The friend who has whistled last, and how long ago. */
  #whistler = { who: -1, since: Infinity };
  #ending: HeistState['ending'] = null;
  /** The pair that the player bends down for, as long as the game has not given it to them. */
  #target: number | null = null;
  /** How many pairs they had a step ago. */
  #carried = 0;

  constructor(sources: HeistStageSources) {
    this.#sources = sources;
    const { place, world, hush, ways, seat, name, room, fellows, emit, pack } = sources;
    this.pastime = new SandalHeist({
      ...{ place, world, hush, ways, seat, name, room, fellows, emit, pack },
      random: createRandom(HEIST_SEED),
      open: () => this.#open,
    });
    const floorAt = floorOf(world);
    this.#floorAt = floorAt;
    const { crew, homegoers } = this.pastime;
    this.#kids = crew.kids;
    this.#victims = crew.victims;
    const [kids, victims, tones] = [this.#kids, this.#victims, this.#tones];
    const { works = AT_ONCE } = sources;
    works.soon(() => {
      this.#crew = new HeistCrewView({ place, kids, victims, drenched: homegoers }, tones, floorAt);
      this.object.add(this.#crew.object);
    });
    works.soon(() => {
      this.#sandals = new SandalsView(place, floorAt, tones);
      const treat = treatSpot(place);
      this.#lure = new LureView(treat, floorAt(treat.x, treat.z), tones);
      this.#hole = new HoleView(place, floorAt, tones);
      this.object.add(this.#sandals.object, this.#lure.object, this.#hole.object);
    });
    this.#props = new HandProps(HEIST_VICTIM_LOOKS[LEANS]?.scale ?? 1, tones);
    const { basket } = place;
    const floor = floorAt(basket.x, basket.z);
    this.#basket = new HeistBasket(basket, floor, tones);
    this.#talk = new HeistTalk(sources.say, sources.player);
    this.#sounds = new HeistSounds(sources.hear, place);
    const { minX, maxX, minZ, maxZ } = place.ground;
    this.#middle = new Vector3((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
    this.#posts = new MovingPosts(world, place.ground, kids.length + victims.length);
    this.passersby = passersOf<string>([...crew.kids, ...crew.victims], {
      ...{ seed: HEIST_SEED, floorAt },
      gone: (index) => homegoers.isGone(index),
      // Whoever is up on the bricks, or on all fours, is in nobody's way.
      ease: { watching: null, whistling: null, creeping: null, taking: null, shoeing: 'rooted' },
    });
    world.addMover(
      {
        kind: 'cylinder',
        ...{ x: basket.x, z: basket.z, radius: HEIST_BASKET.radius * 0.94 },
        ...{ minY: floor, maxY: floor + HEIST_BASKET.height },
      },
      place.ground,
    );
    this.#holders = {
      bonesOf: (who) => this.#bonesOf(who),
      hooks: isHelper,
      grabbed: (who) => (isHelper(who) ? this.#crew.grabbed(who) : this.#grabbedBy(who)),
      victimOf: (index) => this.#crew.bonesOfVictim(index),
      fitting: (index) => this.#crew.fitting(index),
    };
    this.object.name = 'heist-stage';
    this.object.add(this.#basket.object, this.#marker.object, this.#props.object);
  }

  /** What the player is at with their whole body. */
  get acting(): Readonly<HeistActing> {
    const { post, load, state } = this.pastime;
    const plays = state !== null && state.phase !== 'gather';
    this.#acting.lures = plays && post === 'lures';
    this.#acting.watches = plays && post === 'watches';
    this.#acting.laden = load > 0;
    this.#acting.crawls = holeShare(this.#sources.place, this.#sources.player.position);
    return this.#acting;
  }

  setOutlineDistance(distance: number): void {
    this.#crew.setOutlineDistance(distance);
  }

  /**
   * The player bends down for the nearest pair. In a room it is in their hands before the answer has
   * come; alone it is theirs by now, and only waits for their hands.
   */
  take(): void {
    const { mark, state, load } = this.pastime;
    this.#target = null;
    if (load > this.#carried) return;
    const { heap } = this.#sources.place;
    const { position } = this.#sources.player;
    const free = heap.flatMap((_, pair) => (this.#isFree(state, pair) ? [pair] : []));
    const to = mark ?? position;
    const away = (pair: number): number =>
      Math.hypot((heap[pair]?.x ?? 1e3) - to.x, (heap[pair]?.z ?? 1e3) - to.z);
    const nearest = free.sort((one, other) => away(one) - away(other))[0];
    this.#target = nearest !== undefined && away(nearest) < 2 ? nearest : null;
  }

  /** One simulation step, after that of the pastime. */
  step(dt: number): void {
    const { homegoers, state } = this.pastime;
    const { place } = this.#sources;
    this.#crew.step(dt);
    [...this.#kids, ...this.#victims].forEach(({ body, mood, walks }, index) => {
      // Whoever crouches at the hole or the heap must not be in the way of whoever has to run.
      const low = mood === 'creeping' || mood === 'taking';
      this.#posts.put(index, body, !homegoers.isGone(index) && !walks && !low);
    });
    let [deep, speed] = [0, 0];
    const passes = (spot: Spot, pace: number): void => {
      const share = holeShare(place, spot);
      if (share > deep) [deep, speed] = [share, pace];
    };
    passes(this.#sources.player.position, this.#sources.player.horizontalSpeed);
    for (const { feet, pace } of this.#sources.fellows()) passes(feet, pace);
    for (const { body } of this.#kids) passes(body, body.speed);
    this.#hole.step(dt, deep, speed);
    this.#sounds.brush(dt, deep, speed);
    this.#sounds.step(dt, state, this.#sources.seat() ?? 0, (who) => this.#spotOf(who));
    this.#talk.step(dt, this.#kids, this.#victims, (index) => homegoers.isGone(index));
    for (const { body, mood, since } of this.#victims)
      if (mood === 'shoeing' && since >= STAMP && since - dt < STAMP) this.#sounds.stamp(body);
    this.#follow(state);
    this.#listen(dt, state);
    this.#carried = this.pastime.load;
  }

  update(): void {
    this.#hole.update();
  }

  /** Shows it all, as far as the camera sees it. Call after it has been placed. */
  cull(alpha: number, time: number, camera: Camera): void {
    const { pastime } = this;
    const dt = Math.min(Math.max(time - (this.#time ?? time), 0), LONGEST);
    this.#time = time;
    this.#crew.update(alpha, camera, (index) => pastime.homegoers.isGone(index));
    const away = this.#middle.distanceTo(camera.position);
    const near = away < SIGHT.drawn;
    const views = [this.#sandals, this.#lure, this.#hole, this.#props];
    for (const { object } of [...views, this.#basket]) object.visible = near;
    if (near) {
      this.#placeHands(alpha);
      this.#sandals.update(dt, pastime.state, this.#holders);
      this.#lure.update(dt, this.#lurers, this.#holders.bonesOf);
      this.#props.update(this.#crew.bonesOfVictim(LEANS), this.#whistlers, this.#holders.bonesOf);
      for (const view of views) view.setDetail(away < SIGHT.line, away < SIGHT.shadow);
      this.#basket.setDetail(away < SIGHT.line);
    }
    const { mark } = pastime;
    const facing = mark ? Math.atan2(camera.position.x - mark.x, camera.position.z - mark.z) : 0;
    const floor = mark ? this.#floorAt(mark.x, mark.z) : 0;
    this.#marker.update(mark, floor, time, facing, OVER);
  }

  describe(info: Record<string, number | string | boolean>): void {
    const { board, state, post, load, appetite, crew } = this.pastime;
    info['heist.phase'] = board?.phase ?? '';
    info['heist.left'] = board?.seconds ?? 0;
    info['heist.post'] = post ?? '';
    info['heist.basket'] = state?.basket.length ?? 0;
    info['heist.goal'] = state?.goal ?? 0;
    info['heist.load'] = load;
    info['heist.appetite'] = Math.round(appetite * 100) / 100;
    info['heist.doubt'] = Math.round((this.#sources.pack?.doubt ?? 0) * 100) / 100;
    info['heist.alarms'] = state?.alarms.count ?? 0;
    info['heist.bites'] = state?.bites.count ?? 0;
    info['heist.kids'] = crew.kids.map(({ mood }) => mood).join(' ');
    info['heist.victims'] = crew.victims.map(({ mood }) => mood).join(' ');
  }

  dispose(): void {
    for (const view of [this.#crew, this.#sandals, this.#lure, this.#hole, this.#props])
      view.dispose();
    this.#tones.dispose();
  }

  get #open(): boolean {
    const { hush, hour } = this.#sources;
    return !hush.asleep && !hush.storm && !isWithin(PLAY_OVER, hour());
  }

  /** What has happened since the last step: a wave of the fish, a new round, or the end of one. */
  #follow(state: HeistState | null): void {
    const { count, by } = state?.waves ?? { count: 0, by: null };
    if (count !== this.#waves && count > 0 && by !== null) this.#crew.wave(by);
    this.#waves = count;
    const ending = state?.phase === 'gather' ? state.ending : null;
    if (ending !== this.#ending && ending === 'full') this.#lure.give(this.#sources.place.lure);
    if (state?.phase === 'ready') this.#lure.clear();
    this.#ending = ending;
    this.#lurers.length = 0;
    if (state?.phase !== 'heist') return;
    for (const { who, role } of state.players) if (role === 'lures') this.#lurers.push(who);
  }

  /** Whoever has two fingers in their mouth: the player, a friend, a child. */
  #listen(dt: number, state: HeistState | null): void {
    const { seat, animator } = this.#sources;
    const { count, by } = state?.whistles ?? { count: 0, by: null };
    const [self, last] = [seat() ?? 0, this.#whistler];
    last.since += dt;
    if (count !== this.#whistles && count > 0 && by !== null) [last.who, last.since] = [by, 0];
    this.#whistles = count;
    this.#whistlers.length = 0;
    if (animator.whistling) this.#whistlers.push(self);
    const friend = !isHelper(last.who) && last.who !== self;
    if (friend && last.since < WHISTLE_TIME) this.#whistlers.push(last.who);
    for (const { who, mood } of this.#kids) if (mood === 'whistling') this.#whistlers.push(who);
  }

  /** Where somebody else who plays along stands. */
  #spotOf(who: number): Spot | null {
    if (isHelper(who)) return this.#kids.find((kid) => kid.who === who)?.body ?? null;
    return this.#sources.fellows().find(({ seat }) => seat === who)?.feet ?? null;
  }

  #isFree(state: HeistState | null, pair: number): boolean {
    if (!state) return true;
    return !state.basket.includes(pair) && !state.players.some(({ load }) => load.includes(pair));
  }

  #bonesOf(who: number): BoneOf | null {
    return isHelper(who) ? this.#crew.bonesOfKid(who) : this.#hands.bonesOf(who);
  }

  /** Once the player's hands are at a pair they have it. */
  #grabbedBy(who: number): number | null {
    const { seat, animator } = this.#sources;
    if (who !== (seat() ?? 0) || !animator.taking) return null;
    return this.#target;
  }

  /** The arms of all who play, as they are drawn in this picture. */
  #placeHands(alpha: number): void {
    const { state } = this.pastime;
    const { player, animator, seat, fellows } = this.#sources;
    this.#hands.begin();
    if (!state) return;
    this.#at.lerpVectors(player.previousPosition, player.position, alpha);
    const { x, y, z } = this.#at;
    this.#hands.put(seat() ?? 0, x, y, z, player.facingAt(alpha), animator.pose);
    for (const { seat: who, feet, yaw, friend } of fellows())
      this.#hands.put(who, feet.x, this.#floorAt(feet.x, feet.z), feet.z, yaw, friend.track.motion);
  }
}
