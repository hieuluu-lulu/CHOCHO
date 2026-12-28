import {
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshToonMaterial,
  Quaternion,
  Vector3,
  type DataTexture,
} from 'three';
import { SCHOOL } from '../../../data/school';
import { marbleShot, ropeAngle } from '../../school/recessClocks';
import type { School } from '../../school/School';
import type { SchoolPlan } from '../../school/SchoolPlan';
import { DESKS } from '../../world/kit/classroomLayout';
import { HAND_DROP } from '../Player/playerRig';
import {
  createBook,
  createMarbles,
  createRope,
  createSatchel,
  createShooter,
  createShuttlecock,
  createStraps,
  MARBLE,
} from './schoolThings';
import type { SchoolPeopleView } from './SchoolPeopleView';

const PUPILS = SCHOOL.pupils.length;
const BAGS = ['#E0493A', '#2F7FC4', '#F0A52E', '#7A57B0', '#2FA38C', '#E8719A'];
const COVERS = ['#C8402F', '#3F7FB5', '#668B4B', '#E58B36'];
/** On the back: so far up from the hips and behind them. */
const ON_BACK = new Matrix4().makeTranslation(0, 0.21, 0.235);
/** The rope brushes the ground, and goes over everybody's heads. */
const ROPE = { least: 0.03, over: 0.74 } as const;
const NOWHERE = new Matrix4().makeScale(0, 0, 0);
const HAND = new Vector3(0, -HAND_DROP, -0.02);
const ONE = new Vector3(1, 1, 1);
const UP = new Vector3(0, 1, 0);
const X = new Vector3(1, 0, 0);

/**
 * What the children of a school have with them: satchels and books, the rope that is turned, the
 * shuttlecock and the marbles. Everything goes where the hands and the backs of the people are.
 */
export class SchoolThingsView {
  readonly object = new Group();
  readonly #school: School;
  readonly #plan: SchoolPlan;
  readonly #people: SchoolPeopleView;
  readonly #floorAt: (x: number, z: number) => number;
  readonly #satchels: InstancedMesh;
  readonly #straps: InstancedMesh;
  readonly #books: InstancedMesh;
  readonly #rope: Mesh;
  readonly #shuttle: Mesh;
  readonly #marbles: Mesh;
  readonly #shooter: Mesh;
  readonly #all: readonly Mesh[];
  readonly #matrix = new Matrix4();
  readonly #turn = new Quaternion();
  readonly #tilt = new Quaternion();
  readonly #left = new Vector3();
  readonly #right = new Vector3();
  readonly #axis = new Vector3();

