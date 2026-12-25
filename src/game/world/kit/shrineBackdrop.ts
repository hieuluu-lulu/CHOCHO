import { CatmullRomCurve3, Color, MathUtils, TorusGeometry, TubeGeometry, Vector3 } from 'three';
import { createRandom } from '../../../utils/createRandom';
import type { PropBuilder } from '../WorldBuilder';
import { sheet } from './drapes';
import { petal } from './petals';
import { turned } from './shapes';

const { smoothstep, lerp } = MathUtils;
const WOOD = '#6B1F16';
const CARVED = '#8E2A1E';
const GILT = '#EDB93F';

/** How finely the painting is laid out: its edges are as soft as one of its cells is high. */
const [COLUMNS, ROWS] = [76, 42];
const below = (at: number, line: number): number =>
  1 - smoothstep(at, line - 0.7 / ROWS, line + 0.7 / ROWS);

interface Frame {
  readonly y: number;
  readonly z: number;
  /** Between the posts, and up to the beam. */
  readonly width: number;
  readonly height: number;
}

/**
 * What stands behind the Buddha: a painting of the bodhi tree he sat under, and before it a frame
 * of carved and gilded wood that is cut out over his head like a canopy.
 */
export function addShrineBackdrop(prop: PropBuilder, frame: Frame): void {
  addPainting(prop, frame);
  addCarvedFrame(prop, frame);
}

/** Tranh cội bồ đề: morning over the hills, and the crown of the great tree from both sides. */
function addPainting(prop: PropBuilder, { y, z, width, height }: Frame): void {
  const random = createRandom(2569);
  const clumps = Array.from({ length: 44 }, () => {
    const side = random() < 0.5 ? -1 : 1;
    const out = random();
    return {
      x: side * lerp(0.12, 0.54, out),
      // The crown comes down lower the farther it is from the middle.
      y: 1.02 - random() * lerp(0.16, 0.42, out),
      size: 0.045 + random() * 0.06,
      tone: random(),
    };
  });
  const tones = {
    zenith: new Color('#5FB4D6'),
    sky: new Color('#BFE6E4'),
    dawn: new Color('#FFE9B8'),
    far: new Color('#9CC3C0'),
    near: new Color('#79AE86'),
    grass: new Color('#A3C76B'),
    leaf: new Color('#3F8A4A'),
    lit: new Color('#8FC552'),
    bark: new Color('#7A5638'),
  };
  const leaves = new Color();
  const stretch = width / height;
  const painted = sheet({
    width: width + 0.2,
    height,
    columns: COLUMNS,
    rows: ROWS,
    depth: () => 0,
    tone: (across, down, tint) => {
      const [x, up] = [across - 0.5, 1 - down];
      tint.copy(tones.dawn).lerp(tones.sky, smoothstep(up, 0.26, 0.5));
      tint.lerp(tones.zenith, smoothstep(up, 0.5, 1));
      // A glow of morning behind him.
      const sun = Math.hypot(x * stretch, up - 0.62);
      tint.lerp(tones.dawn, 0.75 * (1 - smoothstep(sun, 0.1, 0.62)));
      const ridge = 0.3 + Math.sin(x * 9 + 1) * 0.035 + Math.sin(x * 21) * 0.012;
      tint.lerp(tones.far, below(up, ridge));
      const hill = 0.21 + Math.sin(x * 7 - 2) * 0.03 + Math.sin(x * 30) * 0.006;
      tint.lerp(tones.near, below(up, hill));
      tint.lerp(tones.grass, below(up, 0.13 + Math.sin(x * 12) * 0.012));
      // Two boughs that reach in from either side.
      const bough = 0.86 - Math.abs(x) * 0.42 + Math.sin(x * 26) * 0.012;
      const thick = Math.abs(x) > 0.1 ? 0.012 + Math.abs(x) * 0.04 : 0;
      tint.lerp(tones.bark, below(Math.abs(up - bough), thick));
      let [inside, light] = [0, 0];
      for (const clump of clumps) {
        const [dx, dy] = [(x - clump.x) * stretch, up - clump.y];
        const near = 1 - Math.hypot(dx, dy) / (clump.size * 1.9);
        if (near < 0) continue;
        inside = Math.max(inside, near);
        light = Math.max(light, near * 0.5 + (dy / clump.size) * 0.22 + clump.tone * 0.34);
      }
      const crown = leaves.copy(tones.leaf).lerp(tones.lit, MathUtils.clamp(light, 0, 1));
      tint.lerp(crown, smoothstep(inside, 0.04, 0.26));
    },
  });
  prop.shape(painted, '#FFFFFF', { y: y + height, z });
}

