import {
  CapsuleGeometry,
  CircleGeometry,
  ConeGeometry,
  LatheGeometry,
  SphereGeometry,
  TorusGeometry,
  Uint8BufferAttribute,
  Vector2,
  type BufferGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { FigureColors, FigureLook } from '../../../data/figureLooks';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import {
  HAND_DROP,
  HIP_HEIGHT,
  HIP_X,
  SHOULDER_HEIGHT,
  SHOULDER_X,
  THIGH_LENGTH,
  UPPER_ARM_LENGTH,
} from '../Player/playerRig';

/** Bones in skeleton order; a parent always comes before its children. */
export const FIGURE_BONES = [
  'body',
  'torso',
  'head',
  'left-arm',
  'left-forearm',
  'right-arm',
  'right-forearm',
  'left-leg',
  'left-shin',
  'right-leg',
  'right-shin',
] as const;

export type FigureBoneName = (typeof FIGURE_BONES)[number];

export interface FigureBone {
  readonly parent: FigureBoneName | null;
  /** Position against the parent in meters at scale 1. No bone is rotated in the bind pose. */
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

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

/** Where every bone is, the same for everybody: looks differ in size, not in build. */
export const FIGURE_RIG: Readonly<Record<FigureBoneName, FigureBone>> = {
  body: { parent: null, x: 0, y: 0, z: 0 },
  torso: { parent: 'body', x: 0, y: HIP_HEIGHT, z: 0 },
  head: { parent: 'torso', x: 0, y: HEAD.lift, z: 0 },
  'left-arm': { parent: 'torso', x: -SHOULDER_X, y: SHOULDER_HEIGHT, z: 0 },
  'left-forearm': { parent: 'left-arm', x: 0, y: -UPPER_ARM_LENGTH, z: 0 },
  'right-arm': { parent: 'torso', x: SHOULDER_X, y: SHOULDER_HEIGHT, z: 0 },
  'right-forearm': { parent: 'right-arm', x: 0, y: -UPPER_ARM_LENGTH, z: 0 },
  'left-leg': { parent: 'body', x: -HIP_X, y: HIP_HEIGHT, z: 0 },
  'left-shin': { parent: 'left-leg', x: 0, y: -THIGH_LENGTH, z: 0 },
  'right-leg': { parent: 'body', x: HIP_X, y: HIP_HEIGHT, z: 0 },
  'right-shin': { parent: 'right-leg', x: 0, y: -THIGH_LENGTH, z: 0 },
};

/**
 * One single-colour shape, rigidly bound to a bone. It is placed against the origin of `frame`,
 * which is the bone itself unless said otherwise: the head's shapes are drawn against the torso.
 */
interface FigurePart extends ColoredPart {
  readonly bone: FigureBoneName;
  readonly frame?: FigureBoneName;
  /** Marks the sandal of one foot, which can be taken off. */
  readonly sandal?: 'left' | 'right';
}

/** A run of vertices in the figure's geometry. */
export interface VertexRange {
  readonly start: number;
  readonly count: number;
}

export interface FigureGeometry {
  readonly geometry: BufferGeometry;
  /** The vertices of each sandal, and the spot they shrink to when it is off. */
  readonly sandals: Readonly<
    Record<'left' | 'right', { readonly range: VertexRange; readonly foot: readonly number[] }>
  >;
}

/** Where a bone is in the bind pose, in the figure's own frame. */
function bindPosition(name: FigureBoneName): [number, number, number] {
  let [x, y, z] = [0, 0, 0];
  for (let bone: FigureBoneName | null = name; bone; bone = FIGURE_RIG[bone].parent) {
    const at = FIGURE_RIG[bone];
    [x, y, z] = [x + at.x, y + at.y, z + at.z];
  }
  return [x, y, z];
}

/**
 * A whole person in the bind pose as one geometry with vertex colours. Every vertex follows
 * exactly one bone (`skinIndex.x`, weight 1), so the pieces stay rigid but cost a single draw
 * call. The origin is between the feet and forward is local -Z.
 */
export function createFigureGeometry(look: FigureLook): FigureGeometry {
  const parts: FigurePart[] = [
    ...torso(look),
    ...head(look),
    ...hair(look),
    ...(look.hat === 'leaf' ? hat(look.colors) : []),
    ...limb('left-arm', arm(look.colors)),
    ...limb('right-arm', arm(look.colors)),
    ...limb('left-forearm', forearm(look.colors)),
    ...limb('right-forearm', forearm(look.colors)),
    ...limb('left-leg', thigh(look, -1)),
    ...limb('right-leg', thigh(look, 1)),
    ...shin(look, 'left'),
    ...shin(look, 'right'),
  ];

  const skinIndices: number[] = [];
  const ranges = { left: { start: 0, count: 0 }, right: { start: 0, count: 0 } };
  let offset = 0;
  for (const part of parts) {
    const [x, y, z] = bindPosition(part.frame ?? part.bone);
    part.geometry.translate(x, y, z);
    // Counted as they will be merged: every shape without an index.
    const count = part.geometry.index?.count ?? part.geometry.getAttribute('position').count;
    const bone = FIGURE_BONES.indexOf(part.bone);
    for (let i = 0; i < count; i += 1) skinIndices.push(bone, 0, 0, 0);
    if (part.sandal) {
      const range = ranges[part.sandal];
      if (range.count === 0) range.start = offset;
      range.count = offset + count - range.start;
    }
    offset += count;
  }
  const geometry = mergeColoredParts(parts);
  // Nobody wears a texture.
  geometry.deleteAttribute('uv');
  // A byte is plenty for eleven bones, and for weights that are all or nothing.
  const weights = new Uint8Array(offset * 4);
  for (let i = 0; i < offset; i += 1) weights[i * 4] = 255;
  geometry.setAttribute('skinIndex', new Uint8BufferAttribute(skinIndices, 4));
  geometry.setAttribute('skinWeight', new Uint8BufferAttribute(weights, 4, true));

  const foot = (side: 'left' | 'right'): number[] => {
    const [x, y, z] = bindPosition(`${side}-shin`);
    return [x, y - 0.2, z - 0.045];
  };
  return {
    geometry,
    sandals: {
      left: { range: ranges.left, foot: foot('left') },
      right: { range: ranges.right, foot: foot('right') },
    },
  };
}

/** Binds a limb's shapes to its bone. */
function limb(bone: FigureBoneName, parts: readonly ColoredPart[]): FigurePart[] {
  return parts.map((part) => ({ ...part, bone }));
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

/** Hips to collar, with the origin at hip height. */
function torso({ colors, number, apron }: FigureLook): FigurePart[] {
  const flat = (geometry: BufferGeometry): BufferGeometry => geometry.scale(1, 1, TORSO_DEPTH);
  const parts: ColoredPart[] = [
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
      color: colors.shorts,
    },
    {
      // A shirt worn loose over the shorts.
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
      color: colors.shirt,
    },
    {
      geometry: flat(
        turned([
          [0.228, 0.088],
          [0.235, 0.1],
          [0.229, 0.112],
        ]),
      ),
      color: colors.trim,
    },
    {
      geometry: turned([
        [0.085, 0.4],
        [0.122, 0.418],
        [0.095, 0.446],
      ]),
      color: colors.trim,
    },
    ...(number ? shirtNumber(colors) : []),
    ...(apron === null ? [] : apronOver(apron)),
  ];
  return limb('torso', parts);
}

/** A big "10" on the back, which is what the camera sees most of the time. */
function shirtNumber(colors: FigureColors): ColoredPart[] {
  const back = 0.187;
  return [
    {
      geometry: new RoundedBoxGeometry(0.034, 0.14, 0.014, 1, 0.006),
      color: colors.trim,
      x: -0.05,
      y: 0.245,
      z: back - 0.004,
    },
    {
      geometry: new TorusGeometry(0.037, 0.0135, 6, 18).scale(1, 1.5, 0.5),
      color: colors.trim,
      x: 0.045,
      y: 0.245,
      z: back - 0.004,
    },
  ];
}

/** A shop apron: a bib over the chest, a skirt to the knees and a cord round the neck. */
function apronOver(color: string): ColoredPart[] {
  const front = -0.2;
  return [
    {
      geometry: new RoundedBoxGeometry(0.25, 0.2, 0.03, 2, 0.012),
      color,
      y: 0.27,
      z: front + 0.035,
    },
    {
      geometry: new CylinderHalf(0.238, 0.26, 0.2).build().scale(1, 1, TORSO_DEPTH),
      color,
      y: 0.02,
    },
    {
      geometry: new TorusGeometry(0.105, 0.012, 5, 14, Math.PI).rotateX(-1.2),
      color,
      y: 0.4,
      z: -0.03,
    },
    {
      // A pocket with a pencil in it.
      geometry: new RoundedBoxGeometry(0.11, 0.07, 0.012, 1, 0.005),
      color: '#245953',
      y: 0.24,
      z: front + 0.018,
    },
  ];
}

/** The front half of a cone frustum's side: what hangs from a waist. */
class CylinderHalf {
  readonly #top: number;
  readonly #bottom: number;
  readonly #height: number;

  constructor(top: number, bottom: number, height: number) {
    this.#top = top;
    this.#bottom = bottom;
    this.#height = height;
  }

  build(): BufferGeometry {
    const profile = [new Vector2(this.#bottom, -this.#height), new Vector2(this.#top, 0)];
    // The half that faces forward: -Z.
    return new LatheGeometry(profile, 12, Math.PI / 2 + 0.25, Math.PI - 0.5).rotateY(Math.PI);
  }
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

/** The head's shapes follow the head, and are drawn against the torso like everything above it. */
function onHead(parts: readonly ColoredPart[]): FigurePart[] {
  return parts.map((part) => ({ ...part, bone: 'head', frame: 'torso' }));
}

function head({ colors, hat: worn, moustache }: FigureLook): FigurePart[] {
  const skull = new SphereGeometry(1, 28, 20).scale(HEAD.x, HEAD.y, HEAD.z);
  const positions = skull.getAttribute('position');
  for (let i = 0; i < positions.count; i += 1) {
    positions.setX(i, positions.getX(i) * cheek(positions.getY(i)));
  }
  if (worn === 'leaf') tuckUnderHat(skull, 0.022);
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
    { geometry: skull, color: colors.skin, y: HEAD.lift },
    onFace(bead(0.017), colors.skinShade, 0, -0.062, 0.004),
    // A wide open grin with a gap in the teeth.
    onFace(
      new CircleGeometry(0.062, 18, 0, Math.PI).rotateZ(Math.PI).rotateY(Math.PI).rotateX(-0.42),
      colors.mouth,
      0,
      -0.105,
      0.005,
    ),
    onFace(bead(1).scale(0.024, 0.012, 0.008).rotateX(-0.42), colors.tongue, 0.004, -0.15, 0.002),
    onFace(
      new RoundedBoxGeometry(0.034, 0.02, 0.008, 1, 0.003),
      colors.trim,
      -0.021,
      -0.115,
      0.007,
    ),
    onFace(new RoundedBoxGeometry(0.024, 0.02, 0.008, 1, 0.003), colors.trim, 0.027, -0.115, 0.007),
  ];
  for (const side of [-1, 1]) {
    const eyeX = side * 0.115;
    parts.push(
      {
        geometry: bead(1).scale(0.05, 0.07, 0.05),
        color: colors.skin,
        x: side * 0.33,
        y: HEAD.lift - 0.02,
        z: 0.02,
      },
      onFace(bead(1).scale(0.047, 0.066, 0.018), colors.eye, eyeX, -0.02, -0.004),
      // Catchlights on the same side of both eyes, as from one sun.
      onFace(bead(0.016), colors.trim, eyeX - 0.014, 0.004, 0.012),
      onFace(bead(0.007), colors.trim, eyeX + 0.015, -0.042, 0.011),
      onFace(
        new CapsuleGeometry(0.009, 0.055, 2, 6).rotateZ(Math.PI / 2 + side * 0.12),
        colors.hair,
        eyeX,
        0.078,
        0.002,
      ),
      onFace(bead(1).scale(0.044, 0.028, 0.008), colors.blush, side * 0.2, -0.09, 0.001),
    );
    if (moustache) {
      // Two brushes that droop a little at the ends.
      parts.push(
        onFace(
          new CapsuleGeometry(0.014, 0.07, 2, 6).rotateZ(Math.PI / 2 - side * 0.3),
          colors.hair,
          side * 0.05,
          -0.085,
          0.012,
        ),
      );
    }
  }
  return onHead(parts);
}

/** Where hair ends over the brow and at the nape, against the middle of the head. */
const HAIRLINES: Readonly<Record<FigureLook['hair'], readonly [fringe: number, nape: number]>> = {
  bowl: [0.3, -0.5],
  pigtails: [0.3, -0.5],
  cropped: [0.52, -0.12],
  bun: [0.46, -0.36],
};

/**
 * Hair as a shell just outside the skull that hangs to the nape at the back and sides and is cut
 * straight across the forehead: low for a bowl cut, high for cropped hair. Bunches, a knot and a
 * tuft are added to it.
 */
function hair({ colors, hair: style, hat: worn }: FigureLook): FigurePart[] {
  const [fringe, nape] = HAIRLINES[style];
  const shell = new SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.68);
  const positions = shell.getAttribute('position');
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
  shell.scale(HEAD.x + 0.017, HEAD.y + 0.017, HEAD.z + 0.017);
  if (worn === 'leaf') tuckUnderHat(shell, 0.012);
  shell.computeVertexNormals();
  const parts: ColoredPart[] = [{ geometry: shell, color: colors.hair, y: HEAD.lift }];

  if (style === 'bun') {
    parts.push(
      {
        geometry: ball(1).scale(0.115, 0.105, 0.095),
        color: colors.hair,
        y: HEAD.lift + 0.02,
        z: HEAD.z + 0.07,
      },
      {
        // A wooden pin through it.
        geometry: new CapsuleGeometry(0.011, 0.24, 2, 6).rotateZ(Math.PI / 2 - 0.35),
        color: '#A8672F',
        y: HEAD.lift + 0.03,
        z: HEAD.z + 0.08,
      },
    );
  }
  if (style === 'cropped' && worn === 'none') {
    // The tuft that no comb gets down.
    parts.push({
      geometry: new ConeGeometry(0.05, 0.13, 6).rotateX(-0.5),
      color: colors.hair,
      x: 0.03,
      y: HEAD.lift + HEAD.y + 0.03,
      z: -0.06,
    });
  }
  if (style === 'pigtails') {
    for (const side of [-1, 1]) {
      const x = side * (HEAD.x + 0.06);
      parts.push(
        {
          geometry: bead(1).scale(0.085, 0.11, 0.085),
          color: colors.hair,
          x,
          y: HEAD.lift - 0.03,
          z: 0.05,
        },
        {
          geometry: bead(1).scale(0.06, 0.09, 0.06),
          color: colors.hair,
          x: x + side * 0.02,
          y: HEAD.lift - 0.16,
          z: 0.06,
        },
        // Tied with red.
        {
          geometry: new TorusGeometry(0.045, 0.02, 6, 10).rotateY(Math.PI / 2),
          color: '#D9443B',
          x: x - side * 0.045,
          y: HEAD.lift + 0.03,
          z: 0.05,
        },
      );
    }
  }
  return onHead(parts);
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
function hat(colors: FigureColors): FigurePart[] {
  const lean = (geometry: BufferGeometry): BufferGeometry => geometry.rotateX(HAT_TILT);
  const ring = (lift: number): ColoredPart => ({
    geometry: lean(
      new TorusGeometry(HAT_RADIUS * (1 - lift / HAT_HEIGHT) + 0.003, 0.006, 6, 24)
        .rotateX(Math.PI / 2)
        .translate(0, lift, 0),
    ),
    color: colors.strawShade,
    y: HEAD.lift + HAT_LIFT,
  });
  return onHead([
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
      color: colors.straw,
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
      color: colors.strawShade,
      y: HEAD.lift + HAT_LIFT,
    },
    ring(0.065),
    ring(0.14),
  ]);
}

/** Shoulder to elbow: a short sleeve with a cuff over a sturdy arm. */
function arm(colors: FigureColors): ColoredPart[] {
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
      color: colors.shirt,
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
      color: colors.trim,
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
      color: colors.skin,
    },
    { geometry: ball(0.06), color: colors.skin, y: -UPPER_ARM_LENGTH },
  ];
}

/** Elbow to a mitten hand with a thumb. */
function forearm(colors: FigureColors): ColoredPart[] {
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
      color: colors.skin,
    },
    { geometry: ball(0.082).scale(0.9, 1.05, 0.8), color: colors.skin, y: -HAND_DROP },
    { geometry: bead(0.03).scale(1, 1.25, 1), color: colors.skin, y: -0.168, z: -0.062 },
  ];
}

