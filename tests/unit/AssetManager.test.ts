// @vitest-environment jsdom
import { Group, Mesh, Texture } from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it, vi } from 'vitest';
import { AssetManager } from '../../src/game/assets/AssetManager';
import {
  AssetLoadError,
  type AssetLoaders,
  type AssetManifest,
} from '../../src/game/assets/assetTypes';
import { createAssetLoaders } from '../../src/game/assets/createAssetLoaders';

const MANIFEST = {
  first: { kind: 'texture', path: 'textures/first.png' },
  second: { kind: 'texture', path: 'textures/second.png' },
} as const satisfies AssetManifest;

const ignoreProgress = (): void => undefined;

function createManager(texture: AssetLoaders['texture']) {
  const model: AssetLoaders['model'] = () => Promise.reject(new Error('unused'));
  return new AssetManager({ texture, model }, '/base/assets/');
}

describe('AssetManager', () => {
  it('loads a manifest, resolves URLs and reports progress', async () => {
    const texture = vi.fn((url: string) => {
      const result = new Texture();
      result.name = url;
      return Promise.resolve(result);
    });
    const progress = vi.fn();
    const assets = await createManager(texture).load(MANIFEST, progress);

    expect(assets.first.name).toBe('/base/assets/textures/first.png');
    expect(assets.second.name).toBe('/base/assets/textures/second.png');
    expect(progress.mock.calls).toEqual([
      [0, 2],
      [1, 2],
      [2, 2],
    ]);
  });

  it('shares one request between concurrent and repeated loads', async () => {
    const texture = vi.fn(() => Promise.resolve(new Texture()));
    const manager = createManager(texture);
    const [a, b] = await Promise.all([
      manager.load(MANIFEST, ignoreProgress),
      manager.load(MANIFEST, ignoreProgress),
    ]);

    expect(a.first).toBe(b.first);
    expect(texture).toHaveBeenCalledTimes(2);
  });

  it('names the failing asset and only refetches it on retry', async () => {
    const cause = new Error('404');
    const texture = vi
      .fn(() => Promise.resolve(new Texture()))
      .mockImplementationOnce(() => Promise.reject(cause));
    const manager = createManager(texture);

    const failure = manager.load(MANIFEST, ignoreProgress);
    await expect(failure).rejects.toBeInstanceOf(AssetLoadError);
    await expect(failure).rejects.toMatchObject({ path: 'textures/first.png', cause });

    await manager.load(MANIFEST, ignoreProgress);
    expect(texture.mock.calls).toEqual([
      ['/base/assets/textures/first.png'],
      ['/base/assets/textures/second.png'],
      ['/base/assets/textures/first.png'],
    ]);
  });

  it('stays silent about stragglers once a load has failed', async () => {
    const slow = Promise.withResolvers<Texture>();
    const texture = vi
      .fn(() => slow.promise)
      .mockImplementationOnce(() => Promise.reject(new Error('404')));
    const progress = vi.fn();

    await expect(createManager(texture).load(MANIFEST, progress)).rejects.toThrow();
    slow.resolve(new Texture());
    await slow.promise;
    await Promise.resolve();
    expect(progress.mock.calls).toEqual([[0, 2]]);
  });

  it('disposes loaded and in-flight assets', async () => {
    const slow = Promise.withResolvers<Texture>();
    const ready = new Texture();
    const late = new Texture();
    const disposeReady = vi.spyOn(ready, 'dispose');
    const disposeLate = vi.spyOn(late, 'dispose');
    const texture = vi.fn(() => slow.promise).mockImplementationOnce(() => Promise.resolve(ready));
    const manager = createManager(texture);

    const loading = manager.load(MANIFEST, ignoreProgress);
    manager.dispose();
    slow.resolve(late);
    await loading;
    expect(disposeReady).toHaveBeenCalledOnce();
    expect(disposeLate).toHaveBeenCalledOnce();
  });
});

describe('model loader', () => {
  it('parses a real glTF file and the manager releases its GPU resources', async () => {
    const manager = new AssetManager(createAssetLoaders(), '');
    const { triangle } = await manager.load(
      { triangle: { kind: 'model', path: createTriangleGltf() } } as const,
      ignoreProgress,
    );

    const gltf: GLTF = triangle;
    expect(gltf.scene).toBeInstanceOf(Group);
    const mesh = gltf.scene.children[0] as Mesh;
    expect(mesh).toBeInstanceOf(Mesh);
    expect(mesh.geometry.getAttribute('position').count).toBe(3);

    const dispose = vi.spyOn(mesh.geometry, 'dispose');
    manager.dispose();
    await vi.waitFor(() => {
      expect(dispose).toHaveBeenCalledOnce();
    });
  });
});

/** One-triangle glTF document with its buffer embedded, as a data URL. */
function createTriangleGltf(): string {
  const positions = new Uint8Array(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]).buffer);
  const document = {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 3,
        type: 'VEC3',
        min: [0, 0, 0],
        max: [1, 1, 0],
      },
    ],
    bufferViews: [{ buffer: 0, byteLength: positions.byteLength }],
    buffers: [
      {
        byteLength: positions.byteLength,
        uri: `data:application/octet-stream;base64,${btoa(String.fromCharCode(...positions))}`,
      },
    ],
  };
  return `data:model/gltf+json;base64,${btoa(JSON.stringify(document))}`;
}
