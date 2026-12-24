import {
  Color,
  Float32BufferAttribute,
  IcosahedronGeometry,
  Vector3,
  type BufferGeometry,
} from 'three';
import { BALL } from '../../../data/football';
import { PALETTE } from '../../../data/palette';

/** A patch reaches this far from its middle, as an angle. */
const PATCH = 0.36;
const SEAM = 0.05;

/** A plastic football, white with twelve red patches and the seams round them. */
export function createFootballGeometry(): BufferGeometry {
  const geometry = new IcosahedronGeometry(BALL.radius, 5);
  const corners = new IcosahedronGeometry(1, 0).getAttribute('position');
  const middles: Vector3[] = [];
  for (let i = 0; i < corners.count; i += 1) {
    const corner = new Vector3().fromBufferAttribute(corners, i).normalize();
    if (middles.every((other) => other.distanceTo(corner) > 0.1)) middles.push(corner);
  }
  const [white, red, seam] = [PALETTE.wallWhite, PALETTE.plasticRed, PALETTE.shutter].map(
    (color) => new Color(color),
  ) as [Color, Color, Color];
  const positions = geometry.getAttribute('position');
  const colors = new Float32Array(positions.count * 3);
  const face = new Vector3();
  const corner = new Vector3();
  for (let i = 0; i < positions.count; i += 3) {
    face.set(0, 0, 0);
    for (let k = 0; k < 3; k += 1) face.add(corner.fromBufferAttribute(positions, i + k));
    face.normalize();
    const nearest = Math.min(...middles.map((middle) => middle.angleTo(face)));
    const color = nearest < PATCH ? red : nearest < PATCH + SEAM ? seam : white;
    for (let k = 0; k < 3; k += 1) color.toArray(colors, (i + k) * 3);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  // Round, not faceted.
  for (let i = 0; i < positions.count; i += 1) {
    corner.fromBufferAttribute(positions, i).normalize();
    geometry.getAttribute('normal').setXYZ(i, corner.x, corner.y, corner.z);
  }
  geometry.deleteAttribute('uv');
  return geometry;
}
