import {
  BackSide,
  BufferAttribute,
  CapsuleGeometry,
  CircleGeometry,
  Color,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  type BufferGeometry,
  type Object3D,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { DEFAULT_OUTFIT, OUTFITS, type OutfitId } from '../../../data/outfits';
import { PLAYER_COLORS as COLOR } from '../../../data/playerColors';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { BODY_ORDER, CONTOUR_ORDER, createContour, createToneRamp } from '../celShading';
import type { PlayerPose } from './PlayerAnimator';

const HIP_HEIGHT = 0.4;
const HIP_X = 0.105;
const THIGH_LENGTH = 0.17;
/** Shoulder height above the hips. */
const SHOULDER_HEIGHT = 0.33;
const SHOULDER_X = 0.215;
const UPPER_ARM_LENGTH = 0.15;
/** Center of the hand, measured down from the elbow. */
export const HAND_DROP = 0.19;
/** The torso is a little flatter than it is wide. */
const TORSO_DEPTH = 0.84;

/** Half-axes of the head and the height of its center above the hips. */
const HEAD = { x: 0.33, y: 0.3, z: 0.31, lift: 0.7 } as const;
/** How much wider the head is at the cheeks than a plain ellipsoid. */
const CHEEK_BULGE = 0.07;
export const HAT_RADIUS = 0.43;
const HAT_HEIGHT = 0.26;
/** Worn pushed back, so the fringe and the face show. */
const HAT_TILT = 0.14;
const HAT_LIFT = 0.115;

/** Width of the dark line around the silhouette. */
const CONTOUR_WIDTH = 0.012;

/**
 * Neighborhood kid in chibi proportions: a big head with a bowl cut under a leaf hat, a football
 * shirt with the number 10, shorts and honeycomb sandals. Nine rigid pieces meet at shoulders,
 * elbows, hips and knees. Cel-shaded, with a contour around the silhouette only. The origin is
 * between the feet and forward is local -Z.
 */
export class PlayerCharacter {
  readonly object = new Group();
  /** Everything that bobs and squashes, so that `object` stays the pure simulation transform. */
  readonly #body = new Group();
  readonly #tones = createToneRamp();
  readonly #material = new MeshToonMaterial({ vertexColors: true, gradientMap: this.#tones });
  readonly #contour = new MeshBasicMaterial({
    color: COLOR.contour,
    side: BackSide,
    // Not writing depth lets every body piece cover the contours of its neighbours, so no line
    // runs across a joint.
    depthWrite: false,
  });
  readonly #torso: Mesh;
  readonly #leftArm: Mesh;
  readonly #rightArm: Mesh;
  readonly #leftForearm: Mesh;
  readonly #rightForearm: Mesh;
  readonly #leftLeg: Mesh;
  readonly #rightLeg: Mesh;
  readonly #leftShin: Mesh;
  readonly #rightShin: Mesh;
  /** The pieces with the colours they were built in, which outfits start from. */
  readonly #pieces: { readonly colors: BufferAttribute; readonly original: Float32Array }[] = [];
  #outfit: OutfitId = DEFAULT_OUTFIT;

  constructor() {
    this.object.name = 'player';
    this.object.add(this.#body);

    this.#torso = this.#joint('torso', this.#body, 0, HIP_HEIGHT, createTorsoParts());
    this.#leftArm = this.#joint('left-arm', this.#torso, -SHOULDER_X, SHOULDER_HEIGHT, arm());
    this.#rightArm = this.#joint('right-arm', this.#torso, SHOULDER_X, SHOULDER_HEIGHT, arm());
    this.#leftForearm = this.#joint('left-forearm', this.#leftArm, 0, -UPPER_ARM_LENGTH, forearm());
    this.#rightForearm = this.#joint(
      'right-forearm',
      this.#rightArm,
      0,
      -UPPER_ARM_LENGTH,
      forearm(),
    );
    this.#leftLeg = this.#joint('left-leg', this.#body, -HIP_X, HIP_HEIGHT, thigh(-1));
    this.#rightLeg = this.#joint('right-leg', this.#body, HIP_X, HIP_HEIGHT, thigh(1));
    this.#leftShin = this.#joint('left-shin', this.#leftLeg, 0, -THIGH_LENGTH, shin());
    this.#rightShin = this.#joint('right-shin', this.#rightLeg, 0, -THIGH_LENGTH, shin());
  }

  applyPose(pose: PlayerPose): void {
    this.#body.position.y = pose.bob;
    this.#body.scale.set(1 + pose.squash * 0.5, 1 - pose.squash, 1 + pose.squash * 0.5);
    this.#torso.rotation.set(-pose.lean, pose.twist, 0);
    this.#leftLeg.rotation.x = pose.leftLeg;
    this.#rightLeg.rotation.x = pose.rightLeg;
    // Knees only bend backwards, elbows only forwards.
    this.#leftShin.rotation.x = -pose.leftKnee;
    this.#rightShin.rotation.x = -pose.rightKnee;
    this.#leftArm.rotation.set(pose.leftArm, 0, -pose.leftArmSpread);
    this.#rightArm.rotation.set(pose.rightArm, 0, pose.rightArmSpread);
    this.#leftForearm.rotation.x = pose.leftElbow;
    this.#rightForearm.rotation.x = pose.rightElbow;
  }

  /** Changes clothes: recolours shirt, shorts, sandals and hat. Does nothing if already worn. */
  wear(outfit: OutfitId): void {
    if (outfit === this.#outfit) return;
    this.#outfit = outfit;
    const definition = OUTFITS.find(({ id }) => id === outfit);
    if (!definition) return;
    const dyes = Object.entries(definition.colors).map(([part, color]) => ({
      from: new Color(COLOR[part as keyof typeof definition.colors]),
      to: new Color(color),
    }));
    for (const { colors, original } of this.#pieces) {
      for (let i = 0; i < colors.count; i += 1) {
        const [r = 0, g = 0, b = 0] = original.subarray(i * 3, i * 3 + 3);
        const dye = dyes.find(({ from }) => isSame(from, r, g, b));
        if (dye) colors.setXYZ(i, dye.to.r, dye.to.g, dye.to.b);
      }
      colors.needsUpdate = true;
    }
  }

  /** Releases what `disposeObject3D` cannot reach: the shading ramp. */
  dispose(): void {
    this.#tones.dispose();
  }

  /** Adds one rigid piece, with its contour, whose origin is the joint it rotates around. */
  #joint(name: string, parent: Object3D, x: number, y: number, parts: ColoredPart[]): Mesh {
    const geometry = mergeColoredParts(parts);
    const piece = new Mesh(geometry, this.#material);
    piece.name = `player-${name}`;
    const colors = geometry.getAttribute('color');
    if (colors instanceof BufferAttribute)
      this.#pieces.push({ colors, original: Float32Array.from(colors.array) });
    piece.position.set(x, y, 0);
    piece.castShadow = true;
    piece.renderOrder = BODY_ORDER;

    const contour = new Mesh(createContour(geometry, CONTOUR_WIDTH), this.#contour);
    contour.renderOrder = CONTOUR_ORDER;
    piece.add(contour);
    parent.add(piece);
    return piece;
  }
}

/** Whether a vertex has this colour; it went through single precision. */
function isSame(color: Color, r: number, g: number, b: number): boolean {
  return Math.abs(color.r - r) + Math.abs(color.g - g) + Math.abs(color.b - b) < 1e-5;
}

/** Surface of revolution around Y from `[radius, height]` pairs, listed bottom to top. */
function turned(profile: readonly (readonly [number, number])[], segments = 20): LatheGeometry {
  return new LatheGeometry(
    profile.map(([radius, height]) => new Vector2(radius, height)),
    segments,
  );
}

/** Sphere for joints, hands and feet. */
function ball(radius: number): SphereGeometry {
  return new SphereGeometry(radius, 14, 10);
}

/** Sphere for details that are only a few pixels large on screen. */
function bead(radius: number): SphereGeometry {
  return new SphereGeometry(radius, 10, 8);
}

/** Hips to hat, with the origin at hip height. */
function createTorsoParts(): ColoredPart[] {
  const flat = (geometry: BufferGeometry): BufferGeometry => geometry.scale(1, 1, TORSO_DEPTH);
  return [
    {
      geometry: flat(
        turned([
          [0, -0.07],
          [0.1, -0.07],
          [0.19, -0.03],
          [0.215, 0.04],
          [0.215, 0.1],
        ]),
      ),
      color: COLOR.shorts,
    },
    {
      // Football shirt, worn loose over the shorts.
      geometry: flat(
        turned([
          [0.19, 0.075],
          [0.225, 0.08],
          [0.228, 0.13],
          [0.215, 0.24],
          [0.185, 0.33],
          [0.13, 0.395],
          [0.085, 0.42],
          [0, 0.425],
        ]),
      ),
      color: COLOR.shirt,
    },
    {
      geometry: flat(
        turned([
          [0.228, 0.088],
          [0.235, 0.1],
          [0.229, 0.112],
        ]),
      ),
      color: COLOR.trim,
    },
    {
      geometry: turned([
        [0.085, 0.4],
        [0.122, 0.418],
        [0.095, 0.446],
      ]),
      color: COLOR.trim,
    },
    ...createShirtNumber(),
    ...createHeadParts(),
    ...createHairParts(),
    ...createHatParts(),
  ];
}

/** A big "10" on the back, which is what the camera sees most of the time. */
function createShirtNumber(): ColoredPart[] {
  const back = 0.187;
  return [
    {
      geometry: new RoundedBoxGeometry(0.034, 0.14, 0.014, 1, 0.006),
      color: COLOR.trim,
      x: -0.05,
      y: 0.245,
      z: back - 0.004,
    },
    {
      geometry: new TorusGeometry(0.037, 0.0135, 6, 18).scale(1, 1.5, 0.5),
      color: COLOR.trim,
      x: 0.045,
      y: 0.245,
      z: back - 0.004,
    },
  ];
}

/** Extra width of the head at height `y` below its center, as a factor. */
function cheek(y: number): number {
  const down = Math.min(Math.max(-y / HEAD.y, 0), 1);
  return 1 + CHEEK_BULGE * Math.sin(Math.PI * down);
}

/** Depth of the skin at a point of the face, relative to the head's center. */
function faceZ(x: number, y: number): number {
  const across = x / (HEAD.x * cheek(y));
  return -HEAD.z * Math.sqrt(Math.max(1 - across ** 2 - (y / HEAD.y) ** 2, 0));
}

function createHeadParts(): ColoredPart[] {
  const skull = new SphereGeometry(1, 28, 20).scale(HEAD.x, HEAD.y, HEAD.z);
  const positions = skull.getAttribute('position');
  for (let i = 0; i < positions.count; i += 1) {
    positions.setX(i, positions.getX(i) * cheek(positions.getY(i)));
  }
  tuckUnderHat(skull, 0.022);
  skull.computeVertexNormals();

  /** Places a feature on the skin, turned to face outwards, `proud` meters above the surface. */
  const onFace = (
    geometry: BufferGeometry,
    color: string,
    x: number,
    y: number,
    proud = 0,
  ): ColoredPart => ({
    geometry: geometry.rotateY(-Math.atan2(x, HEAD.x) * 0.9),
    color,
    x,
    y: HEAD.lift + y,
    z: faceZ(x, y) - proud,
  });

  const parts: ColoredPart[] = [
    { geometry: skull, color: COLOR.skin, y: HEAD.lift },
    onFace(bead(0.017), COLOR.skinShade, 0, -0.062, 0.004),
    // A wide open grin with a gap in the teeth.
    onFace(
      new CircleGeometry(0.062, 18, 0, Math.PI).rotateZ(Math.PI).rotateY(Math.PI).rotateX(-0.42),
      COLOR.mouth,
      0,
      -0.105,
      0.005,
    ),
    onFace(bead(1).scale(0.024, 0.012, 0.008).rotateX(-0.42), COLOR.tongue, 0.004, -0.15, 0.002),
    onFace(new RoundedBoxGeometry(0.034, 0.02, 0.008, 1, 0.003), COLOR.trim, -0.021, -0.115, 0.007),
    onFace(new RoundedBoxGeometry(0.024, 0.02, 0.008, 1, 0.003), COLOR.trim, 0.027, -0.115, 0.007),
  ];
  for (const side of [-1, 1]) {
    const eyeX = side * 0.115;
    parts.push(
      {
        geometry: bead(1).scale(0.05, 0.07, 0.05),
        color: COLOR.skin,
        x: side * 0.33,
        y: HEAD.lift - 0.02,
        z: 0.02,
      },
      onFace(bead(1).scale(0.047, 0.066, 0.018), COLOR.eye, eyeX, -0.02, -0.004),
      // Catchlights on the same side of both eyes, as from one sun.
      onFace(bead(0.016), COLOR.trim, eyeX - 0.014, 0.004, 0.012),
      onFace(bead(0.007), COLOR.trim, eyeX + 0.015, -0.042, 0.011),
      onFace(
        new CapsuleGeometry(0.009, 0.055, 2, 6).rotateZ(Math.PI / 2 + side * 0.12),
        COLOR.hair,
        eyeX,
        0.078,
        0.002,
      ),
      onFace(bead(1).scale(0.044, 0.028, 0.008), COLOR.blush, side * 0.2, -0.09, 0.001),
    );
  }
  return parts;
}

/**
 * Bowl cut: a shell just outside the skull that hangs to the nape at the back and sides and is cut
 * straight across the forehead.
 */
function createHairParts(): ColoredPart[] {
  const fringe = 0.3;
  const nape = -0.5;
  const hair = new SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.68);
  const positions = hair.getAttribute('position');
  for (let i = 0; i < positions.count; i += 1) {
    const [x, y, z] = [positions.getX(i), positions.getY(i), positions.getZ(i)];
    // 0 straight ahead, 1 at ninety degrees to the side or further back.
    const turn = Math.min(Math.abs(Math.atan2(x, -z)) / (Math.PI / 2), 1);
    const ease = turn * turn * (3 - 2 * turn);
    const edge = fringe + (nape - fringe) * Math.max((ease - 0.45) / 0.55, 0);
    if (y >= edge) continue;
    // Gather everything below the hairline onto it, keeping the direction around the head.
    const ring = Math.sqrt(1 - edge * edge) / Math.max(Math.hypot(x, z), 1e-6);
    positions.setXYZ(i, x * ring, edge, z * ring);
  }
  hair.scale(HEAD.x + 0.017, HEAD.y + 0.017, HEAD.z + 0.017);
  tuckUnderHat(hair, 0.012);
  hair.computeVertexNormals();
  return [{ geometry: hair, color: COLOR.hair, y: HEAD.lift }];
}

