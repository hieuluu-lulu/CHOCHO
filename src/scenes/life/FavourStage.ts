import { Group, MathUtils, Matrix4, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import { FAVOUR_CONFIG as CONFIG, ORANGE_CONFIG, type ChanceId } from '../../data/chances';
import { FIGURE_LOOKS } from '../../data/figureLooks';
import { createFolkLook, type FolkTask } from '../../data/folk';
import type { WordLine } from '../../data/words';
import {
  createFruitBasket,
  createLeafHat,
  createOrange,
  ORANGE_PILE,
} from '../../game/entities/Chances/props';
import { Hands } from '../../game/entities/Figure/Hands';
import type { Folk } from '../../game/entities/Folk/Folk';
import type { PlayerPose } from '../../game/entities/Player/PlayerAnimator';
import type { Spot } from '../../game/navigation/Spot';
import { Favour, type FavourKind } from '../../game/pastimes/chances/Favour';
import type { Lie } from '../../game/pastimes/chances/Loose';
import { LooseHat } from '../../game/pastimes/chances/LooseHat';
import { LooseOrange } from '../../game/pastimes/chances/LooseOrange';
import type { Exchange } from '../../game/pastimes/Exchange';
import type { OnPastime } from '../../game/pastimes/Pastime';
import type { Chance } from '../../game/systems/Chances';
import type { Voices } from '../../game/systems/Voices';
import { mergeColoredParts, type ColoredPart } from '../../utils/mergeColoredParts';
import type { LifePart } from './LifePart';

/** Whoever does one of these has a head for a hat, and could stand there without it. */
const FREE: readonly FolkTask[] = ['stroll', 'chat'];
const LONG_HAIR = ['bun', 'long', 'bob', 'pigtails'];
/** Where a hat sits on a head, in its bone; and how it hangs from the hand of whoever brings it. */
const ON_HEAD = { up: 0.13, back: 0.03, tip: -0.1 } as const;
const IN_HAND = { below: 0.16, aside: 0.1 } as const;
/** The basket stands this far beside its owner; the oranges fall out of it from so high. */
const BASKET = { aside: 0.55, up: 0.22, tips: 1.25 } as const;
/** Lying in the basket: a ring of them, and one on top. */
const FILLED = ORANGE_PILE.map(([x, y, z]) => [x * 1.15, 0.13 + y * 0.75, z * 0.95] as const);
const { lerp } = MathUtils;

export interface FavourStageSources {
  /** Everybody in the streets. */
  readonly folk: readonly Folk[];
  readonly lie: Lie;
  readonly player: Spot & {
    readonly position: Vector3;
    readonly previousPosition: Vector3;
    readonly facingAt: (alpha: number) => number;
  };
  readonly pose: PlayerPose;
  /** Whether the player has their hands free for whatever they have picked up. */
  readonly shows: () => boolean;
  readonly sees: (x: number, z: number) => boolean;
  /** Where somebody has their head and hands, as they are drawn. */
  readonly handsOf: (person: Folk, alpha: number, time: number) => Hands | null;
  readonly exchange: Exchange;
  readonly random: () => number;
  readonly voices: Voices;
  readonly onGust: (spot: Spot) => void;
  readonly emit: OnPastime;
}

const HAT: FavourKind = {
  ...{ id: 'hat', pick: 'pickHat', give: 'giveHat', loose: 'chase', counted: false },
  handings: () => [{ goods: 'hat', from: 'player' }],
};
const ORANGES: FavourKind = {
  ...{ id: 'oranges', pick: 'pickOrange', give: 'giveOranges', loose: 'gather', counted: true },
  handings: (thanks) => [
    { goods: 'oranges', amount: ORANGE_CONFIG.count, from: 'player' },
    { goods: 'oranges', amount: 1, from: 'dealer', pause: 0.3, taken: thanks },
  ],
};

/**
 * Nón bay and cam lăn, in a scene: the wind takes somebody's hat, or a basket tips over, and the
 * player can bring back what has got away. Whoever it happens to is one of the crowd.
 */
export class FavourStage implements LifePart {
  readonly object = new Group();
  readonly pastimes: readonly [Favour, Favour];
  /** What may happen by chance, for whoever decides when. */
  readonly chances: readonly Chance[];
  readonly #sources: FavourStageSources;
  readonly #hat: LooseHat;
  readonly #oranges: readonly LooseOrange[];
  readonly #hatMesh: Mesh;
  readonly #orangeMeshes: readonly Mesh[];
  readonly #basket: Mesh;
  readonly #mine = new Hands(FIGURE_LOOKS.player.scale);
  readonly #left = new Vector3();
  readonly #right = new Vector3();
  readonly #matrix = new Matrix4();
  /** Whoever had their hat brought back wears it for as long as anybody looks. */
  #wearer: Folk | null = null;
  #headScale = 1;
  /** The basket: where it stands, how far it has tipped over, and whether it is full again. */
  readonly #stand = { x: 0, y: 0, z: 0, yaw: 0 };
  #placed: 'none' | 'full' | 'tipped' | 'righted' = 'none';
  #tip = 0;

  constructor(sources: FavourStageSources) {
    this.#sources = sources;
    const { lie, random, exchange, emit, voices, onGust } = sources;
    const { floorAt } = lie;
    this.#hat = new LooseHat(lie, random);
    this.#oranges = Array.from(
      { length: ORANGE_CONFIG.count },
      (_, index) => new LooseOrange(index, lie, random),
    );
    const says = (line: WordLine, tone: 'cross' | 'kind') => (owner: Spot) => {
      const person = sources.folk.find((each) => each === owner);
      voices.say({ who: person ? voiceOf(person) : 'co', line, tone }, CONFIG.calls);
    };
    const [lostHat, hatBack] = [says('hat', 'kind'), says('hat-back', 'kind')];
    const [lostOranges, orangesBack] = [says('oranges', 'kind'), says('oranges-back', 'kind')];
    const hat = new Favour({
      ...{ kind: HAT, things: [this.#hat], exchange, floorAt, emit },
      onLost: (owner) => {
        this.#wearer = null;
        onGust(owner);
        lostHat(owner);
      },
      onBack: (owner) => {
        this.#dress(sources.folk.find((each) => each === owner) ?? null);
        hatBack(owner);
      },
    });
    const oranges = new Favour({
      ...{ kind: ORANGES, things: this.#oranges, exchange, floorAt, emit },
      onLost: (owner) => {
        this.#placed = 'tipped';
        lostOranges(owner);
      },
      onBack: (owner) => {
        this.#placed = 'righted';
        orangesBack(owner);
      },
    });
    this.pastimes = [hat, oranges];
    this.chances = [
      this.#chance('hat', hat, () => this.#beginHat(hat)),
      this.#chance('oranges', oranges, () => this.#beginOranges(oranges)),
    ];
    const paint = new MeshLambertMaterial({ vertexColors: true });
    const show = (parts: ColoredPart[], name: string): Mesh => {
      const mesh = new Mesh(mergeColoredParts(parts), paint);
      mesh.name = name;
      mesh.castShadow = true;
      mesh.visible = false;
      this.object.add(mesh);
      return mesh;
    };
    this.#hatMesh = show(createLeafHat(), 'loose-hat');
    this.#hatMesh.rotation.order = 'YXZ';
    this.#basket = show(createFruitBasket(), 'orange-basket');
    this.#basket.rotation.order = 'YXZ';
    const orange = mergeColoredParts(createOrange(ORANGE_CONFIG.radius));
    this.#orangeMeshes = this.#oranges.map(() => {
      const mesh = new Mesh(orange, paint);
      mesh.rotation.order = 'YXZ';
      mesh.castShadow = true;
      this.object.add(mesh);
      return mesh;
    });
    this.object.name = 'favours';
  }

  /** Whether the player holds the hat in their left hand; or has both arms full of oranges. */
  get holds(): boolean {
    return this.pastimes[0].carried > 0;
  }

  get hugs(): boolean {
    return this.pastimes[1].carried > 0;
  }

  step(dt: number): void {
    const tipped = this.#placed === 'tipped' ? 1 : 0;
    this.#tip = MathUtils.damp(this.#tip, tipped, 9, dt);
    const { sees, player } = this.#sources;
    const gone = (spot: Spot): boolean =>
      Math.hypot(player.x - spot.x, player.z - spot.z) > CONFIG.leaves && !sees(spot.x, spot.z);
    if (this.#wearer && (!this.#wearer.atWork || (!this.pastimes[0].on && gone(this.#wearer))))
      this.#wearer = null;
    if (this.#placed !== 'none' && !this.pastimes[1].on && gone(this.#stand)) this.#placed = 'none';
  }

  update(alpha: number, time: number): void {
    const { player, pose } = this.#sources;
    const { object } = this.#mine;
    if (this.holds || this.hugs) {
      object.position.lerpVectors(player.previousPosition, player.position, alpha);
      object.rotation.y = player.facingAt(alpha);
      this.#mine.take(pose);
    }
    this.#showHat(alpha, time);
    this.#showOranges(alpha);
  }

  cull(): void {
    // A hat and a few oranges, wherever the player is.
  }

  describe(info: Record<string, number | string | boolean>): void {
    const [hat, oranges] = this.pastimes;
    info['hat.state'] = hat.on ? (hat.waits ? 'waits' : this.#hat.state) : '';
    info['hat.x'] = this.#hat.x;
    info['hat.z'] = this.#hat.z;
    info['oranges.held'] = oranges.held;
    info['oranges.on'] = oranges.on;
    const owner = hat.owner ?? oranges.owner;
    info['favour.x'] = owner?.x ?? 0;
    info['favour.z'] = owner?.z ?? 0;
  }

  reset(): void {
    this.#wearer = null;
    this.#placed = 'none';
  }

  dispose(): void {
    // Everything here goes with the scene.
  }

  #chance(id: ChanceId, favour: Favour, begin: () => boolean): Chance {
    return {
      id,
      get on() {
        return favour.on;
      },
      begin,
    };
  }

  #beginHat(favour: Favour): boolean {
    const { sees } = this.#sources;
    // Nobody sees a hat come out of nowhere; from far off nobody could tell.
    const person = this.#somebody(
      (each) =>
        createFolkLook(each.placement).hat === 'none' &&
        (!sees(each.x, each.z) || this.#away(each) > 18) &&
        this.#hat.canFly(each),
    );
    if (!person) return false;
    this.#hat.wear();
    this.#dress(person);
    favour.begin(person, () => ({ x: person.x, y: person.y + 1.35, z: person.z }));
    return true;
  }

  #beginOranges(favour: Favour): boolean {
    const { lie, sees } = this.#sources;
    let [x, z] = [0, 0];
    const person = this.#somebody((each) => {
      if (each.walking || (sees(each.x, each.z) && this.#away(each) < 14)) return false;
      for (const side of [1, -1]) {
        x = each.x + Math.cos(each.yaw) * BASKET.aside * side;
        z = each.z - Math.sin(each.yaw) * BASKET.aside * side;
        if (lie.isFree(x, z, 0.2, each.y)) return true;
      }
      return false;
    });
    if (!person) return false;
    const stand = this.#stand;
    [stand.x, stand.y, stand.z, stand.yaw] = [x, lie.floorAt(x, z), z, person.yaw];
    this.#placed = 'full';
    this.#tip = 0;
    favour.begin(person, () => ({ x, y: stand.y + BASKET.up, z }));
    return true;
  }

  /** One of those who are about near the player, by chance. */
  #somebody(suits: (person: Folk) => boolean): Folk | null {
    const { folk, random } = this.#sources;
    const { least, most } = CONFIG.person;
    const from = Math.floor(random() * folk.length);
    for (let index = 0; index < folk.length; index += 1) {
      const person = folk[(from + index) % folk.length];
      if (!person?.atWork) continue;
      const { child, robe, task } = person.placement;
      if (child === true || robe !== undefined || !FREE.includes(task)) continue;
      const far = this.#away(person);
      if (far < least || far > most || !suits(person)) continue;
      return person;
    }
    return null;
  }

  #away({ x, z }: Spot): number {
    const { player } = this.#sources;
    return Math.hypot(x - player.x, z - player.z);
  }

  #dress(person: Folk | null): void {
    this.#wearer = person;
    if (person) this.#headScale = createFolkLook(person.placement).headScale;
  }

  #showHat(alpha: number, time: number): void {
    const [mesh, hat, favour] = [this.#hatMesh, this.#hat, this.pastimes[0]];
    const { position, rotation } = mesh;
    mesh.scale.setScalar(1);
    if (this.#wearer) {
      const hands = this.#sources.handsOf(this.#wearer, alpha, time);
      mesh.visible = hands !== null;
      if (!hands) return;
      this.#matrix
        .makeRotationX(ON_HEAD.tip)
        .setPosition(0, ON_HEAD.up * this.#headScale, ON_HEAD.back);
      this.#matrix.premultiply(hands.head);
      this.#matrix.decompose(position, mesh.quaternion, mesh.scale);
      mesh.scale.multiplyScalar(this.#headScale * 1.06);
      return;
    }
    if (favour.carried > 0) {
      mesh.visible = this.#sources.shows();
      const yaw = this.#mine.object.rotation.y;
      this.#mine.at(-1, position);
      position.x -= Math.cos(yaw) * IN_HAND.aside;
      position.z += Math.sin(yaw) * IN_HAND.aside;
      position.y -= IN_HAND.below;
      // By its brim, the top of it turned away from the leg.
      rotation.set(0, yaw, Math.PI / 2 - 0.25);
      return;
    }
    mesh.visible = favour.on && (hat.state === 'moving' || hat.state === 'lying');
    if (!mesh.visible) return;
    position.set(
      lerp(hat.previousX, hat.x, alpha),
      lerp(hat.previousY, hat.y, alpha) + 0.02 + hat.tilt * 0.3,
      lerp(hat.previousZ, hat.z, alpha),
    );
    rotation.set(hat.tilt * 1.2, hat.turn, hat.tilt * 0.5);
  }

  #showOranges(alpha: number): void {
    const favour = this.pastimes[1];
    const basket = this.#basket;
    const { x, y, z, yaw } = this.#stand;
    basket.visible = this.#placed !== 'none';
    basket.position.set(x, y + Math.sin(this.#tip * Math.PI * 0.5) * 0.16, z);
    basket.rotation.set(this.#tip * BASKET.tips, yaw, 0);
    this.#mine.at(-1, this.#left);
    this.#mine.at(1, this.#right).add(this.#left).multiplyScalar(0.5);
    const facing = this.#mine.object.rotation.y;
    let held = 0;
    this.#oranges.forEach((orange, index) => {
      const mesh = this.#orangeMeshes[index];
      if (!mesh) return;
      const { position, rotation } = mesh;
      const inside = this.#placed === 'full' || this.#placed === 'righted';
      mesh.visible = inside;
      const [inX, inY, inZ] = FILLED[index] ?? [0, 0, 0];
      if (inside) {
        // One of them the player has been given.
        mesh.visible = this.#placed === 'full' || index < this.#oranges.length - 1;
        position.set(x + inX, y + inY, z + inZ);
        rotation.set(0, index, 0);
      } else if (favour.carried > 0 && orange.state === 'held') {
        const [right, up, ahead] = ORANGE_PILE[held] ?? ORANGE_PILE[0];
        held += 1;
        mesh.visible = this.#sources.shows();
        position.copy(this.#right);
        position.x += Math.cos(facing) * right - Math.sin(facing) * ahead;
        position.z += -Math.sin(facing) * right - Math.cos(facing) * ahead;
        position.y += up + 0.06;
        rotation.set(0, facing + index, 0);
      } else if (favour.on && (orange.state === 'moving' || orange.state === 'lying')) {
        mesh.visible = true;
        position.set(
          lerp(orange.previousX, orange.x, alpha),
          lerp(orange.previousY, orange.y, alpha),
          lerp(orange.previousZ, orange.z, alpha),
        );
        rotation.set(-orange.rolled / ORANGE_CONFIG.radius, orange.yaw, 0);
      }
    });
  }
}

/** How one speaks to them, by what they look like. */
function voiceOf({ placement }: Folk): 'co' | 'chu' | 'ba' | 'ong' {
  const { hair, top } = createFolkLook(placement);
  const woman = LONG_HAIR.includes(hair) || top === 'blouse' || top === 'tunic';
  if (placement.old === true) return woman ? 'ba' : 'ong';
  return woman ? 'co' : 'chu';
}
