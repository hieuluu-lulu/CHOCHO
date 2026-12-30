import {
  BackSide,
  DoubleSide,
  Group,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  Vector3,
} from 'three';
import type { CourseId } from '../../../../shared/bikeCourses';
import type { Roadside } from '../../pastimes/bikes/roadside';
import { createContour } from '../celShading';
import { createArrow, createBale, createGateFlag, createNextRing } from './courseModel';

const MOST = { flags: 26, bales: 30 } as const;
/** So long flags and bales take to be put up, and away. */
const RISES = 0.55;
/** The arrow hovers so high over the middle of the next gate, and before whoever does not see it. */
const ARROW = { gate: 2.35, before: 1.9, ahead: 2.7, size: 0.62 } as const;

/** What the player is to be shown on the way. */
export interface Guidance {
  readonly course: CourseId | null;
  /** The next gate of the lap for the player; null for whoever does not ride. */
  readonly next: number | null;
  /** Where the player is, which way they ride, and whether they are off the road. */
  readonly at: Vector3;
  readonly yaw: number;
  readonly lost: boolean;
}

/**
 * What is put up along a course for as long as there is somebody for a race: festival flags at its
 * gates, bales of straw in its bends, and an arrow over the gate that comes next. Whoever does not
 * see that gate has the arrow before them, and it points there. Nothing of it stands in the way.
 */
export class CourseMarks {
  readonly object = new Group();
  readonly #dress: (course: CourseId) => Roadside;
  readonly #known = new Map<CourseId, Roadside>();
  readonly #flags: InstancedMesh;
  readonly #bales: InstancedMesh;
  readonly #arrow = new Group();
  readonly #ring: Mesh;
  readonly #pose = new Object3D();
  readonly #goal = new Vector3();
  #course: CourseId | null = null;
  #risen = 0;
  #turn = 0;

  constructor(dress: (course: CourseId) => Roadside) {
    this.#dress = dress;
    const cloth = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
    this.#flags = new InstancedMesh(createGateFlag(), cloth, MOST.flags);
    this.#bales = new InstancedMesh(
      createBale(),
      new MeshLambertMaterial({ vertexColors: true }),
      MOST.bales,
    );
    this.object.name = 'race-course';
    for (const mesh of [this.#flags, this.#bales]) {
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      this.object.add(mesh);
    }
    const arrow = createArrow();
    this.#arrow.add(
      new Mesh(arrow, new MeshBasicMaterial({ vertexColors: true })),
      new Mesh(
        createContour(arrow, 0.028),
        new MeshBasicMaterial({ color: '#8A4B12', side: BackSide }),
      ),
    );
    this.#ring = new Mesh(createNextRing(), new MeshBasicMaterial({ color: '#FFC52E' }));
    this.object.add(this.#arrow, this.#ring);
    this.object.visible = false;
  }

  /** The gates of the course that is shown; none without one. */
  get shown(): Roadside | null {
    return this.#course === null ? null : (this.#known.get(this.#course) ?? null);
  }

  update(dt: number, time: number, guidance: Guidance): void {
    const { course } = guidance;
    if (course !== this.#course && (this.#risen <= 0 || course !== null)) {
      this.#course = course;
      this.#risen = 0;
    }
    const goal = course === null ? 0 : 1;
    const before = this.#risen;
    this.#risen = MathUtils.clamp(before + (goal === 1 ? dt : -dt) / RISES, 0, 1);
    if (course === null && this.#risen === 0) this.#course = null;
    this.object.visible = this.#course !== null;
    if (this.#course === null) return;
    let side = this.#known.get(this.#course);
    if (!side) {
      side = this.#dress(this.#course);
      this.#known.set(this.#course, side);
    }
    if (before !== this.#risen || before === 0) this.#putUp(side);
    this.#point(dt, time, side, guidance);
  }

  /** Flags grow out of the ground, and bales are dropped: with a little bounce. */
  #putUp({ gates, bales }: Roadside): void {
    const pose = this.#pose;
    const up = overshoot(this.#risen);
    let count = 0;
    // The last gate is the arch.
    for (const { flags, yaw } of gates.slice(0, -1))
      flags.forEach(({ x, y, z }, at) => {
        // They fly outwards, so that nobody has them in their face.
        pose.position.set(x, y, z);
        pose.rotation.set(0, yaw + (at === 0 ? Math.PI : 0), 0);
        pose.scale.set(1, Math.max(up, 0.001), 1);
        pose.updateMatrix();
        this.#flags.setMatrixAt(count, pose.matrix);
        count += 1;
      });
    this.#flags.count = Math.min(count, MOST.flags);
    bales.slice(0, MOST.bales).forEach(({ x, y, z, yaw }, index) => {
      pose.position.set(x, y + (1 - this.#risen) * 0.5, z);
      pose.rotation.set(0, yaw + Math.PI / 2 + Math.sin(index * 5.3) * 0.16, 0);
      pose.scale.setScalar(Math.max(up, 0.001) * (0.94 + (index % 3) * 0.05));
      pose.updateMatrix();
      this.#bales.setMatrixAt(index, pose.matrix);
    });
    this.#bales.count = Math.min(bales.length, MOST.bales);
    this.#flags.instanceMatrix.needsUpdate = true;
    this.#bales.instanceMatrix.needsUpdate = true;
  }

  #point(dt: number, time: number, { gates }: Roadside, guidance: Guidance): void {
    const gate = guidance.next === null ? undefined : gates[guidance.next];
    this.#arrow.visible = gate !== undefined;
    this.#ring.visible = gate !== undefined;
    if (!gate) return;
    const { at, yaw, lost } = guidance;
    const [dx, dz] = [gate.x - at.x, gate.z - at.z];
    const away = Math.hypot(dx, dz);
    const heading = Math.atan2(-dx, -dz);
    const off = Math.abs(Math.atan2(Math.sin(heading - yaw), Math.cos(heading - yaw)));
    // Far off, round a bend, or behind them: the arrow comes to whoever looks for it.
    const near = !lost && away < 42 && (off < 0.6 || away < 5);
    const bob = Math.sin(time * 4.2) * 0.09;
    const arrow = this.#arrow;
    if (near) {
      this.#goal.set(gate.x, gate.y + ARROW.gate + bob, gate.z);
      // Down at the gate, and turning.
      arrow.rotation.set(-Math.PI / 2, 0, 0);
      arrow.rotation.order = 'YXZ';
      arrow.rotation.y = time * 1.6;
      arrow.scale.setScalar(ARROW.size * MathUtils.clamp(away / 11, 1, 2.2));
      this.#turn = heading;
      arrow.position.copy(this.#goal);
    } else {
      const turn = heading - this.#turn;
      this.#turn += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(dt * 7, 1);
      arrow.position.set(
        at.x - Math.sin(yaw) * ARROW.ahead,
        at.y + ARROW.before + bob * 0.6,
        at.z - Math.cos(yaw) * ARROW.ahead,
      );
      arrow.rotation.order = 'YXZ';
      // Tipped up a little towards whoever looks at it from behind.
      arrow.rotation.set(0.42, this.#turn, 0);
      arrow.scale.setScalar(ARROW.size * 0.9);
    }
    const pulse = 1 + Math.sin(time * 4.2) * 0.05;
    this.#ring.position.set(gate.x, gate.y + 0.05, gate.z);
    this.#ring.scale.set(gate.half * pulse, 1, gate.half * pulse);
  }
}

/** Up past where it belongs, and back. */
function overshoot(share: number): number {
  const left = 1 - share;
  return 1 - left * left * left + Math.sin(share * Math.PI) * 0.12;
}