/**
 * Pulls whatever would poke through the hat's cone back inside it, `margin` meters from the straw.
 * Coordinates are relative to the head's center.
 */
function tuckUnderHat(geometry: BufferGeometry, margin: number): void {
  const positions = geometry.getAttribute('position');
  const cos = Math.cos(HAT_TILT);
  const sin = Math.sin(HAT_TILT);
  for (let i = 0; i < positions.count; i += 1) {
    // Into the hat's own frame: undo its lift, then its tilt.
    const x = positions.getX(i);
    const lifted = positions.getY(i) - HAT_LIFT;
    const height = lifted * cos + positions.getZ(i) * sin;
    const z = -lifted * sin + positions.getZ(i) * cos;
    if (height <= 0) continue;
    const room = Math.max(HAT_RADIUS * (1 - height / HAT_HEIGHT) - margin, 0);
    const reach = Math.hypot(x, z);
    if (reach <= room) continue;
    const pull = room / reach;
    positions.setXYZ(
      i,
      x * pull,
      height * cos - z * pull * sin + HAT_LIFT,
      height * sin + z * pull * cos,
    );
  }
}

/** Conical leaf hat (nón lá) with stitched rings, worn pushed back. */
function createHatParts(): ColoredPart[] {
  const lean = (geometry: BufferGeometry): BufferGeometry => geometry.rotateX(HAT_TILT);
  const ring = (lift: number): ColoredPart => ({
    geometry: lean(
      new TorusGeometry(HAT_RADIUS * (1 - lift / HAT_HEIGHT) + 0.003, 0.006, 6, 24)
        .rotateX(Math.PI / 2)
        .translate(0, lift, 0),
    ),
    color: COLOR.strawShade,
    y: HEAD.lift + HAT_LIFT,
  });
  return [
    {
      geometry: lean(
        turned(
          [
            [HAT_RADIUS + 0.006, -0.014],
            [HAT_RADIUS, 0],
            [0.22, 0.127],
            [0.03, HAT_HEIGHT - 0.01],
            [0, HAT_HEIGHT],
          ],
          28,
        ),
      ),
      color: COLOR.straw,
      y: HEAD.lift + HAT_LIFT,
    },
    {
      // Underside of the brim.
      geometry: lean(
        turned(
          [
            [0, 0.05],
            [0.3, -0.004],
            [HAT_RADIUS + 0.004, -0.014],
          ],
          28,
        ),
      ),
      color: COLOR.strawShade,
      y: HEAD.lift + HAT_LIFT,
    },
    ring(0.065),
    ring(0.14),
  ];
}

