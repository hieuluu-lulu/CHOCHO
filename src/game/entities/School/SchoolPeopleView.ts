import { MathUtils, type Camera, type DataTexture, type Matrix4, type Vector3 } from 'three';
import type { ExpressionId } from '../../../data/expressions';
import { SCHOOL } from '../../../data/school';
import { marbleShot, jumpOver, ropeAngle } from '../../school/recessClocks';
import type { School } from '../../school/School';
import { clapAlong } from '../Figure/lionPoses';
import type { FigureBoneName } from '../Figure/figureModel';
import { jumpForJoy } from '../Figure/hidePoses';
import {
  cheerOn,
  coverEyes,
  exercise,
  hopAlong,
  kickShuttle,
  pickUp,
  readTogether,
  runFree,
  shootMarble,
  sitByDrum,
  skipRope,
  strikeDrum,
  turnRope,
} from '../Figure/recessPoses';
import {
  answer,
  beatTime,
  callBackIn,
  callOn,
  dozeInClass,
  greetWithFoldedArms,
  raiseHand,
  readAloud,
  sitInClass,
  standInClass,
  watchOver,
  writeDown,
  writeOnBoard,
} from '../Figure/schoolPoses';
import { wave as waveBack, type FolkPose } from '../Folk/folkPoses';
import { WalkerCrew, type Gait } from '../Folk/WalkerCrew';
import { schoolFeeling, SLEEPYHEAD } from './schoolFeelings';
import { drumstick, keeperLook, pupilLook, teacherLook } from './schoolLooks';

const { smoothstep } = MathUtils;

/** They sit down, or stand up, in so many seconds; and change over to something else in class. */
const SITS = 0.45;
const CHANGES = 0.35;
/** The stick is up so long after a stroke, and comes down for the next. */
const STRIKES = { up: 0.42, down: 0.8 } as const;

/** Everybody of the school as one crew: the pupils, their teacher, and whoever beats the drum. */
export class SchoolPeopleView {
  readonly #school: School;
  readonly #crew: WalkerCrew;
  readonly #scales: readonly number[];
  readonly #seats: { readonly room: number; readonly bench: number; readonly stool: number };

