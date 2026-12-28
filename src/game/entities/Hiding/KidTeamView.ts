import { Group, MathUtils, Vector3, type Camera, type DataTexture } from 'three';
import { createFolkLook, FOLK_CONFIG } from '../../../data/folk';
import { HIDE_KIDS } from '../../../data/hiding';
import type { HidingKid } from '../../pastimes/hiding/HidingKid';
import { ViewCuller } from '../../rendering/ViewCuller';
import { wrapAngle, type Visitor } from '../Fauna/AnimalBody';
import { FigureCrew } from '../Figure/FigureCrew';
import { countAtPillar, handGame, jumpForJoy, pointAhead } from '../Figure/hidePoses';
import { createFolkGeometry } from '../Folk/folkModel';
import { createFolkPose, travelling } from '../Folk/folkPoses';
import type { Unseen } from '../Folk/WalkerCrew';
import { GuiseFigure } from './GuiseFigure';

const CULL_RADIUS = 1.6;
/** How quickly an arm goes out, per second. */
const POINT_RATE = 14;

/** The children who play trốn tìm: as themselves, one crew, and each in the guise they have on. */
export class KidTeamView {
  readonly object = new Group();
  readonly #kids: readonly HidingKid[];
  readonly #crew: FigureCrew;
  readonly #guises: readonly GuiseFigure[];
  readonly #heightAt: (x: number, z: number) => number;
  readonly #gaits: { stride: number; pace: number; point: number }[];
  readonly #pose = createFolkPose();
  readonly #culler = new ViewCuller();
  readonly #spot = new Vector3();
  #outlineDistance = 60;
  #time = 0;

  constructor(
    kids: readonly HidingKid[],
    tones: DataTexture,
    heightAt: (x: number, z: number) => number,
  ) {
    this.#kids = kids;
    this.#heightAt = heightAt;
    this.object.name = 'hiding-kids';
    this.#crew = new FigureCrew(
      'hiding-kids',
      HIDE_KIDS.map(({ seed }) => {
        const look = createFolkLook({ seed, task: 'play', child: true });
        return {
          geometry: createFolkGeometry(look),
          scale: look.scale,
          headScale: look.headScale,
        };
      }),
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
    });
    this.#crew.object.visible = nearest < Infinity;
    this.#crew.setDetail(nearest < this.#outlineDistance, nearest < FOLK_CONFIG.shadow);
  }

  dispose(): void {
    this.#crew.dispose();
    for (const guise of this.#guises) guise.dispose();
  }

  #poseKid({ mood }: HidingKid, index: number): void {
    const gait = this.#gaits[index];
    const pose = this.#pose;
    const clock = this.#time + index * 1.3;
    travelling(gait ?? { stride: 0, pace: 0 }, pose, clock);
    if (mood === 'counting') countAtPillar(pose);
    else if (mood === 'joy') jumpForJoy(pose, clock);
    // Two of them play a hand game, and the others look on.
    else if (mood === 'idle' && index < 2) handGame(pose, this.#time);
    if (gait && gait.point > 0.01) pointAhead(pose, gait.point);
  }
}
