import {
  BufferAttribute,
  ExtrudeGeometry,
  PlaneGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
} from 'three';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { tube, turned } from '../../world/kit/shapes';

/** What bài chòi is played with, apart from the huts. Lengths in meters. */

const BAMBOO = '#D8B06A';
const BAMBOO_DARK = '#A97B3E';
const RED = '#C9301F';
const GOLD = '#F2B632';

/** A card: a long thin slip of bamboo that ends in a paddle, on which the picture is pasted. */
export const CARD = {
  /** So far it is stuck into the rack, or between two fingers; and where its head begins. */
  stuck: 0.035,
  neck: 0.115,
  wide: 0.112,
  high: 0.15,
  thick: 0.009,
} as const;

/** Its outline from the point at which it is held; the head is round at the shoulders. */
function cardOutline(): Shape {
  const { stuck, neck, wide, high } = CARD;
  const [half, stem, top, round] = [wide / 2, 0.011, neck + high, 0.034];
  const shape = new Shape();
  shape.moveTo(-stem * 0.7, -stuck);
  shape.lineTo(stem * 0.7, -stuck);
  shape.lineTo(stem, neck - 0.03);
  shape.quadraticCurveTo(stem, neck, half - 0.02, neck + 0.008);
  shape.quadraticCurveTo(half, neck + 0.014, half, neck + 0.034);
  shape.lineTo(half, top - round);
  shape.quadraticCurveTo(half, top, half - round, top);
  shape.lineTo(round - half, top);
  shape.quadraticCurveTo(-half, top, -half, top - round);
  shape.lineTo(-half, neck + 0.034);
  shape.quadraticCurveTo(-half, neck + 0.014, 0.02 - half, neck + 0.008);
  shape.quadraticCurveTo(-stem, neck, -stem, neck - 0.03);
  shape.closePath();
  return shape;
}

/** The slip itself; whoever looks from the front sees a knot of red on its back. */
export function createCard(): BufferGeometry {
  const { thick, neck, high } = CARD;
  const slip = new ExtrudeGeometry(cardOutline(), {
    ...{ depth: thick, bevelEnabled: false, curveSegments: 4 },
  }).translate(0, 0, -thick / 2);
  const back = -thick / 2 - 0.0012;
  const middle = neck + high / 2;
  return mergeColoredParts([
    { geometry: slip, color: BAMBOO },
    // Two rings and a dot, as on the backs of them all.
    ...[0.034, 0.02].map((radius, ring) => ({
      geometry: new TorusGeometry(radius, 0.0032, 3, 14),
      color: ring ? BAMBOO_DARK : RED,
      ...{ y: middle, z: back },
    })),
    { geometry: new SphereGeometry(0.008, 6, 4).scale(1, 1, 0.3), color: RED, y: middle, z: back },
  ]);
}

/** The paper on its head, on which the picture is; it looks along +Z, to whoever holds it. */
export function createPaper(): BufferGeometry {
  const { wide, high, neck, thick } = CARD;
  return new PlaneGeometry(wide * 0.9, high * 0.92).translate(
    0,
    neck + high * 0.51,
    thick / 2 + 0.0015,
  );
}

/** A small flag on a stick: its lower end is at the origin, and the cloth blows along +X. */
export const FLAG = { stick: 0.52, long: 0.32, high: 0.22 } as const;

/** How the cloth hangs in waves from the stick, `at` meters away from it. */
const waved = (at: number, long: number): number => Math.sin((at / long) * 5.2) * 0.12 * at;

function cloth(long: number, high: number, top: number, color: string, z = 0): ColoredPart {
  // Three corners: high at the stick, and nothing of it at the tip.
  const geometry = new PlaneGeometry(1, 1, 7, 2);
  const position = geometry.getAttribute('position');
  for (let index = 0; index < position.count; index += 1) {
    const share = position.getX(index) + 0.5;
    const up = position.getY(index) * (1 - share * 0.94);
    position.setXYZ(index, share * long, top - high / 2 + up * high, waved(share * long, long) + z);
  }
  geometry.computeVertexNormals();
  return { geometry, color };
}

export function createFlag(): BufferGeometry {
  const { stick, long, high } = FLAG;
  return mergeColoredParts([
    { geometry: tube([0, -0.02, 0], [0, stick, 0], 0.0075, 5), color: BAMBOO_DARK },
    cloth(long, high, stick - 0.01, RED),
    // A yellow heart in it.
    cloth(long * 0.52, high * 0.5, stick - 0.01 - high * 0.25, GOLD, 0.004),
    cloth(long * 0.52, high * 0.5, stick - 0.01 - high * 0.25, GOLD, -0.004),
  ]);
}

