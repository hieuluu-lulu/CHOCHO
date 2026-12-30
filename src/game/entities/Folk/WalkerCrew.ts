import {
  Group,
  MathUtils,
  Vector3,
  type Camera,
  type Color,
  type DataTexture,
  type Matrix4,
} from 'three';
import type { ExpressionId } from '../../../data/expressions';
import { FOLK_CONFIG, type FolkLook } from '../../../data/folk';
import { ViewCuller } from '../../rendering/ViewCuller';
import { wrapAngle } from '../Fauna/AnimalBody';
import type { FigureBoneName, FigurePart } from '../Figure/figureModel';
import { FigureCrew } from '../Figure/FigureCrew';
import type { Kid } from '../../pastimes/football/Kid';
import type { Drenchable } from '../../pastimes/group/Homegoers';
import { bellFace } from './bellFace';
import { DrenchedCrew } from './DrenchedCrew';
import { folkMember } from './folkFace';
import { createFolkPose, travelling, walkInstead, type FolkPose } from './folkPoses';

const CULL_RADIUS = 1.8;
/** Short legs: so far they swing with a meter. */
const STRIDE = 4.6;

/** How somebody gets along: how far their legs have swung, and how fast they go, 1 for a walk. */
export interface Gait {
  stride: number;
  pace: number;
}

/** Bends whoever has this number to what they are doing; they walk or stand already. */
export type CrewPoser = (index: number, pose: FolkPose, gait: Readonly<Gait>) => void;
/** What is to be read in their face meanwhile. */
export type CrewFeeling = (index: number, gait: Readonly<Gait>) => ExpressionId;
/** Whoever is not to be seen just now, though they are there: there is another one of them. */
export type Unseen = (index: number) => boolean;

/** People of the village who play along in a game, as one crew: they walk, and the game poses them. */
export class WalkerCrew {
  readonly object = new Group();
  readonly #bodies: readonly Kid[];
  readonly #crew: FigureCrew;
  readonly #heightAt: (x: number, z: number) => number;
  readonly #gaits: Gait[];
  readonly #rain: DrenchedCrew | null;
  readonly #pose = createFolkPose();
  readonly #culler = new ViewCuller();
  readonly #spot = new Vector3();
  #outlineDistance = 60;
  #time = 0;

  constructor(
    name: string,
    bodies: readonly Kid[],
    looks: readonly FolkLook[],
    tones: DataTexture,
    heightAt: (x: number, z: number) => number,
    /** What each of them wears or carries besides. */
    worn: readonly (readonly FigurePart[])[] = [],
    /** Whom of them the rain drives under a roof; left out for whoever has one already. */
    drenched: Drenchable | null = null,
  ) {
    this.#bodies = bodies;
    this.#heightAt = heightAt;
    this.object.name = name;
    this.#crew = new FigureCrew(
      name,
      looks.map((look, index) => folkMember(look, worn[index])),
      tones,
    );
    this.#gaits = bodies.map(() => ({ stride: 0, pace: 0 }));
    this.#rain = drenched && new DrenchedCrew(drenched, bodies.length);
    this.object.add(this.#crew.object);
  }

  /** The clock by which they breathe, one a little after the other. */
  clockOf(index: number): number {
    return this.#time + index * 1.3;
  }

  setOutlineDistance(distance: number): void {
    this.#outlineDistance = distance;
  }

  step(dt: number): void {
    this.#time += dt;
    this.#rain?.step(dt);
    this.#bodies.forEach((body, index) => {
      const gait = this.#gaits[index];
      if (!gait) return;
      const step = Math.hypot(body.x - body.previousX, body.z - body.previousZ);
      gait.stride += step * STRIDE;
      gait.pace = MathUtils.damp(gait.pace, Math.min(step / dt / 1.6, 1.7), 10, dt);
    });
  }

  /** Poses whoever can be seen. Call after the camera has been placed. */
  update(
    alpha: number,
    camera: Camera,
    deserted: boolean,
    poser: CrewPoser,
    feeling: CrewFeeling,
    unseen?: Unseen,
  ): void {
    this.#culler.set(camera);
    let nearest = Infinity;
    this.#bodies.forEach((body, index) => {
      const { lerp } = MathUtils;
      const [x, z] = [lerp(body.previousX, body.x, alpha), lerp(body.previousZ, body.z, alpha)];
      const spot = this.#spot.set(x, this.#heightAt(x, z), z);
      const away = spot.distanceTo(camera.position);
      const far = away >= FOLK_CONFIG.draw || !this.#culler.sees(spot, CULL_RADIUS);
      if (deserted || far || unseen?.(index) === true) {
        this.#crew.hide(index);
        return;
      }
      nearest = Math.min(nearest, away);
      const turn = wrapAngle(body.facing - body.previousFacing);
      this.#crew.place(index, spot.x, spot.y, spot.z, body.previousFacing + turn * alpha);
      const gait = this.#gaits[index] ?? { stride: 0, pace: 0 };
      const clock = this.clockOf(index);
      travelling(gait, this.#pose, clock);
      // Out in the rain nobody goes on with their game.
      const dry = (this.#rain?.coverOf(index) ?? null) === null;
      if (dry) poser(index, this.#pose, gait);
      walkInstead(this.#pose, gait, clock, body.aside.astir);
      this.#rain?.pose(index, this.#pose, clock);
      this.#crew.pose(index, this.#pose);
      const feels = this.#rain?.feeling(index, clock) ?? feeling(index, gait);
      this.#crew.feel(index, bellFace(body.aside) ?? feels, this.#time, away);
    });
    const wasSeen = this.#crew.object.visible;
    this.#crew.object.visible = nearest < Infinity;
    this.#crew.setDetail(nearest < this.#outlineDistance, nearest < FOLK_CONFIG.shadow);
    // What they hold goes where their bones are now, and is gone with the last of them.
    if (nearest < Infinity || wasSeen) this.#crew.object.updateMatrixWorld(true);
  }

  /** What all their colours are multiplied by: the light that they stand in. */
  setLight(light: Color): void {
    this.#crew.setLight(light);
  }

  /** Where a spot of somebody's bone is in the world, as posed last. */
  spotOn(index: number, bone: FigureBoneName, spot: Vector3, target: Vector3): Vector3 {
    return this.#crew.spotOn(index, bone, spot, target);
  }

  /** Where somebody's bone is, as posed last; of whoever is not seen it has no size at all. */
  boneOf(index: number, bone: FigureBoneName): Matrix4 | null {
    return this.#crew.boneOf(index, bone);
  }

  dispose(): void {
    this.#crew.dispose();
  }
}
