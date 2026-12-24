import { DoubleSide, Group, Mesh, MeshToonMaterial, Vector3 } from 'three';
import { ENCOUNTER_CONFIG } from '../data/encounters';
import { PLAYER_CONFIG } from '../data/playerConfig';
import type { ThirdPersonCamera } from '../game/camera/ThirdPersonCamera';
import { BODY_ORDER, createToneRamp } from '../game/entities/celShading';
import { createScrap } from '../game/entities/Cloth/clothShapes';
import { StretchedCloth } from '../game/entities/Cloth/StretchedCloth';
import type { Dog } from '../game/entities/Dog/Dog';
import type { DogPackView } from '../game/entities/Dog/DogPackView';
import type { DogState } from '../game/entities/Dog/DogState';
import type { PlayerAnimator } from '../game/entities/Player/PlayerAnimator';
import type { PlayerCharacter } from '../game/entities/Player/PlayerCharacter';
import type { PlayerController } from '../game/entities/Player/PlayerController';
import { moveTowardsAngle } from '../utils/moveTowardsAngle';

export interface BiteSources {
  readonly player: PlayerController;
  readonly character: PlayerCharacter;
  readonly animator: PlayerAnimator;
  readonly dogs: DogPackView;
  readonly rig: ThirdPersonCamera;
  /** Whether the player is on their own feet: neither in the saddle nor taken along by anything. */
  readonly onFoot: () => boolean;
}

/** How fast a player who is caught whirls round to run for it, in radians per second. */
const WHIRL = 13;
/** Held by the shorts they swing from side to side: this far, this quickly. */
const SWING = { angle: 0.13, rate: 10.7 } as const;

/**
 * The cloth gives a little all the while: they get away from the dog at this speed, until it is
 * stretched to so many meters more than the two of them standing nose to tail.
 */
const STRAIN = { speed: 0.36, most: 0.42 } as const;
/**
 * From behind the player the dog is in front of all there is to see: the camera comes round to
 * the side, this far, this quickly, once it has been left alone for a moment.
 */
const SIDE_VIEW = { angle: 1.2, rate: 4.2, delay: 0.2 } as const;
/** So much more room on the other side, in meters, is worth the longer way there. */
const WORTH_IT = 0.8;

/**
 * A dog has caught the player, and has them by the seat of their shorts: they run and get
 * nowhere, the cloth stretches, and gives. The dog's brain decides when; this is what becomes of
 * the player and of the shorts. Only cloth ever comes between teeth: nobody is hurt, and the
 * place that was torn has a patch from then on.
 */
export class BiteStage {
  readonly object = new Group();
  readonly #sources: BiteSources;
  readonly #tones = createToneRamp();
  readonly #cloth = new StretchedCloth(this.#tones);
  /** What every dog that has torn something off has in its mouth; made when it first does. */
  readonly #scraps = new Map<Dog, Mesh<ReturnType<typeof createScrap>, MeshToonMaterial>>();
  readonly #grip = new Vector3();
  readonly #teeth = new Vector3();
  #dog: Dog | null = null;
  #time = 0;
  #torn = 0;
  /** The heading from which the two of them are best seen. */
  #view = 0;