  constructor(
    school: School,
    seats: { readonly room: number; readonly bench: number; readonly stool: number },
    tones: DataTexture,
    floorAt: (x: number, z: number) => number,
  ) {
    this.#school = school;
    this.#seats = seats;
    const looks = [...SCHOOL.pupils.map(pupilLook), teacherLook(), keeperLook()];
    this.#scales = looks.map(({ scale }) => scale);
    this.#crew = new WalkerCrew(
      'school',
      school.everybody.map(({ body }) => body),
      looks,
      tones,
      floorAt,
      [...SCHOOL.pupils.map(() => []), [], drumstick()],
      school,
    );
  }

  get object(): WalkerCrew['object'] {
    return this.#crew.object;
  }

  setOutlineDistance(distance: number): void {
    this.#crew.setOutlineDistance(distance);
  }

  step(dt: number): void {
    this.#crew.step(dt);
  }

  update(alpha: number, camera: Camera): void {
    this.#crew.update(alpha, camera, false, this.#pose, this.#feeling, (index) =>
      this.#school.isAway(index),
    );
  }

  spotOn(index: number, bone: FigureBoneName, spot: Vector3, target: Vector3): Vector3 {
    return this.#crew.spotOn(index, bone, spot, target);
  }

  boneOf(index: number, bone: FigureBoneName): Matrix4 | null {
    return this.#crew.boneOf(index, bone);
  }

  dispose(): void {
    this.#crew.dispose();
  }

  readonly #feeling = (index: number): ExpressionId => schoolFeeling(this.#school, index);

  readonly #pose = (index: number, pose: FolkPose, gait: Readonly<Gait>): void => {
    if (index === SCHOOL.pupils.length) this.#poseTeacher(pose);
    else if (index > SCHOOL.pupils.length) this.#poseKeeper(pose);
    else this.#posePupil(index, pose, gait);
  };

  #posePupil(index: number, pose: FolkPose, gait: Readonly<Gait>): void {
    const school = this.#school;
    const walker = school.pupils[index];
    if (!walker) return;
    const clock = this.#crew.clockOf(index);
    const together = school.clock;
    const role = school.roleOf(index);
    const sits = smoothstep(walker.since, 0, SITS);
    switch (walker.mood) {
      case 'lesson':
        this.#sitInClass(index, pose, clock, sits);
        break;
      case 'drill':
        // Nobody is quite on the beat.
        exercise(pose, together + ((index * 0.13) % 0.12));
        break;
      case 'rope':
        // With one of the four missing there is nothing to jump over.
        if (school.playing('rope').length < 4) cheerOn(pose, clock);
        else if (role < 2) turnRope(pose, ropeAngle(together));
        else skipRope(pose, jumpOver(together), clock);
        break;
      case 'hop':
        if (school.hopscotch.hopper === index)
          hopAlong(pose, school.hopscotch.lift, school.hopscotch.both, clock);
        else cheerOn(pose, clock);
        break;
      case 'shuttle':
        kickShuttle(pose, school.shuttle.kickOf(role), clock);
        if (school.shuttle.fallen) pickUp(pose, school.shuttle.stoopOf(role));
        break;
      case 'marbles': {
        const { player, aims, flick } = marbleShot(together);
        const shoots = player === role;
        shootMarble(pose, shoots ? aims : 0, shoots ? flick : 0, clock);
        break;
      }
      case 'chase':
        if (school.chase.it === role && school.chase.counting) coverEyes(pose);
        else if (gait.pace > 0.3) runFree(pose, clock, school.chase.it === role);
        break;
      case 'read':
        sitInClass(pose, this.#seats.bench / this.#scaleOf(index), clock, sits);
        readTogether(pose, role === 0, clock);
        break;
      case 'idle':
      case 'running':
        break;
    }
    const wave = school.waveOf(index);
    if (wave > 0) waveBack({ wave, clock, hold: 'none' }, pose);
  }

  #sitInClass(index: number, pose: FolkPose, clock: number, sits: number): void {
    const school = this.#school;
    const { classwork } = school;
    const seat = this.#seats.room / this.#scaleOf(index);
    if (school.joy < Infinity) {
      standInClass(pose, 1);
      jumpForJoy(pose, clock);
      return;
    }
    sitInClass(pose, seat, clock, sits);
    // One gets up a moment after the other.
    const greeted = classwork.greeting - (index % 5) * 0.06;
    if (greeted < Infinity) {
      const { lasts } = SCHOOL.greet;
      const up =
        smoothstep(greeted, 0.15, 0.6) * (1 - smoothstep(greeted, lasts - 0.95, lasts - 0.4));
      const bow = smoothstep(greeted, 0.95, 1.35) * (1 - smoothstep(greeted, 2.1, 2.6));
      standInClass(pose, up);
      greetWithFoldedArms(pose, bow, up);
      return;
    }
    if (school.teacher.mood !== 'teach') return;
    const { what, since } = classwork.stage;
    const share = Math.min(smoothstep(since, 0, CHANGES), sits);
    const asked = school.seated[classwork.asked(school.seated.length)]?.who === index;
    switch (what) {
      case 'write':
        if (index === SLEEPYHEAD) dozeInClass(pose, clock);
        else writeDown(pose, clock, share);
        break;
      case 'read':
        readAloud(pose, since + (index % 3) * 0.03, share);
        break;
      case 'ask':
        if (asked || (index * 7) % 3 !== 0) raiseHand(pose, clock, share);
        break;
      case 'answer':
        if (!asked) break;
        standInClass(pose, share);
        if (share > 0.95) answer(pose, clock);
        break;
      case 'clap':
        if (asked) standInClass(pose, 1 - share);
        else clapAlong(pose, school.clock * SCHOOL.claps, share);
        break;
    }
  }

  #poseTeacher(pose: FolkPose): void {
    const { teacher, classwork, clock } = this.#school;
    const { what, since } = classwork.stage;
    switch (teacher.mood) {
      case 'teach':
        if (classwork.greeting < Infinity) watchOver(pose, 0);
        else if (what === 'write') writeOnBoard(pose, clock);
        else if (what === 'read') beatTime(pose, since);
        else if (what === 'clap') clapAlong(pose, clock * SCHOOL.claps, 1);
        else callOn(pose, clock, what === 'answer');
        break;
      case 'watch':
        watchOver(pose, clock);
        break;
      case 'scold':
        callBackIn(pose, clock);
        break;
      case 'farewell':
        // Whoever sets off for home gets a wave.
        if (this.#sayGoodbye) waveBack({ wave: 1, clock, hold: 'none' }, pose);
        else watchOver(pose, clock);
        break;
      case 'idle':
      case 'running':
        break;
    }
  }

  /** Whether one of the pupils is on the way out by the gate just now. */
  get #sayGoodbye(): boolean {
    const { attendance, pupils, teacher } = this.#school;
    return pupils.some(
      ({ body }, index) =>
        attendance.isLeaving(index) && body.awayFrom(teacher.body.x, teacher.body.z) < 9,
    );
  }

  #poseKeeper(pose: FolkPose): void {
    const { keeper, time, clock } = this.#school;
    const { mood } = keeper.walker;
    if (mood === 'rest') {
      const seat = this.#seats.stool / this.#scaleOf(SCHOOL.pupils.length + 1);
      sitByDrum(pose, seat, clock);
      return;
    }
    if (mood === 'shelter') watchOver(pose, clock);
    if (mood !== 'beat') return;
    const since = keeper.sinceStroke;
    const again = smoothstep(since, 0.12, STRIKES.up);
    const down = smoothstep(since, STRIKES.down - 0.1, STRIKES.down);
    const waits = since > SCHOOL.drum.every + 0.3;
    // With the stick in the air he waits for the hour, and brings it down on the dot.
    const up = waits ? Math.min(time.left / 0.1, 1) : again * (1 - down);
    strikeDrum(pose, up);
  }

  #scaleOf(index: number): number {
    return this.#scales[index] ?? 1;
  }
}
