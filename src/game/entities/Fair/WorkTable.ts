import {
  BufferGeometry,
  Group,
  MathUtils,
  Mesh,
  MeshLambertMaterial,
  Points,
  Vector3,
  type Color,
  type MeshMatcapMaterial,
} from 'three';
import { CRAFTED_KINDS, type CraftedKind } from '../../../data/fair';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import type { FairPlace } from '../../pastimes/fair/FairPlace';
import type { Stand } from '../../pastimes/group/Stand';
import { CandleLight } from '../Story/lanternModels';
import { WORKPLACE } from './craftHands';
import { potsPile, RAW, sheetsPile, stripsPile } from './craftTable';
import { createGlowing, layersOf, lanternShape } from './LanternShapes';

const { lerp, smoothstep } = MathUtils;
/** What each of the makers has before them, half done. */
export const HALF_DONE = [
  { kind: 'rabbit', layers: ['frame', 'paper'], turned: 0.5 },
  { kind: 'star', layers: ['frame'], turned: 0.25 },
] as const satisfies readonly { kind: CraftedKind; layers: readonly string[]; turned: number }[];
/** The finished ones stand between them, two by two, seen from the middle of the mat. */
const STOOD: readonly (readonly [x: number, z: number])[] = [
  [-0.24, -0.6],
  [0.13, -0.58],
  [-0.22, -0.98],
  [0.16, -0.98],
];
const HALO = 1.1;
/** One that is taken up goes in a bow, over whatever stands there. */
const BOW = 0.12;
const ASIDE = { right: 0.5, back: -0.02 } as const;

interface Sample {
  readonly kind: CraftedKind;
  readonly mesh: Mesh;
  readonly stood: Vector3;
}

/** What a maker is busy with, and to which side of them it goes if they have to help somebody. */
interface HalfDone {
  readonly mesh: Mesh;
  readonly stand: Stand;
  readonly side: number;
}

/** What lies and stands on the mat where lanterns are made, for everybody who has a place there. */
export class WorkTable {
  readonly object = new Group();
  readonly #things = new Group();
  readonly #piles: Mesh;
  readonly #wood = new MeshLambertMaterial({ vertexColors: true });
  readonly #glowing: MeshMatcapMaterial = createGlowing();
  readonly #light = new CandleLight(HALO);
  readonly #halos: Points;
  readonly #samples: readonly Sample[];
  readonly #halfDone: readonly HalfDone[];

