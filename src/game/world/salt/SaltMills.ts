import { Group } from 'three';
import { PALETTE } from '../../../data/palette';
import { addMillWheel, MILL_HUB } from '../kit/saltWorks';
import type { SurfaceMaterials } from '../surfaces';
import { WorldBuilder } from '../WorldBuilder';

export interface MillPlace {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

/** So many radians in a second in a steady wind, and by how much a gust hurries it. */
const TURN = { rate: 1.5, gust: 0.55, every: 0.23 } as const;
const SAILS: readonly (readonly string[])[] = [
  [PALETTE.sunlitCream, PALETTE.wallBlue],
  [PALETTE.wallWhite, '#D9693E'],
  [PALETTE.accentTurquoise, PALETTE.sunlitCream],
];

/** The wheels of the windmills on the salt pans, which the wind from the sea keeps turning. */
export class SaltMills {
  readonly object = new Group();
  readonly #wheels: readonly Group[];

  constructor(places: readonly MillPlace[], materials: SurfaceMaterials) {
    this.object.name = 'salt-mills';
    this.#wheels = places.map(({ x, z, yaw }, index) => {
      const world = new WorldBuilder();
      addMillWheel(world, SAILS[index % SAILS.length] ?? [PALETTE.sunlitCream]);
      const wheel = world.build('salt-mill', materials, { castShadow: false });
      const mill = new Group();
      mill.name = 'salt-mill';
      mill.position.set(x, 0, z);
      mill.rotation.y = yaw;
      wheel.position.set(0, MILL_HUB.height, -MILL_HUB.ahead);
      mill.add(wheel);
      this.object.add(mill);
      return wheel;
    });
  }

  pose(time: number): void {
    const { rate, gust, every } = TURN;
    for (const [index, wheel] of this.#wheels.entries()) {
      const start = index * 2.1;
      // The gusts add up in the angle, so that no wheel ever turns back.
      wheel.rotation.z = (time + start) * rate - (gust / every) * Math.cos(time * every + start);
    }
  }
}
