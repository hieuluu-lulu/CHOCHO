import {
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  LatheGeometry,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  Vector2,
  Vector3,
} from 'three';

/** A point in a prop's own coordinates. */
export type Point = readonly [x: number, y: number, z: number];

const UP = new Vector3(0, 1, 0);

/** Surface of revolution around Y from `[radius, height]` pairs. */
export function turned(
  profile: readonly (readonly [number, number])[],
  segments: number,
): LatheGeometry {
  return new LatheGeometry(
    profile.map(([radius, height]) => new Vector2(radius, height)),
    segments,
  );
}

/** Gives every face its own flat normal, for shapes with few, deliberate sides. */
export function faceted(geometry: BufferGeometry): BufferGeometry {
  const result = geometry.index ? geometry.toNonIndexed() : geometry;
  result.computeVertexNormals();
  return result;
}

/** Open tubes 1 long and 1 wide at one end, by their sides and by how wide the other end is. */
const pipes = new Map<string, CylinderGeometry>();
const turn = { quaternion: new Quaternion(), matrix: new Matrix4() } as const;

function pipeOf(end: number, sides: number): CylinderGeometry {
  const name = `${String(sides)}/${String(end)}`;
  const known = pipes.get(name);
  if (known) return known;
  const made = new CylinderGeometry(end, 1, 1, sides, 1, true);
  pipes.set(name, made);
  return made;
}

/**
 * Open-ended tube from one point to another, for frames, rods and limbs. `endRadius` tapers it
 * towards `to`. Thousands of twigs, ribs and ropes are one: each is a pipe that is stretched, turned
 * and put in its place in one go.
 */
export function tube(
  from: Point,
  to: Point,
  radius: number,
  sides = 5,
  endRadius = radius,
): BufferGeometry {
  const start = new Vector3(...from);
  const along = new Vector3(...to).sub(start);
  const length = along.length();
  const direction = turn.quaternion.setFromUnitVectors(UP, along.normalize());
  const middle = start.addScaledVector(along, length / 2);
  if (radius * length === 0)
    return new CylinderGeometry(endRadius, radius, length, sides, 1, true)
      .applyQuaternion(direction)
      .translate(middle.x, middle.y, middle.z);

  const pipe = pipeOf(endRadius / radius, sides);
  const [spots, ways] = [pipe.getAttribute('position').array, pipe.getAttribute('normal').array];
  const [positions, normals] = [new Float32Array(spots.length), new Float32Array(ways.length)];
  const m = turn.matrix.makeRotationFromQuaternion(direction).elements;
  for (let at = 0; at < spots.length; at += 3) {
    const x = (spots[at] ?? 0) * radius;
    const y = (spots[at + 1] ?? 0) * length;
    const z = (spots[at + 2] ?? 0) * radius;
    positions[at] = m[0] * x + m[4] * y + m[8] * z + middle.x;
    positions[at + 1] = m[1] * x + m[5] * y + m[9] * z + middle.y;
    positions[at + 2] = m[2] * x + m[6] * y + m[10] * z + middle.z;
    const nx = (ways[at] ?? 0) / radius;
    const ny = (ways[at + 1] ?? 0) / length;
    const nz = (ways[at + 2] ?? 0) / radius;
    const size = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    normals[at] = (m[0] * nx + m[4] * ny + m[8] * nz) / size;
    normals[at + 1] = (m[1] * nx + m[5] * ny + m[9] * nz) / size;
    normals[at + 2] = (m[2] * nx + m[6] * ny + m[10] * nz) / size;
  }
  const geometry = new BufferGeometry();
  geometry.setIndex(pipe.index?.clone() ?? null);
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new BufferAttribute(normals, 3));
  geometry.setAttribute('uv', pipe.getAttribute('uv').clone());
  return geometry;
}

/**
 * Corrugated sheet standing in the XY plane and facing +Z, its folds running upwards and about
 * `pitch` apart. The same sheet turned around Y is its exact back, so two of them make a sheet
 * that can be seen from both sides.
 */
export function corrugated(
  width: number,
  height: number,
  pitch: number,
  depth: number,
): BufferGeometry {
  // An odd number of folds makes the profile its own mirror image when it is turned around.
  const folds = Math.max(Math.round((width / pitch - 1) / 2) * 2 + 1, 3);
  const sheet = new PlaneGeometry(width, height, folds, 1);
  const positions = sheet.getAttribute('position');
  for (let i = 0; i < positions.count; i += 1) {
    const column = i % (folds + 1);
    positions.setZ(i, column % 2 === 0 ? depth : -depth);
  }
  return faceted(sheet);
}
