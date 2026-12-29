import {
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  RingGeometry,
  Shape,
  ShapeGeometry,
  TorusGeometry,
  Vector2,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETTE } from '../../../data/palette';
import { asHint } from '../../rendering/hints';
import type { EncounterSystem } from '../../systems/EncounterSystem';
import type { Dog } from '../Dog/Dog';

/** Routes are short; a longer one shows its first markers only until those are passed. */
const POOL_SIZE = 12;
const FLOAT_HEIGHT = 1.25;
const NEXT_SCALE = 1.5;
const SPIN = 2.2;
/** The alert floats this far above a dog's back. */
const ALERT_CLEARANCE = 0.62;
/** How far a question mark turns to either side of facing the camera, in radians. */
const PUZZLED_SWAY = 0.5;
/** How a dog's mark is drawn: warning, chasing, and looking for somebody it has lost. */
type AlertMood = 'warn' | 'chase' | 'search';
const ALERT_COLORS: Readonly<Record<AlertMood, string>> = {
  warn: PALETTE.warningOrange,
  chase: PALETTE.plasticRed,
  search: PALETTE.gold,
};

/**
 * What the chase games and the runs put into the world: a floating paw print at every marker of
 * the route being followed, or a pennant or a bell on a run, the next one larger, golden and
 * ringed on the ground, an exclamation mark
 * over a dog that warns or chases, and a question mark over one that has lost whom it chased.
 * It only reads the `EncounterSystem`.
 */
export class EncounterMarkers {
  readonly object = new Group();
  readonly #encounters: EncounterSystem;
  /** Height of the ground that a marker floats over. */
  readonly #landAt: (x: number, z: number) => number;
  readonly #prints: Mesh<BufferGeometry, MeshBasicMaterial>[] = [];
  readonly #next = new MeshBasicMaterial({ color: PALETTE.gold, side: DoubleSide });
  readonly #later = new MeshBasicMaterial({ color: PALETTE.wallWhite, side: DoubleSide });
  /** What floats at a marker: where a dog ran, where to run, and where to ring the bell. */
  readonly #shapes: Readonly<Record<'paw' | 'flag' | 'bell', BufferGeometry>>;
  readonly #ring: Mesh;
  readonly #alert: Mesh<BufferGeometry, MeshBasicMaterial>;
  readonly #marks: Readonly<Record<'alert' | 'puzzled', BufferGeometry>>;
  #mood: AlertMood = 'warn';

  constructor(encounters: EncounterSystem, landAt: (x: number, z: number) => number = () => 0) {
    this.#encounters = encounters;
    this.#landAt = landAt;
    this.object.name = 'encounter-markers';

    this.#shapes = { paw: createPawPrint(), flag: createPennant(), bell: createBell() };
    for (let index = 0; index < POOL_SIZE; index += 1) {
      const mesh = new Mesh(this.#shapes.paw, this.#later);
      mesh.visible = false;
      this.#prints.push(mesh);
      this.object.add(mesh);
    }
    this.#ring = new Mesh(
      new RingGeometry(0.62, 0.8, 24).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ color: PALETTE.gold }),
    );
    this.#ring.visible = false;
    this.#marks = { alert: createExclamation(), puzzled: createQuestion() };
    this.#alert = new Mesh(this.#marks.alert, new MeshBasicMaterial({ color: ALERT_COLORS.warn }));
    this.#alert.name = 'dog-mark';
    this.#alert.visible = false;
    this.object.add(this.#ring, this.#alert);
    asHint(this.object);
  }

  /**
   * Brings the markers up to date. `time` is simulation time in seconds, for their motion, and
   * `facing` the yaw at which something flat is seen face on: that of the camera.
   */
  update(time: number, alpha: number, facing = 0): void {
    const { markers, collected, run } = this.#encounters;
    const shape = this.#shapes[run ? (run.bell ? 'bell' : 'flag') : 'paw'];
    for (let index = 0; index < this.#prints.length; index += 1) {
      const mesh = this.#prints[index];
      const marker = markers[collected + index];
      if (!mesh) continue;
      mesh.visible = marker !== undefined;
      if (!marker) continue;
      const isNext = index === 0;
      mesh.geometry = shape;
      mesh.material = isNext ? this.#next : this.#later;
      mesh.scale.setScalar(isNext ? NEXT_SCALE : 1);
      const bob = isNext ? Math.sin(time * 4) * 0.12 : 0;
      const land = this.#landAt(marker.x, marker.z);
      mesh.position.set(marker.x, land + FLOAT_HEIGHT + bob, marker.z);
      mesh.rotation.y = time * SPIN + index;
    }
    const next = markers[collected];
    this.#ring.visible = next !== undefined;
    if (next) {
      this.#ring.position.set(next.x, this.#landAt(next.x, next.z) + 0.05, next.z);
      this.#ring.scale.setScalar(1 + Math.sin(time * 4) * 0.08);
    }
    this.#poseAlert(time, alpha, facing);
  }

  /** What floats over a dog now, if anything; for tests and the debug panel. */
  get mood(): AlertMood | null {
    return this.#alert.visible ? this.#mood : null;
  }

  /** Releases what no mesh may be wearing when the scene is disposed. */
  dispose(): void {
    for (const shape of Object.values(this.#shapes)) shape.dispose();
    this.#next.dispose();
    this.#later.dispose();
    this.#marks.alert.dispose();
    this.#marks.puzzled.dispose();
  }

  #poseAlert(time: number, alpha: number, facing: number): void {
    const encounters = this.#encounters;
    const chaser = encounters.kind === 'escape' ? encounters.dog : null;
    const dog = chaser ?? encounters.warningDog;
    const alert = this.#alert;
    alert.visible = dog !== null;
    if (!dog) return;
    const mood = moodOf(chaser);
    if (mood !== this.#mood) {
      this.#mood = mood;
      alert.material.color.set(ALERT_COLORS[mood]);
      alert.geometry = mood === 'search' ? this.#marks.puzzled : this.#marks.alert;
    }
    alert.position.lerpVectors(dog.body.previousPosition, dog.body.position, alpha);
    // Alarm hops and spins. Puzzlement sways, and keeps its face to whoever looks: a question
    // mark seen from behind or from its edge is no question mark.
    const puzzled = mood === 'search';
    const bob = puzzled ? Math.sin(time * 3) * 0.05 : Math.abs(Math.sin(time * 7)) * 0.1;
    alert.position.y = dog.body.position.y + dog.profile.height + ALERT_CLEARANCE + bob;
    alert.rotation.y = puzzled ? facing + Math.sin(time * 2.4) * PUZZLED_SWAY : time * SPIN;
  }
}

