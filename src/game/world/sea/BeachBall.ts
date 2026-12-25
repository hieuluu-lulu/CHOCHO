import { Mesh, MeshLambertMaterial } from 'three';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import { BEACH_NET } from '../countryside/seaLayout';
import { beachBallParts } from '../kit/bathing';
import type { Coast } from '../terrain/Coast';
import { ballAt } from './volley';

/** The ball that flies to and fro over the net on the beach. */
export class BeachBall {
  readonly object: Mesh;
  readonly #floor: number;
  readonly #at = { x: 0, y: 0, z: 0 };

  constructor(coast: Coast) {
    this.object = new Mesh(
      mergeColoredParts(beachBallParts()),
      new MeshLambertMaterial({ vertexColors: true }),
    );
    this.object.name = 'beach-ball';
    this.object.castShadow = true;
    this.#floor = coast.heightAt(BEACH_NET.x, BEACH_NET.z);
    this.pose(0);
  }

  pose(time: number): void {
    ballAt(time, this.#at);
    this.object.position.set(this.#at.x, this.#floor + this.#at.y, this.#at.z);
    this.object.rotation.set(time * 2.6, time * 1.1, 0);
  }
}
