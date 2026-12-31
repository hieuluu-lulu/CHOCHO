import { Group, MathUtils, Vector3, type Camera, type Object3D } from 'three';
import type { Motion } from '../../../shared/motion';
import type { Cage } from '../../data/livestock';
import { Hands } from '../../game/entities/Figure/Hands';
import { CAUGHT } from '../../game/entities/Figure/stockPoses';
import type { Barnyard } from '../../game/entities/Livestock/Barnyard';
import type { LoosePig } from '../../game/entities/Livestock/LoosePig';
import type { Tool } from '../../game/entities/Player/HandTools';
import type { PlayerAnimator } from '../../game/entities/Player/PlayerAnimator';
import type { PlayerController } from '../../game/entities/Player/PlayerController';
import type { StockActing } from '../../game/entities/Player/StockGestures';
import { CarriedCage, type CageBearer } from '../../game/entities/Stock/CarriedCage';
import { DeedEffects, type DeedSeen } from '../../game/entities/Stock/DeedEffects';
import { toolOfDeed } from '../../game/entities/Stock/deedTools';
import { PigRope, tautAt, type Tethered } from '../../game/entities/Stock/PigRope';
import { Scatter } from '../../game/entities/Stock/Scatter';
import { StuffSounds } from '../../game/entities/Stock/StuffSounds';
import { YardProps } from '../../game/entities/Stock/YardProps';
import type { YardLoad, YardMoment } from '../../game/pastimes/stock/yardDeeds';
import type { Hear } from '../heist/HeistSounds';
import type { Counter } from '../TradeView';
import { FriendDeeds } from './FriendDeeds';
import type { StallShow } from './StallShow';
import { MissingThings, StockActor, toolOf } from './StockActors';
import type { StockFriend } from './StockStage';

/** Nobody makes out a bucket, or a grain, from farther away than this. */
const SIGHT = 42;
/** Nor the dust about a hen from farther than this. */
const BATHS = 22;

/** What the show is made from, as it is right now. */
export interface ShowSources {
  readonly player: PlayerController;
  readonly animator: PlayerAnimator;
  readonly random: () => number;
  readonly floorAt: (x: number, z: number) => number;
  readonly moment: () => YardMoment | null;
  readonly load: () => YardLoad | null;
  /** Whether there is bran in the bucket. */
  readonly full: () => boolean;
  readonly cage: () => Cage | null;
  /** The basket of the bicycle that the player rides; null on foot. */
  readonly basket: () => Object3D | null;
  /** Whether the cage is in the hands of whoever sells, or the player not to be seen. */
  readonly away: () => boolean;
  /** The player's own yard, and that in which somebody stands. */
  readonly own: () => Barnyard;
  readonly barns: () => Iterable<Barnyard>;
  readonly barnAt: (at: { readonly x: number; readonly z: number }) => Barnyard | null;
  readonly friends: () => readonly StockFriend[];
  readonly hear: Hear;
  /** O Lành's stall; null where there is none. */
  readonly stall: StallShow | null;
}

/** What is looked at from beside whoever does it, and not from behind their back. */
const WATCHED: readonly YardMoment['deed'][] = [
  ...(['uncage', 'strew', 'pour', 'gather', 'brood'] as const),
  ...(['wash', 'scratch', 'cage', 'push'] as const),
];
/** The camera stays there for so long after it, in seconds: more may come of it. */
const LINGERS = 0.7;

/** Whoever has a pig in their arms is no farther from the middle of it than this. */
const IN_ARMS = 0.75;
/** Whoever has the scoop this near to a jar has pushed its lid aside, this fast. */
const BY_JAR = 1;
const SLIDES = 11;
/** Up to this share of a deed it is made out from which side it is looked at. */
const TURNS = 0.35;

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };

/**
 * All that is to be seen of people who look after animals but for the animals: how they move, what
 * they have in their hands and what stands in the yards, the cage, the rope, and what flies about.
 */
