import { Float32BufferAttribute, Uint8BufferAttribute, Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { DogLook } from '../../../data/dogLooks';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import { ears, head } from './dogHead';
import { createDogRig, DOG_BONES, type DogBoneName } from './dogRig';
import type { DogPart } from './dogShapes';
import { legs, neck, tail, torso } from './dogTrunk';

/**
 * The whole dog in its bind pose as one geometry with vertex colours, and so one draw call. Every
 * vertex follows one bone, or two where the skin runs over a joint: the neck, the knees, the tail.
 */
export function createDogGeometry(look: DogLook): BufferGeometry {
  const rig = createDogRig(look);
  const origins = new Map<DogBoneName, Vector3>();
  for (const name of DOG_BONES) {
    const { parent, x, y, z } = rig[name];
    const base = parent ? origins.get(parent) : undefined;
    origins.set(name, new Vector3(x, y, z).add(base ?? new Vector3()));
  }
  const parts = [
    ...torso(look),
    ...neck(look),
    ...head(look),
    ...ears(look),
    ...tail(look),
    ...legs(look),
  ];
  return mergeGeometries(parts.map((part) => bound(part, origins)));
}

/** One part in its place on the dog, bound to its bones. */
function bound(part: DogPart, origins: ReadonlyMap<DogBoneName, Vector3>): BufferGeometry {
  const { bone, bend, fur = 0, color, x = 0, y = 0, z = 0 } = part;
  const piece = mergeColoredParts([{ geometry: part.geometry, color, x, y, z }]);
  const positions = piece.getAttribute('position');
  const { count } = positions;
  // A byte is plenty for a dog's bones, and for how much each of two has to say.
  const indices = new Uint8Array(count * 4);
  const weights = new Uint8Array(count * 4);
  const [own, other] = [DOG_BONES.indexOf(bone), bend ? DOG_BONES.indexOf(bend.to) : 0];
  const point = new Vector3();
  for (let i = 0; i < count; i += 1) {
    const share = bend ? bend.share(point.fromBufferAttribute(positions, i)) : 0;
    const given = Math.round(Math.min(Math.max(share, 0), 1) * 255);
    indices[i * 4] = own;
    indices[i * 4 + 1] = other;
    weights[i * 4] = 255 - given;
    weights[i * 4 + 1] = given;
  }
  piece.setAttribute('skinIndex', new Uint8BufferAttribute(indices, 4));
  piece.setAttribute('skinWeight', new Uint8BufferAttribute(weights, 4, true));
  piece.setAttribute('fur', new Float32BufferAttribute(new Float32Array(count).fill(fur), 1));
  const origin = origins.get(bone);
  if (origin) piece.translate(origin.x, origin.y, origin.z);
  return piece;
}
