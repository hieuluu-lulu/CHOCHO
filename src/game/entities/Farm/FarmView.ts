import { DoubleSide, Group, Mesh, MeshToonMaterial, type BufferGeometry, type Camera } from 'three';
import { PLOT_IDS, type FarmLook, type PlotId } from '../../../data/farm';
import { PALETTE } from '../../../data/palette';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import type { FarmPatches } from '../../pastimes/Farming';
import type { NameBoardPlace } from '../../pastimes/HomePlaces';
import { tube } from '../../world/kit/shapes';
import { createToneRamp } from '../celShading';
import { NAME_BOARD, NameBoard } from '../Home/NameBoard';
import { createPatchGeometry, createSoilGeometry } from './patchModels';

/** Watered earth is darker by this much. */
const WET = '#8E8A96';
/** Beyond this nobody makes out what grows there; and long before that, what shadow it casts. */
const DRAWN = 55;
const SHADED = 28;
/** The posts of a board stand this far from its middle, and reach this far above it. */
const POST = { aside: 0.56, above: 0.59 } as const;

/** What stands on the board of each plot, above the name of whoever it belongs to. */
const WORDS: Readonly<Record<PlotId, readonly [of: string, own: string]>> = {
  greens: ['Luống rau của', 'Luống rau mình'],
  rice: ['Ruộng của', 'Ruộng mình'],
  tea: ['Vườn chè của', 'Vườn chè mình'],
};

interface Patch {
  readonly soil: Mesh;
  readonly plant: Mesh;
  shown: string;
}

interface Plot {
  readonly id: PlotId;
  readonly group: Group;
  readonly patches: readonly Patch[];
  readonly board: NameBoard;
  /** What stands there and casts a shadow. */
  readonly standing: readonly Mesh[];
}

/** The player's own patches in the fields as they look today, each plot with a board beside it. */
export class FarmView {
  readonly object = new Group();
  readonly #tones = createToneRamp();
  readonly #dry = this.#paint();
  readonly #wet = this.#paint(WET);
  readonly #plants = new Map<string, BufferGeometry | null>();
  readonly #made: BufferGeometry[] = [];
  readonly #plots: readonly Plot[];

  constructor(
    patches: FarmPatches,
    boards: Readonly<Record<PlotId, NameBoardPlace>>,
    floorAt: (x: number, z: number) => number,
  ) {
    this.object.name = 'farm';
    this.#plots = PLOT_IDS.map((id) => {
      const group = new Group();
      group.name = `farm-${id}`;
      const earth = createSoilGeometry(id);
      this.#made.push(earth);
      const [first] = patches[id];
      if (first) group.position.set(first.x, 0, first.z);
      const shown = patches[id].map(({ x, z }, index): Patch => {
        const soil = new Mesh(earth, this.#dry);
        const plant = new Mesh(undefined, this.#dry);
        soil.receiveShadow = plant.receiveShadow = true;
        for (const mesh of [soil, plant]) {
          mesh.position.set(x - group.position.x, floorAt(x, z), z - group.position.z);
          mesh.visible = false;
          group.add(mesh);
        }
        // No two patches grow quite the same way.
        plant.rotation.y = (index % 4) * (Math.PI / 2);
        return { soil, plant, shown: '' };
      });
      const place = boards[id];
      const [of, own] = WORDS[id];
      const board = new NameBoard([place], (name) => (name === '' ? ['Đây là', own] : [of, name]));
      const frame = new Mesh(createFrame(place, floorAt(place.x, place.z)), this.#dry);
      this.#made.push(frame.geometry);
      for (const { position } of [board.object, frame])
        position.set(-group.position.x, 0, -group.position.z);
      group.add(board.object, frame);
      this.object.add(group);
      const standing = [frame, ...shown.map(({ plant }) => plant)];
      return { id, group, patches: shown, board, standing };
    });
  }

  show(look: FarmLook, owner: string): void {
    for (const { id, patches, board } of this.#plots) {
      board.show(owner);
      patches.forEach((patch, index) => {
        const { stage = 'wild', wet = false } = look[id][index] ?? {};
        const { soil, plant } = patch;
        const shown = `${id}-${stage}`;
        soil.visible = stage !== 'wild';
        soil.material = wet ? this.#wet : this.#dry;
        if (shown === patch.shown) return;
        patch.shown = shown;
        const geometry = this.#plantOf(id, stage, shown);
        plant.visible = geometry !== null;
        if (geometry) plant.geometry = geometry;
      });
    }
  }

  cull({ position }: Camera): void {
    for (const { group, standing } of this.#plots) {
      const away = Math.hypot(group.position.x - position.x, group.position.z - position.z);
      group.visible = away < DRAWN;
      for (const mesh of standing) mesh.castShadow = away < SHADED;
    }
  }

  dispose(): void {
    for (const { board } of this.#plots) board.dispose();
    for (const geometry of this.#made) geometry.dispose();
    for (const geometry of this.#plants.values()) geometry?.dispose();
    this.#dry.dispose();
    this.#wet.dispose();
    this.#tones.dispose();
  }

  #paint(color = '#FFFFFF'): MeshToonMaterial {
    return new MeshToonMaterial({
      vertexColors: true,
      gradientMap: this.#tones,
      side: DoubleSide,
      color,
    });
  }

  #plantOf(id: PlotId, stage: FarmLook[PlotId][number]['stage'], name: string) {
    let geometry = this.#plants.get(name);
    if (geometry === undefined) {
      geometry = createPatchGeometry(id, stage);
      this.#plants.set(name, geometry);
    }
    return geometry;
  }
}

/** Two stakes of bamboo and a pole across them, from which the board hangs. */
export function createFrame({ x, y, z, yaw }: NameBoardPlace, floor: number): BufferGeometry {
  const top = y + POST.above;
  const reach = NAME_BOARD.width / 2 + POST.aside - NAME_BOARD.width / 2;
  const spot = (aside: number, height: number) =>
    [x + Math.cos(yaw) * aside, height, z - Math.sin(yaw) * aside] as const;
  return mergeColoredParts([
    ...[-reach, reach].map((aside) => ({
      geometry: tube(spot(aside, floor - 0.25), spot(aside, top + 0.09), 0.03, 6, 0.024),
      color: PALETTE.bambooOld,
    })),
    {
      geometry: tube(spot(-reach - 0.1, top), spot(reach + 0.1, top), 0.022, 6),
      color: PALETTE.bambooOld,
    },
  ]);
}
