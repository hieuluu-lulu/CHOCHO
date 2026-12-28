import { Group, MathUtils, Vector3, type Camera, type DataTexture, type Matrix4 } from 'three';
import { FOLK_CONFIG, type FolkLook } from '../../../data/folk';
import { ViewCuller } from '../../rendering/ViewCuller';
import { wrapAngle } from '../Fauna/AnimalBody';
import type { FigureBoneName, FigurePart } from '../Figure/figureModel';
import { FigureCrew } from '../Figure/FigureCrew';
import type { Kid } from '../../pastimes/football/Kid';
import { createFolkGeometry } from './folkModel';
import { createFolkPose, travelling, type FolkPose } from './folkPoses';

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
/** Whoever is not to be seen just now, though they are there: there is another one of them. */
export type Unseen = (index: number) => boolean;

/** People of the village who play along in a game, as one crew: they walk, and the game poses them. */
export class WalkerCrew {
  readonly object = new Group();
  readonly #bodies: readonly Kid[];
  readonly #crew: FigureCrew;
  readonly #heightAt: (x: number, z: number) => number;
  readonly #gaits: Gait[];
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
  ) {
    this.#bodies = bodies;
    this.#heightAt = heightAt;
    this.object.name = name;
    this.#crew = new FigureCrew(
      name,
      looks.map((look, index) => ({
        geometry: createFolkGeometry(look, worn[index]),
        scale: look.scale,
        headScale: look.headScale,
      })),
      tones,
    );
    this.#gaits = bodies.map(() => ({ stride: 0, pace: 0 }));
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
      travelling(gait, this.#pose, this.clockOf(index));
      poser(index, this.#pose, gait);
      this.#crew.pose(index, this.#pose);
    });
    this.#crew.object.visible = nearest < Infinity;
    this.#crew.setDetail(nearest < this.#outlineDistance, nearest < FOLK_CONFIG.shadow);
    // What they hold goes where their bones are now.
    if (nearest < Infinity) this.#crew.object.updateMatrixWorld(true);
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
