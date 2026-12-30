import { MathUtils, Vector3 } from 'three';
import { PUPPY_BODY, PUPPY_WALK as WALK, type PuppyDoing } from '../../../data/puppy';
import type { Spot } from '../../navigation/Spot';
import type { CollisionWorld, Point3 } from '../../physics/CollisionWorld';
import { DogBody } from '../Dog/DogBody';
import { Trail } from './Trail';

/** Whoever a puppy belongs to, as far as it has to know. */
export interface PuppyOwner {
  /** Feet position. */
  readonly position: Vector3;
  readonly facing: number;
  /** Whether they swim: then it waits on the shore. */
  readonly swimming: boolean;
  /** What takes both of them along: a bicycle, with the puppy in its basket, or a boat. */
  readonly seat: 'basket' | 'boat' | null;
  readonly asleep: boolean;
  /** They have fallen into a ditch: it keeps its paws dry, and has something to say about it. */
  readonly tumbled?: boolean;
}

/** In a boat it sits so far to the right of them, and ahead. */
const BOAT = { aside: 0.4, ahead: 0.16 } as const;
/** A crumb is passed this close; at the spot where it is to do something it stops this close. */
const REACH = 0.38;
const ARRIVED = 0.16;
/** Water that is deeper than this it does not go into. */
const DEEP = 0.25;
/** Less than this in the time that is given means getting nowhere. */
const PROGRESS = 0.12;
/** Beside whoever gets off something, in one of these directions from the way they face. */
const ASIDE = [Math.PI * 0.75, -Math.PI * 0.75, Math.PI / 2, -Math.PI / 2, Math.PI, 0] as const;
const ASIDE_REACH = 0.62;
/** Out of a bicycle that falls over it jumps this far, clear of the wheels. */
const JUMP_REACH = 1.6;
/** So high over the ground it sits in a basket, and so far ahead of the saddle. */
const IN_BASKET = { y: 0.55, ahead: 0.42 } as const;
/** It turns to whoever it looks at once they are this far to one side. */
const TURN_FROM = 0.35;
/** It faces what it is about to do something with when it is off by no more than this. */
const FACING = 0.15;
/** The turns that it makes when it spins, and the way it goes to a spot: no slower than this. */
const SPINS = 2;
const ERRAND_SPEED = 2.6;

/** Something it does at a spot: it goes there, does it for a while, and is itself again. */
interface Errand {
  readonly x: number;
  readonly z: number;
  readonly doing: PuppyDoing;
  readonly seconds: number;
  /** What it looks at there. */
  readonly look: Spot;
  /** For how long it has been on the way. */
  way: number;
}

/**
 * How a puppy gets about. It follows whoever it belongs to along the way that they went, sits
 * down when they stand still, and lies down when that takes long. It rides in the basket of
 * their bicycle and beside them in a boat, waits on the shore while they swim, and hops over what
 * they have jumped over. Left behind for good it turns up again where nobody looks. Pure
 * simulation with a fixed step; the dogs of the village take no notice of it.
 */
