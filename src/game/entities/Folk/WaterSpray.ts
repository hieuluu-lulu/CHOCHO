import {
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  OctahedronGeometry,
  Quaternion,
  Vector3,
} from 'three';

/** Drops in the air at once from one can, how long each falls at most, and how far they fan out. */
const DROPS = 96;
const FALL_TIME = 0.62;
const FAN = 0.34;
const SPEED = 1.15;
const GRAVITY = 9.8;
const GOLDEN = 0.618034;

const UP = new Vector3(0, 1, 0);

/**
 * Water from the sprinklers of whoever waters the garden. Every drop is worked out from the clock
 * alone: there is nothing to keep, and nothing to catch up on.
 */
export class WaterSpray {
  readonly object: InstancedMesh;
  readonly #matrix = new Matrix4();
  readonly #turn = new Quaternion();
  readonly #at = new Vector3();
  readonly #flight = new Vector3();
  readonly #aside = new Vector3();
  readonly #size = new Vector3();
  #shown = 0;

  /** For at most so many cans at a time. */
  constructor(cans: number) {
    this.object = new InstancedMesh(
      new OctahedronGeometry(0.0115, 0).scale(1, 3.4, 1),
      new MeshBasicMaterial({ color: '#EAF8FF', transparent: true, opacity: 0.92 }),
      Math.max(cans, 1) * DROPS,
    );
    this.object.name = 'water-spray';
    this.object.frustumCulled = false;
    this.object.count = 0;
    this.object.visible = false;
  }

  /** Before the first can of a picture. */
  begin(): void {
    this.#shown = 0;
  }

  /** Water out of one can: from `rose`, along `ahead`, down to `floor`. */
  pour(rose: Vector3, ahead: Vector3, floor: number, share: number, clock: number): void {
    const drops = Math.round(DROPS * share);
    this.#aside.crossVectors(ahead, UP).normalize();
    for (let drop = 0; drop < drops; drop += 1) {
      const turn = clock / FALL_TIME + drop * GOLDEN;
      const age = (turn - Math.floor(turn)) * FALL_TIME;
      // Every drop leaves by a hole of its own, a new one each time.
      const hole = (drop * 7 + Math.floor(turn) * 3) % 19;
      const [across, over] = [Math.sin(hole * 2.4), Math.cos(hole * 2.4)];
      const out = Math.sqrt((hole + 0.5) / 19);
      this.#flight
        .copy(ahead)
        .addScaledVector(this.#aside, across * out * FAN)
        .addScaledVector(UP, over * out * FAN * 0.6 + 0.25)
        .multiplyScalar(SPEED);
      this.#at
        .copy(rose)
        .addScaledVector(this.#aside, across * out * 0.045)
        .addScaledVector(this.#flight, age);
      this.#at.y += over * out * 0.045 - (GRAVITY * age * age) / 2;
      if (this.#at.y < floor) continue;
      this.#flight.y -= GRAVITY * age;
      this.#turn.setFromUnitVectors(UP, this.#flight.normalize());
      this.#size.setScalar(0.8 + (hole % 5) * 0.12);
      this.#matrix.compose(this.#at, this.#turn, this.#size);
      this.object.setMatrixAt(this.#shown, this.#matrix);
      this.#shown += 1;
    }
  }

  /** After the last can of a picture. */
  end(): void {
    this.object.count = this.#shown;
    this.object.visible = this.#shown > 0;
    if (this.#shown > 0) this.object.instanceMatrix.needsUpdate = true;
  }
}
