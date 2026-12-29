import { DoubleSide, Mesh, MeshToonMaterial, type Color, type Object3D } from 'three';
import type { MatchSide } from '../../../../shared/footballMatch';
import { OWN_NUMBER, type Team } from '../../../data/company';
import { SOAK, type SoakLevel } from '../../../data/ditch';
import { FIGURE_LOOKS } from '../../../data/figureLooks';
import { DEFAULT_OUTFIT, OUTFITS, type OutfitId } from '../../../data/outfits';
import { PLAYER_COLORS } from '../../../data/playerColors';
import { BODY_ORDER, createToneRamp } from '../celShading';
import { createPatch } from '../Cloth/clothShapes';
import { Figure, type Dye } from '../Figure/Figure';
import { Bib } from './Bib';
import { createShirtNumber } from './shirtNumber';
import { soaked, SoakedLook } from './SoakedLook';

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
 * shirt with a number on its back, shorts and honeycomb sandals. A `Figure` in the player's look, which
 * can change into the outfits the player has unlocked, and whose shorts get patched where dogs
 * have torn them.
 */
export class PlayerCharacter extends Figure {
  readonly #tones = createToneRamp();
  readonly #patches: readonly Mesh[];
  /** On the back; a piece of its own, since friends who play together have one each. */
  readonly #back: Mesh;
  readonly #cloth: MeshToonMaterial;
  /** Over the shirt, while they play in a team; made for whoever does. */
  #bib: Bib | null = null;
  #number = OWN_NUMBER;
  #outfit: OutfitId = DEFAULT_OUTFIT;
  #team: Team | null = null;
  #shorts: string = PLAYER_COLORS.shorts;
  #torn = 0;
  /** What they have on, as it looks when it is dry; and how wet it is. */
  #clothes: Dye = OUTFITS.find(({ id }) => id === DEFAULT_OUTFIT)?.colors ?? {};
  #soak: SoakLevel = SOAK.dry;
  #soaked: SoakedLook | null = null;

  constructor() {
    super('player', FIGURE_LOOKS.player);
    const material = new MeshToonMaterial({
      vertexColors: true,
      gradientMap: this.#tones,
      side: DoubleSide,
    });
    this.#cloth = material;
    this.#back = new Mesh(createShirtNumber(OWN_NUMBER, PLAYER_COLORS.trim), material);
    this.#back.name = 'player-number';
    this.#back.renderOrder = BODY_ORDER;
    this.attach('torso', this.#back);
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

  override setLight(light: Color): void {
    super.setLight(light);
    this.#cloth.color.copy(light);
    this.#soaked?.setLight(light);
  }

  /** Shows how wet and muddy they are, after a fall into a ditch. */
  soak(level: SoakLevel): void {
    if (level === this.#soak) return;
    this.#soak = level;
    this.#soaked ??= new SoakedLook(this, this.#tones);
    this.#soaked.show(level);
    this.dye(soaked(this.#clothes, level));
  }

  /** The cloth gives where the grip is, and has a patch there from now on. */
  tear(): void {
    this.grip.visible = true;
    this.#torn += 1;
  }

  /** Takes every patch off again. */
  mend(): void {
    this.showPatches(0);
  }

  /** Shows shorts that have been torn so many times: by what is reported of a friend. */
  showPatches(torn: number): void {
    if (torn === this.#torn) return;
    this.#torn = torn;
    this.#patches.forEach((patch, index) => {
      patch.visible = index < torn;
    });
  }

  /**
   * Changes clothes: recolours shirt, shorts, sandals and hat. Does nothing if already worn.
   * What is fresh out of the wardrobe has no patches. Among friends, `team` is what tells them
   * apart: the number on their backs, and the colour of the football shirt. Whoever has earned
   * other clothes keeps those colours.
   */
  wear(outfit: OutfitId, team: Team | null = null): void {
    if (outfit === this.#outfit && team === this.#team) return;
    if (outfit !== this.#outfit) this.mend();
    this.#outfit = outfit;
    this.#team = team;
    this.#print(team?.number ?? OWN_NUMBER);
    const definition = OUTFITS.find(({ id }) => id === outfit);
    if (!definition) return;
    const { colors } = definition;
    this.#shorts = colors.shorts;
    this.#clothes = team && outfit === DEFAULT_OUTFIT ? { ...colors, shirt: team.color } : colors;
    this.dye(soaked(this.#clothes, this.#soak));
  }

  /** Puts on the vest of the reds, 0, or of the blues, 1, or takes it off. */
  wearBib(side: MatchSide | null): void {
    if (side === null && !this.#bib) return;
    if (!this.#bib) {
      this.#bib = new Bib(this.#cloth);
      this.attach('torso', this.#bib.object);
    }
    this.#bib.wear(side, this.#number);
    this.#back.visible = side === null;
  }

  override setDetail(outline: boolean, shadow: boolean, face = true): void {
    super.setDetail(outline, shadow, face);
    this.#bib?.setDetail(outline, shadow);
  }

  /** Puts another number on the back. */
  #print(number: number): void {
    if (number === this.#number) return;
    this.#number = number;
    this.#back.geometry.dispose();
    this.#back.geometry = createShirtNumber(number, PLAYER_COLORS.trim);
  }

  override dispose(): void {
    super.dispose();
    this.#bib?.dispose();
    this.#tones.dispose();
  }
}
