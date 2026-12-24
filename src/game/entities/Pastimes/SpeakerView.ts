import {
  CylinderGeometry,
  Group,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  SphereGeometry,
  Color,
} from 'three';
import { FEAST_BEAT } from '../../../data/feast';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import type { LoudspeakerPlace } from '../../world/Area';
import { tube } from '../../world/kit/shapes';
import { lump } from '../../world/kit/streetLife';

/** The two cones of the loudspeaker as `addSpeaker` builds it: how high, how wide. */
const CONES = [
  { y: 0.36, radius: 0.155, punch: 0.05 },
  { y: 0.76, radius: 0.1, punch: 0.03 },
] as const;
const FRONT = -0.262;
/** Lights round the edge, which take turns. */
const LIGHTS = { count: 10, y: 1.04, radius: 0.026 } as const;
const COLORS = ['#FF5A4E', '#FFD24A', '#57D98A', '#4EC3F0', '#E77BE0'] as const;
/** Notes that rise out of it, this many at a time, each for so many beats. */
const NOTES = { count: 7, beats: 9, rise: 2.3, spread: 0.75, out: 1.1, size: 0.62 } as const;
/** Farther away than this nobody sees it beat. */
const SEEN = 60;

/**
 * The loudspeaker of the feast while the band plays: its cones jump with the beat, its lights run
 * round, and notes come out of it, so that whoever has the sound off sees the music too.
 */
export class SpeakerView {
  readonly object = new Group();
  readonly #place: LoudspeakerPlace;
  readonly #cones: readonly Mesh[];
  readonly #lights: InstancedMesh;
  readonly #notes: InstancedMesh;
  readonly #dummy = new Object3D();
  readonly #color = new Color();
  #step = -1;

  constructor(place: LoudspeakerPlace) {
    this.#place = place;
    this.object.name = 'loudspeaker';
    this.object.position.set(place.x, place.y, place.z);
    this.object.rotation.y = place.yaw;
    const paper = new MeshLambertMaterial({ vertexColors: true });
    this.#cones = CONES.map(({ y, radius }) => {
      const cone = new Mesh(
        mergeColoredParts([
          {
            geometry: new CylinderGeometry(radius, radius * 0.45, 0.05, 16, 1, true).rotateX(
              -Math.PI / 2,
            ),
            color: '#3A3E42',
          },
          { geometry: lump(radius * 0.46, radius * 0.46, 0.03), color: '#D9B64A', z: 0.02 },
        ]),
        paper,
      );
      cone.position.set(0, y, FRONT);
      this.object.add(cone);
      return cone;
    });
    this.#lights = new InstancedMesh(
      new SphereGeometry(LIGHTS.radius, 6, 4),
      new MeshBasicMaterial(),
      LIGHTS.count,
    );
    for (let index = 0; index < LIGHTS.count; index += 1) {
      this.#dummy.position.set(((index + 0.5) / LIGHTS.count - 0.5) * 0.54, LIGHTS.y, -0.2);
      this.#dummy.updateMatrix();
      this.#lights.setMatrixAt(index, this.#dummy.matrix);
      this.#lights.setColorAt(index, this.#color.set(COLORS[index % COLORS.length] ?? '#FFFFFF'));
    }
    this.#notes = new InstancedMesh(
      createNote(),
      new MeshLambertMaterial({ emissive: '#3A3A3A' }),
      NOTES.count,
    );
    this.#notes.frustumCulled = false;
    for (let index = 0; index < NOTES.count; index += 1)
      this.#notes.setColorAt(index, this.#color.set(COLORS[index % COLORS.length] ?? '#FFFFFF'));
    this.object.add(this.#lights, this.#notes);
  }

  /** `time` is the clock that the music goes by as well. */
  update(time: number, eye: { readonly x: number; readonly z: number }): void {
    const { x, z } = this.#place;
    this.object.visible = Math.hypot(eye.x - x, eye.z - z) < SEEN;
    if (!this.object.visible) return;
    const beat = time * FEAST_BEAT;
    const punch = (1 - (beat % 1)) ** 3;
    CONES.forEach((cone, index) => {
      const mesh = this.#cones[index];
      // The big one goes with the drum, the small one twice as fast.
      const kick = index === 0 ? punch : (1 - ((beat * 2) % 1)) ** 3;
      if (mesh) mesh.position.z = FRONT - kick * cone.punch;
    });
    this.#run(Math.floor(beat * 2));
    for (let index = 0; index < NOTES.count; index += 1) this.#raise(index, beat);
    this.#notes.instanceMatrix.needsUpdate = true;
  }

  /** The lights run along, one step every half beat. */
  #run(step: number): void {
    if (step === this.#step) return;
    this.#step = step;
    for (let index = 0; index < LIGHTS.count; index += 1) {
      const lit = (index + step) % 3 !== 0;
      this.#color.set(COLORS[(index + step) % COLORS.length] ?? '#FFFFFF');
      this.#lights.setColorAt(index, lit ? this.#color : this.#color.multiplyScalar(0.25));
    }
    if (this.#lights.instanceColor) this.#lights.instanceColor.needsUpdate = true;
  }

  /** A note leaves with a beat, sways up and out, and is gone. */
  #raise(index: number, beat: number): void {
    const { beats, rise, spread, out, size, count } = NOTES;
    const share = (beat / beats + index / count) % 1;
    const lane = Math.sin(index * 2.4);
    const { position, rotation, scale } = this.#dummy;
    position.set(
      lane * spread * share + Math.sin(share * 9 + index) * 0.12,
      0.85 + share * rise,
      -0.35 - Math.sin(share * Math.PI * 0.6) * out,
    );
    rotation.set(0, Math.sin(share * 7 + index) * 0.5, Math.sin(beat * Math.PI + index) * 0.22);
    scale.setScalar(
      size * MathUtils.smoothstep(share, 0, 0.12) * (1 - MathUtils.smoothstep(share, 0.72, 1)),
    );
    this.#dummy.updateMatrix();
    this.#notes.setMatrixAt(index, this.#dummy.matrix);
    rotation.set(0, 0, 0);
    scale.setScalar(1);
  }
}

/** Two quavers under one beam, seen from the front, which is towards -Z. */
function createNote(): ReturnType<typeof mergeColoredParts> {
  const white = '#FFFFFF';
  return mergeColoredParts([
    { geometry: lump(0.075, 0.056, 0.03).rotateZ(-0.4), color: white, x: 0.13 },
    { geometry: lump(0.075, 0.056, 0.03).rotateZ(-0.4), color: white, x: -0.13, y: 0.04 },
    { geometry: tube([0.07, 0, 0], [0.07, 0.3, 0], 0.016, 5), color: white },
    { geometry: tube([-0.19, 0.04, 0], [-0.19, 0.34, 0], 0.016, 5), color: white },
    { geometry: tube([0.075, 0.29, 0], [-0.195, 0.33, 0], 0.034, 4), color: white },
  ]);
}