function moodOf(chaser: Dog | null): AlertMood {
  if (!chaser) return 'warn';
  return chaser.brain.state === 'SEARCH' ? 'search' : 'chase';
}

/** A paw print standing upright in the XY plane: one pad and four toes. */
function createPawPrint(): BufferGeometry {
  const toes: readonly (readonly [number, number])[] = [
    [-0.23, 0.1],
    [-0.085, 0.24],
    [0.085, 0.24],
    [0.23, 0.1],
  ];
  return mergeGeometries([
    new CircleGeometry(0.19, 14).scale(1.15, 0.9, 1).translate(0, -0.09, 0),
    ...toes.map(([x, y]) => new CircleGeometry(0.08, 10).translate(x, y, 0)),
  ]);
}

/** A pennant on its stick, upright in the XY plane. */
function createPennant(): BufferGeometry {
  return mergeGeometries([
    new PlaneGeometry(0.05, 0.72).translate(-0.2, -0.04, 0),
    new ShapeGeometry(
      new Shape([new Vector2(-0.17, 0.32), new Vector2(0.32, 0.13), new Vector2(-0.17, -0.06)]),
    ),
  ]);
}

/** A bell, upright in the XY plane: its body, the rim and the clapper below it. */
function createBell(): BufferGeometry {
  const body = new Shape();
  body.moveTo(-0.2, -0.12);
  body.bezierCurveTo(-0.13, -0.05, -0.15, 0.24, 0, 0.25);
  body.bezierCurveTo(0.15, 0.24, 0.13, -0.05, 0.2, -0.12);
  return mergeGeometries([
    new ShapeGeometry(body, 8),
    new PlaneGeometry(0.48, 0.06).translate(0, -0.17, 0),
    new CircleGeometry(0.06, 10).translate(0, -0.26, 0),
    new CircleGeometry(0.045, 8).translate(0, 0.28, 0),
  ]);
}

/** An exclamation mark, its dot at the origin. */
function createExclamation(): BufferGeometry {
  return mergeGeometries([
    new IcosahedronGeometry(0.075, 1),
    // Merging needs both pieces without an index, as the icosahedron is.
    new ConeGeometry(0.1, 0.4, 8).rotateX(Math.PI).translate(0, 0.36, 0).toNonIndexed(),
  ]);
}

/** A question mark, its dot at the origin: a hook open to the lower left over a short stem. */
function createQuestion(): BufferGeometry {
  const [radius, tube] = [0.13, 0.05];
  return mergeGeometries([
    new IcosahedronGeometry(0.075, 1),
    new CylinderGeometry(tube, tube, 0.12, 8).translate(0, 0.2, 0).toNonIndexed(),
    // The arc runs from the top of the stem round the right and over the top to the left.
    new TorusGeometry(radius, tube, 6, 12, Math.PI * 1.4)
      .rotateZ(-Math.PI / 2)
      .translate(0, 0.26 + radius, 0)
      .toNonIndexed(),
  ]);
}