  constructor(
    school: School,
    plan: SchoolPlan,
    people: SchoolPeopleView,
    tones: DataTexture,
    floorAt: (x: number, z: number) => number,
  ) {
    this.#school = school;
    this.#plan = plan;
    this.#people = people;
    this.#floorAt = floorAt;
    const painted = new MeshToonMaterial({ vertexColors: true, gradientMap: tones });
    const plain = new MeshToonMaterial({ color: '#E9D9B4', gradientMap: tones });
    const many = (name: string, shape: InstancedMesh['geometry'], colors: readonly string[]) => {
      const mesh = new InstancedMesh(shape, painted, PUPILS + 1);
      mesh.name = name;
      // They are all over the yard: whether that is seen is looked at for all of it at once.
      mesh.frustumCulled = false;
      const tint = new Color();
      for (let index = 0; index <= PUPILS; index += 1)
        mesh.setColorAt(index, tint.set(colors[index % colors.length] ?? '#FFFFFF'));
      return mesh;
    };
    this.#satchels = many('satchels', createSatchel(), BAGS);
    this.#straps = many('satchel-straps', createStraps(), BAGS);
    this.#books = many('school-books', createBook(), COVERS);
    this.#rope = new Mesh(createRope(), plain);
    this.#shuttle = new Mesh(createShuttlecock(), painted);
    this.#marbles = new Mesh(createMarbles(), painted);
    this.#shooter = new Mesh(createShooter(), painted);
    this.#all = [
      ...[this.#satchels, this.#straps, this.#books],
      ...[this.#rope, this.#shuttle, this.#marbles, this.#shooter],
    ];
    const { x, z } = plan.games.marbles.hole;
    this.#marbles.position.set(x, floorAt(x, z), z);
    this.object.name = 'school-things';
    this.object.add(...this.#all);
  }

  setShadow(shadow: boolean): void {
    for (const mesh of this.#all) mesh.castShadow = shadow;
  }

  /** Puts everything where it belongs. Call after the people have been posed. */
  update(): void {
    for (let index = 0; index < PUPILS; index += 1) {
      this.#packSatchel(index);
      this.#holdBook(index);
    }
    // The last book is the teacher's.
    const { teacher, classwork } = this.#school;
    const reads =
      teacher.mood === 'teach' &&
      classwork.stage.what === 'read' &&
      classwork.greeting === Infinity &&
      !this.#school.isAway(PUPILS);
    this.#people.spotOn(PUPILS, 'left-forearm', HAND, this.#left);
    this.#layBook(PUPILS, reads, teacher.body.facing, 0.5);
    for (const mesh of [this.#satchels, this.#straps, this.#books])
      mesh.instanceMatrix.needsUpdate = true;
    this.#turnRope();
    this.#fly();
    this.#roll();
  }

  /** On the back of whoever carries it; else it stands under the desk of whoever sits there. */
  #packSatchel(index: number): void {
    const school = this.#school;
    const { seats, floor } = this.#plan.room;
    const seat = seats[index];
    const back = this.#people.boneOf(index, 'torso');
    if (school.isPacked(index)) {
      const there = back && !school.isAway(index);
      this.#matrix.copy(there ? back : NOWHERE);
      this.#straps.setMatrixAt(index, this.#matrix);
      this.#satchels.setMatrixAt(index, there ? this.#matrix.multiply(ON_BACK) : NOWHERE);
      return;
    }
    this.#straps.setMatrixAt(index, NOWHERE);
    if (!seat) return;
    // Leaning against the board before the knees, a little askew.
    this.#left.set(seat.x - DESKS.ahead + 0.02, floor + 0.15, seat.z + 0.2);
    this.#turn.setFromAxisAngle(UP, seat.yaw + Math.PI + (((index * 7) % 5) - 2) * 0.06);
    this.#satchels.setMatrixAt(index, this.#matrix.compose(this.#left, this.#turn, ONE));
  }

  /** In both hands of whoever reads aloud in class, or sits under the tree with it. */
  #holdBook(index: number): void {
    const school = this.#school;
    const walker = school.pupils[index];
    const { classwork } = school;
    const aloud = walker?.mood === 'lesson' && school.attentive && classwork.stage.what === 'read';
    const reads = walker?.mood === 'read' && school.roleOf(index) === 0;
    const holds = (aloud || reads) && !school.isAway(index);
    if (holds) {
      this.#people.spotOn(index, 'left-forearm', HAND, this.#left);
      this.#people.spotOn(index, 'right-forearm', HAND, this.#right);
      this.#left.lerp(this.#right, 0.5);
    }
    this.#layBook(index, holds, walker?.body.facing ?? 0, reads ? 1.05 : 0.42);
  }

  /** Open towards whoever looks into it, leaning back by `tilt`. */
  #layBook(index: number, held: boolean, yaw: number, tilt: number): void {
    if (!held) {
      this.#books.setMatrixAt(index, NOWHERE);
      return;
    }
    this.#left.y += 0.05;
    this.#turn.setFromAxisAngle(UP, yaw).multiply(this.#tilt.setFromAxisAngle(X, -tilt));
    this.#books.setMatrixAt(index, this.#matrix.compose(this.#left, this.#turn, ONE));
  }

  #turnRope(): void {
    const all = this.#school.playing('rope');
    const [one, other] = all;
    this.#rope.visible = all.length === 4;
    if (!one || !other || !this.#rope.visible) return;
    this.#people.spotOn(one.who, 'right-forearm', HAND, this.#left);
    this.#people.spotOn(other.who, 'right-forearm', HAND, this.#right);
    const angle = ropeAngle(this.#school.clock);
    const { position, scale, quaternion } = this.#rope;
    position.lerpVectors(this.#left, this.#right, 0.5);
    this.#axis.subVectors(this.#right, this.#left);
    const apart = this.#axis.length();
    // It is drawn out a little by the swing, and lies on the ground for a moment.
    const low = position.y - this.#floorAt(position.x, position.z) - ROPE.least;
    const share = (1 + Math.cos(angle)) / 2;
    scale.set(apart, low + (ROPE.over - low) * share, 1);
    quaternion.setFromUnitVectors(X, this.#axis.normalize());
    // Straight up at 0, and round over the feet of those who jump.
    quaternion.multiply(this.#tilt.setFromAxisAngle(X, angle + Math.PI));
  }

  #fly(): void {
    const { shuttle } = this.#school;
    const { x, y, z } = shuttle.position;
    this.#shuttle.visible = this.#school.playing('shuttle').length === 3;
    this.#shuttle.position.set(x, this.#floorAt(x, z) + y, z);
    this.#shuttle.rotation.set(shuttle.fallen ? 1.35 : 0, this.#school.clock * 5, 0);
  }

  /** From the knuckles of whoever shoots to the hole, and a little beyond. */
  #roll(): void {
    const { hole, players } = this.#plan.games.marbles;
    const { player, roll, aims } = marbleShot(this.#school.clock);
    const from = players[player];
    const plays = this.#school.playing('marbles').length === 2;
    this.#marbles.visible = plays;
    this.#shooter.visible = plays && (aims > 0.6 || roll > 0);
    if (!from || !plays) return;
    const [dx, dz] = [hole.x - from.x, hole.z - from.z];
    const away = Math.hypot(dx, dz);
    const at = 0.34 + (away - 0.26) * roll;
    const [x, z] = [from.x + (dx / away) * at, from.z + (dz / away) * at];
    this.#shooter.position.set(x, this.#floorAt(x, z) + MARBLE, z);
    this.#shooter.rotation.set(roll * 14, 0, roll * 9);
  }

  dispose(): void {
    for (const mesh of [this.#satchels, this.#straps, this.#books]) mesh.dispose();
  }
}
