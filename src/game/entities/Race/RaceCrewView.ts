import { MathUtils, Vector3, type Camera, type DataTexture, type Object3D } from 'three';
import { BOAT_SEATS } from '../../../../shared/boatRace';
import type { ExpressionId } from '../../../data/expressions';
import { createFolkLook, type FolkHair } from '../../../data/folk';
import {
  CALLERS,
  HELMSMEN,
  RACE_BOAT,
  RACE_COLORS,
  RACE_CONFIG as CONFIG,
  ROWERS,
} from '../../../data/race';
import type { BoatRace } from '../../pastimes/race/BoatRace';
import { leapAt } from '../../pastimes/race/Boarding';
import { easyStroke, strokeAt } from '../../pastimes/race/raceBeat';
import type { BoatSpot } from '../../pastimes/race/raceCourse';
import type { RaceHand } from '../../pastimes/race/RaceCrew';
import type { RaceDoing } from '../../pastimes/race/raceDoing';
import { ViewCuller } from '../../rendering/ViewCuller';
import { wrapAngle } from '../Fauna/AnimalBody';
import { FigureCrew } from '../Figure/FigureCrew';
import { bellFace } from '../Folk/bellFace';
import { DrenchedCrew } from '../Folk/DrenchedCrew';
import { folkMember } from '../Folk/folkFace';
import { travelling, walkInstead } from '../Folk/folkPoses';
import type { Gait } from '../Folk/WalkerCrew';
import { createPose } from '../Player/PlayerAnimator';
import { HAND_DROP } from '../Player/playerRig';
import type { RaceHulls } from './RaceHulls';
import { crewOutfit } from './raceOutfits';
import {
  cheerInBoat,
  crewPose,
  drumInBoat,
  hailFromBoat,
  sitInRaceBoat,
  slumpInBoat,
  steer,
  waitAtDrum,
} from './racePoses';

/** Seen from this far, across the whole course; and with an outline and a shadow up to there. */
const DRAW = 125;
const SHADOW = 34;
const CULL_RADIUS = 1.8;
const STRIDE = 4.6;
/** How high whoever steers stands in the boat, and the seat behind the drum. */
const STANDS = 0.155;
const AT_DRUM = 0.37;
/** How far one in the crew is behind the other, a share of the beat, while they are not at one. */
const RAGGED = 0.055;
const BARE: readonly FolkHair[] = ['bald', 'balding'];
const FIST = new Vector3(0, -HAND_DROP, 0);

/** Both crews: in their boats, on the pier and on the bank. */
export class RaceCrewView {
  readonly #race: BoatRace;
  readonly #hulls: RaceHulls;
  readonly #crew: FigureCrew;
  readonly #rain: DrenchedCrew;
  readonly #heightAt: (x: number, z: number) => number;
  readonly #gaits: Gait[];
  readonly #scales: readonly number[];
  readonly #pose = createPose();
  readonly #culler = new ViewCuller();
  readonly #spot = new Vector3();
  readonly #seat = new Vector3();
  readonly #boat: BoatSpot = { x: 0, z: 0, yaw: 0 };
  readonly #shown: boolean[];
  #outlineDistance = 60;
  #time = 0;

  constructor(
    race: BoatRace,
    hulls: RaceHulls,
    tones: DataTexture,
    heightAt: (x: number, z: number) => number,
  ) {
    this.#race = race;
    this.#hulls = hulls;
    this.#heightAt = heightAt;
    const members = race.hands.map(({ side, task, seat }) => {
      const { cloth } = RACE_COLORS[side];
      const who =
        task === 'rows'
          ? ROWERS[side * CREW + (seat ?? 0)]
          : (task === 'calls' ? CALLERS : HELMSMEN)[side];
      const look = createFolkLook({
        ...{ seed: who?.seed ?? 1, child: who?.child ?? false, old: who?.old ?? false },
        ...{ task: 'play', hold: 'none', hat: task === 'steers' ? 'leaf' : 'none' },
      });
      // A band needs something to sit on: whoever has hardly any hair would lose it.
      const hair = task !== 'steers' && BARE.includes(look.hair) ? 'short' : look.hair;
      return folkMember({ ...look, hair }, crewOutfit(cloth, task));
    });
    this.#scales = members.map(({ scale }) => scale);
    this.#crew = new FigureCrew('race-crews', members, tones);
    this.#gaits = race.hands.map(() => ({ stride: 0, pace: 0 }));
    this.#shown = race.hands.map(() => false);
    this.#rain = new DrenchedCrew(race.homegoers, race.hands.length);
  }