  /** `floor` is how high the mat is. */
  constructor(mat: FairPlace['mat'], floor: number) {
    const { seats, makers, middle } = mat;
    const parts = [...seats, ...makers].flatMap((stand, index) =>
      this.#workplace(stand, index, mat),
    );
    this.#piles = new Mesh(mergeColoredParts(parts), this.#wood);
    this.#things.add(this.#piles);
    this.#things.position.y = floor;
    this.#halfDone = makers.map((stand, index) => {
      const { kind, turned, parts: its } = halfDone(index);
      const mesh = new Mesh(mergeColoredParts(its), this.#wood);
      mesh.name = `lantern-half-${kind}`;
      mesh.rotation.y = stand.yaw + Math.PI + turned;
      this.#things.add(mesh);
      // Away from the middle of the mat, where the finished ones stand.
      const side = (stand.x - middle.x) * Math.cos(stand.yaw) < 0 ? -1 : 1;
      return { mesh, stand, side };
    });
    this.#samples = CRAFTED_KINDS.map((kind, index) => {
      const { shape, drop, foot } = lanternShape(kind);
      const [x, z] = STOOD[index] ?? [0, -0.8];
      const mesh = new Mesh(shape, this.#glowing);
      mesh.name = `lantern-sample-${kind}`;
      const stood = new Vector3(middle.x + x, floor + foot + drop, middle.z + z);
      mesh.position.copy(stood);
      // They look at whoever sits down there.
      mesh.rotation.y = Math.PI + (kind === 'carp' ? -0.9 : 0.25);
      return { kind, mesh, stood };
    });
    const candles = this.#samples.map(({ kind, stood }) =>
      stood.clone().setY(stood.y - lanternShape(kind).drop),
    );
    this.#halos = new Points(new BufferGeometry().setFromPoints(candles), this.#light.air);
    this.object.name = 'lantern-table';
    this.object.add(this.#things, this.#halos, ...this.#samples.map(({ mesh }) => mesh));
    this.unpacked = 0;
  }

  /** How far everything has been laid out, 0 to 1. */
  set unpacked(share: number) {
    this.object.visible = share > 0.02;
    this.#things.scale.y = Math.max(share, 0.02);
    for (const { mesh } of this.#samples) mesh.scale.setScalar(Math.max(share, 0.02));
    this.#light.air.opacity = 0.7 * share;
  }

  /** What the lanterns over it make of its colours. */
  setLight(light: Color): void {
    this.#wood.color.copy(light);
  }

  /** The maker with this number has put their own work aside, 0 to 1, to help somebody. */
  putAside(index: number, share: number): void {
    const half = this.#halfDone[index];
    if (!half) return;
    const [aside, , ahead] = WORKPLACE.lantern;
    const right = lerp(aside, ASIDE.right * half.side, share);
    const { x, z } = outOf(half.stand, right, lerp(ahead, ASIDE.back, share));
    half.mesh.position.set(x, Math.sin(share * Math.PI) * BOW, z);
  }

  /** One of them is in the hand of a maker, or on its way there: `share` from 0 to 1. */
  hand(kind: CraftedKind, share: number, fist: Readonly<Vector3>, yaw: number, sway: number): void {
    this.#samples.forEach((sample, index) => {
      const { mesh, stood } = sample;
      const taken = sample.kind === kind ? smoothstep(share, 0.15, 0.9) : 0;
      mesh.position.lerpVectors(stood, fist, taken);
      mesh.position.y += Math.sin(taken * Math.PI) * BOW;
      const rest = Math.PI + (sample.kind === 'carp' ? -0.9 : 0.25);
      mesh.rotation.set(0, lerp(rest, yaw, taken), sway * taken);
      const halo = this.#halos.geometry.getAttribute('position');
      const { drop } = lanternShape(sample.kind);
      halo.setXYZ(index, mesh.position.x, mesh.position.y - drop, mesh.position.z);
      halo.needsUpdate = true;
    });
  }

  dispose(): void {
    for (const { geometry } of [this.#piles, ...this.#halfDone.map(({ mesh }) => mesh)])
      geometry.dispose();
    this.#wood.dispose();
    this.#glowing.matcap?.dispose();
    this.#glowing.dispose();
    this.#halos.geometry.dispose();
    this.#light.dispose();
  }

  /** What somebody needs, all round their place; but not what would lie in a neighbour's. */
  #workplace(stand: Stand, index: number, { seats, makers }: FairPlace['mat']): ColoredPart[] {
    const all = [...seats, ...makers];
    const piles = [
      { spot: WORKPLACE.strips, parts: stripsPile },
      { spot: WORKPLACE.sheets, parts: sheetsPile },
      { spot: WORKPLACE.pots, parts: potsPile },
    ];
    return piles.flatMap(({ spot: [x, , z], parts }) => {
      const at = outOf(stand, x, z);
      const crowded = all.some((other, place) => {
        const lantern = outOf(other, 0, WORKPLACE.lantern[2]);
        const near = (px: number, pz: number, room: number): boolean =>
          Math.hypot(px - at.x, pz - at.z) < room;
        return place !== index && (near(other.x, other.z, 0.42) || near(lantern.x, lantern.z, 0.3));
      });
      return crowded ? [] : parts().map((part) => placed(part, stand));
    });
  }
}

/** A spot before somebody: so far to their right, and behind them. */
function outOf({ x, z, yaw }: Stand, right: number, back: number): { x: number; z: number } {
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  return { x: x + right * cos + back * sin, z: z + back * cos - right * sin };
}

/** The same thing, before whoever sits at `stand` instead of at the origin. */
function placed({ geometry, color, x = 0, y = 0, z = 0 }: ColoredPart, stand: Stand): ColoredPart {
  geometry.translate(x, y, z).rotateY(stand.yaw);
  return { geometry, color, x: stand.x, z: stand.z };
}

function halfDone(index: number): { kind: CraftedKind; turned: number; parts: ColoredPart[] } {
  const { kind, layers: names, turned } = HALF_DONE[index % HALF_DONE.length] ?? HALF_DONE[0];
  const layers = layersOf(kind);
  const parts = names.flatMap((layer) =>
    layers[layer].map((part): ColoredPart => ({
      ...part,
      color: layer === 'frame' ? RAW[0] : part.color,
      y: (part.y ?? 0) + layers.foot,
    })),
  );
  return { kind, turned, parts };
}
