import {
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshToonMaterial,
  Quaternion,
  Euler,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type DataTexture,
} from 'three';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import { HAND_DROP } from '../Player/playerRig';

/** Lengths in meters, from the hand up. */
const SHAPE = { ribs: 8, radius: 0.74, rise: 0.3, stick: 1.12, sag: 0.055, rings: 5 } as const;
/** What umbrellas are like at a market: every other panel is a little lighter. */
const COLORS = ['#C8443B', '#2F6DB3', '#E0A52E', '#3D8B57', '#8B4A8F', '#D9707F', '#3A8C99'];
const LIGHTER = '#FFFFFF';
const PANEL = '#D4D4D4';
/** Shut it is so much of its width, and so much of its length. */
const SHUT = { wide: 0.12, long: 0.55 } as const;
/** Where the hand is that holds it, on the left forearm. */
export const UMBRELLA_GRIP: Readonly<Vector3> = new Vector3(0, -HAND_DROP, 0);
/** From the left hand it leans back and over the head, and the wind sways it. */
const LEANS = { back: 0.17, over: -0.2, sway: 0.07 } as const;

/** Umbrellas in people's hands: one mesh for all who hold one, and nothing at all in fine weather. */
export class Umbrellas {
  readonly object: InstancedMesh<BufferGeometry, MeshToonMaterial>;
  readonly #matrix = new Matrix4();
  readonly #turn = new Quaternion();
  readonly #angles = new Euler(0, 0, 0, 'YXZ');
  readonly #size = new Vector3();

  constructor(count: number, tones: DataTexture) {
    const material = new MeshToonMaterial({
      vertexColors: true,
      gradientMap: tones,
      side: DoubleSide,
    });
    this.object = new InstancedMesh(createUmbrella(), material, Math.max(count, 1));
    this.object.name = 'umbrellas';
    this.object.castShadow = true;
    // They are left out one by one, with those who hold them.
    this.object.frustumCulled = false;
    this.object.visible = false;
    this.object.count = 0;
  }

  /** Nobody holds one yet, in this frame. */
  begin(): void {
    this.object.count = 0;
  }

  /** One is in this left hand, `open` so far; `who` tells its colour from the next. */
  hold(who: number, hand: Vector3, yaw: number, time: number, open: number): void {
    const { object } = this;
    const index = object.count;
    if (open < 0.02 || index >= object.instanceMatrix.count) return;
    const { back, over } = LEANS;
    const sway = Math.sin(time * 2.7 + who * 1.7) * LEANS.sway;
    this.#turn.setFromEuler(this.#angles.set(back + sway, yaw, over + sway * 0.6));
    const wide = SHUT.wide + (1 - SHUT.wide) * open;
    this.#size.set(wide, SHUT.long + (1 - SHUT.long) * open, wide);
    object.setMatrixAt(index, this.#matrix.compose(hand, this.#turn, this.#size));
    object.setColorAt(index, colorOf(who));
    object.count = index + 1;
  }

  end(): void {
    const { object } = this;
    object.visible = object.count > 0;
    if (!object.visible) return;
    object.instanceMatrix.needsUpdate = true;
    if (object.instanceColor) object.instanceColor.needsUpdate = true;
  }

  dispose(): void {
    this.object.dispose();
  }
}

const PAINTS = COLORS.map((color) => new Color(color));
const colorOf = (who: number): Color => PAINTS[who % PAINTS.length] ?? new Color();

/** Eight panels that hang through between their ribs, on a stick with a crook. */
function createUmbrella(): BufferGeometry {
  const { stick } = SHAPE;
  const metal = '#5B5B62';
  return mergeColoredParts([
    { geometry: createCanopy(0), color: LIGHTER, y: stick },
    { geometry: createCanopy(1), color: PANEL, y: stick },
    { geometry: new CylinderGeometry(0.011, 0.011, stick + 0.06, 5), color: metal, y: stick / 2 },
    { geometry: new SphereGeometry(0.02, 5, 4), color: metal, y: stick + 0.045 },
    {
      geometry: new TorusGeometry(0.045, 0.015, 5, 8, Math.PI).rotateX(Math.PI),
      ...{ color: '#6B4327', x: 0.045, y: 0 },
    },
  ]);
}

/** Every other panel, with its edge scalloped from rib to rib. */
function createCanopy(first: 0 | 1): BufferGeometry {
  const { ribs, radius, rise, sag, rings } = SHAPE;
  const spots: number[] = [];
  /** `out` from the middle to the edge, `across` from one rib to the next. */
  const spotAt = (panel: number, out: number, across: number): [number, number, number] => {
    const angle = ((panel + across) / ribs) * Math.PI * 2;
    const hangs = Math.sin(across * Math.PI);
    const wide = radius * out * (1 - 0.1 * hangs * out);
    const y = rise * (Math.cos(out * 1.25) - Math.cos(1.25)) - rise + sag * hangs * out * out;
    return [Math.cos(angle) * wide, y + rise * 0.35, Math.sin(angle) * wide];
  };
  const steps = 3;
  for (let panel = first; panel < ribs; panel += 2)
    for (let ring = 0; ring < rings; ring += 1)
      for (let step = 0; step < steps; step += 1) {
        const [near, far] = [ring / rings, (ring + 1) / rings];
        const [from, to] = [step / steps, (step + 1) / steps];
        const corners = [
          spotAt(panel, near, from),
          spotAt(panel, far, to),
          spotAt(panel, far, from),
          spotAt(panel, near, from),
          spotAt(panel, near, to),
          spotAt(panel, far, to),
        ];
        spots.push(...corners.flat());
      }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(spots, 3));
  geometry.computeVertexNormals();
  return geometry;
}
