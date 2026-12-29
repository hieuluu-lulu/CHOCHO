import {
  BackSide,
  Group,
  Matrix4,
  MeshBasicMaterial,
  MeshToonMaterial,
  Skeleton,
  SkinnedMesh,
  type Bone,
  type BufferGeometry,
  type Color,
  type DataTexture,
  type Object3D,
  type Vector3,
} from 'three';
import type { ExpressionId } from '../../../data/expressions';
import type { FigureLook } from '../../../data/figureLooks';
import { hashString } from '../../../utils/hashString';
import { BODY_ORDER, CONTOUR_ORDER, createToneRamp } from '../celShading';
import type { PlayerPose } from '../Player/PlayerAnimator';
import type { FaceModel } from './face/bindFaces';
import { FaceMind } from './face/FaceMind';
import { createBones, poseBones } from './figureBones';
import { faceModelOf } from './figureMember';
import { FIGURE_BONES, type FigureBoneName } from './figureModel';
import { FigureSkin, type Dye } from './FigureSkin';

export type { Dye } from './FigureSkin';

/** Whoever has just gone to bed has had their eyes shut for so long: there is no way there. */
const AT_ONCE = 1;

/**
 * A person as two skinned draw calls: the cel-shaded body and the contour around its silhouette,
 * both on one skeleton. The pieces are rigid, each following a single bone, and meet at shoulders,
 * elbows, hips, knees and the neck. The origin is between the feet and forward is local -Z. Their
 * face shows how they feel, see `feel`.
 */
export class Figure {
  /** The pure simulation transform; size and pose live below it. */
  readonly object = new Group();
  readonly #look: FigureLook;
  readonly #bones: Readonly<Record<FigureBoneName, Bone>>;
  readonly #skeleton: Skeleton;
  readonly #tones: DataTexture;
  readonly #ownsTones: boolean;
  readonly #paint: MeshToonMaterial;
  readonly #meshes: {
    readonly body: SkinnedMesh<BufferGeometry, MeshToonMaterial>;
    readonly contour: SkinnedMesh;
  };
  readonly #usual: FigureSkin;
  /** Without their hat; made the first time that it is needed. */
  #bareheaded: FigureSkin | null = null;
  readonly #face: FaceModel;
  readonly #mind: FaceMind;
  #asleep = false;
  /** From afar nobody can tell how they feel, but for whether their eyes are open. */
  #near = true;
  #skin: FigureSkin;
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

    this.#face = faceModelOf(look);
    this.#mind = new FaceMind(hashString(name));
    const skin = new FigureSkin(look, this.#face);
    [this.#usual, this.#skin] = [skin, skin];
    this.#paint = new MeshToonMaterial({ vertexColors: true, gradientMap: this.#tones });
    const body = new SkinnedMesh(skin.body, this.#paint);
    body.name = `${name}-body`;
    body.castShadow = true;
    body.renderOrder = BODY_ORDER;
    const contour = new SkinnedMesh(
      skin.contour,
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
    poseBones(this.#bones, pose);
  }

  /** Hangs something on a bone, to go wherever that goes. */
  attach(bone: FigureBoneName, object: Object3D): void {
    this.#bones[bone].add(object);
  }

  /** Turns a spot of one of the bones into one of the world, as posed last. */
  spotOn(bone: FigureBoneName, spot: Vector3): Vector3 {
    return this.#bones[bone].localToWorld(spot);
  }

  /**
   * From afar the outline is thinner than a pixel, a shadow falls where none are drawn, and nobody
   * sees a `face` blink.
   */
  setDetail(outline: boolean, shadow: boolean, face = true): void {
    this.#near = face;
    this.#meshes.contour.visible = outline;
    this.#meshes.body.castShadow = shadow;
  }

  /** The light of a lamp they stand in, by which their colours are multiplied; white for none. */
  setLight(light: Color): void {
    this.#paint.color.copy(light);
  }

  /** What is to be read in their face right now. */
  get expression(): ExpressionId {
    return this.#mind.expression;
  }

  /**
   * What is on their mind, `seconds` after the last time; `talks` is for whoever is speaking. Call
   * after `setAsleep`: in their sleep they look asleep, whatever it is.
   */
  feel(expression: ExpressionId, seconds: number, talks = false): void {
    const shown = this.#asleep ? 'asleep' : expression;
    if (!this.#near && shown === this.#mind.expression) return;
    const passed = this.#near ? seconds : AT_ONCE;
    if (this.#mind.update(shown, passed, talks && !this.#asleep)) this.#paintFace();
  }

  #paintFace(): void {
    const { painter } = this.#face;
    const { shown, blink, time } = this.#mind;
    painter.set(shown, blink, time);
    this.#skin.face?.repaint(painter.paint);
  }

  /**
   * Whoever goes to bed takes off their hat, and shuts their eyes; `bareheaded` is for whoever has
   * only taken it off.
   */
  setAsleep(asleep: boolean, bareheaded = false): void {
    const bare = (asleep || bareheaded) && this.#look.hat !== 'none';
    const skin = bare
      ? (this.#bareheaded ??= new FigureSkin({ ...this.#look, hat: 'none' }, this.#face))
      : this.#usual;
    if (asleep && !this.#asleep) this.#mind.update('asleep', AT_ONCE);
    const falls = asleep !== this.#asleep;
    this.#asleep = asleep;
    if (skin === this.#skin) {
      if (falls) this.#paintFace();
      return;
    }
    this.#skin = skin;
    this.#paintFace();
    skin.dye(this.#dye);
    skin.setSandals(this.#sandals);
    this.#meshes.body.geometry = skin.body;
    this.#meshes.contour.geometry = skin.contour;
  }

  /** Recolours the clothes: every colour named replaces the one the figure was built in. */
  dye(dye: Dye): void {
    this.#dye = dye;
    this.#skin.dye(dye);
  }

  /** Shows how many sandals are on the feet: the right one is the first to go. */
  setSandals(worn: number): void {
    this.#sandals = worn;
    this.#skin.setSandals(worn);
  }

  /**
   * Releases what `disposeObject3D` cannot reach: the skeleton, the look that is not shown, and
   * the shading ramp if its own.
   */
  dispose(): void {
    this.#usual.dispose();
    this.#bareheaded?.dispose();
    this.#skeleton.dispose();
    if (this.#ownsTones) this.#tones.dispose();
  }
}
