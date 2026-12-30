import {
  BackSide,
  Bone,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  Object3D,
  Skeleton,
  SkinnedMesh,
  type DataTexture,
} from 'three';
import type { DogLook } from '../../../data/dogLooks';
import { BODY_ORDER, CONTOUR_ORDER, createContour } from '../celShading';
import type { DogPose } from './DogAnimator';
import { lids } from './dogHead';
import { createDogGeometry } from './dogModel';
import {
  BODY_HEIGHT,
  createDogRig,
  DOG_BONES,
  DOG_LEGS,
  type DogBoneName,
  type DogRig,
} from './dogRig';
import { createFurMaterial } from './furMaterial';

/** Width of the dark line around the silhouette, in meters at scale 1. */
const CONTOUR_WIDTH = 0.0065;
/** Where the teeth are, against the head bone; a snout grows or shrinks from `stop` on. */
const MOUTH = { y: 0.028, stop: -0.13, tip: -0.275 } as const;
/** How far the lower jaw drops when wide open. */
const JAW_OPEN = 0.65;

/**
 * A dog as two skinned draw calls: the cel-shaded body and the contour around its silhouette, both
 * on one skeleton. The origin is on the ground between the paws and forward is local -Z.
 */
export class DogCharacter {
  /** The pure simulation transform; size and pose live below it. */
  readonly object = new Group();
  /** Between the teeth, near the tip of the snout: what the dog carries hangs here. */
  readonly mouth = new Object3D();
  readonly #bones: Readonly<Record<DogBoneName, Bone>>;
  readonly #skeleton: Skeleton;
  readonly #look: DogLook;
  readonly #meshes: { readonly body: SkinnedMesh; readonly contour: SkinnedMesh };
  readonly #tones: DataTexture;
  /** Its lids, once it has slept. */
  #lids: Mesh | null = null;

