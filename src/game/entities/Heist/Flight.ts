import { MathUtils, Quaternion, Vector3, type Object3D } from 'three';

const { clamp, smoothstep } = MathUtils;

/** How something gets from where it was to where it belongs now. */
export interface Course {
  /** Seconds that it takes, and those before it sets out. */
  readonly time: number;
  readonly wait: number;
  /** How far over the straight way, in meters, and how often it turns over. */
  readonly arc: number;
  readonly turns: number;
  /** Not through the air: it is gone from there, and then it is here. */
  readonly unseen?: boolean;
}

const spin = new Quaternion();
const RIGHT = new Vector3(1, 0, 0);

/**
 * One rigid thing that is put where it belongs again and again, and flies there whenever that is
 * suddenly somewhere else.
 */
export class Flight {
  /** Where it belongs in this picture: to be written before `place`. */
  readonly spot = new Vector3();
  readonly turn = new Quaternion();
  readonly #from = new Vector3();
  readonly #fromTurn = new Quaternion();
  readonly #at = new Vector3();
  readonly #atTurn = new Quaternion();
  #course: Course | null = null;
  #time = 0;

  /** From where it is now, by this course, to wherever `spot` will be. */
  setOut(course: Course): void {
    this.#from.copy(this.#at);
    this.#fromTurn.copy(this.#atTurn);
    this.#course = course;
    this.#time = 0;
  }

  /** Whether it is on its way. */
  get flies(): boolean {
    return this.#course !== null;
  }

  /** Puts it there, or on its way there; `size` is how large it is drawn. */
  place(dt: number, thing: Object3D, size = 1): void {
    const course = this.#course;
    let scale = size;
    if (course) {
      this.#time += dt;
      const share = clamp((this.#time - course.wait) / course.time, 0, 1);
      if (course.unseen) {
        const there = share >= 0.5;
        this.#at.copy(there ? this.spot : this.#from);
        this.#atTurn.copy(there ? this.turn : this.#fromTurn);
        scale *= Math.abs(share * 2 - 1);
      } else {
        // Thrown: as fast at the end as in the beginning; what is only lifted sets out gently.
        const along = course.arc > 0.3 ? share : smoothstep(share, 0, 1);
        this.#at.lerpVectors(this.#from, this.spot, along);
        this.#at.y += course.arc * 4 * share * (1 - share);
        this.#atTurn.slerpQuaternions(this.#fromTurn, this.turn, along);
        if (course.turns > 0)
          this.#atTurn.multiply(spin.setFromAxisAngle(RIGHT, along * course.turns * Math.PI * 2));
      }
      if (share >= 1) this.#course = null;
    } else {
      this.#at.copy(this.spot);
      this.#atTurn.copy(this.turn);
    }
    thing.position.copy(this.#at);
    thing.quaternion.copy(this.#atTurn);
    thing.scale.setScalar(scale);
  }
}