export class PuppyWalker {
  readonly body: DogBody;
  /** Told of the moment at which it begins to do something. */
  onBegin: ((doing: PuppyDoing) => void) | null = null;
  readonly #world: CollisionWorld;
  readonly #sees: (x: number, z: number) => boolean;
  /** Where it sleeps at home. */
  readonly #den: Spot;
  readonly #trail = new Trail(WALK.crumbs);
  readonly #lastSeen = new Vector3();
  readonly #spot = new Vector3();
  readonly #look = new Vector3();
  #doing: PuppyDoing = 'sits';
  /** For how much longer it does something that it has been asked for, and how long that takes. */
  #left = 0;
  #lasts = 0;
  #errand: Errand | null = null;
  /** What it looks at while it does something; null for whoever it belongs to. */
  #sight: Spot | null = null;
  #hop: {
    readonly from: Vector3;
    readonly to: Vector3;
    readonly facing: number;
    readonly height: number;
    /** How long it takes, and for how long it has been in the air. */
    readonly lasts: number;
    time: number;
  } | null = null;
  #follows = false;
  #idle = 0;
  /** Since when it has got nowhere, and from where. */
  #still = 0;
  #stillX = 0;
  #stillZ = 0;
  /** For how long it has been left behind. */
  #lost = 0;
  #apart = false;
  /** Whether they have gone through deep water since the last crumb. */
  #swam = false;
  #riding = false;
  /** Whether somebody plays with it: then it keeps sitting before them. */
  attends = false;

  /** `sees` tells whether the player would see something that is at a spot. */
  constructor(world: CollisionWorld, den: Spot, sees: (x: number, z: number) => boolean) {
    this.#world = world;
    this.#den = den;
    this.#sees = sees;
    this.body = new DogBody(world, PUPPY_BODY, den.x, den.z, 0, PUPPY_BODY.climb);
  }

  get doing(): PuppyDoing {
    return this.#doing;
  }

  /** Whether it is in the middle of something that it was asked for. */
  get busy(): boolean {
    return this.#left > 0 || this.#errand !== null;
  }

  /** Whether it sits in the basket of a bicycle or in a boat. */
  get riding(): boolean {
    return this.#riding;
  }

  /** Does something right here, for so long. */
  perform(doing: PuppyDoing, seconds: number): void {
    this.#errand = null;
    this.#sight = null;
    this.#begin(doing, seconds);
  }

  /** Goes to a spot and does something there, looking at another one. */
  goAndDo(spot: Spot, doing: PuppyDoing, seconds: number, look: Spot): void {
    this.#errand = { x: spot.x, z: spot.z, doing, seconds, look, way: 0 };
    this.#left = 0;
  }

  /** It is where whoever it belongs to is, at once: beside them, or in its bed at home. */
  appear(owner: PuppyOwner, along: boolean): void {
    this.#forget();
    this.#lastSeen.copy(owner.position);
    if (along) this.#sitBeside(owner);
    else this.#goToBed();
  }

  /** One simulation step. `along`: whether it comes along, or waits at home. */
  step(dt: number, owner: PuppyOwner, along: boolean): void {
    const moved = Math.hypot(
      owner.position.x - this.#lastSeen.x,
      owner.position.z - this.#lastSeen.z,
    );
    const pace = moved / dt;
    this.#lastSeen.copy(owner.position);
    // Whoever has been put somewhere else has it with them.
    if (moved > WALK.leap && along) {
      this.#forget();
      this.#sitBeside(owner);
    }
    if (along && owner.seat !== null) {
      this.#ride(owner);
      return;
    }
    if (this.#riding) {
      this.#riding = false;
      this.#forget();
      if (owner.tumbled === true) this.#jumpOff(owner);
      else this.#sitBeside(owner);
    }
    if (along) this.#note(owner);
    else this.#trail.clear();

    if (this.#hop) this.#fly(dt);
    else if (this.#left > 0) this.#perform(dt, owner.position);
    else if (this.#errand) this.#run(dt, this.#errand);
    else if (!along) this.#stayHome(dt, owner);
    else this.#follow(dt, owner, pace);
  }

  /** Beside whoever has got off something, or has just been put here, wherever there is room. */
  #sitBeside({ position, facing }: PuppyOwner, reach: number = ASIDE_REACH): void {
    const { x, y, z } = position;
    const { radius, climb, height } = PUPPY_BODY;
    const spot = this.#spot.copy(position);
    for (const aside of ASIDE) {
      const heading = facing + aside;
      const [sideX, sideZ] = [x - Math.sin(heading) * reach, z - Math.cos(heading) * reach];
      if (!this.#world.isCircleFree(sideX, sideZ, radius, y + climb, y + height)) continue;
      const floor = this.#world.groundHeight(sideX, sideZ, radius, y + climb);
      // Not down from a jetty, or off a wall.
      if (y - floor > climb) continue;
      const place = { x: sideX, y: floor, z: sideZ };
      // Nor over a fence, however far it can jump.
      if (reach > ASIDE_REACH && !this.#isOpen(position, place)) continue;
      spot.copy(place);
      break;
    }
    this.body.placeAt(spot, facing);
    this.#doing = 'sits';
  }

  /** Out of the basket in one bound, onto dry land behind whoever flies on without it. */
  #jumpOff(owner: PuppyOwner): void {
    const { facing } = this.body;
    const { y, ahead } = IN_BASKET;
    const from = this.body.position.clone();
    from.x -= Math.sin(facing) * ahead;
    from.y += y;
    from.z -= Math.cos(facing) * ahead;
    this.#sitBeside(owner, JUMP_REACH);
    const to = this.body.position.clone();
    this.body.placeAt(from, facing);
    this.#hopTo(to);
  }

  /** In its bed, wherever it was. */
  #goToBed(): void {
    const { x, z } = this.#den;
    const { radius, climb } = PUPPY_BODY;
    const land = this.#world.terrainHeight(x, z);
    const y = this.#world.groundHeight(x, z, radius, land + climb);
    this.body.placeAt({ x, y, z }, this.body.facing);
    this.#doing = 'rests';
  }

  #ride({ position, facing, seat }: PuppyOwner): void {
    if (!this.#riding) this.#forget();
    this.#riding = true;
    this.#doing = 'rides';
    const spot = this.#spot.copy(position);
    if (seat === 'boat') {
      spot.x += Math.cos(facing) * BOAT.aside - Math.sin(facing) * BOAT.ahead;
      spot.z += -Math.sin(facing) * BOAT.aside - Math.cos(facing) * BOAT.ahead;
    }
    this.body.glideTo(spot, facing);
  }

  /** Lays the next crumb of the way that its owner goes, on the ground below them. */
  #note({ position, swimming, tumbled }: PuppyOwner): void {
    if (swimming || tumbled === true) {
      this.#swam = true;
      return;
    }
    const { last } = this.#trail;
    const from = last ?? this.body.position;
    const away = Math.hypot(position.x - from.x, position.z - from.z);
    if (away < WALK.crumb) return;
    const { radius, climb } = PUPPY_BODY;
    const crumb = this.#spot.copy(position);
    crumb.y = this.#world.groundHeight(position.x, position.z, radius, position.y + climb / 2);
    if (this.#world.depthOver(crumb) > DEEP) {
      this.#swam = true;
      return;
    }
    const carried = away > WALK.gap && (this.#swam || last !== null);
    this.#swam = false;
    if (carried && !this.#isOpen(from, crumb)) {
      // They have swum, or been carried: from here on it is another way.
      this.#trail.clear();
      this.#apart = true;
    }
    if (!this.#trail.add(crumb)) this.#apart = true;
  }

  /** Whether it can run from one spot to another just like that: over dry land, past nothing solid. */
  #isOpen(from: Point3, to: Point3): boolean {
    const distance = Math.hypot(to.x - from.x, to.z - from.z);
    if (distance > WALK.across) return false;
    const { radius, climb, height } = PUPPY_BODY;
    const low = Math.max(from.y, to.y) + climb;
    if (!this.#world.isSegmentClear(from.x, from.z, to.x, to.z, radius, low, low + height))
      return false;
    const spot = this.#look;
    const parts = Math.ceil(distance / WALK.crumb);
    for (let part = 0; part <= parts; part += 1) {
      const share = part / parts;
      spot.x = MathUtils.lerp(from.x, to.x, share);
      spot.z = MathUtils.lerp(from.z, to.z, share);
      spot.y = this.#world.groundHeight(spot.x, spot.z, radius, low);
      if (this.#world.depthOver(spot) > DEEP) return false;
    }
    return true;
  }

  #follow(dt: number, owner: PuppyOwner, pace: number): void {
    const { x, z } = this.body.position;
    const away = Math.hypot(owner.position.x - x, owner.position.z - z);
    const trail = this.#trail;
    if (this.#apart && away < WALK.gap * 2) this.#apart = false;
    if (this.#apart && trail.length > 0) {
      this.#lost += dt;
      if (this.#turnUp()) return;
    }
    if (away > WALK.start) this.#follows = true;
    trail.pass(x, z, REACH);
    // Close by as the crow flies, but not yet round the corner.
    const way = trail.length * WALK.crumb;
    const near = away < WALK.stop && way < WALK.stop * 3;
    // Whoever walks on is walked with; it stops when they do.
    const waits = trail.length === 0 && (owner.swimming || owner.tumbled === true);
    if ((near && pace < WALK.slowest / 2) || waits || this.#apart) {
      this.#follows = false;
      if (near) trail.clear();
    }
    if (!this.#follows) {
      this.#wait(dt, owner);
      return;
    }
    this.#idle = 0;
    this.#doing = 'follows';
    const next = trail.at(0) ?? owner.position;
    const top = Math.max(WALK.fastest, pace * WALK.lead);
    const behind = (near ? away : Math.max(away, way)) - WALK.stop;
    const eager = Math.max(pace, WALK.slowest) + behind * (behind > 0 ? WALK.eager : WALK.shy);
    this.body.moveTowards(dt, next.x, next.z, MathUtils.clamp(eager, 0, top));
    if (behind > 0 && this.#isStuck(dt)) this.#hopTo(trail.at(1) ?? next);
  }

  /** Nobody goes anywhere: it sits, looks about, lies down and falls asleep, as time goes by. */
  #wait(dt: number, { position, asleep }: PuppyOwner): void {
    this.#idle += dt;
    this.#still = 0;
    if (this.attends) this.#idle = 0;
    const tired = asleep ? this.#idle + WALK.asleep : this.#idle;
    if (tired > WALK.asleep) this.#doing = 'sleeps';
    else if (tired > WALK.tired) this.#doing = 'lies';
    else this.#doing = tired > WALK.bored ? 'rests' : 'sits';
    const looks = this.#doing === 'sits';
    if (looks && Math.abs(this.body.bearingTo(position.x, position.z)) > TURN_FROM)
      this.body.turnTowards(dt, position.x, position.z);
    else this.body.halt(dt);
  }

  /** It waits in its bed, and looks up when somebody comes. */
  #stayHome(dt: number, owner: PuppyOwner): void {
    const { x, z } = this.body.position;
    if (Math.hypot(this.#den.x - x, this.#den.z - z) <= ARRIVED * 2) {
      const { position } = owner;
      const visited = Math.hypot(position.x - x, position.z - z) < WALK.start * 2;
      if (visited) this.#idle = Math.min(this.#idle, WALK.bored);
      this.#wait(dt, owner);
      return;
    }
    this.#doing = 'follows';
    this.body.moveTowards(dt, this.#den.x, this.#den.z, ERRAND_SPEED, ARRIVED);
    if (this.#isStuck(dt)) this.#hopTo({ ...this.#den, y: this.body.position.y });
  }

  /** On the way to the spot where it is to do something. */
  #run(dt: number, errand: Errand): void {
    const { x, z } = this.body.position;
    errand.way += dt;
    const away = Math.hypot(errand.x - x, errand.z - z);
    if (away > ARRIVED && errand.way < WALK.patience / 3) {
      this.#doing = 'follows';
      this.body.moveTowards(dt, errand.x, errand.z, ERRAND_SPEED, ARRIVED / 2);
      if (this.#isStuck(dt)) errand.way = WALK.patience;
      return;
    }
    // It has come round to what is there before it begins.
    if (Math.abs(this.body.bearingTo(errand.look.x, errand.look.z)) > FACING) {
      this.#doing = 'sits';
      this.body.turnTowards(dt, errand.look.x, errand.look.z);
      return;
    }
    this.#errand = null;
    this.#sight = errand.look;
    if (errand.seconds > 0) this.#begin(errand.doing, errand.seconds);
    else this.#idle = 0;
  }

  #begin(doing: PuppyDoing, seconds: number): void {
    this.#doing = doing;
    this.#left = seconds;
    this.#lasts = seconds;
    this.#idle = 0;
    this.#follows = false;
    this.onBegin?.(doing);
  }

  #perform(dt: number, owner: Spot): void {
    const { body } = this;
    this.#left -= dt;
    this.#idle = 0;
    if (this.#doing === 'spins') {
      const spin = (SPINS * Math.PI * 2) / this.#lasts;
      body.glideTo(body.position, body.facing + spin * dt);
      return;
    }
    const looks = this.#doing !== 'eats' && this.#doing !== 'lies';
    const { x, z } = this.#sight ?? owner;
    if (looks && Math.abs(body.bearingTo(x, z)) > TURN_FROM) body.turnTowards(dt, x, z);
    else body.halt(dt);
  }

  /** Whether it has got nowhere for a while. */
  #isStuck(dt: number): boolean {
    const { x, z } = this.body.position;
    this.#still += dt;
    if (Math.hypot(x - this.#stillX, z - this.#stillZ) > PROGRESS) {
      this.#still = 0;
      [this.#stillX, this.#stillZ] = [x, z];
    }
    return this.#still > WALK.stuck;
  }

  /** Over whatever is in the way, with one bound. */
  #hopTo({ x, y, z }: Point3): void {
    const from = this.body.position.clone();
    const facing = Math.atan2(from.x - x, from.z - z);
    const { hop } = WALK;
    // As high as it takes to get over what stands between here and there.
    let top = Math.min(from.y, y);
    for (const share of [0.25, 0.5, 0.75]) {
      const [overX, overZ] = [MathUtils.lerp(from.x, x, share), MathUtils.lerp(from.z, z, share)];
      const reach = from.y + hop.most;
      top = Math.max(top, this.#world.groundHeight(overX, overZ, PUPPY_BODY.radius, reach));
    }
    const height = MathUtils.clamp(top - Math.min(from.y, y) + hop.spare, hop.height, hop.most);
    const lasts = hop.time * Math.sqrt(height / hop.height);
    this.#hop = { from, to: new Vector3(x, y, z), facing, height, lasts, time: 0 };
    this.#still = 0;
  }

  #fly(dt: number): void {
    const hop = this.#hop;
    if (!hop) return;
    hop.time += dt;
    const share = MathUtils.clamp(hop.time / hop.lasts, 0, 1);
    const spot = this.#spot.lerpVectors(hop.from, hop.to, share);
    const speed = hop.from.distanceTo(hop.to) / hop.lasts;
    spot.y += Math.sin(share * Math.PI) * hop.height;
    this.#doing = 'follows';
    this.body.glideTo(spot, hop.facing, speed);
    if (share >= 1) this.#hop = null;
  }

  /** Left behind, it is suddenly there again, on the way behind them, where nobody looks. */
  #turnUp(): boolean {
    const { x, z } = this.body.position;
    const late = this.#lost > WALK.patience;
    if (!late && this.#sees(x, z)) return false;
    for (let index = 0; index < this.#trail.length; index += 1) {
      const crumb = this.#trail.at(index);
      if (!crumb || (!late && this.#sees(crumb.x, crumb.z))) continue;
      this.body.placeAt(crumb, this.body.facing);
      for (let passed = 0; passed <= index; passed += 1) this.#trail.drop();
      this.#apart = false;
      this.#lost = 0;
      this.#follows = true;
      return true;
    }
    return false;
  }

  #forget(): void {
    this.#trail.clear();
    this.#errand = null;
    this.#hop = null;
    this.#left = 0;
    this.#lost = 0;
    this.#still = 0;
    this.#idle = 0;
    this.#apart = false;
    this.#swam = false;
    this.#follows = false;
  }
}
