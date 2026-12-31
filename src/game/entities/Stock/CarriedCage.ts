import { Group, MathUtils, Vector3, type Object3D } from 'three';
import { cageCode, type Cage } from '../../../data/livestock';
import { FIGURE_LOOKS } from '../../../data/figureLooks';
import { Hands } from '../Figure/Hands';
import { CAGE_BESIDE, CAGE_STANDS } from '../Figure/stockPoses';
import type { PlayerPose } from '../Player/PlayerAnimator';
import type { Coats } from '../Livestock/cagedAnimals';
import { HandCage } from './HandCage';
import { HeldAnimal } from './HeldAnimal';

/** Whoever has it, as they are drawn. */
export interface CageBearer {
  readonly feet: Readonly<Vector3>;
  readonly yaw: number;
  readonly pose: PlayerPose;
  /** Who sits in it; null once it is empty, or for whoever has none. */
  readonly cage: Cage | null;
  /** The coats of those in it, for whoever has been caught by its owner; see `cagedParts`. */
  readonly coats?: Coats;
  /** What they go down for: to let somebody out, or to catch somebody; null for anything else. */
  readonly purpose: 'opens' | 'catches' | null;
  /** The basket of the bicycle that they ride; null on foot. */
  readonly basket: Object3D | null;
  /** Whether it is somewhere else just now: in the hands of whoever sells, or not to be seen. */
  readonly away: boolean;
  /** How high the ground is at a spot. */
  readonly floorAt: (x: number, z: number) => number;
  /** From where it is all looked at. */
  readonly eye: Readonly<Vector3>;
}

/** On one's heels the hips are lower than this: then it stands on the ground. */
const LOW = 0.115;
/** Whoever has somebody in both hands holds up both forearms, so far from hanging down. */
const HOLDS = 1.35;
/** It is down after so many seconds, and once somebody lifts the lid it is open after so many. */
const TIMES = { down: 0.2, opens: 0.24 } as const;
/** From where the lid is lifted, seen from the middle of its floor, and how near a hand comes to it. */
const LID = { x: 0.15, y: 0.3, near: 0.16 } as const;
/** An empty one stays where it was left until one is this far away from it. */
const FORGOTTEN = 15;

/**
 * The bamboo cage that somebody takes home: in their left hand, in the basket of their bicycle, or on
 * the ground as soon as they are on their heels: before them if somebody is let out, where it opens
 * under their hand, and beside them for anything else. Whoever is caught is in their hands until they
 * are put in. All of it comes from their joints, so that friends see the same.
 */
export class CarriedCage {
  readonly object = new Group();
  readonly #view = new HandCage();
  readonly #caught = new HeldAnimal();
  readonly #hands = new Hands(FIGURE_LOOKS.player.scale);
  /** Where it stands; and from where it has been put there, or is taken up. */
  readonly #spot = new Vector3();
  readonly #from = new Vector3();
  #yaw = 0;
  #fromYaw = 0;
  #where: 'nowhere' | 'carried' | 'down' = 'nowhere';
  /** How long it has been on the ground, and how long its lid has been open. */
  #since = 0;
  #open = 0;
  /** Whether somebody is about to be put into it; who sat in it before that. */
  #waiting = false;
  #before: Cage | null = null;
  /** Whether whoever has been caught was held up: once one is down again they are in it. */
  #held = false;
  #inHand = false;
  #time = 0;
  readonly #lid = new Vector3();
  readonly #fist = new Vector3();

