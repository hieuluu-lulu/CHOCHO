import { DoubleSide, Group, MathUtils, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import { FIGURE_LOOKS } from '../../../data/figureLooks';
import { cageFrom } from '../../../data/livestock';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import { ORANGE_CONFIG } from '../../../data/chances';
import type { Exchange, Goods, Passing } from '../../pastimes/Exchange';
import { GIFT_HANDLE, giftParts } from '../../world/kit/gifts';
import { LENT_RING, RING_WAIST, swimRingParts } from '../../world/kit/bathing';
import { createLeafHat, createOrange, ORANGE_PILE } from '../Chances/props';
import { Hands } from '../Figure/Hands';
import {
  BASKET_FOOT,
  basketParts,
  CRUSHED,
  HEAP,
  leafParts,
  PARCEL,
  parcelParts,
} from '../Player/backLoads';
import type { PlayerPose } from '../Player/PlayerAnimator';
import { BREEDER_STALL } from '../../world/kit/breederStall';
import { CAGE_SHAPE } from '../Stock/cageModel';
import { HandCage } from '../Stock/HandCage';
import {
  creelParts,
  envelopeParts,
  greensParts,
  HANDFUL,
  noteParts,
  NOTES,
  notesFor,
  type Note,
} from './tradeGoods';

/** How a thing is held in two hands: its foot so far below them, and its middle so far ahead. */
interface Grip {
  readonly below: number;
  readonly ahead: number;
}
const GIFT_GRIP: Grip = { below: 0.08, ahead: 0.12 };
const GRIPS: Readonly<Record<Goods, Grip>> = {
  notes: { below: -0.02, ahead: 0.05 },
  lixi: { below: 0.02, ahead: 0.05 },
  creel: { below: 0.13, ahead: 0.12 },
  greens: { below: 0.04, ahead: 0.14 },
  basket: { below: 0.24, ahead: 0.16 },
  parcel: { below: 0.13, ahead: 0.1 },
  dented: { below: 0.1, ahead: 0.1 },
  // Upright, held by its lower half: whoever holds it out looks through it.
  ring: { below: -0.16, ahead: 0.06 },
  hat: { below: 0.02, ahead: 0.2 },
  oranges: { below: -0.04, ahead: 0.06 },
  // By its bail, with both hands.
  cage: { below: CAGE_SHAPE.grip, ahead: 0.08 },
  rope: { below: 0, ahead: 0.05 },
  sweets: GIFT_GRIP,
  fruit: GIFT_GRIP,
  flowers: GIFT_GRIP,
};
/** What is kept in a pocket. */
const isSmall = (goods: Goods): boolean => goods === 'notes' || goods === 'lixi';
/** The foot of a parcel on somebody's back. */
const PARCEL_FOOT = [0, PARCEL.y - PARCEL.height / 2, PARCEL.z] as const;
/** Where things come from and go to: the hip, and the back; from the hips up, to the right. */
const HIP = [0.18, -0.02, -0.06] as const;
const SIDE = [0.27, -0.12, 0.02] as const;
/** What is held against the chest with both arms; and a hat goes back onto a head, over the mouth. */
const CHEST = [0, 0.16, -0.32] as const;
const CROWN = 0.24;
/** On its way to the back a thing goes round the side of somebody. */
const ROUND = { aside: 0.36, up: 0.1 } as const;
/** Behind a table things go out of sight; in the open they are put down beside whoever got them. */
const UNDER = { y: 0.42, ahead: 0.18 } as const;
const BESIDE = { aside: 0.52, ahead: 0.05 } as const;
/** Whoever lends swim rings takes them off a rack to their right. */
const RACK = { aside: 0.7, y: 1.1 } as const;
/** On its way to the waist one goes over the head. */
const OVER_HEAD = 0.72;
/** What was put down is gone once one is this far away. */
const FORGOTTEN = 26;
/** How quickly another basket is held up. */
const SHOW_RATE = 11;
/** A swim ring lies flat on the water, and is held upright in the hands. */
const UPRIGHT = Math.PI / 2;
const { lerp } = MathUtils;

/**
 * Shows what goes from hand to hand: it is brought up from wherever its owner had it, held in both
 * hands, let go of, and put away. What is only held up to be looked at is shown here as well.
 */
export class ExchangeView {
  readonly object = new Group();
  readonly #exchange: Exchange;
  readonly #material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  readonly #mine = new Hands(FIGURE_LOOKS.player.scale);
  readonly #things = new Map<Goods, Group>();
  readonly #notes = new Map<Note, Mesh['geometry']>();
  readonly #fan: Mesh[] = [];
  readonly #leaves: Mesh;
  /** A bamboo cage on its way, with whoever sits in it. */
  readonly #cage = new HandCage();
  /** A parcel that somebody has put down beside them, and where it lies. */
  readonly #laid: Mesh;
  readonly #ground = new Vector3();
  #laying = false;
  readonly #from = new Vector3();
  readonly #to = new Vector3();
  readonly #spot = new Vector3();
  /** Whether those in the cage are grown ones, which she keeps. */
  #grown = false;
  /** What is held up, and how far it is. */
  #offer: Goods | null = null;
  #raised = 0;
  #time = 0;

  constructor(exchange: Exchange) {
    this.#exchange = exchange;
    this.object.name = 'exchange';
    this.#leaves = this.#mesh(leafParts());
    this.#laid = this.#mesh(parcelBox());
    this.#laid.name = 'laid-parcel';
    this.#laid.visible = false;
    this.object.add(this.#laid);
  }

  /**
   * Poses everything for a player at `feet`, facing `yaw`, in their pose; `theirs` are the hands
   * of whoever they deal with, null if there is nobody to be seen.
   */
  update(
    feet: Readonly<Vector3>,
    yaw: number,
    pose: PlayerPose,
    theirs: Hands | null,
    time: number,
  ): void {
    const seconds = Math.max(time - this.#time, 0);
    this.#time = time;
    if (this.#laid.visible && this.#laid.position.distanceTo(feet) > FORGOTTEN)
      this.#laid.visible = false;
    for (const thing of this.#things.values()) thing.visible = false;
    if (!this.#laying && this.#laid.visible) this.#laid.position.lerp(this.#ground, 0.3);
    this.#laying = false;
    const { passing, offer, dealer } = this.#exchange;
    // Another one is held up as soon as the last one is down.
    const same = offer !== null && offer === this.#offer;
    this.#raised = MathUtils.damp(this.#raised, same ? 1 : 0, SHOW_RATE, seconds);
    if (!same && (this.#raised < 0.12 || this.#offer === null)) this.#offer = offer;
    if (!dealer || !theirs) return;
    if (passing) {
      this.#mine.object.position.copy(feet);
      this.#mine.object.rotation.y = yaw;
      this.#mine.take(pose);
      this.#pass(passing, theirs, yaw, dealer.sells);
      // Whoever holds up a chick has it in her hands already: see `StallView`.
    } else if (this.#offer && this.#offer !== 'cage') this.#holdUp(this.#offer, theirs, time);
  }

  /** The seller turns a basket this way and that. */
  #holdUp(goods: Goods, theirs: Hands, time: number): void {
    const thing = this.#thing(goods, 1);
    const yaw = theirs.object.rotation.y;
    this.#held(goods, theirs, yaw, thing.position);
    thing.position.y -= (1 - this.#raised) * 0.5;
    thing.rotation.set(0, yaw + Math.sin(time * 1.7) * 0.5, 0);
    thing.scale.setScalar(Math.min(this.#raised * 1.6, 1));
    thing.visible = this.#raised > 0.05;
  }

  #pass(
    { goods, amount, from, lift, given, stow }: Passing,
    theirs: Hands,
    yaw: number,
    sells: boolean,
  ): void {
    const thing = this.#thing(goods, amount);
    const mine = from === 'player';
    const [giver, taker] = mine ? [this.#mine, theirs] : [theirs, this.#mine];
    const towards = theirs.object.rotation.y;
    this.#held(goods, giver, mine ? yaw : towards, this.#from);
    this.#held(goods, taker, mine ? towards : yaw, this.#to);
    const { position, rotation, scale } = thing;
    thing.visible = true;
    rotation.set(goods === 'ring' ? UPRIGHT : 0, yaw, 0);
    const box = goods === 'parcel' || goods === 'dented';
    this.#laying = mine && box && !sells && stow > 0;
    // From where the giver had it, or to where the taker puts it: whichever it is just now.
    const away = Math.max(1 - lift, stow);
    const owner = stow > 0 ? !mine : mine;
    position.lerpVectors(this.#from, this.#to, given);
    scale.setScalar(1);
    if (away < 1e-3) return;
    if (owner) this.#fromPlayer(goods, thing, yaw, away);
    else this.#fromDealer(goods, thing, theirs, sells, away);
    if (this.#laying) this.#putDown(thing, goods === 'dented');
  }

  /** On the player: on their back, in their left hand, on their hip or in a pocket. */
  #fromPlayer(goods: Goods, { position, rotation, scale }: Group, yaw: number, away: number): void {
    const spot = this.#spot;
    if (isSmall(goods)) {
      position.lerp(this.#mine.body(spot.set(...HIP)), away);
      scale.setScalar(lerp(1, 0.15, away));
    } else if (goods === 'ring') {
      position.lerp(this.#mine.body(spot.set(0, RING_WAIST, 0)), away);
      position.y += Math.sin(away * Math.PI) * OVER_HEAD;
      rotation.x = (1 - away) * UPRIGHT;
    } else if (goods === 'oranges') position.lerp(this.#mine.body(spot.set(...CHEST)), away);
    else if (goods === 'creel' || goods === 'greens')
      position.lerp(this.#mine.body(spot.set(...SIDE)), away);
    else if (goods === 'basket' || goods === 'parcel' || goods === 'dented') {
      const [x, y, z] = goods === 'basket' ? BASKET_FOOT : PARCEL_FOOT;
      position.lerp(this.#mine.body(spot.set(x, y, z)), away);
      const round = Math.sin(away * Math.PI);
      position.x += Math.cos(yaw) * ROUND.aside * round;
      position.z -= Math.sin(yaw) * ROUND.aside * round;
      position.y += ROUND.up * round;
    } else {
      this.#mine.at(-1, spot);
      spot.y -= goods === 'cage' ? CAGE_SHAPE.grip : GIFT_HANDLE;
      position.lerp(spot, away);
      if (goods !== 'cage') rotation.y = yaw + (Math.PI / 2) * away;
    }
  }

  /** With whoever trades: behind the table, or on the ground beside them; money in a pocket. */
  #fromDealer(
    goods: Goods,
    { position, scale }: Group,
    theirs: Hands,
    sells: boolean,
    away: number,
  ): void {
    const spot = this.#spot;
    const { x, y, z } = theirs.object.position;
    const yaw = theirs.object.rotation.y;
    if (isSmall(goods)) {
      position.lerp(theirs.body(spot.set(...HIP)), away);
      scale.setScalar(lerp(1, 0.15, away));
      return;
    }
    if (goods === 'hat') {
      theirs.mouth(spot);
      spot.set((spot.x + x) / 2, spot.y + CROWN, (spot.z + z) / 2);
      position.lerp(spot, away);
      return;
    }
    if (goods === 'ring') {
      const { aside, y: up } = RACK;
      position.lerp(spot.set(x + Math.cos(yaw) * aside, y + up, z - Math.sin(yaw) * aside), away);
      return;
    }
    if (goods === 'cage') {
      // From the ground beside her stool, and back to it.
      const { given, packs } = BREEDER_STALL;
      const at = this.#exchange.passing?.from === 'player' && this.#grown ? given : packs;
      const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
      position.lerp(spot.set(x + at.x * cos + at.z * sin, y, z - at.x * sin + at.z * cos), away);
      return;
    }
    if (sells) {
      const { ahead } = UNDER;
      spot.set(x - Math.sin(yaw) * ahead, y + UNDER.y, z - Math.cos(yaw) * ahead);
      position.lerp(spot, away);
      scale.setScalar(Math.min((1 - away) * 2.4, 1));
      return;
    }
    const { aside, ahead } = BESIDE;
    spot.set(
      x + Math.cos(yaw) * aside - Math.sin(yaw) * ahead,
      y,
      z - Math.sin(yaw) * aside - Math.cos(yaw) * ahead,
    );
    position.lerp(spot, away);
    this.#ground.copy(spot);
  }

  /** It stays there after they have paid for it. */
  #putDown(thing: Group, crushed: boolean): void {
    const laid = this.#laid;
    thing.visible = false;
    laid.visible = true;
    shape(laid, crushed);
    laid.position.copy(thing.position);
    laid.rotation.y = thing.rotation.y;
  }

  /** In both hands of somebody. */
  #held(goods: Goods, hands: Hands, yaw: number, out: Vector3): void {
    const { below, ahead } = GRIPS[goods];
    hands.at(-1, out).add(hands.at(1, this.#spot)).multiplyScalar(0.5);
    out.x -= Math.sin(yaw) * ahead;
    out.z -= Math.cos(yaw) * ahead;
    out.y -= below;
  }

  /** What it looks like, for so much of it. */
  #thing(goods: Goods, amount: number): Group {
    let thing = this.#things.get(goods);
    if (!thing) {
      thing = new Group();
      thing.name = `trade-${goods}`;
      thing.rotation.order = 'YXZ';
      this.#build(goods, thing);
      this.#things.set(goods, thing);
      this.object.add(thing);
    }
    if (goods === 'notes') this.#spread(amount);
    if (goods === 'cage') {
      const cage = cageFrom(amount);
      this.#cage.fill(cage);
      this.#grown = cage?.grown === true;
    }
    if (goods === 'oranges')
      thing.children.forEach((orange, index) => {
        orange.visible = index < amount;
      });
    if (goods === 'basket') {
      this.#leaves.visible = amount > 0;
      this.#leaves.position.y = lerp(HEAP.least, HEAP.most, amount) - BASKET_FOOT[1];
      const wide = lerp(0.72, 1.06, amount);
      this.#leaves.scale.set(wide, 1, wide);
    }
    return thing;
  }

  #build(goods: Goods, thing: Group): void {
    switch (goods) {
      case 'notes':
        for (let index = 0; index < HANDFUL; index += 1) {
          const note = new Mesh(this.#printed(NOTES[0]), this.#material);
          this.#fan.push(note);
          thing.add(note);
        }
        break;
      case 'lixi':
        thing.add(this.#mesh(envelopeParts()));
        break;
      case 'creel':
        thing.add(this.#mesh(creelParts()));
        break;
      case 'greens':
        thing.add(this.#mesh(greensParts()));
        break;
      case 'basket': {
        const basket = this.#mesh(basketParts(false));
        basket.position.set(-BASKET_FOOT[0], -BASKET_FOOT[1], -BASKET_FOOT[2]);
        thing.add(basket, this.#leaves);
        break;
      }
      case 'parcel':
      case 'dented': {
        const box = this.#mesh(parcelBox());
        shape(box, goods === 'dented');
        thing.add(box);
        break;
      }
      case 'ring':
        thing.add(this.#mesh(swimRingParts(LENT_RING)));
        break;
      case 'hat':
        thing.add(this.#mesh(createLeafHat()));
        break;
      case 'oranges':
        for (const [x, y, z] of ORANGE_PILE) {
          const orange = this.#mesh(createOrange(ORANGE_CONFIG.radius));
          orange.position.set(x, y, z);
          thing.add(orange);
        }
        break;
      case 'cage':
        this.#cage.stand(0, 0, 0, 0);
        this.#cage.object.visible = true;
        thing.add(this.#cage.object);
        break;
      // From the hand of whoever has it to the pig: see `StallShow`.
      case 'rope':
        break;
      case 'sweets':
      case 'fruit':
      case 'flowers':
        thing.add(this.#mesh(giftParts(goods)));
        break;
    }
  }

  /** Notes in a fan, leaning back towards whoever counts them. */
  #spread(amount: number): void {
    const notes = notesFor(amount);
    this.#fan.forEach((mesh, index) => {
      const note = notes[index];
      mesh.visible = note !== undefined;
      if (!note) return;
      mesh.geometry = this.#printed(note);
      // They are held at one end, and spread out from there.
      const turn = (index - (notes.length - 1) / 2) * -0.32;
      mesh.rotation.set(-0.7, 0, turn);
      mesh.position.set(0, 0, index * 0.006);
    });
  }

  #printed(note: Note): Mesh['geometry'] {
    let geometry = this.#notes.get(note);
    if (!geometry) {
      geometry = mergeColoredParts(noteParts(note));
      this.#notes.set(note, geometry);
    }
    return geometry;
  }

  #mesh(parts: Parameters<typeof mergeColoredParts>[0]): Mesh {
    const mesh = new Mesh(mergeColoredParts(parts), this.#material);
    mesh.castShadow = true;
    return mesh;
  }

  dispose(): void {
    this.object.traverse((child) => {
      if (child instanceof Mesh) (child as Mesh).geometry.dispose();
    });
    this.#leaves.geometry.dispose();
    this.#cage.dispose();
    for (const geometry of this.#notes.values()) geometry.dispose();
    this.#material.dispose();
  }
}

/** A parcel without its straps, standing on its origin. */
function parcelBox(): ReturnType<typeof parcelParts> {
  const [, foot, back] = PARCEL_FOOT;
  return parcelParts(false).map(({ y = 0, z = 0, ...part }) => ({
    ...part,
    y: y - foot,
    z: z - back,
  }));
}

/** A box, or what a dog has left of it. */
function shape(box: Mesh, crushed: boolean): void {
  const { wide, high, deep, tilt } = CRUSHED;
  if (crushed) box.scale.set(wide, high, deep);
  else box.scale.setScalar(1);
  box.rotation.z = crushed ? tilt * 0.3 : 0;
}
