import { BufferGeometry, Color, Float32BufferAttribute } from 'three';

interface Sheet {
  readonly width: number;
  readonly height: number;
  readonly columns: number;
  readonly rows: number;
  /** How far a spot stands out to the front, and how low the cloth hangs there, against its height. */
  readonly depth: (across: number, down: number) => number;
  readonly hang?: (across: number) => number;
  /** Its colour, and how light it is there: 1 as given. */
  readonly tone: (across: number, down: number, color: Color) => void;
}

/**
 * Cloth, or anything painted: a sheet in the XY plane that hangs from the origin and faces -Z.
 * `across` runs from 0 at its left edge, as seen from the front, to 1, `down` from the top.
 */
export function sheet({ width, height, columns, rows, depth, hang, tone }: Sheet): BufferGeometry {
  const [positions, colors, faces]: [number[], number[], number[]] = [[], [], []];
  const color = new Color();
  for (let row = 0; row <= rows; row += 1)
    for (let column = 0; column <= columns; column += 1) {
      const [across, down] = [column / columns, row / rows];
      const long = height * (hang?.(across) ?? 1);
      positions.push((0.5 - across) * width, -down * long, -depth(across, down));
      tone(across, down, color.set('#FFFFFF'));
      colors.push(...color.toArray());
      if (row === rows || column === columns) continue;
      const corner = row * (columns + 1) + column;
      faces.push(corner, corner + columns + 1, corner + 1);
      faces.push(corner + 1, corner + columns + 1, corner + columns + 2);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setAttribute(
    'uv',
    new Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2),
  );
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

/** Satin that is gathered at the top and falls in so many soft folds, lighter on their backs. */
export function gathered(
  width: number,
  height: number,
  folds: number,
  color: string,
  deep: number,
): BufferGeometry {
  // Not one of them is as wide as the next.
  const phase = (across: number): number =>
    (across * folds + Math.sin(across * 17) * 0.16 + Math.sin(across * 41) * 0.1) * Math.PI * 2;
  return sheet({
    width,
    height,
    columns: folds * 6,
    rows: 3,
    depth: (across, down) => Math.sin(phase(across)) * deep * (0.55 + down * 0.45),
    tone: (across, down, tint) => {
      const crest = Math.sin(phase(across)) * 0.5 + 0.5;
      tint.set(color).multiplyScalar((0.52 + crest * 0.62) * (1.04 - down * 0.16));
    },
  });
}

/** A border of cloth that ends in so many rounded tongues. */
export function scalloped(
  width: number,
  height: number,
  tongues: number,
  color: string,
  rim: string,
): BufferGeometry {
  const [cloth, edge] = [new Color(color), new Color(rim)];
  return sheet({
    width,
    height,
    columns: tongues * 8,
    rows: 5,
    depth: (across, down) => Math.abs(Math.sin(across * tongues * Math.PI)) * 0.018 * down,
    hang: (across) => 0.58 + 0.42 * Math.abs(Math.sin(across * tongues * Math.PI)) ** 0.7,
    tone: (_across, down, tint) => {
      tint.copy(down > 0.79 ? edge : cloth);
    },
  });
}