export class StockShow {
  readonly object = new Group();
  readonly #sources: ShowSources;
  readonly #scatter: Scatter;
  readonly #effects: DeedEffects;
  readonly #friendDeeds: FriendDeeds;
  readonly #props = new YardProps();
  readonly #cage = new CarriedCage();
  readonly #ropes = new Map<number, PigRope>();
  readonly #hands = new Hands(1);
  readonly #me = new StockActor();
  readonly #others = new Map<number, StockActor>();
  readonly #actors: StockActor[] = [this.#me];
  readonly #missing = new MissingThings();
  /** The coats of those whom the player has caught, by their place in the cage; and of the next. */
  readonly #coats: (number | undefined)[] = [];
  #coat: number | undefined;
  #caged = 0;
  /** How far the lids of the jars with the bran have been pushed aside, from 0 to 1. */
  readonly #lids = new Map<Barnyard, number>();
  readonly #acting: Mutable<StockActing> = {
    ...{ deed: null, at: 0, high: 0.5, aside: 1, carries: null, taut: 0 },
  };
  readonly #seen: Mutable<DeedSeen> = {
    ...{ deed: 'strew', at: 0, before: 0, yaw: 0, floor: 0 },
    hands: this.#hands,
  };
  readonly #bearer: Mutable<CageBearer>;
  readonly #tethered: Mutable<Tethered> = { x: 0, y: 0, z: 0, yaw: 0, growth: 'grown' };
  readonly #eye = new Vector3();
  readonly #fist = new Vector3();
  readonly #feet = new Vector3();
  #tool: Tool | null = null;
  #watched: Counter | null = null;
  #lingers = 0;

  constructor(sources: ShowSources) {
    this.#sources = sources;
    const { random, floorAt, animator, player, hear } = sources;
    this.#scatter = new Scatter(random, new StuffSounds(hear));
    this.#effects = new DeedEffects(this.#scatter);
    this.#friendDeeds = new FriendDeeds(this.#effects, floorAt);
    this.#bearer = {
      ...{ feet: this.#feet, yaw: player.facing, pose: animator.pose, cage: null, basket: null },
      ...{ purpose: null, away: false, floorAt, eye: this.#eye, coats: this.#coats },
    };
    this.object.name = 'stock-show';
    this.object.add(this.#scatter.object, this.#props.object, this.#cage.object);
    if (sources.stall) this.object.add(sources.stall.object);
  }

  /** What the player does with their whole body. */
  get acting(): Readonly<StockActing> {
    return this.#acting;
  }

  /** What they have in their hands. */
  get tool(): Tool | null {
    return this.#tool;
  }

  /** Where the player stands for something that is looked at from beside them; else null. */
  get watched(): Counter | null {
    return this.#watched;
  }

  /** One simulation step, after everybody has moved. */
  step(dt: number): void {
    const { player, animator, moment, load, floorAt, barnAt } = this.#sources;
    const now = moment();
    this.#act(now, load());
    this.#recall(now);
    this.#tool = toolOfDeed(this.#acting);
    const { position, facing } = player;
    this.#me.feet.copy(position);
    this.#me.yaw = facing;
    const { carries } = this.#acting;
    const keeps = carries === 'bucket' || carries === 'empty-bucket' || carries === 'pole';
    const place = barnAt(position)?.place ?? null;
    this.#me.step(dt, this.#tool, keeps, place, this.#eye);
    if (now) {
      const seen = this.#seen;
      const { object } = this.#hands;
      object.position.copy(position);
      object.rotation.y = facing;
      this.#hands.take(animator.pose);
      seen.before = seen.deed === now.deed && seen.at <= now.share ? seen.at : 0;
      [seen.deed, seen.at, seen.yaw] = [now.deed, now.share, facing];
      seen.floor = floorAt(position.x, position.z);
      this.#effects.step(dt, seen);
    } else this.#seen.at = 0;
    this.#look(dt, now);
    this.#sources.stall?.step(dt);
    this.#follow(dt);
    this.#pushLids(dt);
    this.#letDown();
    for (const barn of this.#sources.barns())
      if (this.#isSeen(barn, BATHS))
        for (const { body } of barn.critters) this.#effects.bathe(body, dt);
    this.#scatter.step(dt);
  }

  /** Poses everything between the last two steps. */
  update(alpha: number, time: number, camera: Camera): void {
    const { player, floorAt, barns, own, cage, basket, away, stall } = this.#sources;
    this.#eye.copy(camera.position);
    this.#scatter.update();
    this.#feet.lerpVectors(player.previousPosition, player.position, alpha);
    const yaw = player.facingAt(alpha);
    const bearer = this.#bearer;
    [bearer.yaw, bearer.cage, bearer.basket, bearer.away] = [yaw, cage(), basket(), away()];
    const { deed } = this.#acting;
    bearer.purpose = deed === 'uncage' ? 'opens' : this.#tool === 'bait' ? 'catches' : null;
    this.#cage.update(bearer, time);
    stall?.update(alpha, time, this.#eye);
    this.#props.begin();
    for (const barn of barns()) {
      if (!this.#isSeen(barn, SIGHT)) continue;
      const out = barn === own() && this.#cage.isOut;
      const lid = this.#lids.get(barn) ?? 0;
      this.#props.furnish(barn.place, this.#missing.of(barn, this.#actors, out, lid), floorAt);
    }
    for (const actor of this.#actors) actor.show(this.#props, floorAt);
    this.#props.end();
    this.#drawRopes(yaw);
  }

  dispose(): void {
    this.#scatter.dispose();
    this.#props.dispose();
    this.#cage.dispose();
    for (const rope of this.#ropes.values()) rope.dispose();
    this.#sources.stall?.dispose();
  }

  /** Whether the middle of a yard is no farther from the camera than that. */
  #isSeen({ place }: Barnyard, far: number): boolean {
    const { minX, maxX, minZ, maxZ } = place.bounds;
    return Math.hypot(this.#eye.x - (minX + maxX) / 2, this.#eye.z - (minZ + maxZ) / 2) <= far;
  }

  /** Has the camera come round to where one sees what their hands do. */
  #look(dt: number, now: YardMoment | null): void {
    const shown = now !== null && WATCHED.includes(now.deed);
    this.#lingers = shown ? LINGERS : Math.max(this.#lingers - dt, 0);
    if (this.#lingers === 0 || (now && !shown)) this.#watched = null;
    else if (shown && !this.#watched) {
      const { position, facing } = this.#sources.player;
      this.#watched = { x: position.x, z: position.z, yaw: facing, floor: position.y };
    }
  }

  /** Whoever is caught looks the same in both hands, and in the cage, as in the yard. */
  #recall(now: YardMoment | null): void {
    const count = this.#sources.cage()?.count ?? 0;
    if (count === 0) this.#coats.length = 0;
    else if (count > this.#caged && now?.deed === 'cage') this.#coats[count - 1] = this.#coat;
    this.#caged = count;
    if (now?.deed !== 'cage' || now.share >= CAUGHT.shut) return;
    const { x, z } = now.at;
    let near = 1;
    for (const { id, slot, body } of this.#sources.own().animals) {
      if (id === 'pig' || slot !== now.slot || body.distanceTo(x, z) >= near) continue;
      near = body.distanceTo(x, z);
      this.#coat = body.coat;
    }
  }

  /** What the player is at, for their own animation. */
  #act(now: YardMoment | null, load: YardLoad | null): void {
    const { full, own, player, floorAt, barnAt } = this.#sources;
    const acting = this.#acting;
    acting.deed = now?.deed ?? null;
    acting.at = now?.share ?? 0;
    acting.caged = this.#cage.inHand;
    if (load === 'bucket') acting.carries = full() ? 'bucket' : 'empty-bucket';
    else acting.carries = load;
    const { x, z } = own().pig.body;
    const { position } = player;
    // By then the camera has come round, and one does not turn about in the middle of it.
    if (acting.at < TURNS)
      acting.aside =
        (this.#eye.x - position.x) * Math.cos(player.facing) <
        (this.#eye.z - position.z) * Math.sin(player.facing)
          ? 1
          : -1;
    acting.taut = load === 'rope' ? tautAt(Math.hypot(x - position.x, z - position.z)) : 0;
    if (now?.deed !== 'gather' && now?.deed !== 'brood') return;
    const place = barnAt(position)?.place;
    if (!place) return;
    const away = (nest: { readonly x: number; readonly z: number }): number =>
      Math.hypot(nest.x - now.at.x, nest.z - now.at.z);
    const { nest } = away(place.coop.nest) < away(place.hut.nest) ? place.coop : place.hut;
    acting.high = nest.y - floorAt(position.x, position.z);
  }

  /** What friends do in the yards, as far as their windows tell of it. */
  #follow(dt: number): void {
    const { friends, barnAt } = this.#sources;
    const here = friends();
    if (this.#others.size > 0)
      for (const seat of this.#others.keys())
        if (!here.some((friend) => friend.seat === seat)) this.#others.delete(seat);
    this.#actors.length = 1;
    for (const { seat, friend } of here) {
      const motion = friend?.track.motion;
      if (!motion) continue;
      const { x, y, z, facing } = motion;
      if (this.#eye.distanceTo(this.#fist.set(x, y, z)) > SIGHT) continue;
      let actor = this.#others.get(seat);
      if (!actor) this.#others.set(seat, (actor = new StockActor()));
      actor.feet.set(x, y, z);
      actor.yaw = facing;
      const barn = barnAt(motion);
      actor.step(dt, toolOf(motion.tool), false, barn?.place ?? null, this.#eye);
      this.#actors.push(actor);
      if (barn) this.#friendDeeds.step(dt, seat, motion, actor.tool);
    }
  }

  /** Whoever takes bran out of a jar pushes its lid aside for that. */
  #pushLids(dt: number): void {
    for (const barn of this.#sources.barns()) {
      const { bran } = barn.place;
      const isOpen = this.#actors.some(
        ({ tool, feet }) =>
          tool === 'scoop' && Math.hypot(feet.x - bran.x, feet.z - bran.z) < BY_JAR,
      );
      const before = this.#lids.get(barn) ?? 0;
      if (isOpen || before > 1e-3)
        this.#lids.set(barn, MathUtils.damp(before, isOpen ? 1 : 0, SLIDES, dt));
    }
  }

  /** Whoever has a pig in their arms and bends down with it puts it on its feet. */
  #letDown(): void {
    const { barns, friends, player, animator } = this.#sources;
    for (const { pig } of barns()) {
      pig.lowered = 0;
      if (pig.doing !== 'held') continue;
      const { x, z } = pig.body;
      const has = (at: { readonly x: number; readonly z: number }): boolean =>
        Math.hypot(at.x - x, at.z - z) < IN_ARMS;
      const motion = friends().find(({ friend }) => friend && has(friend.track.motion))?.friend
        ?.track.motion;
      const lean = has(player.position) ? animator.pose.lean : (motion?.lean ?? 0);
      pig.lowered = MathUtils.smoothstep(lean, 0, 0.6);
    }
  }

  /** From the player's hand to their pig, and from those of friends to theirs. */
  #drawRopes(yaw: number): void {
    const { own, animator, friends, load, stall } = this.#sources;
    for (const rope of this.#ropes.values()) rope.hide();
    const { pig } = own();
    if (pig.slot === null) stall?.untie();
    // Once it has been given away its rope is in the hand of whoever has it now.
    if (load() === 'rope' || (stall?.hasRope && pig.slot !== null))
      this.#span(-1, this.#feet, yaw, animator.pose, pig);
    for (const { seat, pig, friend } of friends()) {
      const motion = friend?.track.motion;
      if (!motion || pig.pig === 0 || toolOf(motion.tool) !== 'rope') continue;
      if (this.#eye.distanceTo(this.#feet.set(motion.x, motion.y, motion.z)) > SIGHT) continue;
      const { x, y, z, facing } = pig;
      const tethered = this.#tethered;
      [tethered.x, tethered.y, tethered.z] = [x, y, z];
      [tethered.yaw, tethered.growth] = [facing, 'grown'];
      this.#rope(seat, this.#feet, motion.facing, motion);
    }
  }

  #span(
    who: number,
    feet: Readonly<Vector3>,
    yaw: number,
    pose: PlayerAnimator['pose'],
    { body, growth }: LoosePig,
  ): void {
    const tethered = this.#tethered;
    [tethered.x, tethered.y, tethered.z] = [body.x, body.y, body.z];
    [tethered.yaw, tethered.growth] = [body.yaw, growth];
    this.#rope(who, feet, yaw, pose);
  }

  #rope(
    who: number,
    feet: Readonly<Vector3>,
    yaw: number,
    pose: PlayerAnimator['pose'] | Readonly<Motion>,
  ): void {
    let rope = this.#ropes.get(who);
    if (!rope) {
      rope = new PigRope();
      this.#ropes.set(who, rope);
      this.object.add(rope.object);
    }
    this.#hands.object.position.copy(feet);
    this.#hands.object.rotation.y = yaw;
    this.#hands.take(pose);
    const { floorAt } = this.#sources;
    const { x, z } = this.#tethered;
    const floor = floorAt((x + feet.x) / 2, (z + feet.z) / 2);
    const fist = this.#hands.at(1, this.#fist);
    if (who < 0) this.#sources.stall?.passOn(fist);
    rope.span(fist, this.#tethered, floor);
  }
}
