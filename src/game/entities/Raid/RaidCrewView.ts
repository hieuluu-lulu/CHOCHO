import { Group, Vector3, type Camera, type DataTexture } from 'three';
import type { ExpressionId } from '../../../data/expressions';
import { createFolkLook, type FolkLook } from '../../../data/folk';
import { GRANNY_LOOK, RAID_CONFIG, RAID_KIDS } from '../../../data/raid';
import { RAID_RULES } from '../../../../shared/gardenRaid';
import type { Drenchable } from '../../pastimes/group/Homegoers';
import type { Granny, GrannyMood } from '../../pastimes/raid/Granny';
import type { RaidCrew } from '../../pastimes/raid/RaidCrew';
import type { Raider } from '../../pastimes/raid/Raider';
import { jumpForJoy, pointAhead } from '../Figure/hidePoses';
import {
  foldArms,
  hugLoad,
  laugh,
  lookOut,
  nodOff,
  pant,
  rubEyes,
  shakeFist,
  tiptoe,
  wagFinger,
} from '../Figure/raidPoses';
import { WalkerCrew, type Gait, type Unseen } from '../Folk/WalkerCrew';
import type { FolkPose } from '../Folk/folkPoses';
import { HeadSigns } from '../Markers/HeadSigns';
import { stoop } from '../Player/workPoses';

/** Bà Tám comes last in the crew. */
const HERS = RAID_KIDS.length;
/** Before the chest of a child, in the measures of its upper body. */
const CHEST = new Vector3(0, 0.27, -0.27);
const OVER_HEAD = new Vector3(0, 0.62, 0);

const HER_FEELINGS: Readonly<Record<GrannyMood | 'idle' | 'running', ExpressionId>> = {
  dozing: 'asleep',
  waking: 'sleepy',
  looking: 'curious',
  alarmed: 'surprised',
  chasing: 'scolding',
  running: 'scolding',
  panting: 'tired',
  scolding: 'scolding',
  laughing: 'laughing',
  idle: 'calm',
};
const KID_FEELINGS: Readonly<Record<Raider['mood'], ExpressionId>> = {
  idle: 'happy',
  peeking: 'curious',
  running: 'cheeky',
  picking: 'focused',
  sorry: 'sorry',
  joy: 'laughing',
};

/** An old woman with her grey hair in a bun, and nothing on her head: it is cool under the gourds. */
function lookOfGranny(): FolkLook {
  const look = createFolkLook({ ...GRANNY_LOOK, task: 'chat', old: true, hat: 'none' });
  const { face, colors } = look;
  return {
    ...look,
    ...{ scale: 1.1, hair: 'bun', top: 'blouse', rolled: false },
    face: { ...face, beard: 'none', brows: 'thin', mouth: 'small', glasses: false, blush: true },
    colors: { ...colors, hair: '#DEDAD2', top: '#7A4E86', legs: '#2B2A33', trim: '#E9D7B0' },
  };
}

/** The three children and bà Tám, with everything that they do in the garden. */
export class RaidCrewView {
  readonly object = new Group();
  readonly #raid: RaidCrew;
  readonly #crew: WalkerCrew;
  readonly #signs = new HeadSigns();
  readonly #height: number;
  readonly #head = new Vector3();
  /** Whether a child has something in their arms. */
  readonly #laden: (who: number) => boolean;

  constructor(
    raid: RaidCrew,
    bench: number,
    tones: DataTexture,
    heightAt: (x: number, z: number) => number,
    laden: (who: number) => boolean,
    drenched: Drenchable,
  ) {
    this.#raid = raid;
    this.#laden = laden;
    const { granny, kids } = raid;
    const looks = RAID_KIDS.map(({ seed }) => createFolkLook({ seed, task: 'play', child: true }));
    const hers = lookOfGranny();
    this.#height = bench / hers.scale;
    this.#crew = new WalkerCrew(
      'raid-crew',
      [...kids, granny].map(({ body }) => body),
      [...looks, hers],
      tones,
      heightAt,
      [],
      drenched,
    );
    this.object.add(this.#crew.object, this.#signs.object);
  }

  setOutlineDistance(distance: number): void {
    this.#crew.setOutlineDistance(distance);
  }

  step(dt: number): void {
    this.#crew.step(dt);
  }

  /** Bà Tám is the last of those who may be gone. */
  update(alpha: number, camera: Camera, isGone: Unseen): void {
    this.#crew.update(alpha, camera, false, this.#pose, this.#feeling, isGone);
    const { granny } = this.#raid;
    const { mood, since } = granny;
    this.#crew.spotOn(HERS, 'head', OVER_HEAD, this.#head);
    const sign = mood === 'dozing' ? 'asleep' : mood === 'alarmed' ? 'alarmed' : null;
    const shown = !isGone(HERS) && this.#crew.object.children[0]?.visible === true;
    this.#signs.update(shown ? sign : null, this.#head, since, camera);
  }

  /** Before the chest of a child, for what they carry. */
  chestOf(index: number, out: Vector3): Vector3 {
    return this.#crew.spotOn(index, 'torso', CHEST, out);
  }

  dispose(): void {
    this.#crew.dispose();
  }

  readonly #feeling = (index: number): ExpressionId => {
    const { granny, kids } = this.#raid;
    if (index === HERS) return HER_FEELINGS[granny.mood];
    const kid = kids[index];
    if (!kid) return 'calm';
    return kid.flees ? 'scared' : KID_FEELINGS[kid.mood];
  };

  readonly #pose = (index: number, pose: FolkPose, gait: Readonly<Gait>): void => {
    const clock = this.#crew.clockOf(index);
    if (index === HERS) this.#poseGranny(this.#raid.granny, pose, clock);
    else {
      const kid = this.#raid.kids[index];
      if (kid) this.#poseKid(kid, pose, gait, clock);
    }
  };

  #poseGranny({ mood, since }: Granny, pose: FolkPose, clock: number): void {
    const seat = { height: this.#height, behind: 0.34 };
    const come = Math.min(since * 6, 1);
    switch (mood) {
      case 'dozing':
        nodOff(pose, seat, clock);
        break;
      case 'waking':
        rubEyes(pose, seat, clock, Math.min(since / RAID_CONFIG.granny.wake, 1));
        break;
      case 'looking':
        lookOut(pose, clock, come);
        break;
      case 'alarmed':
        pointAhead(pose, come);
        break;
      case 'running':
        if (this.#raid.granny.busy) shakeFist(pose, clock, 1);
        break;
      case 'panting':
        pant(pose, clock);
        break;
      case 'scolding':
        wagFinger(pose, clock, come);
        break;
      case 'laughing':
        laugh(pose, clock);
        break;
      // On her way somewhere, as everybody walks.
      case 'chasing':
      case 'idle':
        break;
    }
  }

  #poseKid(kid: Raider, pose: FolkPose, { stride, pace }: Readonly<Gait>, clock: number): void {
    const { mood, since, flees, who } = kid;
    if (mood === 'picking') stoop(pose, Math.min(since / RAID_RULES.pick, 1), 1);
    else if (mood === 'sorry') foldArms(pose);
    else if (mood === 'joy') jumpForJoy(pose, clock);
    else if (mood === 'running' && !flees && this.#raid.plays)
      tiptoe(pose, stride, Math.min(pace, 1), 1);
    // At the road they stretch their necks: is she asleep yet?
    else if (mood === 'peeking') tiptoe(pose, clock * 0.7, 0, 0.55);
    if (this.#laden(who)) hugLoad(pose, 1);
  }
}
