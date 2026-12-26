import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  PlaneGeometry,
  type BufferGeometry,
  type Material,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { OUTFITS, type OutfitColors, type OutfitId } from '../../../data/outfits';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import type { LyingPlace } from '../../pastimes/HomePlaces';
import { MAT } from '../../world/kit/homeFurniture';
import { hat } from '../Figure/figureHead';
import { HAT_HEIGHT, HAT_LIFT, HAT_TILT, HEAD } from '../Figure/figureSkull';
import { createSandalGeometry } from '../Keepsakes/keepsakeModels';

/** The net hangs this far round whoever lies under it. */
const NET = { length: 2.1, width: 1.02, height: 1.45 } as const;

/** A sedge mat with a red border and two pillows, its head towards +Z. */
export function matParts(): ColoredPart[] {
  const { width, depth } = MAT;
  const flat = (wide: number, long: number, y: number, color: string): ColoredPart => ({
    geometry: new BoxGeometry(wide, 0.014, long),
    color,
    y,
  });
  return [
    flat(depth, width, 0.007, '#D94F3D'),
    flat(depth - 0.1, width - 0.12, 0.012, '#EFDDA6'),
    ...[-0.22, 0.22].map((x): ColoredPart => ({
      geometry: new BoxGeometry(0.36, 0.08, 0.24),
      color: '#F7F3E8',
      x,
      y: 0.05,
      z: width / 2 - 0.42,
    })),
  ];
}

/** Mùng: four walls and a top of gauze, that hang by their corners and end round the bed. */
export function createNet(place: LyingPlace, gauze: Material, rope: Material): Group {
  const { length, width, height } = NET;
  const walls = [
    new PlaneGeometry(width, height).translate(0, 0, length / 2),
    new PlaneGeometry(width, height).translate(0, 0, -length / 2),
    new PlaneGeometry(length, height).rotateY(Math.PI / 2).translate(width / 2, 0, 0),
    new PlaneGeometry(length, height).rotateY(Math.PI / 2).translate(-width / 2, 0, 0),
    new PlaneGeometry(width, length).rotateX(Math.PI / 2).translate(0, height / 2, 0),
  ];
  const net = new Group();
  // It hangs from above: that end stays where it is when it is let down.
  const cloth = new Mesh(mergeGeometries(walls), gauze);
  for (const wall of walls) wall.dispose();
  cloth.position.y = -height / 2;
  cloth.renderOrder = 2;
  const seam = [-1, 1].flatMap((side): ColoredPart[] => [
    {
      geometry: new CylinderGeometry(0.012, 0.012, length, 5).rotateX(Math.PI / 2),
      color: '#E98BA6',
      x: (side * width) / 2,
    },
    {
      geometry: new CylinderGeometry(0.012, 0.012, width, 5).rotateZ(Math.PI / 2),
      color: '#E98BA6',
      z: (side * length) / 2,
    },
  ]);
  net.add(cloth, new Mesh(mergeColoredParts(seam), rope));
  net.position.set(place.x, place.floor + place.height + height - 0.04, place.z);
  net.rotation.y = place.yaw;
  net.visible = false;
  return net;
}

/** Real sandals, against those that fly through the air and are larger than life. */
const SANDAL_SIZE = 0.56;

const colorsOf = (outfit: OutfitId): OutfitColors =>
  (OUTFITS.find(({ id }) => id === outfit) ?? OUTFITS[0]).colors;

/** Nón: the hat of an outfit on its peg, which is at the origin: flat against the wall behind it. */
export function createHungHat(outfit: OutfitId): BufferGeometry {
  // Over onto its side: the point looks into the room, to -Z.
  const geometry = createLaidHat(outfit).rotateX(-Math.PI / 2 + 0.12);
  return geometry.translate(0, -HAT_HEIGHT * 0.3, -0.05);
}

/** The same hat off the head and upright, its brim on the ground. */
export function createLaidHat(outfit: OutfitId): BufferGeometry {
  const geometry = mergeColoredParts([...hat(colorsOf(outfit))]);
  return geometry.translate(0, -HEAD.lift - HAT_LIFT, 0).rotateX(-HAT_TILT);
}

/** Dép tổ ong: a pair of sandals side by side on the floor, their toes to -Z. */
export function createSandalPair(outfit: OutfitId): BufferGeometry {
  const one = createSandalGeometry().scale(SANDAL_SIZE, SANDAL_SIZE, SANDAL_SIZE);
  // In tones of grey, which take on whatever colour the pair has.
  const [colors, dye] = [one.getAttribute('color'), new Color(colorsOf(outfit).sandal)];
  for (let i = 0; i < colors.count; i += 1)
    colors.setXYZ(i, colors.getX(i) * dye.r, colors.getY(i) * dye.g, colors.getZ(i) * dye.b);
  one.computeBoundingBox();
  one.translate(0, -(one.boundingBox?.min.y ?? 0), 0);
  const other = one.clone().translate(0.085, 0, 0.03);
  const pair = mergeGeometries([one.translate(-0.085, 0, 0), other]);
  one.dispose();
  other.dispose();
  return pair;
}
