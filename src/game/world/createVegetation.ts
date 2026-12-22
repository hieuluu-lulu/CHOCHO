import {
  Color,
  ConeGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  MeshLambertMaterial,
  Object3D,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETTE } from '../../data/palette';
import { LANE_WIDTH } from './createGround';

const ATTEMPTS = 520;
/** Area that gets tufts: the yard, the apron in front of the gate and the strip behind the walls. */
const AREA = { minX: -13, maxX: 13, minZ: -11, maxZ: 24 };
const GRASS_TONES = [PALETTE.leafGreen, PALETTE.leafLight, PALETTE.grassDark, PALETTE.banana];
const FLOWER_TONES = ['#FFFFFF', '#F6D55C', '#F2A6B3'];
/** Share of tufts that carry a flower. */
const FLOWER_RATE = 0.2;

/**
 * Grass tufts and flowers scattered over free ground. Two instanced meshes, so the whole meadow
 * costs two draw calls; they are too small to need collision or shadows.
 */
export function createVegetation(
  random: () => number,
  isFree: (x: number, z: number) => boolean,
): Group {
  const material = new MeshLambertMaterial({ flatShading: true });
  const tufts = new InstancedMesh(createTuft(), material, ATTEMPTS);
  const flowers = new InstancedMesh(
    new IcosahedronGeometry(0.06, 0).scale(1, 0.7, 1),
    material,
    ATTEMPTS,
  );
  const placer = new Object3D();
  const color = new Color();
  let tuftCount = 0;
  let flowerCount = 0;

  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const x = AREA.minX + random() * (AREA.maxX - AREA.minX);
    const z = AREA.minZ + random() * (AREA.maxZ - AREA.minZ);
    const size = 0.8 + random() * 0.9;
    const turn = random() * Math.PI * 2;
    const tone = pick(GRASS_TONES, random());
    const flower = random() < FLOWER_RATE ? pick(FLOWER_TONES, random()) : null;
    if (Math.abs(x) < LANE_WIDTH / 2 + 0.3 || !isFree(x, z)) continue;

    placer.position.set(x, 0, z);
    placer.rotation.y = turn;
    placer.scale.setScalar(size);
    placer.updateMatrix();
    tufts.setMatrixAt(tuftCount, placer.matrix);
    tufts.setColorAt(tuftCount, color.set(tone));
    tuftCount += 1;

    if (flower === null) continue;
    placer.position.y = 0.2 * size;
    placer.updateMatrix();
    flowers.setMatrixAt(flowerCount, placer.matrix);
    flowers.setColorAt(flowerCount, color.set(flower));
    flowerCount += 1;
  }
  tufts.count = tuftCount;
  flowers.count = flowerCount;

  const vegetation = new Group();
  vegetation.name = 'vegetation';
  vegetation.add(tufts, flowers);
  return vegetation;
}

/** Three blades leaning apart. */
function createTuft(): BufferGeometry {
  const blades = [
    [0, 0.26, 0],
    [0.32, 0.2, 2.1],
    [-0.3, 0.22, 4.2],
  ] as const;
  return mergeGeometries(
    blades.map(([lean, height, turn]) =>
      new ConeGeometry(0.035, height, 3)
        .translate(0, height / 2, 0)
        .rotateZ(lean)
        .rotateY(turn),
    ),
  );
}

function pick(options: readonly string[], sample: number): string {
  return options[Math.floor(sample * options.length)] ?? PALETTE.leafGreen;
}
