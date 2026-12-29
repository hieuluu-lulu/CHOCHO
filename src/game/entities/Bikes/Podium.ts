import { Group, Mesh, MeshLambertMaterial, PlaneGeometry, type BufferGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETTE } from '../../../data/palette';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { CRATE, STEPS } from '../../pastimes/bikes/BikePlace';
import { lettersOf, Painting } from './Painting';

const DEPTH = 0.78;
const PLANK = 0.022;
const CLOTH = { width: 0.34, color: '#B3261E', letters: '#FFF1CF', edge: '#E8B23A' } as const;
const WOODS = ['#C69A62', '#B88A56', '#CFA670', '#AE8250'] as const;

/** Bục nhận giải: three fruit crates from the market, one higher than the other, with a number. */
export class Podium {
  readonly object = new Group();
  readonly #numbers: Painting;

  constructor() {
    this.object.name = 'race-podium';
    const crates = new Mesh(createCrates(), new MeshLambertMaterial({ vertexColors: true }));
    crates.castShadow = true;
    crates.receiveShadow = true;
    this.#numbers = new Painting(384, 128, paintNumbers);
    const cloths = new Mesh(
      createCloths(),
      new MeshLambertMaterial(
        this.#numbers.texture ? { map: this.#numbers.texture } : { color: CLOTH.color },
      ),
    );
    this.object.add(crates, cloths);
  }

  dispose(): void {
    this.#numbers.dispose();
  }
}

/** Slats with a gap between them, nailed to a post in every corner. */
function createCrates(): BufferGeometry {
  const parts: ColoredPart[] = [];
  STEPS.forEach(({ aside, height }, crate) => {
    // The first place stands on two crates, one on the other.
    const tone = (index: number): string => WOODS[(index + crate) % WOODS.length] ?? WOODS[0];
    const rows = Math.max(Math.round((height - PLANK) / 0.115), 1);
    const tall = (height - PLANK) / rows;
    for (let row = 0; row < rows; row += 1) {
      const y = tall * (row + 0.5);
      for (const side of [-1, 1])
        parts.push(
          {
            geometry: new RoundedBoxGeometry(CRATE - 0.02, tall - 0.022, PLANK, 1, 0.006),
            color: tone(row + (side + 1)),
            ...{ x: aside, y, z: side * (DEPTH / 2 - PLANK / 2) },
          },
          {
            geometry: new RoundedBoxGeometry(PLANK, tall - 0.022, DEPTH - 0.05, 1, 0.006),
            color: tone(row + 1 + side),
            ...{ x: aside + side * (CRATE / 2 - PLANK / 2 - 0.01), y, z: 0 },
          },
        );
    }
    for (const [x, z] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const)
      parts.push({
        geometry: new RoundedBoxGeometry(0.045, height - PLANK, 0.045, 1, 0.008),
        color: PALETTE.woodDark,
        x: aside + x * (CRATE / 2 - 0.05),
        y: (height - PLANK) / 2,
        z: z * (DEPTH / 2 - 0.045),
      });
    // It is dark between the slats.
    parts.push({
      geometry: new RoundedBoxGeometry(CRATE - 0.1, height - PLANK - 0.02, DEPTH - 0.1, 1, 0.01),
      color: '#5E4632',
      ...{ x: aside, y: (height - PLANK) / 2, z: 0 },
    });
    const planks = 5;
    for (let plank = 0; plank < planks; plank += 1)
      parts.push({
        geometry: new RoundedBoxGeometry(CRATE, PLANK, DEPTH / planks - 0.012, 1, 0.006),
        color: tone(plank),
        ...{ x: aside, y: height - PLANK / 2, z: ((plank + 0.5) / planks - 0.5) * DEPTH },
      });
  });
  return mergeColoredParts(parts);
}

/** A piece of red cloth over the front of each, with its number. */
function createCloths(): BufferGeometry {
  return mergeGeometries(
    STEPS.map(({ aside, height }, index) => {
      const tall = Math.min(height - 0.02, 0.32);
      const cloth = new PlaneGeometry(CLOTH.width, tall);
      const uv = cloth.getAttribute('uv');
      // Of a low one the lower edge is folded under.
      const shown = tall / CLOTH.width;
      for (let corner = 0; corner < uv.count; corner += 1)
        uv.setXY(
          corner,
          (index + uv.getX(corner)) / STEPS.length,
          0.5 + (uv.getY(corner) - 0.5) * Math.min(shown, 1),
        );
      return cloth.translate(aside, height - tall / 2, DEPTH / 2 + 0.004);
    }),
  );
}

function paintNumbers(context: CanvasRenderingContext2D, width: number, height: number): void {
  context.fillStyle = CLOTH.color;
  context.fillRect(0, 0, width, height);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  STEPS.forEach((_, index) => {
    const middle = (index + 0.5) * height;
    context.strokeStyle = CLOTH.edge;
    context.lineWidth = 5;
    context.beginPath();
    context.arc(middle, height / 2, height * 0.3, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = CLOTH.letters;
    context.font = lettersOf(66);
    context.fillText(String(index + 1), middle, height / 2 + 4);
  });
}
