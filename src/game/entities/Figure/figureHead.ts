import {
  CapsuleGeometry,
  ConeGeometry,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
} from 'three';
import type { FigureColors, FigureLook } from '../../../data/figureLooks';
import { face } from './figureFace';
import { ball, bead, turned, type ColoredPart } from './figureShapes';
import {
  HAT_HEIGHT,
  HAT_LIFT,
  HAT_RADIUS,
  HAT_TILT,
  HEAD,
  Skull,
  tuckUnderHat,
} from './figureSkull';

/** Head, face, hair and hat, drawn against the torso like everything above it. */
export function headParts(look: FigureLook): readonly ColoredPart[] {
  const skull = new Skull(look.face);
  const skin = skull.surface();
  if (look.hat === 'leaf') tuckUnderHat(skin, 0.022);
  skin.computeVertexNormals();
  return [
    { geometry: skin, color: look.colors.skin, y: HEAD.lift },
    ...face(look, skull),
    ...hair(look, skull),
    ...(look.hat === 'leaf' ? hat(look.colors) : []),
  ];
}

/**
 * Where hair ends over the brow and at the nape, against the middle of the head. Brows that are
 * raised need some of the forehead.
 */
const HAIRLINES: Readonly<Record<FigureLook['hair'], readonly [fringe: number, nape: number]>> = {
  bowl: [0.375, -0.5],
  pigtails: [0.36, -0.5],
  cropped: [0.52, -0.12],
  crew: [0.44, -0.2],
  receding: [0.86, -0.3],
  bun: [0.46, -0.36],
};

/**
 * Hair as a shell just outside the skull that hangs to the nape at the back and sides and is cut
 * straight across the forehead: low for a bowl cut, high for cropped hair. Bunches, a knot and a
 * tuft are added to it.
 */
function hair({ colors, hair: style, hat: worn }: FigureLook, skull: Skull): ColoredPart[] {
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
  shell.scale(skull.x + 0.017, skull.y + 0.017, skull.z + 0.017);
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
      y: HEAD.lift + skull.y + 0.03,
      z: -0.06,
    });
  }
  if (style === 'pigtails') {
    for (const side of [-1, 1]) {
      const x = side * (skull.x + 0.06);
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
  return parts;
}

/** Conical leaf hat (nón lá) with stitched rings, worn pushed back. */
export function hat(colors: Pick<FigureColors, 'straw' | 'strawShade'>): ColoredPart[] {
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
  ];
}