  constructor(sources: BiteSources) {
    this.#sources = sources;
    this.object.name = 'bite';
    this.object.add(this.#cloth.object);
  }

  /** Whether a dog has the player by the shorts. */
  get holding(): boolean {
    return this.#dog !== null;
  }

  /** How often the shorts have been torn. */
  get torn(): number {
    return this.#torn;
  }

  /** A dog has changed its mind. Returns whether it was to do with the player's shorts. */
  dogChanged(dog: Dog, to: DogState): 'caught' | 'torn' | null {
    if (to === 'TUG') {
      this.#dog = dog;
      this.#time = 0;
      this.#view = this.#chooseView(dog);
      this.#sources.animator.held = true;
      this.#cloth.dye(this.#sources.character.shorts);
      return 'caught';
    }
    if (dog !== this.#dog) return null;
    this.release();
    if (!dog.brain.hasTrophy) return null;
    this.#tear(dog);
    return 'torn';
  }

  /** Lets go without anything torn, e.g. because the player was put back at the spawn. */
  release(): void {
    this.#dog = null;
    this.#sources.animator.held = false;
  }

  /** New shorts, or rather the old ones as they were. */
  mend(): void {
    this.#torn = 0;
    this.#sources.character.mend();
  }

  /**
   * One step. Call it after the player has moved: whoever is held turns their back to the dog.
   * `sinceLook` is for how long the player has left the camera alone.
   */
  step(dt: number, sinceLook: number): void {
    const { player, rig, onFoot } = this.#sources;
    if (!this.#dog) return;
    this.#time += dt;
    if (sinceLook >= SIDE_VIEW.delay) rig.swingTowards(this.#view, SIDE_VIEW.rate * dt);
    if (!onFoot()) return;
    const { x, z } = this.#dog.body.position;
    const [aheadX, aheadZ] = [player.position.x - x, player.position.z - z];
    const away = Math.atan2(-aheadX, -aheadZ);
    const distance = Math.max(Math.hypot(aheadX, aheadZ), 1e-3);
    const taut = this.#dog.profile.radius + PLAYER_CONFIG.radius + STRAIN.most;
    const speed = distance < taut ? STRAIN.speed + PLAYER_CONFIG.deceleration * dt : 0;
    // Standing still slows them down again by as much as is added here.
    player.velocity.x = (aheadX / distance) * speed;
    player.velocity.z = (aheadZ / distance) * speed;
    const swing = Math.sin(this.#time * SWING.rate) * SWING.angle;
    player.face(moveTowardsAngle(player.facing, away + swing, WHIRL * dt));
  }

  /** Poses the cloth, once the player and the dogs are posed for the frame. */
  update(time: number): void {
    const { character, dogs } = this.#sources;
    const dog = this.#dog;
    const mouth = dog && dogs.mouthOf(dog);
    const cloth = this.#cloth.object;
    cloth.visible = mouth !== null && character.object.visible;
    if (mouth && cloth.visible) {
      const { grip, gripDepth } = character;
      grip.updateWorldMatrix(true, false);
      grip.localToWorld(this.#grip.set(0, 0, gripDepth - 0.012));
      mouth.getWorldPosition(this.#teeth);
      this.#cloth.stretch(this.#grip, this.#teeth, time);
    }
    for (const [owner, scrap] of this.#scraps) {
      scrap.visible = owner.brain.hasTrophy;
      if (!scrap.visible) continue;
      // It swings with every step, and hangs down however high the dog carries its head.
      const pace = Math.min(owner.body.speed, 3);
      scrap.rotation.x = -0.3 + Math.sin(time * 9) * 0.07 * pace;
      scrap.rotation.z = Math.sin(time * 6.3) * (0.06 + 0.07 * pace);
    }
  }

  /** Releases what `disposeObject3D` cannot reach. */
  dispose(): void {
    this.#tones.dispose();
  }

  /** From one side or the other: the nearer one, unless there is hardly any room for a camera. */
  #chooseView(dog: Dog): number {
    const { player, rig } = this.#sources;
    const { x, z } = dog.body.position;
    const away = Math.atan2(x - player.position.x, z - player.position.z);
    const [left, right] = [away + SIDE_VIEW.angle, away - SIDE_VIEW.angle];
    const turn = (to: number): number => 1 - Math.cos(to - rig.yaw);
    const [near, far] = turn(left) < turn(right) ? [left, right] : [right, left];
    return rig.roomAlong(far) > rig.roomAlong(near) + WORTH_IT ? far : near;
  }

  /** The cloth gives: a scrap for the dog, a patch for the shorts, and off flies the player. */
  #tear(dog: Dog): void {
    const { player, character, animator, dogs, onFoot } = this.#sources;
    this.#torn += 1;
    let scrap = this.#scraps.get(dog);
    if (!scrap) {
      scrap = new Mesh(
        createScrap(),
        new MeshToonMaterial({ vertexColors: true, gradientMap: this.#tones, side: DoubleSide }),
      );
      scrap.name = 'scrap';
      scrap.renderOrder = BODY_ORDER;
      this.#scraps.set(dog, scrap);
      dogs.mouthOf(dog)?.add(scrap);
    }
    scrap.material.color.set(character.shorts);
    character.tear();
    animator.startCover(ENCOUNTER_CONFIG.coverDuration);
    if (onFoot()) player.launch(ENCOUNTER_CONFIG.launchSpeed, ENCOUNTER_CONFIG.launchLift);
  }
}
