import {
  Group,
  InstancedMesh,
  Matrix4,
  MeshToonMaterial,
  DoubleSide,
  Quaternion,
  Vector3,
  Euler,
} from 'three';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { createToneRamp } from '../celShading';
import type { BackyardPlace, Stand } from '../../pastimes/HomePlaces';
import { BRAN_JAR } from '../../world/kit/farmyard';
import { BASIN_STANDS } from '../Figure/pigPoses';
import { AT_FEET, BUCKET_STANDS, DIPPER_LIES } from '../Figure/stockPoses';
import type { Tool } from '../Player/HandTools';
import { cageBody, cageHandle, cageLid, CAGE_SHAPE } from './cageModel';
import {
  basinParts,
  BUCKET,
  bucketParts,
  dipperParts,
  eggBasketParts,
  jarLidParts,
  loofahParts,
  poleParts,
  POLE,
  RICE_BASKET,
  riceBasketParts,
} from './toolShapes';

/** Things that stand or lie about in a yard for as long as nobody has them. */
export type PropId =
  | ('bucket' | 'empty-bucket' | 'pole' | 'rice-basket' | 'egg-basket')
  | ('scoop' | 'dipper' | 'basin' | 'loofah' | 'cage' | 'jar-lid');

/** There are this many of each at most: two for each of the houses, and what people have put down. */
const MOST = 20;
/** The empty cage by the wall, seen from whoever comes for the pole. */
const CAGE_WAITS = { x: -0.62, z: -0.36 } as const;
/** The pole leans at the wall: its foot, and how far it is from upright. */
const POLE_LEANS = { x: 0.06, z: -0.34, angle: 0.15 } as const;
/** The loofah lies on the edge of the basin, and the dipper in it. */
const ON_BASIN = { x: 0.13, y: 0.12, z: 0.12 } as const;
const IN_BASIN = { x: 0.2, y: 0.1, z: -0.17, yaw: 0.85 } as const;
/**
 * The lid of the jar, seen from whoever stands before that; and where it lies once it is pushed
 * back, one edge on the rim still and the other one down behind it.
 */
export const JAR_LID = { z: -0.785, back: 0.31, sinks: 0.03, tips: -0.2, yaw: 0.12 } as const;

/** Both of its lids open, as it is left: the lid back, and the bail down. */
function openCage(): ColoredPart[] {
  const { rim, neck } = CAGE_SHAPE;
  const lid = cageLid().map(({ geometry, color, x = 0, y = 0, z = 0 }) => ({
    geometry: geometry
      .translate(x, y, z)
      .rotateX(2.05)
      .translate(0, rim, neck + 0.012),
    color,
  }));
  const handle = cageHandle().map(({ geometry, color, x = 0, y = 0, z = 0 }) => ({
    geometry: geometry.translate(x, y, z).rotateX(-1.36).translate(0, rim, 0),
    color,
  }));
  return [...cageBody(), ...lid, ...handle];
}

/** Everything stands on its origin here, and not on the hand that has it. */
const raised = (parts: ColoredPart[], up: number): ColoredPart[] =>
  parts.map((part) => ({ ...part, y: (part.y ?? 0) + up }));

const SHAPES: Readonly<Record<PropId, () => ColoredPart[]>> = {
  bucket: () => raised(bucketParts(true), BUCKET.drop),
  'empty-bucket': () => raised(bucketParts(false), BUCKET.drop),
  pole: () => {
    // Upright on its thick end.
    const parts = poleParts();
    for (const { geometry, x = 0, y = 0, z = 0 } of parts)
      geometry.translate(x - (POLE.length - POLE.left), y, z).rotateZ(-Math.PI / 2);
    return parts.map(({ geometry, color }) => ({ geometry, color }));
  },
  'rice-basket': () => raised(riceBasketParts(), RICE_BASKET.drop),
  'egg-basket': () => raised(eggBasketParts(), RICE_BASKET.drop),
  // On its side, the hollow of the shell to the ground.
  scoop: () =>
    dipperParts().map(({ geometry, color, x = 0, y = 0, z = 0 }) => ({
      geometry: geometry.translate(x, y, z).rotateZ(Math.PI),
      color,
    })),
  dipper: () => dipperParts(),
  'jar-lid': jarLidParts,
  basin: basinParts,
  loofah: loofahParts,
  cage: openCage,
};

/** Who has what of a yard in their hands just now, as far as it is missing there. */
export interface Missing {
  readonly tools: ReadonlySet<Tool>;
  readonly cage: boolean;
  /** How far the lid of the jar with the bran has been pushed aside, from 0 to 1. */
  readonly lid: number;
}

/**
 * What one needs for hens, ducks and pigs, wherever it stands in the yards: a mesh for each kind of
 * thing, whichever house it belongs to.
 */
