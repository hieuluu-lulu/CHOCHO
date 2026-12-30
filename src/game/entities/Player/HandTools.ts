import {
  DoubleSide,
  Group,
  Mesh,
  MeshToonMaterial,
  PlaneGeometry,
  SphereGeometry,
  type BufferAttribute,
  type BufferGeometry,
  type Color,
} from 'three';
import { PLAYER_COLORS } from '../../../data/playerColors';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { BODY_ORDER, createToneRamp } from '../celShading';
import { beaterParts } from '../Fair/choiProps';
import { createBroom } from '../Folk/broom';
import { createSeedlings, createSickle } from '../Folk/handTools';
import { createWateringCan } from '../Folk/watering';
import { createHoe } from '../Villager/hoeing';
import { tube } from '../../world/kit/shapes';
import { HAND_DROP } from './playerRig';

/**
 * What the player works with, or waves; `seedlings` are held in the left hand. `fingers` is no
 * tool: the two of a mitten hand that stand up for a photo. `beater`: the stick for a mõ.
 */
export const TOOLS = [
  ...(['hoe', 'can', 'sickle', 'seedlings', 'broom', 'cloth', 'fingers'] as const),
  'beater',
] as const;
export type Tool = (typeof TOOLS)[number];

export const CLOTH_RED = '#D8352A';
/** The cloth: how wide and long, and how far it blows about. */
const CLOTH = { width: 0.5, length: 0.62, blow: 0.09 } as const;

/**
 * Whatever the player has in their hands for the work they do. One mesh for each tool, to be hung
 * on the forearms of a figure; what is not in use is not drawn.
 */
export class HandTools {
  /** To be hung on the right forearm, and on the left one. */
  readonly right = new Group();
  readonly left = new Group();
  readonly #tones = createToneRamp();
  readonly #paint = new MeshToonMaterial({
    vertexColors: true,
    gradientMap: this.#tones,
    side: DoubleSide,
  });
  readonly #red = new MeshToonMaterial({
    color: CLOTH_RED,
    gradientMap: this.#tones,
    side: DoubleSide,
  });
  readonly #tools = new Map<Tool, Mesh>();
  readonly #cloth: BufferGeometry;
  #shown: Tool | null = null;

  constructor() {
    this.#cloth = createCloth();
    const parts: readonly (readonly [Tool, ColoredPart[]])[] = [
      ['hoe', createHoe()],
      ['can', createWateringCan()],
      ['sickle', createSickle()],
      ['seedlings', createSeedlings()],
      ['broom', createBroom()],
      ['fingers', createFingers()],
      ['beater', beaterParts()],
    ];
    for (const [tool, made] of parts)
      this.#add(tool, new Mesh(mergeColoredParts(made), this.#paint));
    this.#add('cloth', new Mesh(this.#cloth, this.#red));
  }

  /** Shows one tool, or none; the cloth flutters with `time`. */
  show(tool: Tool | null, time: number): void {
    if (tool !== this.#shown) {
      for (const [each, mesh] of this.#tools) mesh.visible = each === tool;
      this.#shown = tool;
    }
    if (tool === 'cloth') this.#flutter(time);
  }

  /** The same light as on whoever holds them. */
  setLight(light: Color): void {
    this.#paint.color.copy(light);
  }

  dispose(): void {
    for (const { geometry } of this.#tools.values()) geometry.dispose();
    this.#paint.dispose();
    this.#red.dispose();
    this.#tones.dispose();
  }

  #add(tool: Tool, mesh: Mesh): void {
    mesh.name = `tool-${tool}`;
    mesh.position.y = -HAND_DROP;
    mesh.castShadow = true;
    mesh.visible = false;
    mesh.renderOrder = BODY_ORDER;
    this.#tools.set(tool, mesh);
    (tool === 'seedlings' ? this.left : this.right).add(mesh);
  }

  /** Waves run down the cloth from the hand to its hem. */
  #flutter(time: number): void {
    const position = this.#cloth.getAttribute('position') as BufferAttribute;
    for (let index = 0; index < position.count; index += 1) {
      const down = -position.getY(index) / CLOTH.length;
      const wave = Math.sin(time * 13 - down * 5 + position.getX(index) * 6);
      position.setZ(index, wave * CLOTH.blow * down);
    }
    position.needsUpdate = true;
    this.#cloth.computeVertexNormals();
  }
}

/** Two fingers, apart from each other, on a hand that hangs down like the others. */
export function createFingers(): ColoredPart[] {
  const color = PLAYER_COLORS.skin;
  return [-1, 1].flatMap((side) => [
    {
      geometry: tube([side * 0.028, -0.045, 0], [side * 0.078, -0.18, 0], 0.028, 10, 0.025),
      color,
    },
    { geometry: new SphereGeometry(0.025, 10, 8), color, x: side * 0.078, y: -0.18 },
  ]);
}

/** Hung from the fist by its upper edge, and gathered there. */
export function createCloth(): BufferGeometry {
  const { width, length } = CLOTH;
  const cloth = new PlaneGeometry(width, length, 6, 6).translate(0, -length / 2, 0);
  const position = cloth.getAttribute('position') as BufferAttribute;
  for (let index = 0; index < position.count; index += 1) {
    const down = -position.getY(index) / length;
    position.setX(index, position.getX(index) * (0.25 + 0.75 * Math.min(down * 1.6, 1)));
  }
  return cloth;
}
