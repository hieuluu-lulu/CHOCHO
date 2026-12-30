import { MathUtils } from 'three';
import type { SpeakerId } from '../../../data/story';
import { STORY_CONFIG } from '../../../data/story';
import { moveTowardsAngle } from '../../../utils/moveTowardsAngle';
import type { Footing } from '../../navigation/Footway';
import type { Point3 } from '../../physics/CollisionWorld';
import { restingArms, type Arms } from '../Figure/dealPoses';
import { SideStep, type Passer } from '../Folk/SideStep';
import { Waking } from './Waking';

/** Where somebody of the village stands. */
export interface VillagerPlacement {
  readonly id: SpeakerId;
  readonly x: number;
  /** Height of what they stand on; the ground if left out. */
  readonly y?: number;
  readonly z: number;
  /** The way they face while nobody is near, around Y; 0 looks along negative Z. */
  readonly facing: number;
  /**
   * Whether they stand in the open and are in the way. Somebody behind a counter is not: the
   * counter is.
   */
  readonly solid: boolean;
  /**
   * Where their speech bubble shows while they have something new to say; over their head if
   * left out. For somebody under a roof that the bubble would vanish into.
   */
  readonly sign?: Point3;
  /** They sit there: so high over the floor, and so far behind the spot where they got up to it. */
  readonly seat?: { readonly height: number; readonly behind: number };
  /** What they do there while nobody comes near; they only stand there if left out. */
  readonly work?: 'hoe';
}

/** Where somebody of the village sleeps: where one stands to wake them. */
export interface VillagerBed extends VillagerPlacement {
  /**
   * How high above the floor they lie, their feet the way they face. Left out for whoever sleeps
   * behind a door, and is not to be seen.
   */
  readonly lies?: number;
}

/** How far a head turns to either side before the body has to follow. */
const HEAD_TURN = 1;
/** How fast a body turns to face somebody, in radians per second; and round a corner. */
const TURN_RATE = 2.6;
const CORNER_RATE = 5;
/** How far the body turns towards somebody: not all the way, the head does the rest. */
const BODY_SHARE = 0.75;
/** Without a word from whoever trades with them for so long, they put their hands down. */
const DEAL_TIME = 0.1;
/** They wave once the head can do what is left of the turn, with something to spare. */
const FACING = 0.9;
/** Whoever opens their door keeps so far from whoever knocks. */
const DOORSTEP = 0.75;

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };

/**
 * Somebody of the village: they stand where they stand, or walk where they are led, and turn to
 * look at whoever comes near. Simulation only; `VillagersView` shows them, and `VillagerRounds`
 * decides where they are.
 */
export class Villager {
  #home: VillagerPlacement;
  #placement: VillagerPlacement;
  /** What their arms do for somebody they trade with. */
  readonly arms = restingArms();
  /** How awake they are at night, and whoever has to be called to their door. */
  readonly waking = new Waking();
  /** So far along the wall they stand from the middle of their door. */
  #along = 0;
  /** One goes up to them, not to a counter. */
  readonly sells = false;
  /** Where one finds them to trade with them. */
  readonly post: Readonly<{ x: number; z: number; yaw: number }>;
  /** Where they are while they walk somewhere, and how fast they go right now. */
  readonly #way: Mutable<VillagerPlacement>;
  #speed = 0;
  /** How far they are out of the way of a bicycle that rings, and where that is. */
  readonly aside = new SideStep();
  readonly #beside: Mutable<VillagerPlacement>;
  /** Where they were a step ago. */
  readonly #previous: { x: number; y: number; z: number };
  #indoors = false;
  #dealing = 0;
  #facing: number;
  #previousFacing: number;
  #headYaw = 0;
  /** Counts up while they have somebody to look at, for a wave at the right moment. */
  #greeted = false;
  /** For how much longer they face whoever greeted them, and whether the wave is still to come. */
  #hailed = 0;
  #owesWave = false;
  /** For how much longer they look into a lens, and laugh; and where that is. */
  #smiling = 0;
  #laughing = 0;
  readonly #lens = { x: 0, y: 0, z: 0 };
  /** Where they sleep now; null while they are up. */
  #bed: VillagerBed | null = null;