/** Shoulder to elbow: a short sleeve with a cuff over a sturdy arm. */
function arm(): ColoredPart[] {
  return [
    {
      geometry: turned(
        [
          [0.076, -0.1],
          [0.092, -0.085],
          [0.094, -0.02],
          [0.07, 0.036],
          [0, 0.05],
        ],
        14,
      ),
      color: COLOR.shirt,
    },
    {
      geometry: turned(
        [
          [0.09, -0.103],
          [0.097, -0.092],
          [0.09, -0.08],
        ],
        14,
      ),
      color: COLOR.trim,
    },
    {
      geometry: turned(
        [
          [0.06, -UPPER_ARM_LENGTH],
          [0.063, -0.09],
          [0.063, -0.04],
        ],
        14,
      ),
      color: COLOR.skin,
    },
    { geometry: ball(0.06), color: COLOR.skin, y: -UPPER_ARM_LENGTH },
  ];
}

/** Elbow to a mitten hand with a thumb. */
function forearm(): ColoredPart[] {
  return [
    {
      geometry: turned(
        [
          [0.05, -0.13],
          [0.054, -0.1],
          [0.059, -0.04],
          [0.06, 0],
        ],
        14,
      ),
      color: COLOR.skin,
    },
    { geometry: ball(0.082).scale(0.9, 1.05, 0.8), color: COLOR.skin, y: -HAND_DROP },
    { geometry: bead(0.03).scale(1, 1.25, 1), color: COLOR.skin, y: -0.168, z: -0.062 },
  ];
}

