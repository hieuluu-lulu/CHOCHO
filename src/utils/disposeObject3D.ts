import { InstancedMesh, Mesh, Texture, type Material, type Object3D } from 'three';

/**
 * Disposes the geometries and materials below `root`. Textures are left alone by default because
 * they are usually shared and owned by the AssetManager.
 */
export function disposeObject3D(root: Object3D, options: { textures?: boolean } = {}): void {
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const mesh = object as Mesh;
    // Per-instance buffers are not part of the geometry and have to be released separately.
    if (isInstanced(mesh)) mesh.dispose();
    mesh.geometry.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      if (options.textures) disposeTextures(material);
      material.dispose();
    }
  });
}

function isInstanced(mesh: Mesh): mesh is InstancedMesh {
  return mesh instanceof InstancedMesh;
}

function disposeTextures(material: Material): void {
  for (const value of Object.values(material)) {
    if (value instanceof Texture) value.dispose();
  }
}
