import type { BufferGeometry } from 'three';
import {
  BoxGeometry,
  CylinderGeometry,
  DynamicDrawUsage,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  Shape,
  SphereGeometry,
  Vector3,
} from 'three';
import { FAIR_FOLK, type FairTreat } from '../../../data/fairFolk';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { tube } from '../../world/kit/shapes';
import { NOTES, noteParts } from '../Pastimes/tradeGoods';
import { HAND_DROP } from '../Player/playerRig';

/** Bánh tráng nướng: as large as a plate, and held by its lower rim. */
const CRACKER = { radius: 0.135, thick: 0.009, held: 0.1 } as const;
/** Bite after bite it gets lower: how much of it is left, from its lower rim up. */
const LEFT = [2.2, 0.8, 0.56, 0.34] as const;
/** Chong chóng: the stick below the pin, and the wheel on it. */
const PINWHEEL = { stick: 0.3, radius: 0.1, below: 0.06 } as const;
const SAILS = ['#E8412F', '#F7C12E', '#3FA64B', '#4A86D8'] as const;
/** It goes round this fast, and faster now and then. */
const WHIRL = 7;

/** Blistered from the heat, with sesame on it; `left` is up to where it has been eaten. */
function crackerParts(left: number): ColoredPart[] {
  const { radius, thick, held } = CRACKER;
  const top = -radius + left * radius;
  const half = Math.sqrt(Math.max(radius ** 2 - top ** 2, 0));
  const shape = new Shape();
  if (top >= radius) shape.absarc(0, 0, radius, 0, Math.PI * 2, false);
  else {
    const edge = Math.atan2(top, half);
    // Round the lower rim, and back along the marks of teeth.
    shape.absarc(0, 0, radius, Math.PI - edge, Math.PI * 2 + edge, false);
    const bites = 4;
    for (let bite = 0; bite < bites; bite += 1) {
      const [from, to] = [bite, bite + 1].map((at) => half - (at / bites) * half * 2);
      const middle = ((from ?? 0) + (to ?? 0)) / 2;
      shape.quadraticCurveTo(middle, top - radius * 0.24, to ?? 0, top + (bite % 2) * 0.006);
    }
  }
  const disc = new ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 14 });
  const parts: ColoredPart[] = [
    { geometry: disc.translate(0, held, -thick / 2), color: '#EBD08F' },
  ];
  for (let index = 0; index < 26; index += 1) {
    const [angle, out] = [index * 2.4, radius * 0.9 * Math.sqrt((index + 0.5) / 26)];
    const [x, y] = [Math.cos(angle) * out, Math.sin(angle) * out];
    if (y > top - radius * 0.3) continue;
    const blister = index % 3 === 0;
    for (const side of [-1, 1])
      parts.push({
        geometry: blister
          ? new SphereGeometry(0.016, 6, 4).scale(1, 0.9, 0.28)
          : new BoxGeometry(0.009, 0.006, 0.003),
        color: blister ? (index % 2 ? '#C9953F' : '#F4E2B2') : '#2E2118',
        ...{ x, y: y + held, z: side * (thick / 2 + 0.0006) },
      });
  }
  return parts;
}

/** Four folded sails round the origin, looking both ways. */
function wheelParts(): ColoredPart[] {
  const { radius } = PINWHEEL;
  const sails = SAILS.map((color, sail): ColoredPart => {
    const shape = new Shape();
    shape.moveTo(0, 0);
    shape.lineTo(radius, 0);
    shape.quadraticCurveTo(radius * 0.86, radius * 0.5, radius * 0.42, radius * 0.5);
    shape.lineTo(0, 0);
    return {
      geometry: new ExtrudeGeometry(shape, { depth: 0.003, bevelEnabled: false, curveSegments: 5 })
        // Each of them stands a little askew, as wind would have it.
        .rotateX(-0.42)
        .rotateZ((sail * Math.PI) / 2),
      color,
    };
  });
  return [
    ...sails,
    { geometry: new SphereGeometry(0.012, 7, 6).scale(1, 1, 1.4), color: '#F7F1E3' },
  ];
}