/** Hip to knee: a wide leg of the shorts with a stripe down the outside. */
function thigh(side: number): ColoredPart[] {
  return [
    {
      geometry: turned(
        [
          [0.1, -0.15],
          [0.118, -0.135],
          [0.115, -0.03],
          [0.09, 0.03],
          [0, 0.04],
        ],
        14,
      ),
      color: COLOR.shorts,
    },
    {
      geometry: new RoundedBoxGeometry(0.014, 0.125, 0.05, 1, 0.006),
      color: COLOR.trim,
      x: side * 0.113,
      y: -0.08,
    },
    {
      geometry: turned(
        [
          [0.072, -THIGH_LENGTH],
          [0.078, -0.12],
          [0.08, -0.08],
        ],
        14,
      ),
      color: COLOR.skin,
    },
    { geometry: ball(0.072), color: COLOR.skin, y: -THIGH_LENGTH },
  ];
}

/** Knee to a round foot in a honeycomb sandal (dép tổ ong). */
function shin(): ColoredPart[] {
  return [
    {
      geometry: turned(
        [
          [0.055, -0.165],
          [0.058, -0.14],
          [0.07, -0.06],
          [0.072, 0],
        ],
        14,
      ),
      color: COLOR.skin,
    },
    { geometry: ball(1).scale(0.07, 0.046, 0.118), color: COLOR.skin, y: -0.186, z: -0.045 },
    {
      geometry: new RoundedBoxGeometry(0.16, 0.036, 0.275, 2, 0.017),
      color: COLOR.sandal,
      y: -0.212,
      z: -0.045,
    },
    {
      // The broad band over the forefoot.
      geometry: new TorusGeometry(0.073, 0.03, 8, 14, Math.PI).scale(1, 0.66, 1.55),
      color: COLOR.sandal,
      y: -0.2,
      z: -0.09,
    },
  ];
}
