import {
  Group,
  Mesh,
  MeshBasicMaterial,
  Shape,
  ShapeGeometry,
  type Camera,
  type Vector3,
} from 'three';
import { PALETTE } from '../../../data/palette';
import { asHint } from '../../rendering/hints';

/** After everything else: no leaf hides what somebody thinks. */
const LAST = 41;
const RIM = 0.035;
const LETTERS = 3;
/** So long a letter drifts up, in seconds. */
const DRIFT = 2.7;

/** Ê! A thick stroke that gets narrower towards its dot. */
function strokeShape(more: number): Shape {
  const shape = new Shape();
  shape.moveTo(-0.062 - more, 0.36 + more);
  shape.quadraticCurveTo(0, 0.42 + more, 0.062 + more, 0.36 + more);
  shape.lineTo(0.03 + more, 0.02 - more);
  shape.lineTo(-0.03 - more, 0.02 - more);
  shape.closePath();
  return shape;
}

function dotShape(more: number): Shape {
  const shape = new Shape();
  shape.absarc(0, -0.09, 0.052 + more, 0, Math.PI * 2, false);
  return shape;
}

function letterShape(more: number): Shape {
  const [half, tall, bar] = [0.1 + more, 0.11 + more, 0.045 + more * 2];
  const shape = new Shape();
  shape.moveTo(-half, tall);
  shape.lineTo(half, tall);
  shape.lineTo(half, tall - bar);
  shape.lineTo(-half + 0.075 + more, -tall + bar);
  shape.lineTo(half, -tall + bar);
  shape.lineTo(half, -tall);
  shape.lineTo(-half, -tall);
  shape.lineTo(-half, -tall + bar);
  shape.lineTo(half - 0.075 - more, tall - bar);
  shape.lineTo(-half, tall - bar);
  shape.closePath();
  return shape;
}

function sign(shapes: (more: number) => Shape[], color: string): Group {
  const group = new Group();
  for (const [index, more] of [RIM, 0].entries()) {
    const material = new MeshBasicMaterial({
      color: more > 0 ? PALETTE.nightZenith : color,
      ...{ depthTest: false, depthWrite: false, transparent: true, fog: false },
    });
    const mesh = new Mesh(new ShapeGeometry(shapes(more), 10), material);
    mesh.renderOrder = LAST + index;
    group.add(mesh);
  }
  group.visible = false;
  return group;
}

/** What shows over somebody's head: that they sleep, z z z, or that they have just seen something. */
export class HeadSigns {
  readonly object = new Group();
  readonly #alarm = sign((more) => [strokeShape(more), dotShape(more)], '#FF5A3C');
  readonly #letters = Array.from({ length: LETTERS }, () =>
    sign((more) => [letterShape(more)], '#F6F1DC'),
  );

  constructor() {
    this.object.name = 'head-signs';
    this.object.add(this.#alarm, ...this.#letters);
    asHint(this.object);
  }

  /**
   * `at` is over their head; `since` is for how long they have slept, or been startled. `size` is
   * how much larger it is than close by: it is to be seen from across a field.
   */
  update(
    what: 'asleep' | 'alarmed' | null,
    at: Readonly<Vector3>,
    since: number,
    camera: Camera,
    size = 1,
  ): void {
    this.#alarm.visible = what === 'alarmed';
    if (what === 'alarmed') {
      // It jumps out of them, too large at first.
      const pop = Math.min(since / 0.16, 1);
      this.#alarm.position.copy(at);
      this.#alarm.position.y += (0.12 + pop * 0.16) * size;
      this.#alarm.scale.setScalar((1.25 * pop + Math.max(0.3 - since, 0) * 1.6) * size);
      this.#alarm.quaternion.copy(camera.quaternion);
    }
    this.#letters.forEach((letter, index) => {
      const share = (since / DRIFT + index / LETTERS) % 1;
      letter.visible = what === 'asleep' && since > (index * DRIFT) / LETTERS;
      if (!letter.visible) return;
      letter.position.copy(at);
      letter.position.x += share * 0.42 + Math.sin(share * 9) * 0.05;
      letter.position.y += share * 0.72;
      letter.scale.setScalar(Math.sin(Math.min(share * 1.25, 1) * Math.PI) * (0.55 + share * 0.6));
      letter.quaternion.copy(camera.quaternion);
    });
  }
}
