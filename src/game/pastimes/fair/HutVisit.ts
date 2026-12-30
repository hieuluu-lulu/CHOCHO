import { Vector3 } from 'three';
import { CHOI_CONFIG as CONFIG } from '../../../data/choi';
import { wrapAngle, yawTowards } from '../../entities/Fauna/AnimalBody';
import type { Spot } from '../../navigation/Spot';
import type { CollisionWorld } from '../../physics/CollisionWorld';
import { away, type Performer } from '../Pastime';
import { actIn, createHutActing, type HutActing } from './choiActing';
import { Climb, type ChoiHuts, type Place } from './ChoiHuts';
import type { ChoiShow } from './ChoiShow';
import type { FairPlace } from './FairPlace';

export interface VisitSources {
  readonly place: FairPlace;
  readonly world: CollisionWorld;
  readonly huts: ChoiHuts;
  readonly show: ChoiShow;
  /** Whether nobody of the village is in the way up into a hut any more. */
  readonly isClear: (hut: number) => boolean;
  /** Where from a hut the others are, and anh Hiệu at last: how far one turns one's head for them. */
  readonly looks: readonly (readonly number[])[];
  /** A foot on a rung of the ladder. */
  readonly onRung: () => void;
}

/** This close to the foot of the ladder they are there. */
const THERE = 0.12;
/** Farther than this from where they ought to be, somebody has put them elsewhere. */
const LOST = 3;
/** Rungs of a ladder. */
const RUNGS = 4;
/** So far to the side anh Hiệu may be in the picture; and so far the camera turns for him. */
const BESIDE = 0.61;
const TURNS = 0.44;
/** It comes round once somebody is so far up, and behind them as they turn to their seat. */
const COMES_ROUND = 0.3;
const TURNED = 0.72;
/** Somebody who walks has so much room to either side. */
const BODY = { radius: 0.25, step: 0.4, height: 1.2 } as const;

/**
 * The player on the way up into a hut, in it, and down again: they are moved by it, and it says
 * what they do with their body meanwhile. It knows nothing of the rules.
 */
export class HutVisit {
  readonly acting: HutActing = createHutActing(1);
  readonly #sources: VisitSources;
  readonly #climb = new Climb();
  /** Whose ladder it is; null while they are on their own feet. */
  #hut: number | null = null;
  #walks = false;
  #way: Spot[] = [];
  #clear = false;
  /** Since the player has struck by themselves; it is told of by the referee only later. */
  #struck = Infinity;
  #rung = 0;
  readonly #place: Place = { x: 0, z: 0, yaw: 0 };
  readonly #spot = new Vector3();
  readonly #velocity = new Vector3();

  constructor(sources: VisitSources) {
    this.#sources = sources;
  }

  /** Whether they are off the ground, on a ladder or in a hut. */
  get aloft(): boolean {
    return this.#climb.share > 0;
  }

  /** Whether they walk to the foot of a ladder, or stand there until it is free. */
  get walks(): boolean {
    return this.#walks;
  }

  get seated(): boolean {
    return this.#climb.seated;
  }

  /** Which hut they are in; null in none. */
  get hut(): number | null {
    return this.aloft ? this.#hut : null;
  }

  /**
   * The way the camera looks: straight over the lane, and only as far to the side as it takes to
   * see anh Hiệu; and from the lane at whoever climbs down. In between it goes by the side of the
   * hut on which no lantern hangs.
   */
  get outlook(): number | null {
    const hut = this.#sources.place.huts[this.#hut ?? -1];
    if (!hut || !this.aloft) return null;
    const { up, share } = this.#climb;
    if (up && share < COMES_ROUND) return null;
    if (up === share < TURNED) return hut.yaw + Math.PI / 2;
    if (!up) return hut.yaw + Math.PI;
    const him = this.#looks.at(-1) ?? 0;
    return hut.yaw + Math.sign(him) * Math.min(Math.max(Math.abs(him) - BESIDE, 0), TURNS);
  }

  /** They strike the mõ; how that was the referee says. */
  strike(): void {
    this.#struck = 0;
    if (this.hut !== null) this.#sources.show.rap(this.hut);
  }

