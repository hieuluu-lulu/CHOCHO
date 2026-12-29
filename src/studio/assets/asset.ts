import { DoubleSide, Group, Mesh, MeshToonMaterial, type BufferGeometry } from 'three';
import type { PropBuilder } from '../../game/world/WorldBuilder';
import { WorldBuilder } from '../../game/world/WorldBuilder';
import { mergeColoredParts, type ColoredPart } from '../../utils/mergeColoredParts';
import type { Kit } from '../stage/kit';
import { disposeShapes, type StudioModel } from '../stage/model';

/** What the assets are sorted by, in the order of their list. */
export const ASSET_GROUPS = [
  { id: 'people', name: 'Nhân vật' },
  { id: 'faces', name: 'Nét mặt' },
  { id: 'crowd', name: 'Dân làng' },
  { id: 'dogs', name: 'Chó và cún' },
  { id: 'animals', name: 'Động vật' },
  { id: 'houses', name: 'Mẫu nhà' },
  { id: 'modules', name: 'Khối ghép nhà' },
  { id: 'buildings', name: 'Công trình' },
  { id: 'market', name: 'Chợ và quán' },
  { id: 'trees', name: 'Cây cối' },
  { id: 'farm', name: 'Ruộng vườn' },
  { id: 'yard', name: 'Sân nhà, đường làng' },
  { id: 'home', name: 'Trong nhà' },
  { id: 'rides', name: 'Xe và ghe' },
  { id: 'tools', name: 'Dụng cụ' },
  { id: 'items', name: 'Vật phẩm' },
  { id: 'pagoda', name: 'Chùa và đình' },
  { id: 'festive', name: 'Tết và lễ hội' },
  { id: 'school', name: 'Trường học' },
  { id: 'sea', name: 'Biển và ruộng muối' },
] as const;
export type AssetGroup = (typeof ASSET_GROUPS)[number]['id'];

/** One thing of the game that can be looked at and judged by itself. */
export interface StudioAsset {
  /** Reviews go by it: never rename one. */
  readonly id: string;
  readonly group: AssetGroup;
  readonly name: string;
  /** The file it is made in, below `src/game/`. */
  readonly source: string;
  /** Made lately, and nobody has said yet that it will do. */
  readonly fresh?: boolean;
  readonly make: (kit: Kit) => StudioModel;
}

/** Where a prop stands on the stage. */
export const AT = { x: 0, z: 0 } as const;

/** Something that the world is built of. */
export function built(build: (world: WorldBuilder) => void): StudioAsset['make'] {
  return ({ materials }) => {
    const world = new WorldBuilder();
    build(world);
    const object = world.build('asset', materials);
    return {
      object,
      dispose() {
        disposeShapes(object);
      },
    };
  };
}

/** A part of something that the world is built of. */
export function propped(build: (prop: PropBuilder) => void): StudioAsset['make'] {
  return built((world) => {
    world.place(AT, build);
  });
}

/** A small thing that is one shape with colours of its own, or white and dyed in `color`. */
export function shaped(make: () => BufferGeometry, color = '#FFFFFF'): StudioAsset['make'] {
  return ({ tones }) => {
    const paint = new MeshToonMaterial({
      color,
      vertexColors: true,
      gradientMap: tones,
      side: DoubleSide,
    });
    const mesh = new Mesh(make(), paint);
    mesh.castShadow = true;
    const object = new Group();
    object.add(mesh);
    return {
      object,
      dispose() {
        mesh.geometry.dispose();
        paint.dispose();
      },
    };
  };
}

export function parted(make: () => ColoredPart[]): StudioAsset['make'] {
  return shaped(() => mergeColoredParts(make()));
}

type Row = readonly [id: string, name: string, source: string, make: StudioAsset['make']];

/** The assets of a group, each as one line of a table. */
export function table(group: AssetGroup, rows: readonly Row[], fresh = false): StudioAsset[] {
  return rows.map(([id, name, source, make]) => ({
    ...{ id, group, name, source, make },
    ...(fresh && { fresh }),
  }));
}