/** Khung bao lam: two posts and a fretted board, with lotus and tendrils of gold. */
function addCarvedFrame(prop: PropBuilder, { y, z, width, height }: Frame): void {
  const front = z - 0.34;
  for (const side of [-1, 1]) {
    const x = side * (width / 2 + 0.14);
    prop.box(WOOD, 0.3, height, 0.3, { x, y, z: front });
    prop.box(CARVED, 0.18, height - 0.5, 0.04, { x, y: y + 0.25, z: front - 0.16 });
    for (const at of [0.03, 0.16, height - 0.24, height - 0.08])
      prop.box(GILT, 0.36, 0.05, 0.36, { x, y: y + at, z: front });
    // A vine that winds its way up the post.
    const vine = new CatmullRomCurve3(
      Array.from(
        { length: 15 },
        (_, step) =>
          new Vector3(
            x + (step % 2 === 0 ? 0.05 : -0.05),
            y + 0.34 + (step / 14) * (height - 0.72),
            front - 0.185,
          ),
      ),
    );
    prop.shape(new TubeGeometry(vine, 42, 0.013, 3), GILT);
    for (let step = 1; step < 14; step += 1)
      prop.shape(
        petal({
          length: 0.1,
          width: 0.055,
          lean: [0.15, 0.5],
          cup: 0.3,
          foot: '#D99A2C',
          tip: '#FFE08A',
          fine: false,
          closed: true,
        }).rotateZ(step % 2 === 0 ? 0.9 : -0.9),
        '#FFFFFF',
        {
          x: x + (step % 2 === 0 ? 0.045 : -0.045),
          y: y + 0.34 + (step / 14) * (height - 0.72),
          z: front - 0.185,
        },
      );
  }

  /** Height of the lower edge of the board: high in the middle, in curves that hang from there. */
  const edge = (x: number): number => {
    const out = Math.abs(x) / (width / 2);
    const cusps = Math.abs(Math.sin(out * Math.PI * 3)) * 0.075;
    return height - 0.17 - out ** 2.4 * 0.72 - (0.075 - cusps) * smoothstep(out, 0, 0.12);
  };
  const board = sheet({
    width,
    height: 1,
    columns: 84,
    rows: 4,
    depth: () => 0,
    hang: (across) => height - edge((0.5 - across) * width),
    tone: (_across, down, tint) => {
      tint.set(CARVED).multiplyScalar(1.15 - down * 0.35);
    },
  });
  prop.shape(board, '#FFFFFF', { y: y + height, z: front - 0.03 });
  const rim = (inset: number, thick: number): TubeGeometry =>
    new TubeGeometry(
      new CatmullRomCurve3(
        Array.from({ length: 61 }, (_, step) => {
          const x = (step / 60 - 0.5) * width;
          return new Vector3(x, Math.min(y + edge(x) + inset, y + height), front - 0.045);
        }),
      ),
      72,
      thick,
      4,
    );
  prop.shape(rim(0, 0.024), GILT);
  prop.shape(rim(0.075, 0.008), GILT);

  // Tendrils that roll up, smaller and smaller towards the middle, and a lotus on every one.
  for (const side of [-1, 1])
    for (const [out, size] of [
      [0.9, 0.17],
      [0.7, 0.13],
      [0.52, 0.1],
      [0.36, 0.075],
    ] as const) {
      const x = side * out * (width / 2);
      const middle = (edge(x) + height) / 2 + 0.02;
      const at = { x, y: y + middle, z: front - 0.045 };
      prop.shape(
        new TorusGeometry(size, 0.014, 3, 14, Math.PI * 1.55).rotateZ(side > 0 ? 0.6 : 1),
        GILT,
        at,
      );
      addGiltLotus(prop, size * 0.95, at);
    }
  addGiltLotus(prop, 0.2, { x: 0, y: y + height - 0.17, z: front - 0.06 });
  // Finials where the board meets the posts.
  for (const side of [-1, 1])
    prop.shape(
      turned(
        [
          [0, 0],
          [0.03, 0.02],
          [0.055, 0.08],
          [0.02, 0.15],
          [0.035, 0.18],
          [0, 0.2],
        ],
        8,
      ),
      GILT,
      { x: side * (width / 2 - 0.05), y: y + edge(width / 2) - 0.2, z: front - 0.045 },
    );
}

/** A lotus carved in low relief, seen from its side. */
export function addGiltLotus(
  prop: PropBuilder,
  size: number,
  at: { readonly x: number; readonly y: number; readonly z: number },
  tones: { readonly foot: string; readonly tip: string } = { foot: '#D08E24', tip: '#FFE79A' },
): void {
  for (const [index, lean] of [-1.25, 1.25, -0.68, 0.68, 0].entries())
    prop.shape(
      petal({
        length: size,
        width: size * 0.52,
        lean: [0.12, 0.2],
        cup: 0.25,
        fine: false,
        closed: true,
        ...tones,
      }).rotateZ(lean),
      '#FFFFFF',
      { ...at, y: at.y - size * 0.4, z: at.z - index * 0.004 },
    );
}
