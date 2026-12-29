import { MeshLambertMaterial, RepeatWrapping, type BufferGeometry, type Texture } from 'three';
import { createBreeze, createSheetMaterial, type Breeze } from './foliage/sheetMaterial';

/**
 * What a piece of the world is made of. `plain` is flat colour, and leaves and bark from a sheet
 * they share; the others are a texture each.
 */
export type Surface = 'plain' | 'plaster' | 'brick' | 'roof' | 'wood';
type TexturedSurface = Exclude<Surface, 'plain'>;

export type SurfaceTextures = Readonly<
  Record<'plaster' | 'brick' | 'roofTiles' | 'wood' | 'foliage', Texture>
>;
export type SurfaceMaterials = Readonly<Record<Surface, MeshLambertMaterial>>;

/** Meters covered by one repeat of each texture, along U and along V. */
const TILE_SIZE: Readonly<Record<TexturedSurface, readonly [u: number, v: number]>> = {
  plaster: [3, 3],
  brick: [0.7, 0.44],
  roof: [1.3, 1.3],
  wood: [0.9, 0.9],
};

/**
 * One material per surface, shared by the whole world. All of them multiply their texture with the
 * mesh's vertex colours, so plaster and wood textures are pale and take any tint. Shading follows
 * the geometry's own normals: boxes are crisp, turned shapes are smooth. `breeze` moves the leaves.
 */
export function createSurfaceMaterials(
  textures: SurfaceTextures,
  breeze: Breeze = createBreeze(),
): SurfaceMaterials {
  const textured = (map: Texture): MeshLambertMaterial => {
    map.wrapS = RepeatWrapping;
    map.wrapT = RepeatWrapping;
    map.anisotropy = 4;
    return new MeshLambertMaterial({ map, vertexColors: true });
  };
  return {
    plain: createSheetMaterial(textures.foliage, breeze),
    plaster: textured(textures.plaster),
    brick: textured(textures.brick),
    roof: textured(textures.roofTiles),
    wood: textured(textures.wood),
  };
}

/**
 * Projects a texture onto a geometry along its faces' main axes, at real-world scale: the same
 * brick is the same size on every wall, however large the wall.
 */
export function applyBoxUv(geometry: BufferGeometry, surface: TexturedSurface): void {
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