  constructor(placement: VillagerPlacement) {
    this.#home = placement;
    this.#placement = placement;
    this.post = { x: placement.x, z: placement.z, yaw: placement.facing };
    const { id, x, y = 0, z, facing } = placement;
    this.#way = { id, x, y, z, facing, solid: false };
    this.#beside = { ...this.#way };
    this.#previous = { x, y, z };
    this.#facing = placement.facing;
    this.#previousFacing = placement.facing;
  }

  /** Whether they stand where they can be found every day. */
  get isHome(): boolean {
    return this.#placement === this.#home;
  }

  get bed(): VillagerBed | null {
    return this.#bed;
  }

  get asleep(): boolean {
    return this.#bed !== null;
  }

  /** Where they are now, also if that is only for as long as a bicycle passes. */
  get placement(): VillagerPlacement {
    return this.aside.active ? this.#beside : this.#placement;
  }

  /** Whether they have just heard a bell. */
  get alarmed(): boolean {
    return this.aside.alarmed;
  }

  /** One step out of somebody's way, or back; `floorAt` is how high the ground is over there. */
  makeRoom(dt: number, passer: Passer, floorAt: (x: number, z: number) => number): void {
    const { aside } = this;
    const [beside, previous] = [this.#beside, this.#previous];
    const { y = 0 } = this.#placement;
    [previous.x, previous.z] = [aside.atX, aside.atZ];
    previous.y = aside.out ? floorAt(previous.x, previous.z) : y;
    aside.step(dt, passer);
    [beside.x, beside.z, beside.facing] = [aside.atX, aside.atZ, aside.heading];
    beside.y = aside.out ? floorAt(beside.x, beside.z) : y;
    // Back again: from here on they stand where they always do.
    if (!aside.active) Object.assign(previous, { x: aside.fromX, y, z: aside.fromZ });
  }

  /** Whether there is a door between them and whoever comes: they have a bed that nobody sees. */
  get behindDoor(): boolean {
    return this.#indoors || (this.#bed !== null && this.#bed.lies === undefined);
  }

  /** Woken by somebody who stands there: they sit up, or come to the door. */
  rouse({ x, z }: { readonly x: number; readonly z: number }): void {
    this.waking.rouse();
    if (!this.behindDoor) return;
    const { x: atX, z: atZ, facing } = this.#placement;
    const [alongX, alongZ] = [Math.cos(facing), -Math.sin(facing)];
    const along = (x - atX) * alongX + (z - atZ) * alongZ;
    const ahead = Math.hypot(x - atX - along * alongX, z - atZ - along * alongZ);
    const room = Math.sqrt(Math.max(DOORSTEP ** 2 - ahead ** 2, 0));
    this.#along = Math.abs(along) >= room ? 0 : along - (along >= 0 ? room : -room);
  }

  /** One step of the night: once awake they look at whoever has woken them. */
  slumber(dt: number, player: Point3, kept: boolean): void {
    this.waking.step(dt, kept);
    const { x, z } = this.#placement;
    const towards = Math.atan2(x - player.x, z - player.z);
    const off = MathUtils.euclideanModulo(towards - this.#facing + Math.PI, Math.PI * 2) - Math.PI;
    const head = this.waking.up > 0 ? MathUtils.clamp(off, -HEAD_TURN, HEAD_TURN) : 0;
    this.#headYaw = MathUtils.damp(this.#headYaw, head, 8, dt);
  }

  /** Whether they are at home behind their door, up but not to be seen. */
  get indoors(): boolean {
    return this.#indoors;
  }

  /** What they do about the rain: run home, or hold up an umbrella; null while none falls on them. */
  rain: 'runs' | 'umbrella' | null = null;

  /** They sit at home, where one can walk in; see `VillagerRounds`. */
  atHome = false;

  /** They have come to the fair for the evening, and stand there. */
  atFair = false;

  /** Whether they are on their way somewhere, and how fast they walk right now. */
  get walking(): boolean {
    return this.#placement === this.#way;
  }

  get speed(): number {
    return this.aside.active ? this.aside.speed : this.#speed;
  }

  /** Whether they have somebody to attend to: whoever trades with them, greeted them, or rings. */
  get busy(): boolean {
    return this.#dealing > 0 || this.#hailed > 0 || this.aside.active;
  }

  /** Whether they get on with their work: with nobody near, where that is. */
  get working(): boolean {
    return this.#placement.work !== undefined && !this.#greeted && !this.busy;
  }

  /** From now on they are found somewhere else every day. */
  rehouse(home: VillagerPlacement): void {
    const { isHome } = this;
    this.#home = home;
    Object.assign(this.post, { x: home.x, z: home.z, yaw: home.facing });
    if (isHome) this.moveTo(home);
  }

  /** Good night: until they move somewhere else they lie there. */
  goToBed(bed: VillagerBed): void {
    this.moveTo(bed);
    this.#bed = bed;
  }

  /** In by their door, which `bed` lies behind, for the evening. */
  goInside(bed: VillagerBed): void {
    this.moveTo(bed);
    this.#indoors = true;
  }

  /** From now on they stand somewhere else. */
  moveTo(placement: VillagerPlacement): void {
    this.arriveAt(placement);
    this.#facing = placement.facing;
    this.#previousFacing = placement.facing;
    this.#headYaw = 0;
    this.#greeted = false;
    this.#hailed = 0;
    this.#owesWave = false;
  }

  /** They have walked there, and turn to where they look by and by. */
  arriveAt(placement: VillagerPlacement): void {
    this.aside.cancel();
    this.#bed = null;
    this.#indoors = false;
    this.atHome = false;
    this.atFair = false;
    this.waking.reset();
    this.#along = 0;
    this.#speed = 0;
    this.#placement = placement;
    const { x, y = 0, z } = placement;
    Object.assign(this.#previous, { x, y, z });
  }

  /** Off somewhere: from here on `walkTo` says where they are. */
  setOut({ x, z, yaw }: Readonly<Footing>, y: number): void {
    const turned = this.#indoors || this.#bed !== null;
    if (turned) this.moveTo(this.#way);
    else this.arriveAt(this.#way);
    Object.assign(this.#way, { x, y, z, facing: yaw });
    Object.assign(this.#previous, { x, y, z });
    if (turned) [this.#facing, this.#previousFacing] = [yaw, yaw];
  }

  /** One step on the way: they are here now, and it goes on that way. */
  walkTo({ x, z, yaw }: Readonly<Footing>, y: number, speed: number): void {
    const way = this.#way;
    Object.assign(this.#previous, { x: way.x, y: way.y, z: way.z });
    [way.x, way.y, way.z, way.facing] = [x, y, z, yaw];
    this.#speed = speed;
  }

  /** Where they are `alpha` of the way between the last two steps. */
  positionAt(alpha: number, out: { x: number; y: number; z: number }): void {
    const { lerp } = MathUtils;
    const { x, y = 0, z } = this.#placement;
    const { x: fromX, y: fromY, z: fromZ } = this.#previous;
    [out.x, out.y, out.z] = [lerp(fromX, x, alpha), lerp(fromY, y, alpha), lerp(fromZ, z, alpha)];
    out.x += Math.cos(this.#facing) * this.#along;
    out.z -= Math.sin(this.#facing) * this.#along;
  }

  /** For this step: they turn to the player, and their arms do this. */
  deal(arms: Readonly<Arms>): void {
    this.#dealing = DEAL_TIME;
    Object.assign(this.arms, arms);
    this.#hailed = Math.max(this.#hailed, DEAL_TIME * 2);
    this.#owesWave = false;
  }

  get facing(): number {
    return this.#facing;
  }

  /** Turn of the head against the body, to the left for positive. */
  get headYaw(): number {
    return this.#headYaw;
  }

  facingAt(alpha: number): number {
    return MathUtils.lerp(this.#previousFacing, this.#facing, alpha);
  }

  /** Somebody greets them: from a little farther than they look up by themselves. */
  hail(x: number, z: number): void {
    const { x: atX, z: atZ } = this.placement;
    if (Math.hypot(x - atX, z - atZ) > STORY_CONFIG.hailRange) return;
    this.#hailed = STORY_CONFIG.hailTime;
    this.#owesWave = true;
  }

  /** Something is going on over there, by the player: they turn to it for so many seconds. */
  watch(seconds: number): void {
    this.#hailed = seconds;
    this.#owesWave = false;
    this.#greeted = true;
  }

  /** Somebody takes a picture of them, from there: they turn to the lens and pose for so long. */
  smile({ x, z }: { readonly x: number; readonly z: number }, seconds: number): boolean {
    if (!this.canPose) return false;
    [this.#lens.x, this.#lens.z] = [x, z];
    this.#smiling = seconds;
    this.#hailed = Math.max(this.#hailed, seconds);
    this.#owesWave = false;
    this.#greeted = true;
    return true;
  }

  /** It is taken: they laugh about it for so long. */
  rejoice(seconds: number): void {
    if (this.#smiling > 0) this.#smiling = this.#laughing = seconds;
  }

  /** Whether they have a moment for a picture: in the street, or before their own table. */
  get canPose(): boolean {
    const away = this.behindDoor || this.asleep || this.walking || this.rain !== null;
    return !away && !this.aside.active && this.#dealing <= 0;
  }

  /** Whether they pose for a picture, and whether it has just been taken. */
  get posing(): 'smiles' | 'laughs' | null {
    if (this.#smiling <= 0) return null;
    return this.#laughing > 0 ? 'laughs' : 'smiles';
  }

  /**
   * One step. Returns true in the step in which they wave: when they have turned to somebody who
   * has just come near, or who greeted them.
   */
  update(dt: number, visitor: Point3): boolean {
    this.#previousFacing = this.#facing;
    const player = this.#smiling > 0 ? this.#lens : visitor;
    this.#smiling = Math.max(this.#smiling - dt, 0);
    this.#laughing = Math.max(this.#laughing - dt, 0);
    if (this.#dealing <= 0) {
      this.arms.hold = MathUtils.damp(this.arms.hold, 0, 14, dt);
      this.arms.reach = MathUtils.damp(this.arms.reach, 0, 14, dt);
      this.arms.busy = 0;
    }
    this.#dealing = Math.max(this.#dealing - dt, 0);
    const { x, z, facing: home } = this.placement;
    const [dx, dz] = [player.x - x, player.z - z];
    const hailed = this.#hailed > 0;
    const near = hailed || Math.hypot(dx, dz) <= STORY_CONFIG.attentionRange;
    const towards = Math.atan2(-dx, -dz);
    // How far round they would have to look, from the way they stand when alone.
    const off = MathUtils.euclideanModulo(towards - home + Math.PI, Math.PI * 2) - Math.PI;
    // Whoever is greeted turns all the way; whoever walks looks where they are going.
    const strides = this.speed > 0;
    const body = near && !strides ? home + off * (hailed ? 1 : BODY_SHARE) : home;
    const rate = strides ? CORNER_RATE : TURN_RATE * (hailed ? 2 : 1);
    this.#facing = moveTowardsAngle(this.#facing, body, rate * dt);
    const rest = near
      ? MathUtils.euclideanModulo(towards - this.#facing + Math.PI, Math.PI * 2) - Math.PI
      : 0;
    const head = MathUtils.clamp(rest, -HEAD_TURN, HEAD_TURN);
    this.#headYaw = MathUtils.damp(this.#headYaw, head, 8, dt);
    if (near && !this.#greeted) this.#owesWave = true;
    if (!near) this.#owesWave = false;
    this.#greeted = near;
    if (!this.#owesWave) this.#hailed = Math.max(this.#hailed - dt, 0);
    // Nobody waves with their back to whoever it is for.
    const waves = this.#owesWave && Math.abs(rest) < HEAD_TURN * FACING;
    if (waves) this.#owesWave = false;
    return waves;
  }
}

/** The collision of somebody who stands in the open: nobody walks through, or jumps onto, a person. */
export const VILLAGER_SOLID = { radius: 0.3, height: 2.4 } as const;