/** Hip to knee: a wide leg of the shorts with a stripe down the outside, or a trouser leg. */
function thigh({ colors, trousers }: FigureLook, side: number): ColoredPart[] {
  const below = trousers ? colors.shorts : colors.skin;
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
      color: colors.shorts,
    },
    ...(trousers
      ? []
      : [
          {
            geometry: new RoundedBoxGeometry(0.014, 0.125, 0.05, 1, 0.006),
            color: colors.trim,
            x: side * 0.113,
            y: -0.08,
          },
        ]),
    {
      geometry: turned(
        [
          [0.072, -THIGH_LENGTH],
          [0.078, -0.12],
          [0.08, -0.08],
        ],
        14,
      ),
      color: below,
    },
    { geometry: ball(0.072), color: below, y: -THIGH_LENGTH },
  ];
}

/** Knee to a round foot in a honeycomb sandal (dép tổ ong), which comes off. */
function shin({ colors, trousers }: FigureLook, side: 'left' | 'right'): FigurePart[] {
  const bone = `${side}-shin` as const;
  return [
    {
      bone,
      geometry: turned(
        [
          [0.055, -0.165],
          [0.058, -0.14],
          [0.07, -0.06],
          [0.072, 0],
        ],
        14,
      ),
      color: trousers ? colors.shorts : colors.skin,
    },
    {
      bone,
      geometry: ball(1).scale(0.07, 0.046, 0.118),
      color: colors.skin,
      y: -0.186,
      z: -0.045,
    },
    {
      bone,
      sandal: side,
      geometry: new RoundedBoxGeometry(0.16, 0.036, 0.275, 2, 0.017),
      color: colors.sandal,
      y: -0.212,
      z: -0.045,
    },
    {
      // The broad band over the forefoot.
      bone,
      sandal: side,
      geometry: new TorusGeometry(0.073, 0.03, 8, 14, Math.PI).scale(1, 0.66, 1.55),
      color: colors.sandal,
      y: -0.2,
      z: -0.09,
    },
  ];
}