  get object(): Object3D {
    return this.#crew.object;
  }

  setOutlineDistance(distance: number): void {
    this.#outlineDistance = distance;
  }

  step(dt: number): void {
    this.#time += dt;
    this.#rain.step(dt);
    this.#race.hands.forEach(({ walker: { body } }, index) => {
      const gait = this.#gaits[index];
      if (!gait) return;
      const step = Math.hypot(body.x - body.previousX, body.z - body.previousZ);
      gait.stride += step * STRIDE;
      gait.pace = MathUtils.damp(gait.pace, Math.min(step / dt / 1.6, 1.7), 10, dt);
    });
  }

  /** Poses whoever can be seen; the boats have been placed. */
  update(alpha: number, camera: Camera): void {
    this.#culler.set(camera);
    let nearest = Infinity;
    this.#race.hands.forEach((hand, index) => {
      this.#shown[index] = false;
      if (this.#race.homegoers.isGone(index)) {
        this.#crew.hide(index);
        return;
      }
      const share = MathUtils.lerp(hand.previousAboard, hand.aboard, alpha);
      const yaw = this.#locate(hand, share, alpha);
      const away = this.#spot.distanceTo(camera.position);
      if (away >= DRAW || !this.#culler.sees(this.#spot, CULL_RADIUS)) {
        this.#crew.hide(index);
        return;
      }
      nearest = Math.min(nearest, away);
      this.#shown[index] = true;
      this.#crew.place(index, this.#spot.x, this.#spot.y, this.#spot.z, yaw);
      const feels =
        share > 0.5 ? this.#aboard(hand, index, share) : this.#afoot(hand, index, share);
      this.#crew.pose(index, this.#pose);
      this.#crew.feel(index, feels, this.#time, away, this.#calls(hand));
    });
    this.#crew.object.visible = nearest < Infinity;
    this.#crew.setDetail(nearest < this.#outlineDistance, nearest < SHADOW);
    if (nearest < Infinity) this.#crew.object.updateMatrixWorld(true);
  }

  /** How large somebody is, and so whatever they hold. */
  scaleOf(index: number): number {
    return this.#scales[index] ?? 1;
  }

  /** Where one of their fists is, as posed last; null for whoever is not seen. */
  fistOf(index: number, side: 'left' | 'right', out: Vector3): Vector3 | null {
    if (this.#shown[index] !== true) return null;
    return this.#crew.spotOn(index, `${side}-forearm`, FIST, out);
  }

  dispose(): void {
    this.#crew.dispose();
  }

  /** Puts `#spot` where their feet are, or what they sit on. Returns which way they face. */
  #locate(hand: RaceHand, share: number, alpha: number): number {
    const { body } = hand.walker;
    const { lerp } = MathUtils;
    const [x, z] = [lerp(body.previousX, body.x, alpha), lerp(body.previousZ, body.z, alpha)];
    this.#spot.set(x, this.#heightAt(x, z), z);
    const facing = body.previousFacing + wrapAngle(body.facing - body.previousFacing) * alpha;
    if (share <= 0) return facing;
    const { inside, task, side } = hand;
    const height = task === 'rows' ? SEAT : task === 'calls' ? AT_DRUM : STANDS;
    this.#seat.set(inside.x, height, inside.z).applyMatrix4(this.#hulls.spaceOf(side));
    this.#spot.lerp(this.#seat, share);
    this.#spot.y += leapAt(share);
    const turned = this.#race.boats[side].at(alpha, this.#boat).yaw + FACES[task];
    return facing + wrapAngle(turned - facing) * MathUtils.smoothstep(share, 0.1, 0.9);
  }

  #afoot({ walker }: RaceHand, index: number, share: number): ExpressionId {
    const gait = this.#gaits[index] ?? { stride: 0, pace: 0 };
    const clock = this.#clockOf(index);
    const pose = this.#pose;
    travelling(gait, pose, clock);
    walkInstead(pose, gait, clock, walker.body.aside.astir);
    if (share > 0) sitInRaceBoat(pose, MathUtils.smoothstep(share, 0.2, 1) * 0.5);
    this.#rain.pose(index, pose, clock);
    const wet = this.#rain.feeling(index, clock);
    return bellFace(walker.body.aside) ?? wet ?? (gait.pace > 1.2 ? 'eager' : 'happy');
  }

  #aboard(hand: RaceHand, index: number, share: number): ExpressionId {
    const [pose, clock] = [this.#pose, this.#clockOf(index)];
    const doing = this.#race.doingOf(hand.side);
    travelling(STILL, pose, clock);
    pose.headYaw = 0;
    switch (hand.task) {
      case 'calls':
        this.#beatDrum(doing, clock);
        sitInRaceBoat(pose, share);
        break;
      case 'steers':
        this.#steer(hand, doing, clock);
        break;
      case 'rows':
        this.#row(hand, doing, index);
    }
    return this.#feelingOf(doing, hand, clock);
  }

  #row({ side, seat }: RaceHand, doing: RaceDoing, index: number): void {
    const { state, beat } = this.#race;
    const at = seat ?? 0;
    const clock = this.#clockOf(index);
    let stroke = 0;
    if (doing === 'rows') {
      // Nobody is quite as early as the next one, unless all of them are right with the drum.
      const late = state?.together[side] ? 0 : ((at * 0.37 + side * 0.2) % 1) - 0.5;
      stroke = strokeAt((beat ?? 0) - late * RAGGED);
    } else if (doing === 'home') stroke = easyStroke(this.#time + at * 0.02);
    crewPose(this.#pose, this.#race.momentOf(side, at), stroke, clock);
  }

  #beatDrum(doing: RaceDoing, clock: number): void {
    const [pose, { beat }] = [this.#pose, this.#race];
    if (doing === 'rows' && beat !== null)
      drumInBoat(pose, MathUtils.euclideanModulo(beat - CONFIG.call, 1), clock);
    else if (doing === 'cheers') cheerInBoat(pose, clock);
    else if (doing === 'greets') {
      waitAtDrum(pose, clock);
      hailFromBoat(pose, clock, 1);
    } else if (doing === 'slumps') slumpInBoat(pose, clock);
    else waitAtDrum(pose, clock);
  }

  #steer({ side }: RaceHand, doing: RaceDoing, clock: number): void {
    const { course, boats } = this.#race;
    const { rowed, speed } = boats[side];
    const [from, to] = course.turn;
    const { smoothstep } = MathUtils;
    const bend =
      speed > 0.5
        ? smoothstep(rowed, from - 3, from + 2) * (1 - smoothstep(rowed, to - 2, to + 2))
        : 0;
    steer(this.#pose, clock, bend);
    if (doing === 'cheers' || doing === 'greets') hailFromBoat(this.#pose, clock, -1);
  }

  #feelingOf(doing: RaceDoing, { task, side }: RaceHand, clock: number): ExpressionId {
    switch (doing) {
      case 'rows':
        if (task === 'calls') return 'eager';
        if (task === 'steers') return 'focused';
        return this.#pose.lean > 0.3 || this.#race.state?.together[side]
          ? 'straining'
          : 'determined';
      case 'up':
        return 'determined';
      case 'cheers':
        return 'laughing';
      case 'slumps':
        return 'breathless';
      case 'greets':
        return 'happy';
      case 'home':
      case 'rests':
        return (clock / 11) % 1 < 0.3 ? 'chatting' : 'happy';
    }
  }

  /** Whoever beats the drum shouts the beat as well. */
  #calls({ task }: RaceHand): boolean {
    return task === 'calls' && this.#race.state?.phase === 'race';
  }

  #clockOf(index: number): number {
    return this.#time + index * 1.37;
  }
}

const CREW = BOAT_SEATS;
const SEAT = RACE_BOAT.seat;
const STILL: Readonly<Gait> = { stride: 0, pace: 0 };
/** Against the bow: the drum looks at the crew, and the helmsman stands sideways. */
const FACES = { rows: 0, calls: Math.PI, steers: -Math.PI / 2 } as const;
