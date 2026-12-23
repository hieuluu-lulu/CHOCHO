import {
  BackSide,
  Bone,
  BufferAttribute,
  Color,
  Group,
  Matrix4,
  MeshBasicMaterial,
  MeshToonMaterial,
  Skeleton,
  SkinnedMesh,
  type BufferGeometry,
  type DataTexture,
} from 'three';
import type { FigureColors, FigureLook } from '../../../data/figureLooks';
import { BODY_ORDER, CONTOUR_ORDER, createContour, createToneRamp } from '../celShading';
import type { PlayerPose } from '../Player/PlayerAnimator';
import {
  createFigureGeometry,
  FIGURE_BONES,
  FIGURE_RIG,
  type FigureBoneName,
  type FigureGeometry,
} from './figureModel';

/** Width of the dark line around the silhouette. */
const CONTOUR_WIDTH = 0.012;

/** The clothes an outfit can dye. */
export type Dye = Partial<
  Pick<FigureColors, 'shirt' | 'shorts' | 'sandal' | 'straw' | 'strawShade'>
>;

/**
 * A person as two skinned draw calls: the cel-shaded body and the contour around its silhouette,
 * both on one skeleton. The pieces are rigid, each following a single bone, and meet at shoulders,
 * elbows, hips, knees and the neck. The origin is between the feet and forward is local -Z.
 */
export class Figure {
  /** The pure simulation transform; size and pose live below it. */
  readonly object = new Group();
  readonly #look: FigureLook;
  readonly #bones: Readonly<Record<FigureBoneName, Bone>>;
  readonly #skeleton: Skeleton;
  readonly #tones: DataTexture;
  readonly #ownsTones: boolean;
  readonly #shape: FigureGeometry;
  readonly #contour: BufferGeometry;
  readonly #meshes: { readonly body: SkinnedMesh; readonly contour: SkinnedMesh };
  /**
   * The colours and the places the figure was built with, which dyes and bare feet start from.
   * Copied when first needed: only the player ever changes clothes or loses a sandal.
   */
  #builtColors: Float32Array | null = null;
  #builtPositions: readonly [Float32Array, Float32Array] | null = null;
  #dye: Dye = {};
  #sandals = 2;

