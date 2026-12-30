import type { Camera, DataTexture, Object3D } from 'three';
import type { ExpressionId } from '../../../data/expressions';
import { HEIST_KID_LOOKS, HEIST_VICTIM_LOOKS } from '../../../data/heistFolk';
import type { Drenchable } from '../../pastimes/group/Homegoers';
import type { HeistPlace } from '../../pastimes/heist/HeistPlace';
import { holeShare } from '../../pastimes/heist/holeShare';
import {
  bareActOf,
  goHopping,
  ON,
  putOnSandal,
  SHOE_TIME,
  showOff,
  type BareAct,
} from '../Figure/barefootPoses';
import {
  catchBreath,
  crawl,
  crouch,
  dangleFish,
  holdHead,
  peerOver,
  runScared,
  TAKE_TIME,
  TAKEN,
  takePair,
  WAVE_TIME,
  WHISTLE_TIME,
  whistleOut,
} from '../Figure/heistPoses';
import { jumpForJoy } from '../Figure/hidePoses';
import { tiptoe } from '../Figure/raidPoses';
import { WalkerCrew, type Gait, type Unseen } from '../Folk/WalkerCrew';
import type { FolkPose } from '../Folk/folkPoses';
import type { BoneOf } from './BoneOf';
import { VICTIM_PAIRS, wornSandal } from './sandalPairs';
import type { ShownKid, ShownVictim } from './ShownCrew';

/** Dượng Thể has cut himself a stick. */
export const LEANS = 2;
/** A child that runs faster than this in a round runs for its life, if nobody says otherwise. */

const BARE_FEELINGS: Readonly<Record<BareAct, ExpressionId>> = {
  hop: 'straining',
  look: 'crying',
  wring: 'upset',
  call: 'scolding',
};

export interface HeistCrewShown {
  readonly place: HeistPlace;
  readonly kids: readonly ShownKid[];
  readonly victims: readonly ShownVictim[];
  readonly drenched: Drenchable;
}

/** The two children who help, and the three who wait with one bare foot, and all that they do. */
export class HeistCrewView {
  readonly #shown: HeistCrewShown;
  readonly #crew: WalkerCrew;
  readonly #kidCount: number;
  /** Since when somebody has waved the fish, by the order of the children. */
  readonly #waves: number[];