  /** They are elsewhere now. */
  stop(): void {
    [this.#climb.share, this.#climb.up, this.#hut, this.#walks] = [0, false, null, false];
    this.#way = [];
    this.#struck = Infinity;
  }

  /** One step: `wanted` is the hut that is theirs; null if they are to be on the ground. */
  step(dt: number, player: Performer, wanted: number | null): void {
    const climb = this.#climb;
    this.#struck += dt;
    // Into another hut one gets only by way of the ground.
    climb.up = wanted !== null && (wanted === this.#hut || !this.aloft);
    if (!this.aloft) {
      if (wanted !== this.#hut) [this.#hut, this.#way] = [wanted, []];
      if (wanted === null) {
        this.#walks = false;
        return;
      }
      this.#walks = true;
      const clear = this.#sources.isClear(wanted);
      // Whoever still sits there needs the foot of the ladder to get down.
      if (clear !== this.#clear) [this.#clear, this.#way] = [clear, []];
      if (!this.#getThere(dt, player, wanted, clear) || !clear) return;
    }
    this.#climbAlong(dt, player);
  }

  get #looks(): readonly number[] {
    return this.#sources.looks[this.#hut ?? 0] ?? [];
  }

  /** On foot to the foot of the ladder. Returns whether they are there, with their face to it. */
  #getThere(dt: number, player: Performer, index: number, clear: boolean): boolean {
    const { place, huts } = this.#sources;
    const hut = place.huts[index];
    if (!hut) return false;
    const goal = clear ? huts.footOf(hut) : huts.queueAt(hut);
    const { position } = player;
    if (this.#way.length === 0) this.#way = this.#wayTo(position, goal);
    const next = this.#way[0] ?? goal;
    const [dx, dz] = [next.x - position.x, next.z - position.z];
    const left = Math.hypot(dx, dz);
    const by = Math.min(CONFIG.pace * dt, left);
    const share = left > 1e-4 ? by / left : 0;
    const [x, z] = [position.x + dx * share, position.z + dz * share];
    this.#spot.set(x, this.#sources.world.groundHeight(x, z, 0.1, position.y + 0.4), z);
    this.#velocity.set((dx * share) / dt, 0, (dz * share) / dt);
    if (left > THERE) player.carry(this.#spot, this.#velocity, yawTowards(dx, dz));
    else if (this.#way.length > 1) this.#way.shift();
    else {
      player.carry(this.#spot, this.#velocity, turned(player.facing, goal.yaw, dt * 9));
      return Math.abs(wrapAngle(goal.yaw - player.facing)) < 0.4;
    }
    return false;
  }

  /** Straight there; or by way of the lane, if there is a hut in between. */
  #wayTo(from: Spot, to: Spot): Spot[] {
    const { world, place } = this.#sources;
    const { radius, step, height } = BODY;
    if (world.isSegmentClear(from.x, from.z, to.x, to.z, radius, step, height)) return [to];
    const lane = place.hieu.x + Math.sign(to.x - place.hieu.x) * 1.2;
    return [{ x: lane, z: from.z }, { x: lane, z: to.z }, to];
  }

  #climbAlong(dt: number, player: Performer): void {
    const { place, huts, onRung } = this.#sources;
    const climb = this.#climb;
    const hut = place.huts[this.#hut ?? -1];
    // Put back where one starts from, for one.
    if (!hut || away(player.position, hut) > LOST) {
      this.stop();
      return;
    }
    this.#walks = false;
    climb.step(dt, CONFIG.climb);
    climb.at(hut, this.#place);
    const { x, z, yaw } = this.#place;
    this.#spot.set(x, huts.heightAt(x, z), z);
    player.carry(this.#spot, this.#velocity.set(0, 0, 0), yaw);
    const { rung } = climb;
    const step = rung === null ? 0 : Math.ceil(rung * RUNGS);
    if (step !== this.#rung && rung !== null) onRung();
    this.#rung = step;
    this.#act();
    if (!this.aloft) this.stop();
  }

  #act(): void {
    const { acting } = this;
    const climb = this.#climb;
    actIn(this.#sources.show, this.#hut ?? 0, this.#looks, acting);
    acting.rung = climb.rung;
    acting.sits = climb.sits;
    // In a room the others have heard it only now, and one does not strike twice for that.
    if (this.#struck < acting.struck + 0.9) acting.struck = this.#struck;
  }
}

/** So far from one heading towards another one. */
function turned(from: number, to: number, most: number): number {
  const turn = wrapAngle(to - from);
  return from + Math.min(Math.max(turn, -most), most);
}