export class YardProps {
  readonly object = new Group();
  readonly #tones = createToneRamp();
  readonly #material = new MeshToonMaterial({
    vertexColors: true,
    gradientMap: this.#tones,
    side: DoubleSide,
  });
  readonly #meshes: ReadonlyMap<PropId, InstancedMesh>;
  readonly #matrix = new Matrix4();
  readonly #at = new Vector3();
  readonly #turn = new Quaternion();
  readonly #euler = new Euler(0, 0, 0, 'YXZ');
  readonly #one = new Vector3(1, 1, 1);

  constructor() {
    this.object.name = 'yard-props';
    this.#meshes = new Map(
      (Object.keys(SHAPES) as PropId[]).map((id) => {
        const mesh = new InstancedMesh(mergeColoredParts(SHAPES[id]()), this.#material, MOST);
        mesh.name = `yard-${id}`;
        // They are in every yard at once.
        mesh.frustumCulled = false;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.count = 0;
        this.object.add(mesh);
        return [id, mesh] as const;
      }),
    );
  }

  /** Nothing stands anywhere, until it is put there. */
  begin(): void {
    for (const mesh of this.#meshes.values()) mesh.count = 0;
  }

  /** Puts one of these somewhere, turned by `yaw`; `pitch` leans it over, away from whoever looks. */
  put(id: PropId, x: number, y: number, z: number, yaw: number, pitch = 0): void {
    const mesh = this.#meshes.get(id);
    if (!mesh || mesh.count >= MOST) return;
    this.#turn.setFromEuler(this.#euler.set(pitch, yaw, 0));
    this.#matrix.compose(this.#at.set(x, y, z), this.#turn, this.#one);
    mesh.setMatrixAt(mesh.count, this.#matrix);
    mesh.count += 1;
  }

  /** Everything of one yard where it belongs, but for what somebody has in their hands. */
  furnish(
    place: BackyardPlace,
    { tools, cage, lid }: Missing,
    floorAt: (x: number, z: number) => number,
  ): void {
    const beside = (
      id: PropId,
      stand: Stand,
      at: { readonly x: number; readonly z: number },
      up = 0,
      turn = 0,
      pitch = 0,
    ): void => {
      this.#beside(floorAt, id, stand, at, up, turn, pitch);
    };
    const { bran, pole, strew, pond, coop, hut, sty } = place;
    if (!tools.has('bucket') && !tools.has('empty-bucket'))
      beside('empty-bucket', bran, BUCKET_STANDS, 0, 0.7);
    if (!tools.has('scoop')) beside('scoop', bran, DIPPER_LIES, 0.012, -0.5);
    this.cover(bran, lid, floorAt);
    if (!tools.has('pole')) beside('pole', pole, POLE_LEANS, 0, 0, -POLE_LEANS.angle);
    if (!cage) beside('cage', pole, CAGE_WAITS, 0, 0.4);
    if (!tools.has('rice-basket')) {
      beside('rice-basket', strew, AT_FEET);
      beside('rice-basket', pond.stand, AT_FEET);
    }
    if (!tools.has('egg-basket')) {
      beside('egg-basket', coop.stand, AT_FEET);
      beside('egg-basket', hut.stand, AT_FEET);
    }
    beside('basin', sty.stand, BASIN_STANDS);
    if (!tools.has('dipper')) {
      const { x, y, z: aside, yaw: turned } = IN_BASIN;
      beside('dipper', sty.stand, { x: BASIN_STANDS.x + x, z: BASIN_STANDS.z + aside }, y, turned);
    }
    if (!tools.has('loofah')) {
      const { x, y, z } = ON_BASIN;
      beside('loofah', sty.stand, { x: BASIN_STANDS.x + x, z: BASIN_STANDS.z + z }, y, 0.7);
    }
  }

  /** The lid on the jar before somebody at `stand`, pushed aside so far, from 0 to 1. */
  cover(stand: Stand, lid: number, floorAt: (x: number, z: number) => number): void {
    const { z, back, sinks, tips, yaw } = JAR_LID;
    const up = BRAN_JAR.rim - lid * sinks;
    const at = { x: lid * 0.05, z: z - lid * back };
    this.#beside(floorAt, 'jar-lid', stand, at, up, lid * yaw, lid * tips);
  }

  /** Everything has been put somewhere. */
  end(): void {
    for (const mesh of this.#meshes.values()) {
      mesh.visible = mesh.count > 0;
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const mesh of this.#meshes.values()) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.#material.dispose();
    this.#tones.dispose();
  }

  /** Something that stands so far to the right of somebody, and behind them. */
  #beside(
    floorAt: (x: number, z: number) => number,
    id: PropId,
    stand: Stand,
    { x, z }: { readonly x: number; readonly z: number },
    up: number,
    turn: number,
    pitch: number,
  ): void {
    const [sin, cos] = [Math.sin(stand.yaw), Math.cos(stand.yaw)];
    const [atX, atZ] = [stand.x + x * cos + z * sin, stand.z - x * sin + z * cos];
    this.put(id, atX, floorAt(atX, atZ) + up, atZ, stand.yaw + turn, pitch);
  }
}
