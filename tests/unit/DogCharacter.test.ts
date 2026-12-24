import { Box3, Mesh, SkinnedMesh, Vector3, type Bone, type BufferGeometry } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { DOG_LOOKS, type DogLook } from '../../src/data/dogLooks';
import { DOG_PROFILES, type DogProfile } from '../../src/data/dogs';
import { createToneRamp } from '../../src/game/entities/celShading';
import { DogAnimator, type DogPose } from '../../src/game/entities/Dog/DogAnimator';
import { DogCharacter } from '../../src/game/entities/Dog/DogCharacter';
import { BODY_HEIGHT, DOG_BONES } from '../../src/game/entities/Dog/dogRig';
import type { DogState } from '../../src/game/entities/Dog/DogState';
import { disposeObject3D } from '../../src/utils/disposeObject3D';

const DT = 1 / 60;
const LOOKS = Object.entries(DOG_LOOKS) as [string, DogLook][];

function setup(look: DogLook) {
  const tones = createToneRamp();
  const character = new DogCharacter('test', look, tones);
  const meshes: SkinnedMesh[] = [];
  character.object.traverse((object) => {
    if (object instanceof SkinnedMesh) meshes.push(object as SkinnedMesh);
  });
  const [contour, body] = meshes;
  if (!contour || !body) throw new Error('Expected a contour and a body');
  const bone = (name: string): Bone => {
    const found = body.skeleton.getBoneByName(name);
    if (!found) throw new Error(`No bone ${name}`);
    return found;
  };
  /** Extents of the posed body in meters at scale 1, i.e. before the look's size is applied. */
  const posedBox = (): Box3 => {
    character.object.updateMatrixWorld(true);
    body.computeBoundingBox();
    if (!body.boundingBox) throw new Error('No bounding box');
    return body.boundingBox.clone();
  };
  return { character, tones, meshes, contour, body, bone, posedBox };
}

function profileFor(look: DogLook): DogProfile {
  const profile = Object.values(DOG_PROFILES).find(
    (candidate) => DOG_LOOKS[candidate.look] === look,
  );
  if (!profile) throw new Error('No dog wears this look');
  return profile;
}

/** The pose a dog settles into in a state. */
function settledPose(profile: DogProfile, state: DogState, speed = 0): DogPose {
  const animator = new DogAnimator(profile);
  for (let i = 0; i < 180; i += 1)
    animator.step(DT, { state, speed, turnSpeed: 0, attention: null });
  return animator.pose;
}

function attribute(geometry: BufferGeometry, name: string) {
  return geometry.getAttribute(name);
}

