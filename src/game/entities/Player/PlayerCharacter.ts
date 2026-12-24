import { DoubleSide, Mesh, MeshToonMaterial, type Object3D } from 'three';
import { FIGURE_LOOKS } from '../../../data/figureLooks';
import { DEFAULT_OUTFIT, OUTFITS, type OutfitId } from '../../../data/outfits';
import { PLAYER_COLORS } from '../../../data/playerColors';
import { BODY_ORDER, createToneRamp } from '../celShading';
import { createPatch } from '../Cloth/clothShapes';
import { Figure } from '../Figure/Figure';

export { HAT_RADIUS } from '../Figure/figureModel';
export { HAND_DROP } from './playerRig';

/** Where dogs get hold of the shorts, one place after the other: behind each leg, then the seat. */
const SEATS = [
  { bone: 'right-leg', y: -0.083, tilt: 0.14, radius: 0.121, depth: 1, width: 0.12, height: 0.088 },
  { bone: 'left-leg', y: -0.078, tilt: -0.2, radius: 0.121, depth: 1, width: 0.105, height: 0.094 },
  { bone: 'torso', y: 0.02, tilt: 0.09, radius: 0.218, depth: 0.85, width: 0.13, height: 0.078 },
] as const;

/**
 * Neighborhood kid in chibi proportions: a big head with a bowl cut under a leaf hat, a football
 * shirt with the number 10, shorts and honeycomb sandals. A `Figure` in the player's look, which
 * can change into the outfits the player has unlocked, and whose shorts get patched where dogs
 * have torn them.
 */
export class PlayerCharacter extends Figure {
  readonly #tones = createToneRamp();
  readonly #patches: readonly Mesh[];
  #outfit: OutfitId = DEFAULT_OUTFIT;
  #shorts: string = PLAYER_COLORS.shorts;
  #torn = 0;

  constructor() {
    super('player', FIGURE_LOOKS.player);
    const material = new MeshToonMaterial({
      vertexColors: true,
      gradientMap: this.#tones,
      side: DoubleSide,
    });
    this.#patches = SEATS.map(({ bone, y, tilt, ...shape }) => {
      const patch = new Mesh(createPatch(shape), material);
      patch.name = 'player-patch';
      patch.position.y = y;
      patch.rotation.z = tilt;
      patch.renderOrder = BODY_ORDER;
      patch.visible = false;
      this.attach(bone, patch);
      return patch;
    });
  }

  /** The colour of the shorts, and so of any scrap of them. */
  get shorts(): string {
    return this.#shorts;
  }

  /** How many patches there are on the shorts. */
  get patches(): number {
    return Math.min(this.#torn, this.#patches.length);
  }

  /** The part of the shorts that the next dog gets hold of; its origin is inside the leg. */
  get grip(): Object3D {
    const grip = this.#patches[this.#torn % this.#patches.length];
    if (!grip) throw new Error('Shorts without a seat');
    return grip;
  }

  /** How far behind the origin of the grip the cloth is. */
  get gripDepth(): number {
    const { radius, depth } = SEATS[this.#torn % SEATS.length] ?? SEATS[0];
    return radius * depth;
  }

  /** The cloth gives where the grip is, and has a patch there from now on. */
  tear(): void {
    this.grip.visible = true;
    this.#torn += 1;
  }

  /** Takes every patch off again. */
  mend(): void {
    this.#torn = 0;
    for (const patch of this.#patches) patch.visible = false;
  }

  /**
   * Changes clothes: recolours shirt, shorts, sandals and hat. Does nothing if already worn.
   * What is fresh out of the wardrobe has no patches.
   */
  wear(outfit: OutfitId): void {
    if (outfit === this.#outfit) return;
    this.#outfit = outfit;
    this.mend();
    const definition = OUTFITS.find(({ id }) => id === outfit);
    if (!definition) return;
    this.#shorts = definition.colors.shorts;
    this.dye(definition.colors);
  }

  override dispose(): void {
    super.dispose();
    this.#tones.dispose();
  }
}