  constructor() {
    this.object.name = 'carried-cage';
    this.object.add(this.#view.object, this.#caught.object);
  }

  /** Whether it is out, and not in its place in the yard. */
  get isOut(): boolean {
    return this.#where !== 'nowhere';
  }

  /** Whether it hangs from their left hand, for all to see. */
  get inHand(): boolean {
    return this.#inHand;
  }

  update(who: CageBearer, time: number): void {
    const dt = MathUtils.clamp(time - this.#time, 0, 0.1);
    this.#time = time;
    const { cage, coats, pose, basket, eye, feet, yaw } = who;
    const catches = basket === null && who.purpose === 'catches';
    const low = basket === null && (-pose.bob > LOW || catches);
    if (this.#where !== 'down') {
      if (low && (cage !== null || catches)) this.#putDown(who);
      else this.#where = cage ? 'carried' : 'nowhere';
    } else if (!low && !(this.#waiting && this.#holds(pose))) {
      if (cage) this.#where = 'carried';
      else if (eye.distanceTo(this.#spot) > FORGOTTEN) this.#where = 'nowhere';
    }
    const caught = this.#where === 'down' && this.#waiting && this.#inHands(pose, cage, low);
    const { object } = this.#view;
    object.visible = this.#where !== 'nowhere' && !who.away;
    this.#caught.show(caught && !who.away ? cage : null, coats?.[(cage?.count ?? 1) - 1]);
    this.#inHand = object.visible && this.#where === 'carried' && basket === null;
    if (caught) this.#caught.hold(this.#hands, feet, yaw, pose, time);
    if (!object.visible) return;
    this.#view.fill(caught ? this.#before : cage, coats);
    if (this.#where === 'down') this.#stand(dt, this.#waiting || this.#isLifted(who));
    else if (basket) this.#view.ride(basket);
    else this.#view.hang(feet, yaw, pose, time);
  }

  /** It is gone, e.g. since its owner is. */
  clear(): void {
    this.#where = 'nowhere';
    this.#inHand = false;
  }

  dispose(): void {
    this.#view.dispose();
    this.#caught.dispose();
  }

  #holds({ leftArm, leftElbow, rightArm, rightElbow }: PlayerPose): boolean {
    return Math.min(leftArm + leftElbow, rightArm + rightElbow) > HOLDS;
  }

  /** Whether whoever has just been caught is still in both hands, and not yet in the cage. */
  #inHands(pose: PlayerPose, cage: Cage | null, low: boolean): boolean {
    if (cageCode(cage) === cageCode(this.#before)) return false;
    if (!low && this.#holds(pose)) this.#held = true;
    return !(this.#held && low);
  }

  /** Whether somebody has their hand under the edge of the lid, or had. */
  #isLifted({ feet, yaw, pose, purpose }: CageBearer): boolean {
    if (this.#open > 0 || purpose !== 'opens') return this.#open > 0;
    const { object } = this.#hands;
    object.position.copy(feet);
    object.rotation.y = yaw;
    this.#hands.take(pose);
    const { x, y, near } = LID;
    const lid = this.#lid.set(x * Math.cos(yaw), y, -x * Math.sin(yaw)).add(this.#spot);
    return this.#hands.at(1, this.#fist).distanceTo(lid) < near;
  }

  #putDown({ feet, yaw, floorAt, cage, purpose }: CageBearer): void {
    const carried = this.#where === 'carried';
    this.#where = 'down';
    this.#since = this.#open = 0;
    this.#waiting = purpose === 'catches';
    this.#before = cage;
    this.#held = false;
    const { x, z } = purpose === 'opens' ? CAGE_STANDS : CAGE_BESIDE;
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    this.#spot.set(feet.x + x * cos + z * sin, 0, feet.z - x * sin + z * cos);
    this.#spot.y = floorAt(this.#spot.x, this.#spot.z);
    // An empty one comes round from behind them: nobody has seen it in their hand.
    if (carried) this.#from.copy(this.#view.object.position);
    else this.#from.set(feet.x + sin * 0.2, feet.y + 0.2, feet.z + cos * 0.2);
    // The lid opens to the left, away from the hand that lifts it.
    this.#fromYaw = yaw;
    this.#yaw = yaw - Math.PI / 2;
  }

  #stand(dt: number, isLifted: boolean): void {
    this.#since += dt;
    const { down, opens } = TIMES;
    if (isLifted && this.#since > down) this.#open += dt;
    const share = MathUtils.smoothstep(this.#since, 0, down);
    const { x, y, z } = this.#spot;
    const { x: fromX, y: fromY, z: fromZ } = this.#from;
    const { lerp } = MathUtils;
    this.#view.stand(
      lerp(fromX, x, share),
      lerp(fromY, y, share),
      lerp(fromZ, z, share),
      lerp(this.#fromYaw, this.#yaw, share),
    );
    this.#view.open = MathUtils.smoothstep(this.#open, 0, opens);
  }
}