  /** `tones` is a shading ramp to share; without one the figure makes, and disposes of, its own. */
  constructor(name: string, look: FigureLook, tones?: DataTexture) {
    this.object.name = name;
    this.#look = look;
    this.#tones = tones ?? createToneRamp();
    this.#ownsTones = tones === undefined;
    this.#bones = createBones(name);
    // The bind pose is taken while the skeleton is still unscaled and at the origin.
    this.#bones.body.updateMatrixWorld(true);
    this.#skeleton = new Skeleton(FIGURE_BONES.map((bone) => this.#bones[bone]));

    this.#shape = createFigureGeometry(look);
    const { geometry } = this.#shape;
    this.#contour = createContour(geometry, CONTOUR_WIDTH);

    const body = new SkinnedMesh(
      geometry,
      new MeshToonMaterial({ vertexColors: true, gradientMap: this.#tones }),
    );
    body.name = `${name}-body`;
    body.castShadow = true;
    body.renderOrder = BODY_ORDER;
    const contour = new SkinnedMesh(
      this.#contour,
      new MeshBasicMaterial({
        color: look.colors.contour,
        side: BackSide,
        // Not writing depth lets the body cover every line that would run across a joint.
        depthWrite: false,
      }),
    );
    contour.name = `${name}-contour`;
    contour.renderOrder = CONTOUR_ORDER;

    const unmoved = new Matrix4();
    for (const mesh of [contour, body]) {
      mesh.bind(this.#skeleton, unmoved);
      // The bounds of the bind pose say nothing once the figure runs, sits or waves.
      mesh.frustumCulled = false;
    }
    this.#meshes = { body, contour };
    const model = new Group();
    model.scale.setScalar(look.scale);
    model.add(this.#bones.body, contour, body);
    this.object.add(model);
    // Applied after binding, so it changes the size of the head and everything on it.
    this.#bones.head.scale.setScalar(look.headScale);
  }

  applyPose(pose: PlayerPose): void {
    const bones = this.#bones;
    bones.body.position.set(0, pose.bob, pose.offsetZ);
    bones.body.scale.set(1 + pose.squash * 0.5, 1 - pose.squash, 1 + pose.squash * 0.5);
    bones.torso.rotation.set(-pose.lean, pose.twist, 0);
    bones.head.rotation.y = pose.headYaw;
    bones['left-leg'].rotation.x = pose.leftLeg;
    bones['right-leg'].rotation.x = pose.rightLeg;
    // Knees only bend backwards, elbows only forwards.
    bones['left-shin'].rotation.x = -pose.leftKnee;
    bones['right-shin'].rotation.x = -pose.rightKnee;
    bones['left-arm'].rotation.set(pose.leftArm, 0, -pose.leftArmSpread);
    bones['right-arm'].rotation.set(pose.rightArm, 0, pose.rightArmSpread);
    bones['left-forearm'].rotation.x = pose.leftElbow;
    bones['right-forearm'].rotation.x = pose.rightElbow;
  }

  /** From afar the outline is thinner than a pixel, and a shadow falls where none are drawn. */
  setDetail(outline: boolean, shadow: boolean): void {
    this.#meshes.contour.visible = outline;
    this.#meshes.body.castShadow = shadow;
  }

  /** Recolours the clothes: every colour named replaces the one the figure was built in. */
  dye(dye: Dye): void {
    if (sameDye(dye, this.#dye)) return;
    this.#dye = dye;
    const base = this.#look.colors;
    const swaps = (Object.keys(dye) as (keyof Dye)[]).flatMap((part) => {
      const to = dye[part];
      return to === undefined ? [] : [{ from: new Color(base[part]), to: new Color(to) }];
    });
    const colors = attribute(this.#shape.geometry, 'color');
    const built = (this.#builtColors ??= Float32Array.from(colors.array));
    for (let i = 0; i < colors.count; i += 1) {
      const [r = 0, g = 0, b = 0] = [built[i * 3], built[i * 3 + 1], built[i * 3 + 2]];
      const swap = swaps.find(({ from }) => isSame(from, r, g, b));
      if (swap) colors.setXYZ(i, swap.to.r, swap.to.g, swap.to.b);
      else colors.setXYZ(i, r, g, b);
    }
    colors.needsUpdate = true;
  }

  /** Shows how many sandals are on the feet: the right one is the first to go. */
  setSandals(worn: number): void {
    if (worn === this.#sandals) return;
    this.#sandals = worn;
    const geometries = [this.#shape.geometry, this.#contour];
    const places = (this.#builtPositions ??= [
      Float32Array.from(attribute(this.#shape.geometry, 'position').array),
      Float32Array.from(attribute(this.#contour, 'position').array),
    ]);
    (['right', 'left'] as const).forEach((side, index) => {
      const bare = index >= worn;
      const { range, foot } = this.#shape.sandals[side];
      geometries.forEach((geometry, which) => {
        const positions = attribute(geometry, 'position');
        const built = places[which === 0 ? 0 : 1];
        for (let i = range.start; i < range.start + range.count; i += 1) {
          // Off the foot, a sandal is drawn as nothing: all of it in one spot.
          if (bare) positions.setXYZ(i, foot[0] ?? 0, foot[1] ?? 0, foot[2] ?? 0);
          else positions.setXYZ(i, built[i * 3] ?? 0, built[i * 3 + 1] ?? 0, built[i * 3 + 2] ?? 0);
        }
        positions.needsUpdate = true;
      });
    });
  }

  /** Releases what `disposeObject3D` cannot reach: the skeleton, and the shading ramp if its own. */
  dispose(): void {
    this.#skeleton.dispose();
    if (this.#ownsTones) this.#tones.dispose();
  }
}

/** Bones laid out as the rig says, each hanging from its parent and named after the figure. */
function createBones(name: string): Readonly<Record<FigureBoneName, Bone>> {
  const bones = Object.fromEntries(
    FIGURE_BONES.map((bone) => {
      const created = new Bone();
      created.name = `${name}-${bone}`;
      return [bone, created];
    }),
  ) as Record<FigureBoneName, Bone>;
  for (const bone of FIGURE_BONES) {
    const { parent, x, y, z } = FIGURE_RIG[bone];
    bones[bone].position.set(x, y, z);
    if (parent) bones[parent].add(bones[bone]);
  }
  return bones;
}

function attribute(geometry: BufferGeometry, name: string): BufferAttribute {
  const found = geometry.getAttribute(name);
  if (!(found instanceof BufferAttribute)) throw new Error(`A figure without ${name}`);
  return found;
}

/** Whether a vertex has this colour; it went through single precision. */
function isSame(color: Color, r: number, g: number, b: number): boolean {
  return Math.abs(color.r - r) + Math.abs(color.g - g) + Math.abs(color.b - b) < 1e-5;
}

function sameDye(a: Dye, b: Dye): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof Dye>;
  for (const key of keys) if (a[key] !== b[key]) return false;
  return true;
}