/** Cờ đuôi nheo, for whoever has won: long, with a border of tongues like the fins of a catfish. */
export const PENNANT = { stick: 1.15, long: 0.98, high: 0.52 } as const;

/** So far along it, how far its cloth reaches to one side of its middle. */
const reach = (share: number): number => 1 - share * 0.86;

export function createPennant(): BufferGeometry {
  const { stick, long, high } = PENNANT;
  const middle = stick - high / 2 - 0.03;
  const parts: ColoredPart[] = [
    { geometry: tube([0, -0.02, 0], [0, stick + 0.05, 0], 0.012, 6), color: BAMBOO_DARK },
    { geometry: new SphereGeometry(0.024, 8, 6), color: GOLD, y: stick + 0.06 },
    cloth(long, high, stick - 0.03, RED),
    cloth(long * 0.7, high * 0.56, stick - 0.03 - high * 0.22, GOLD, 0.005),
    cloth(long * 0.7, high * 0.56, stick - 0.03 - high * 0.22, GOLD, -0.005),
    cloth(long * 0.5, high * 0.3, stick - 0.03 - high * 0.35, RED, 0.009),
    cloth(long * 0.5, high * 0.3, stick - 0.03 - high * 0.35, RED, -0.009),
  ];
  const tongues = 8;
  for (const side of [-1, 1])
    for (let tongue = 0; tongue < tongues; tongue += 1) {
      const [from, to] = [tongue / tongues, (tongue + 1) / tongues];
      const at = (share: number, out: number): [number, number, number] => [
        share * long,
        middle + side * ((reach(share) * high) / 2 + out),
        waved(share * long, long),
      ];
      const corners = new Float32Array([
        ...at(from, -0.01),
        ...at(to, -0.01),
        ...at(to + 0.05, 0.075 * (1 - from * 0.5)),
      ]);
      const geometry = new PlaneGeometry(1, 1).toNonIndexed();
      geometry.setAttribute('position', new BufferAttribute(corners, 3));
      geometry.setAttribute('uv', new BufferAttribute(new Float32Array(6), 2));
      geometry.setAttribute('normal', new BufferAttribute(new Float32Array(9), 3));
      geometry.computeVertexNormals();
      parts.push({ geometry, color: GOLD });
    }
  return mergeColoredParts(parts);
}

/** Dùi mõ: a stick with a round head, in the right fist; it goes on where the forearm ends. */
export function beaterParts(): ColoredPart[] {
  return [
    { geometry: tube([0, 0.05, 0.035], [0, -0.17, -0.15], 0.011, 6, 0.0085), color: BAMBOO_DARK },
    { geometry: new SphereGeometry(0.03, 10, 8), color: '#7A3B22', y: -0.185, z: -0.163 },
  ];
}

/** The low drum of the band: its skin is held by nails, and it lies on a wreath of straw. */
export const LOW_DRUM = { radius: 0.2, height: 0.36 } as const;
export function createLowDrum(): BufferGeometry {
  const { radius, height } = LOW_DRUM;
  const nails = Array.from({ length: 14 }, (_, nail) => (nail / 14) * Math.PI * 2);
  return mergeColoredParts([
    {
      geometry: turned(
        [
          [radius * 0.86, 0.05],
          [radius * 1.08, height * 0.4],
          [radius * 1.08, height * 0.65],
          [radius * 0.94, height],
        ],
        20,
      ),
      color: RED,
    },
    {
      geometry: turned(
        [
          [0, height + 0.004],
          [radius * 0.93, height + 0.002],
          [radius * 0.96, height - 0.035],
        ]
          .map(([at = 0, y = 0]) => [at, y] as const)
          .reverse(),
        20,
      ),
      color: '#F1DFB8',
    },
    {
      geometry: new TorusGeometry(radius * 0.92, 0.045, 6, 18).rotateX(Math.PI / 2),
      ...{ color: '#D9B56C', y: 0.045 },
    },
    ...nails.map((angle) => ({
      geometry: new SphereGeometry(0.0105, 5, 4),
      color: GOLD,
      x: Math.cos(angle) * radius * 0.985,
      ...{ y: height - 0.055, z: Math.sin(angle) * radius * 0.985 },
    })),
  ]);
}