describe.each(LOOKS)('DogCharacter (%s)', (_name, look) => {
  it('is one skinned body and its contour on a shared skeleton', () => {
    const { character, meshes, contour, body } = setup(look);
    expect(character.object.name).toBe('dog-test');
    expect(meshes).toHaveLength(2);
    expect(body.name).toBe('dog-test-body');
    expect(contour.name).toBe('dog-test-contour');
    expect(contour.skeleton).toBe(body.skeleton);
    expect(body.skeleton.bones.map((bone) => bone.name)).toEqual([...DOG_BONES]);
    expect([body.castShadow, contour.castShadow]).toEqual([true, false]);
    expect([body.frustumCulled, contour.frustumCulled]).toEqual([false, false]);
    // Contours draw before bodies, so no line shows across a joint.
    expect(contour.renderOrder).toBeLessThan(body.renderOrder);
    expect(attribute(contour.geometry, 'position').count).toBe(
      attribute(body.geometry, 'position').count,
    );
    expect(contour.geometry.hasAttribute('color')).toBe(false);
    // The simulation transform itself stays unscaled.
    expect(character.object.scale.toArray()).toEqual([1, 1, 1]);
  });

  it('binds every vertex to one bone, or to the two at a joint, and gives it a colour', () => {
    const { body, contour } = setup(look);
    const count = attribute(body.geometry, 'position').count;
    expect(count).toBeGreaterThan(3000);
    // Three and a half thousand triangles for whoever the game is about.
    expect(count).toBeLessThan(11_500);
    expect(attribute(body.geometry, 'color').count).toBe(count);

    for (const { geometry } of [body, contour]) {
      const indices = attribute(geometry, 'skinIndex');
      const weights = attribute(geometry, 'skinWeight');
      expect([indices.count, weights.count]).toEqual([count, count]);
      const used = new Set<number>();
      let [torn, bent] = [0, 0];
      for (let i = 0; i < count; i += 1) {
        const [own, other] = [weights.getX(i), weights.getY(i)];
        if (own > 0) used.add(indices.getX(i));
        if (other > 0) used.add(indices.getY(i));
        if (own > 0 && other > 0) bent += 1;
        if (Math.abs(own + other - 1) > 1e-6 || weights.getZ(i) + weights.getW(i) > 0) torn += 1;
      }
      expect(torn).toBe(0);
      // The skin runs over the neck, the knees and the tail in one piece.
      expect(bent).toBeGreaterThan(300);
      // Every bone but the root carries a piece of the dog.
      expect([...used].sort((a, b) => a - b)).toEqual(DOG_BONES.map((_, i) => i).slice(1));
    }
  });

  it('stands on the ground at the size of its look', () => {
    const { character, posedBox } = setup(look);
    const box = posedBox();
    const size = box.getSize(new Vector3());
    expect(Math.abs(box.min.y)).toBeLessThan(0.02);
    expect(size.y).toBeGreaterThan(0.7);
    expect(size.y).toBeLessThan(1);
    expect(size.z).toBeGreaterThan(0.75);
    expect(size.z).toBeLessThan(1);
    expect(size.x).toBeGreaterThan(0.26);
    expect(size.x).toBeLessThan(0.5);
    // The nose is in front (-Z) and the dog is as wide to the left as to the right.
    expect(box.min.z).toBeLessThan(-0.45);
    expect(box.max.z).toBeGreaterThan(0.25);
    expect(box.min.x).toBeCloseTo(-box.max.x, 2);

    const world = new Box3().setFromObject(character.object).getSize(new Vector3());
    expect(world.y).toBeCloseTo(size.y * look.scale, 1);
    expect(world.z).toBeCloseTo(size.z * look.scale, 1);
  });

  it('moves its bones with the pose', () => {
    const { character, bone, posedBox } = setup(look);
    const standing = posedBox();
    const pose: DogPose = {
      ...new DogAnimator(profileFor(look)).pose,
      bodyLift: -0.05,
      bodyPitch: 0.2,
      bodyRoll: 0.1,
      headYaw: 0.7,
      headPitch: 0.3,
      headTilt: -0.2,
      jaw: 1,
      earLeft: -1,
      earRight: 1,
      tailLift: -1,
      tailWag: 0.4,
      frontLeftLeg: 0.5,
      frontRightLeg: -0.5,
      hindLeftLeg: -0.4,
      hindRightLeg: 0.4,
      frontLeftKnee: 0.9,
      frontRightKnee: 0,
      hindLeftKnee: 0,
      hindRightKnee: 1.2,
    };
    character.applyPose(pose);

    expect(bone('body').position.y).toBeCloseTo(BODY_HEIGHT - 0.05);
    expect(bone('body').rotation.x).toBeCloseTo(0.2);
    expect(bone('body').rotation.z).toBeCloseTo(0.1);
    expect(bone('head').rotation.y).toBeCloseTo(0.7);
    expect(bone('head').rotation.x).toBeCloseTo(0.3);
    expect(bone('head').rotation.z).toBeCloseTo(-0.2);
    expect(bone('head').scale.x).toBe(look.headScale);
    // The jaw drops, and knees fold backwards only.
    expect(bone('jaw').rotation.x).toBeLessThan(-0.5);
    expect(bone('legFL').rotation.x).toBeCloseTo(0.5);
    expect(bone('legFR').rotation.x).toBeCloseTo(-0.5);
    expect(bone('legFL2').rotation.x).toBeCloseTo(-0.9);
    expect(bone('legHR2').rotation.x).toBeCloseTo(-1.2);
    expect(bone('earL').rotation.equals(bone('earR').rotation)).toBe(false);
    expect(bone('tail1').rotation.x).toBeGreaterThan(1);
    expect(bone('tail1').rotation.z).toBeCloseTo(0.4);

    // The mesh follows its bones: the open jaw and the lowered tail change the silhouette.
    const posed = posedBox();
    expect(posed.equals(standing)).toBe(false);
  });

  it('opens the mouth downwards and shows the tongue', () => {
    const { character, body, bone } = setup(look);
    const tongueTip = (): Vector3 => {
      character.object.updateMatrixWorld(true);
      return bone('jaw').localToWorld(new Vector3(0, 0.02, -0.16));
    };
    const rest = new DogAnimator(profileFor(look)).pose;
    character.applyPose({ ...rest, bodyPitch: 0, bodyLift: 0, jaw: 0 });
    const shut = tongueTip();
    character.applyPose({ ...rest, bodyPitch: 0, bodyLift: 0, jaw: 1 });
    const open = tongueTip();
    expect(open.y).toBeLessThan(shut.y - 0.05 * look.scale);
    expect(body.skeleton.getBoneByName('jaw')?.parent?.name).toBe('head');
  });

  it.each([
    ['standing', 'NOTICE_PLAYER', 0],
    ['seated', 'COOLDOWN', 0],
    ['in a play bow', 'FLEE_PLAYER', 0],
    ['barking', 'BARK_REACT', 0],
  ] as const)('keeps its paws on the ground %s', (_posture, state, speed) => {
    const { character, posedBox } = setup(look);
    character.applyPose(settledPose(profileFor(look), state, speed));
    // Neither floating nor sunk into the ground.
    const lowest = posedBox().min.y;
    expect(lowest).toBeGreaterThan(-0.02);
    expect(lowest).toBeLessThan(0.02);
  });

  it('sits lower than it stands, with its head still up', () => {
    const { character, posedBox, bone } = setup(look);
    const profile = profileFor(look);
    character.applyPose(settledPose(profile, 'NOTICE_PLAYER'));
    const standing = posedBox();
    character.object.updateMatrixWorld(true);
    const hipStanding = bone('legHL').getWorldPosition(new Vector3()).y;
    character.applyPose(settledPose(profile, 'COOLDOWN'));
    const seated = posedBox();
    const hipSeated = bone('legHL').getWorldPosition(new Vector3()).y;
    expect(hipSeated).toBeLessThan(hipStanding * 0.6);
    expect(seated.max.y).toBeGreaterThan(standing.max.y * 0.8);
  });

  it('leaves the borrowed tone ramp alone when its own resources are released', () => {
    const { character, tones, meshes, body } = setup(look);
    const disposeTones = vi.spyOn(tones, 'dispose');
    const disposals = meshes.flatMap((mesh) => [
      vi.spyOn(mesh.geometry, 'dispose'),
      ...[mesh.material].flat().map((material) => vi.spyOn(material, 'dispose')),
    ]);
    const disposeSkeleton = vi.spyOn(body.skeleton, 'dispose');

    // What a scene does: everything under its root, then what that cannot reach.
    expect(meshes.every((mesh) => mesh instanceof Mesh)).toBe(true);
    disposeObject3D(character.object);
    character.dispose();
    expect(disposals).toHaveLength(4);
    expect(disposals.every((spy) => spy.mock.calls.length === 1)).toBe(true);
    expect(disposeSkeleton).toHaveBeenCalledOnce();
    expect(disposeTones).not.toHaveBeenCalled();
  });
});

describe('looks', () => {
  it('differ in ears, tail, head and size', () => {
    const ginger = setup(DOG_LOOKS.ginger);
    const inky = setup(DOG_LOOKS.inky);
    const height = (character: DogCharacter): number =>
      new Box3().setFromObject(character.object).getSize(new Vector3()).y;
    expect(height(inky.character)).toBeLessThan(height(ginger.character) * 0.8);
    expect(inky.bone('head').scale.x).toBeGreaterThan(ginger.bone('head').scale.x);
    // Pricked ears stand on top of the skull; floppy ones hang from its sides.
    expect(ginger.bone('earR').position.y).toBeGreaterThan(inky.bone('earR').position.y);
    expect(ginger.bone('earR').position.x).toBeLessThan(inky.bone('earR').position.x);
    // A curled tail is long enough to roll forward over the back; a stub is not.
    expect(ginger.bone('tail2').position.length()).toBeGreaterThan(
      inky.bone('tail2').position.length() * 1.3,
    );
    const colorsOf = (dog: typeof ginger): number[] =>
      Array.from(dog.body.geometry.getAttribute('color').array.slice(0, 3));
    expect(colorsOf(ginger)).not.toEqual(colorsOf(inky));
  });
});