const stickParts = (): ColoredPart[] => [
  {
    geometry: tube([0, -PINWHEEL.below, 0], [0, PINWHEEL.stick, 0], 0.0075, 6),
    color: '#D9B77A',
  },
  {
    geometry: new CylinderGeometry(0.004, 0.004, 0.03, 5)
      .rotateX(Math.PI / 2)
      .translate(0, PINWHEEL.stick - 0.012, -0.014),
    color: '#8A5A2E',
  },
];

/**
 * What is sold at the stalls of the fair, in the right hands of those who have bought it: rice
 * crackers, which get smaller with every bite, and pinwheels that go round; and the note that goes
 * over the counter for one. Between `begin` and `end` of a frame every hand gets its own.
 */
export class FairTreats {
  readonly object = new Group();
  readonly #material = new MeshLambertMaterial({ vertexColors: true });
  /** A cracker as often as it looks different, then the stick and the wheel of a pinwheel. */
  readonly #crackers: readonly InstancedMesh[];
  readonly #sticks: InstancedMesh;
  readonly #wheels: InstancedMesh;
  readonly #all: readonly InstancedMesh[];
  readonly #note: Mesh<BufferGeometry, MeshLambertMaterial>;
  readonly #matrix = new Matrix4();
  readonly #spin = new Matrix4();
  readonly #one = new Vector3();
  readonly #other = new Vector3();
  /** In a fist, seen from the elbow: it stands up when the forearm is level. */
  readonly #inFist = new Matrix4()
    .makeRotationX(-Math.PI / 2 + 0.25)
    .setPosition(0, -HAND_DROP, -0.01);
  readonly #most: number;

  constructor(most: number) {
    this.#most = most;
    this.object.name = 'fair-treats';
    const made = (parts: readonly ColoredPart[]): InstancedMesh => {
      const mesh = new InstancedMesh(mergeColoredParts(parts), this.#material, most);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      return mesh;
    };
    this.#crackers = LEFT.map((left) => made(crackerParts(left)));
    this.#sticks = made(stickParts());
    this.#wheels = made(wheelParts());
    this.#all = [...this.#crackers, this.#sticks, this.#wheels];
    this.#note = new Mesh(mergeColoredParts(noteParts(NOTES[2])), this.#material);
    this.#note.visible = false;
    this.object.add(...this.#all, this.#note);
    this.object.visible = false;
  }

  begin(): void {
    for (const mesh of this.#all) mesh.count = 0;
    this.#note.visible = false;
  }

  /** In the hand of a `forearm`, for so many seconds already. */
  hold(kind: FairTreat, forearm: Matrix4, since: number): void {
    const held = this.#matrix.multiplyMatrices(forearm, this.#inFist);
    if (kind === 'cracker') {
      const bites = Math.floor((since / FAIR_FOLK.eats) * this.#crackers.length);
      this.#add(this.#crackers[Math.min(bites, this.#crackers.length - 1)], held);
      return;
    }
    this.#add(this.#sticks, held);
    const angle = since * WHIRL + Math.sin(since * 1.3) * 2.6;
    this.#spin.makeRotationZ(angle).setPosition(0, PINWHEEL.stick - 0.012, -0.028);
    this.#add(this.#wheels, held.multiply(this.#spin));
  }

  /** The note on its way from one left hand into another one, `share` of it. */
  pass(from: Matrix4, to: Matrix4, share: number, yaw: number): void {
    const one = this.#one.set(0, -HAND_DROP - 0.03, 0).applyMatrix4(from);
    const other = this.#other.set(0, -HAND_DROP - 0.03, 0).applyMatrix4(to);
    this.#note.visible = true;
    this.#note.position.lerpVectors(one, other, share);
    this.#note.rotation.set(0.35, yaw, 0.2);
    this.#note.scale.setScalar(0.75);
  }

  end(): void {
    for (const mesh of this.#all) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = mesh.visible;
    }
    this.object.visible = this.#note.visible || this.#all.some(({ visible }) => visible);
  }

  dispose(): void {
    for (const mesh of this.#all) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.#note.geometry.dispose();
    this.#material.dispose();
  }

  #add(mesh: InstancedMesh | undefined, matrix: Matrix4): void {
    if (!mesh || mesh.count >= this.#most) return;
    mesh.count += 1;
    mesh.setMatrixAt(mesh.count - 1, matrix);
  }
}
