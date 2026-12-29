import { Group, MathUtils, Vector3, type Camera, type DataTexture } from 'three';
import type { ExpressionId } from '../../../data/expressions';
import { createFolkLook, FOLK_CONFIG } from '../../../data/folk';
import { HIDE_KIDS } from '../../../data/hiding';
import type { Drenchable } from '../../pastimes/group/Homegoers';
import type { HidingKid, KidMood } from '../../pastimes/hiding/HidingKid';
import { ViewCuller } from '../../rendering/ViewCuller';
import { wrapAngle, type Visitor } from '../Fauna/AnimalBody';
import { FigureCrew } from '../Figure/FigureCrew';
import { countAtPillar, handGame, jumpForJoy, pointAhead } from '../Figure/hidePoses';
import { bellFace } from '../Folk/bellFace';
import { DrenchedCrew } from '../Folk/DrenchedCrew';
import { folkMember } from '../Folk/folkFace';
import { createFolkPose, travelling, walkInstead } from '../Folk/folkPoses';
import type { Unseen } from '../Folk/WalkerCrew';
import { GuiseFigure } from './GuiseFigure';

const CULL_RADIUS = 1.6;
/** How quickly an arm goes out, per second. */
const POINT_RATE = 14;

const FEELINGS: Readonly<Record<KidMood, ExpressionId>> = {
  idle: 'happy',
  running: 'eager',
  // No peeping.
  counting: 'serene',
  hidden: 'cheeky',
  joy: 'laughing',
  looking: 'curious',
  pointing: 'happy',
};

/** The children who play trốn tìm: as themselves, one crew, and each in the guise they have on. */
export class KidTeamView {
  readonly object = new Group();
  readonly #kids: readonly HidingKid[];
  readonly #crew: FigureCrew;
  readonly #guises: readonly GuiseFigure[];
  readonly #heightAt: (x: number, z: number) => number;
  readonly #gaits: { stride: number; pace: number; point: number }[];
  readonly #pose = createFolkPose();
  readonly #rain: DrenchedCrew;
  readonly #culler = new ViewCuller();
  readonly #spot = new Vector3();
  #outlineDistance = 60;
  #time = 0;

  constructor(
    kids: readonly HidingKid[],
    tones: DataTexture,
    heightAt: (x: number, z: number) => number,
    drenched: Drenchable,
  ) {
    this.#kids = kids;
    this.#rain = new DrenchedCrew(drenched, kids.length);
    this.#heightAt = heightAt;
    this.object.name = 'hiding-kids';
    this.#crew = new FigureCrew(
      'hiding-kids',
      HIDE_KIDS.map(({ seed }) => folkMember(createFolkLook({ seed, task: 'play', child: true }))),
      tones,
    );
    this.#guises = kids.map(() => new GuiseFigure(tones, heightAt));
    this.#gaits = kids.map(() => ({ stride: 0, pace: 0, point: 0 }));
    this.object.add(this.#crew.object, ...this.#guises.map(({ object }) => object));
  }

  setOutlineDistance(distance: number): void {
    this.#outlineDistance = distance;
  }

  /** One simulation step, after that of the children. */
  step(dt: number, visitor: Visitor): void {
    this.#time += dt;
    this.#rain.step(dt);
    this.#kids.forEach(({ body, guise, mood }, index) => {
      this.#guises[index]?.step(dt, guise, { x: body.x, z: body.z, yaw: body.facing }, visitor);
      const gait = this.#gaits[index];
      if (!gait) return;
      const step = Math.hypot(body.x - body.previousX, body.z - body.previousZ);
      gait.stride += step * 4.6;
      gait.pace = MathUtils.damp(gait.pace, Math.min(step / dt / 1.6, 1.7), 10, dt);
      gait.point = MathUtils.damp(gait.point, mood === 'pointing' ? 1 : 0, POINT_RATE, dt);
    });
  }

  /** Poses whoever can be seen. Call after the camera has been placed. */
  update(alpha: number, time: number, camera: Camera, isGone: Unseen): void {
    this.#culler.set(camera);
    let nearest = Infinity;
    this.#kids.forEach((kid, index) => {
      const { body, guise } = kid;
      const figure = this.#guises[index];
      const { lerp } = MathUtils;
      const [x, z] = [lerp(body.previousX, body.x, alpha), lerp(body.previousZ, body.z, alpha)];
      const spot = this.#spot.set(x, this.#heightAt(x, z), z);
      const away = spot.distanceTo(camera.position);
      const drawn = away < FOLK_CONFIG.draw && this.#culler.sees(spot, CULL_RADIUS);
      const seen = drawn && !isGone(index);
      if (figure) {
        figure.update(alpha, time, kid.tell);
        figure.object.visible &&= seen;
        figure.setDetail(away, this.#outlineDistance);
      }
      if (!seen || guise > 0) {
        this.#crew.hide(index);
        return;
      }
      nearest = Math.min(nearest, away);
      const turn = wrapAngle(body.facing - body.previousFacing);
      this.#crew.place(index, spot.x, spot.y, spot.z, body.previousFacing + turn * alpha);
      this.#poseKid(kid, index);
      this.#crew.pose(index, this.#pose);
      const feels = this.#rain.feeling(index, this.#time) ?? FEELINGS[kid.mood];
      this.#crew.feel(index, bellFace(body.aside) ?? feels, this.#time, away);
    });
    this.#crew.object.visible = nearest < Infinity;
    this.#crew.setDetail(nearest < this.#outlineDistance, nearest < FOLK_CONFIG.shadow);
  }

  dispose(): void {
    this.#crew.dispose();
    for (const guise of this.#guises) guise.dispose();
  }

  #poseKid({ mood, body }: HidingKid, index: number): void {
    const gait = this.#gaits[index];
    const pose = this.#pose;
    const clock = this.#time + index * 1.3;
    travelling(gait ?? { stride: 0, pace: 0 }, pose, clock);
    if (mood === 'counting') countAtPillar(pose);
    else if (mood === 'joy') jumpForJoy(pose, clock);
    // Two of them play a hand game, and the others look on.
    else if (mood === 'idle' && index < 2 && this.#rain.coverOf(index) === null)
      handGame(pose, this.#time);
    if (gait && gait.point > 0.01) pointAhead(pose, gait.point);
    if (gait) walkInstead(pose, gait, clock, body.aside.astir);
    this.#rain.pose(index, pose, clock);
  }
}
