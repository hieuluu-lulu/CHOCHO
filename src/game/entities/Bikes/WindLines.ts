import { InstancedMesh, MeshBasicMaterial, Object3D, PlaneGeometry } from 'three';

const COUNT = 14;
/** They pass on both sides of whoever rides out of the wind, and over them, but not through them. */
const TUNNEL = { near: 0.42, far: 0.8, low: 0.35, high: 1.45, ahead: 2.4, behind: 2.2 } as const;
const PACE = 7.5;

/** Streaks of wind that part before somebody and pass them by: behind a back there is none. */
export class WindLines {
  readonly object: InstancedMesh<PlaneGeometry, MeshBasicMaterial>;
  readonly #pose = new Object3D();
  /** Where each of them is beside the way, how high, and how far along it. */
  readonly #seeds: readonly { side: number; high: number; from: number; long: number }[];
  #shown = 0;

  constructor(random: () => number) {
    this.#seeds = Array.from({ length: COUNT }, (_, index) => ({
      side: (index % 2 === 0 ? 1 : -1) * (TUNNEL.near + random() * (TUNNEL.far - TUNNEL.near)),
      high: TUNNEL.low + random() * (TUNNEL.high - TUNNEL.low),
      ...{ from: random(), long: 0.6 + random() * 0.8 },
    }));
    this.object = new InstancedMesh(
      new PlaneGeometry(0.014, 1).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ color: '#FFFFFF', transparent: true, depthWrite: false, opacity: 0 }),
      COUNT,
    );
    this.object.name = 'race-wind';
    this.object.frustumCulled = false;
    this.object.visible = false;
  }

  /** `wanted` is whether there are any, round somebody at a spot who looks along `yaw`. */
  update(dt: number, wanted: boolean, x: number, y: number, z: number, yaw: number, time: number) {
    this.#shown += ((wanted ? 1 : 0) - this.#shown) * Math.min(dt * 5, 1);
    this.object.visible = this.#shown > 0.02;
    if (!this.object.visible) return;
    this.object.material.opacity = this.#shown * 0.55;
    const pose = this.#pose;
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    const long = TUNNEL.ahead + TUNNEL.behind;
    this.#seeds.forEach((seed, index) => {
      const gone = (seed.from + (time * PACE) / long) % 1;
      const ahead = TUNNEL.ahead - gone * long;
      // They go round whoever is in the middle, and close again behind them.
      const bulge = Math.exp(-(ahead * ahead) / 1.6);
      const side = seed.side * (0.75 + bulge * 0.4);
      pose.position.set(x - sin * ahead + cos * side, y + seed.high, z - cos * ahead - sin * side);
      pose.rotation.set(0, yaw, 0);
      pose.scale.set(1, 1, seed.long * Math.sin(gone * Math.PI));
      pose.updateMatrix();
      this.object.setMatrixAt(index, pose.matrix);
    });
    this.object.instanceMatrix.needsUpdate = true;
  }
}