  /** `tones` is the shared shading ramp; it stays the caller's to dispose. */
  constructor(id: string, look: DogLook, tones: DataTexture) {
    this.object.name = `dog-${id}`;
    this.#look = look;
    this.#tones = tones;
    this.#bones = createBones(createDogRig(look));
    // The bind pose is taken while the skeleton is still unscaled and at the origin.
    this.#bones.root.updateMatrixWorld(true);
    this.#skeleton = new Skeleton(DOG_BONES.map((name) => this.#bones[name]));

    const geometry = createDogGeometry(look);
    const body = new SkinnedMesh(geometry, createFurMaterial(tones, look));
    body.name = `dog-${id}-body`;
    body.castShadow = true;
    body.renderOrder = BODY_ORDER;

    const contour = new SkinnedMesh(
      createContour(geometry, CONTOUR_WIDTH),
      new MeshBasicMaterial({
        color: look.colors.contour,
        side: BackSide,
        // Not writing depth lets the body cover every line that would run across a joint.
        depthWrite: false,
      }),
    );
    contour.name = `dog-${id}-contour`;
    contour.renderOrder = CONTOUR_ORDER;

    const unmoved = new Matrix4();
    for (const mesh of [contour, body]) {
      mesh.bind(this.#skeleton, unmoved);
      // The bounds of the bind pose say nothing once the dog sits, bows or gallops.
      mesh.frustumCulled = false;
    }

    this.#meshes = { body, contour };
    const model = new Group();
    model.scale.setScalar(look.scale);
    model.add(this.#bones.root, contour, body);
    this.object.add(model);

    // Applied after binding, so it enlarges the head and everything attached to it.
    this.#bones.head.scale.setScalar(look.headScale);
    this.#bones.head.rotation.order = 'YXZ';
    this.mouth.position.set(0, MOUTH.y, MOUTH.stop + (MOUTH.tip - MOUTH.stop) * look.snout);
    this.#bones.head.add(this.mouth);
  }

  /** From afar the outline is thinner than a pixel, and a shadow falls where none are drawn. */
  setDetail(outline: boolean, shadow: boolean): void {
    this.#meshes.contour.visible = outline;
    this.#meshes.body.castShadow = shadow;
  }

  applyPose(pose: DogPose): void {
    const bones = this.#bones;
    bones.body.position.y = BODY_HEIGHT + pose.bodyLift;
    bones.body.position.z = pose.bodyBack;
    // A rump that swings does so round the shoulders, which stay above their paws.
    bones.body.position.x = -DOG_LEGS.shoulderZ * Math.sin(pose.bodyYaw);
    bones.body.rotation.set(pose.bodyPitch, pose.bodyYaw, pose.bodyRoll);
    bones.head.rotation.set(pose.headPitch, pose.headYaw, pose.headTilt);
    bones.jaw.rotation.x = -pose.jaw * JAW_OPEN;
    this.#poseEar(bones.earL, -1, pose.earLeft);
    this.#poseEar(bones.earR, 1, pose.earRight);
    this.#poseTail(pose.tailLift, pose.tailWag);

    bones.legFL.rotation.x = pose.frontLeftLeg;
    bones.legFR.rotation.x = pose.frontRightLeg;
    bones.legHL.rotation.x = pose.hindLeftLeg;
    bones.legHR.rotation.x = pose.hindRightLeg;
    // Of a dog on its left side the right legs come down over the others.
    bones.legFR.rotation.z = bones.legHR.rotation.z = -pose.droop;
    // Lower legs only fold backwards.
    bones.legFL2.rotation.x = -pose.frontLeftKnee;
    bones.legFR2.rotation.x = -pose.frontRightKnee;
    bones.legHL2.rotation.x = -pose.hindLeftKnee;
    bones.legHR2.rotation.x = -pose.hindRightKnee;
  }

  shutEyes(shut: boolean): void {
    if (!this.#lids && shut) {
      const fur = new MeshToonMaterial({ vertexColors: true, gradientMap: this.#tones });
      this.#lids = new Mesh(lids(this.#look), fur);
      this.#lids.renderOrder = BODY_ORDER;
      this.#bones.head.add(this.#lids);
    }
    if (this.#lids) this.#lids.visible = shut;
  }

  /** Releases what `disposeObject3D` cannot reach: the skeleton's bone texture. */
  dispose(): void {
    this.#skeleton.dispose();
  }

  /** `side` is -1 for the left ear and 1 for the right; `amount` runs from laid back to pricked. */
  #poseEar(ear: Bone, side: number, amount: number): void {
    const back = Math.max(-amount, 0);
    const up = Math.max(amount, 0);
    if (this.#look.ears === 'floppy') {
      // Hanging ears lift away from the head when pricked and trail behind it when laid back.
      ear.rotation.set(-back * 0.6, 0, side * up * 0.7);
    } else {
      // Upright ears tip forward when pricked, and fold back and outwards when laid back.
      ear.rotation.set(back * 0.9 - up * 0.2, 0, -side * back * 0.3);
    }
  }

  #poseTail(lift: number, wag: number): void {
    const { tail1, tail2 } = this.#bones;
    const raised = Math.max(lift, 0);
    const lowered = Math.max(-lift, 0);
    if (this.#look.tail === 'curled') {
      // Lowering swings the tail down behind the rump and opens the curl.
      tail1.rotation.set(lowered * 1.3 - raised * 0.35, 0, wag);
      tail2.rotation.set(lowered * 0.9 - raised * 0.2, 0, wag * 0.6);
    } else {
      tail1.rotation.set(lowered * 1.4 - raised * 0.5, 0, wag);
      tail2.rotation.set(lowered * 0.4 - raised * 0.2, 0, wag * 0.6);
    }
  }
}

/** Bones laid out as the rig says, each hanging from its parent. */
function createBones(rig: DogRig): Readonly<Record<DogBoneName, Bone>> {
  const bones = Object.fromEntries(
    DOG_BONES.map((name) => {
      const bone = new Bone();
      bone.name = name;
      return [name, bone];
    }),
  ) as Record<DogBoneName, Bone>;
  for (const name of DOG_BONES) {
    const { parent, x, y, z } = rig[name];
    bones[name].position.set(x, y, z);
    if (parent) bones[parent].add(bones[name]);
  }
  return bones;
}
