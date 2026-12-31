import { Color, Float32BufferAttribute, MathUtils, Vector3, type BufferGeometry } from 'three';

/** From 0 to 1 as a value goes from one edge to the other, whichever is the greater. */
export function between(value: number, from: number, to: number): number {
  const share = MathUtils.clamp((value - from) / (to - from), 0, 1);
  return share * share * (3 - 2 * share);
}

/**
 * Grows the coat of a shape in its colours: `paint` is given every corner and its normal, and
 * mixes what grows there into `coat`. The part itself is then white.
 */
export function dyed(
  geometry: BufferGeometry,
  coat: string,
  paint: (mixed: Color, at: Vector3, normal: Vector3) => void,
): BufferGeometry {
  const [positions, normals] = [geometry.getAttribute('position'), geometry.getAttribute('normal')];
  const colors = new Float32Array(positions.count * 3);
  const [color, at, normal] = [new Color(), new Vector3(), new Vector3()];
  const bare = new Color(coat);
  for (let i = 0; i < positions.count; i += 1) {
    color.copy(bare);
    paint(color, at.fromBufferAttribute(positions, i), normal.fromBufferAttribute(normals, i));
    color.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return geometry;
}
