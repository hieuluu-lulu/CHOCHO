import { MeshLambertMaterial, RepeatWrapping, type BufferGeometry, type Texture } from 'three';

/**
 * What a piece of the world is made of. `plain` is flat colour, and so is `trim`, which is for fine
 * detail that is not worth a shadow. `sign` is a region of the sign atlas; the others repeat a
 * texture at real-world scale.
 */
export type Surface =
  'plain' | 'trim' | 'plaster' | 'brick' | 'roof' | 'wood' | 'paving' | 'tiles' | 'metal' | 'sign';
export type TiledSurface = Exclude<Surface, 'plain' | 'trim' | 'sign'>;

export type SurfaceTextures = Readonly<
  Record<'plaster' | 'brick' | 'roofTiles' | 'wood' | 'paving' | 'yardTiles' | 'metal', Texture>
>;
export type SurfaceMaterials = Readonly<Record<Surface, MeshLambertMaterial>>;

/** Meters covered by one repeat of each texture, along U and along V. */
const TILE_SIZE: Readonly<Record<TiledSurface, readonly [u: number, v: number]>> = {
  plaster: [3, 3],
  brick: [0.7, 0.44],
  roof: [1.3, 1.3],
  wood: [0.9, 0.9],
  paving: [2.5, 2.5],
  tiles: [1.6, 1.6],
  metal: [0.8, 0.8],
};

export function isTiled(surface: Surface): surface is TiledSurface {
  return surface !== 'plain' && surface !== 'trim' && surface !== 'sign';
}

/**
 * One material per surface, shared by the whole world. All of them multiply their texture with the
 * mesh's vertex colours, so pale textures take any tint. Shading follows the geometry's own
 * normals: boxes are crisp, turned shapes are smooth.
 */
export function createSurfaceMaterials(
  textures: SurfaceTextures,
  signs: Texture,
): SurfaceMaterials {
  const tiled = (map: Texture): MeshLambertMaterial => {
    map.wrapS = RepeatWrapping;
    map.wrapT = RepeatWrapping;
    map.anisotropy = 4;
    return new MeshLambertMaterial({ map, vertexColors: true });
  };
  const plain = new MeshLambertMaterial({ vertexColors: true });
  return {
    plain,
    trim: plain,
    plaster: tiled(textures.plaster),
    brick: tiled(textures.brick),
    roof: tiled(textures.roofTiles),
    wood: tiled(textures.wood),
    paving: tiled(textures.paving),
    tiles: tiled(textures.yardTiles),
    metal: tiled(textures.metal),
    sign: new MeshLambertMaterial({ map: signs, vertexColors: true }),
  };
}

/**
 * Projects a texture onto a geometry along its faces' main axes, at real-world scale: the same
 * brick is the same size on every wall, however large the wall.
 */
export function applyBoxUv(geometry: BufferGeometry, surface: TiledSurface): void {
  const [tileU, tileV] = TILE_SIZE[surface];
  const positions = geometry.getAttribute('position');
  const normals = geometry.getAttribute('normal');
  const uvs = geometry.getAttribute('uv');
  for (let i = 0; i < positions.count; i += 1) {
    const [x, y, z] = [positions.getX(i), positions.getY(i), positions.getZ(i)];
    const nx = Math.abs(normals.getX(i));
    const ny = Math.abs(normals.getY(i));
    const nz = Math.abs(normals.getZ(i));
    if (ny >= nx && ny >= nz) uvs.setXY(i, x / tileU, z / tileV);
    else if (nx >= nz) uvs.setXY(i, z / tileU, y / tileV);
    else uvs.setXY(i, x / tileU, y / tileV);
  }
}

/**
 * Lays roof tiles in rows parallel to a ridge that runs through the origin along `ridge`, with the
 * rounded tile ends pointing down both slopes. Gable ends get upright rows instead.
 */
export function applyRidgeUv(geometry: BufferGeometry, ridge: 'x' | 'z'): void {
  const [tileU, tileV] = TILE_SIZE.roof;
  const positions = geometry.getAttribute('position');
  const normals = geometry.getAttribute('normal');
  const uvs = geometry.getAttribute('uv');
  for (let i = 0; i < positions.count; i += 1) {
    const [x, y, z] = [positions.getX(i), positions.getY(i), positions.getZ(i)];
    const [along, across] = ridge === 'x' ? [x, z] : [z, x];
    const facesAlongRidge = Math.abs(ridge === 'x' ? normals.getX(i) : normals.getZ(i)) > 0.7;
    if (facesAlongRidge) uvs.setXY(i, across / tileU, -y / tileV);
    else uvs.setXY(i, along / tileU, Math.abs(across) / tileV);
  }
}

/** Surfaces whose shadows matter. Floors, signs and fine detail only receive them. */
export function castsShadow(surface: Surface): boolean {
  return !['trim', 'sign', 'paving', 'tiles', 'metal'].includes(surface);
}