  constructor(
    shown: HeistCrewShown,
    tones: DataTexture,
    heightAt: (x: number, z: number) => number,
  ) {
    this.#shown = shown;
    const { kids, victims, drenched } = shown;
    this.#kidCount = kids.length;
    this.#waves = kids.map(() => Infinity);
    this.#crew = new WalkerCrew(
      'heist-crew',
      [...kids, ...victims].map(({ body }) => body),
      [...HEIST_KID_LOOKS, ...HEIST_VICTIM_LOOKS],
      tones,
      heightAt,
      [
        ...kids.map(() => []),
        ...VICTIM_PAIRS.map((pair, index) =>
          wornSandal(pair, HEIST_VICTIM_LOOKS[index]?.scale ?? 1),
        ),
      ],
      drenched,
    );
  }

  get object(): Object3D {
    return this.#crew.object;
  }

  setOutlineDistance(distance: number): void {
    this.#crew.setOutlineDistance(distance);
  }

  /** A child has waved the fish. */
  wave(who: number): void {
    const index = this.#shown.kids.findIndex((kid) => kid.who === who);
    if (index >= 0) this.#waves[index] = 0;
  }

  step(dt: number): void {
    this.#crew.step(dt);
    this.#waves.forEach((since, index) => {
      this.#waves[index] = since + dt;
    });
  }

  /** The children come first, and then those who wait. */
  update(alpha: number, camera: Camera, isGone: Unseen): void {
    this.#crew.update(alpha, camera, false, this.#pose, this.#feeling, isGone);
  }

  /** Where the bones of a child are, by its number in the game; null if nobody sees it. */
  bonesOfKid(who: number): BoneOf | null {
    return this.#bonesOf(this.#shown.kids.findIndex((kid) => kid.who === who));
  }

  /** And of those who wait, by their order. */
  bonesOfVictim(index: number): BoneOf | null {
    return this.#bonesOf(this.#kidCount + index);
  }

  /** The pair that a child has its hands on, though it is not in its arms yet. */
  grabbed(who: number): number | null {
    const kid = this.#shown.kids.find((one) => one.who === who);
    if (kid?.mood !== 'taking' || kid.since < TAKEN[0] * TAKE_TIME) return null;
    return kid.target;
  }

  /** How far somebody has got with their sandal. */
  fitting(index: number): 'bare' | 'fitting' | 'shod' {
    const victim = this.#shown.victims[index];
    if (!victim) return 'bare';
    const { mood, since, shod } = victim;
    if (mood === 'shoeing') return since < ON * SHOE_TIME ? 'fitting' : 'shod';
    return shod || mood === 'joy' ? 'shod' : 'bare';
  }

  dispose(): void {
    this.#crew.dispose();
  }

  #bonesOf(index: number): BoneOf | null {
    if (index < 0) return null;
    const torso = this.#crew.boneOf(index, 'torso');
    if (!torso || torso.getMaxScaleOnAxis() < 1e-3) return null;
    return (bone) => this.#crew.boneOf(index, bone);
  }

  readonly #feeling = (index: number): ExpressionId => {
    const { kids, victims } = this.#shown;
    const kid = kids[index];
    if (kid) return this.#feelingOf(kid);
    const victim = victims[index - this.#kidCount];
    if (!victim) return 'calm';
    const { mood } = victim;
    if (mood === 'joy') return 'beaming';
    if (mood === 'shoeing') return victim.since < ON * SHOE_TIME ? 'eager' : 'happy';
    if (this.fitting(index - this.#kidCount) === 'shod') return 'happy';
    return mood === 'hopping' ? BARE_FEELINGS[bareActOf(this.#crew.clockOf(index))[0]] : 'upset';
  };

  #feelingOf(kid: ShownKid): ExpressionId {
    if (kid.flees) return kid.walks ? 'yelping' : 'breathless';
    switch (kid.mood) {
      case 'luring':
        return 'cheeky';
      case 'watching':
        return 'curious';
      case 'whistling':
        return 'breathless';
      case 'creeping':
        return 'focused';
      case 'taking':
        return 'determined';
      case 'joy':
        return 'laughing';
      case 'slump':
        return 'upset';
      case 'running':
        return 'eager';
      case 'idle':
        return 'happy';
    }
  }

  readonly #pose = (index: number, pose: FolkPose, gait: Readonly<Gait>): void => {
    const { kids, victims } = this.#shown;
    const clock = this.#crew.clockOf(index);
    const kid = kids[index];
    if (kid) this.#poseKid(kid, index, pose, gait, clock);
    const victim = victims[index - this.#kidCount];
    if (victim) this.#poseVictim(victim, index - this.#kidCount, pose, clock);
  };

  #poseKid(
    kid: ShownKid,
    index: number,
    pose: FolkPose,
    { stride, pace }: Readonly<Gait>,
    clock: number,
  ): void {
    const { mood, since } = kid;
    const come = Math.min(since * 5, 1);
    const moves = Math.min(pace, 1);
    switch (mood) {
      case 'luring':
        dangleFish(pose, clock, Math.min((this.#waves[index] ?? Infinity) / WAVE_TIME, 1), come);
        break;
      case 'watching':
        peerOver(pose, clock, come);
        break;
      case 'whistling':
        whistleOut(pose, Math.min(since / WHISTLE_TIME, 1), Math.min(since * 8, 1));
        break;
      case 'creeping':
        // On their way to the heap and back; or they wait before the hole.
        if (kid.walks) tiptoe(pose, moves > 0.1 ? stride : clock * 0.7, moves, 1);
        else crouch(pose, clock, come);
        break;
      case 'taking':
        takePair(pose, Math.min(since / TAKE_TIME, 1), 1);
        break;
      case 'joy':
        jumpForJoy(pose, clock);
        break;
      case 'slump':
        holdHead(pose, clock, come);
        break;
      case 'running':
        if (kid.flees) runScared(pose, clock, come);
        break;
      case 'idle':
        // Safe and out of breath, until the dogs have calmed down.
        if (kid.flees) catchBreath(pose, clock);
        break;
    }
    const low = holeShare(this.#shown.place, kid.body);
    if (low > 0) crawl(pose, stride, moves, low);
  }

  #poseVictim(victim: ShownVictim, index: number, pose: FolkPose, clock: number): void {
    const { mood, since } = victim;
    const leans = index === LEANS;
    if (mood === 'hopping') goHopping(pose, clock, leans);
    else if (mood === 'shoeing') putOnSandal(pose, since / SHOE_TIME, leans);
    else if (mood === 'joy') showOff(pose, clock, leans);
  }
}
