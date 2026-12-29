import { Group, Vector3 } from 'three';
import { CANAL_LEVEL } from '../../world/terrain/Channel';
import { WaterRings } from '../River/WaterRings';
import { SplashCrown } from './SplashCrown';
import { WaterDrops } from './WaterDrops';
import { WetPrints } from './WetPrints';

/** Water of a ditch, with the light in it. */
const DROPS = '#D8EFE9';
/** Rings spread this wide for so long. */
const RINGS = { time: 1.5, size: 1.05, count: 14 } as const;
/** A sandal, and the puddle that somebody leaves who stands there and drips. */
const PRINT = { long: 0.115, wide: 0.05, apart: 0.09 } as const;

/**
 * All the water that goes with a fall into a ditch, whoever it is that has fallen: the splash and
 * its rings, the mouthful that is spat out, what is shaken off, and wet footprints afterwards.
 */
export class DitchWater {
  readonly object = new Group();
  readonly #random: () => number;
  readonly #drops: WaterDrops;
  readonly #crowns = new SplashCrown(4);
  readonly #rings = new WaterRings('ditch-rings', RINGS.count, RINGS);
  readonly #prints = new WetPrints();
  readonly #from = new Vector3();
  readonly #flight = new Vector3();

  constructor(random: () => number) {
    this.#random = random;
    this.#drops = new WaterDrops(random, 190, DROPS);
    this.object.name = 'ditch-water';
    this.object.add(this.#drops.object, this.#crowns.object);
    this.object.add(this.#rings.object, this.#prints.object);
  }

  /** Ùm! `force` is 1 for whoever falls in from the edge, and more for who flies in. */
  splash(x: number, z: number, force: number): void {
    this.#crowns.rise(x, CANAL_LEVEL, z, force);
    this.#drops.burst(x, CANAL_LEVEL + 0.04, z, Math.round(44 * force), 1.75 * force);
    this.ripple(x, z, 1);
    this.ripple(x, z, 0.62);
  }

  ripple(x: number, z: number, size: number): void {
    this.#rings.add(x, CANAL_LEVEL, z, size);
  }

  /** A mouthful of it, in a neat little arc, ahead of whoever has it in their mouth. */
  spit(x: number, y: number, z: number, yaw: number, share: number): void {
    const force = 1.5 * (1 - share * 0.45);
    for (let drop = 0; drop < 2; drop += 1) {
      const aside = (this.#random() - 0.5) * 0.22;
      const [ahead, up] = [force * (0.92 + this.#random() * 0.12), force * 1.25];
      this.#from.set(x, y, z);
      this.#flight.set(
        -Math.sin(yaw) * ahead + Math.cos(yaw) * aside,
        up,
        -Math.cos(yaw) * ahead - Math.sin(yaw) * aside,
      );
      this.#drops.fling(this.#from, this.#flight, 0.024 + this.#random() * 0.012, CANAL_LEVEL);
    }
  }

  /** Off they fly, all round, from somebody who shakes themselves. */
  shake(x: number, y: number, z: number, count: number, floor: number): void {
    for (let drop = 0; drop < count; drop += 1) {
      const angle = this.#random() * Math.PI * 2;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const out = 1.1 + this.#random() * 1.3;
      this.#from.set(x + cos * 0.22, y + (this.#random() - 0.4) * 0.6, z + sin * 0.22);
      this.#flight.set(cos * out, 0.5 + this.#random() * 1.1, sin * out);
      this.#drops.fling(this.#from, this.#flight, 0.014 + this.#random() * 0.014, floor);
    }
  }

  /** And straight down, off a hem or a hat. */
  drip(x: number, y: number, z: number, floor: number): void {
    const angle = this.#random() * Math.PI * 2;
    this.#from.set(x + Math.cos(angle) * 0.2, y, z + Math.sin(angle) * 0.17);
    this.#flight.set(0, -0.1, 0);
    this.#drops.fling(this.#from, this.#flight, 0.013 + this.#random() * 0.008, floor);
  }

  /** One wet foot after the other: the left one for -1, and the right one for 1. */
  tread(x: number, y: number, z: number, yaw: number, foot: number, wet: number): void {
    const { long, wide, apart } = PRINT;
    this.#prints.add(
      x + Math.cos(yaw) * apart * foot,
      y,
      z - Math.sin(yaw) * apart * foot,
      yaw,
      long * wet,
      wide * wet,
    );
  }

  puddle(x: number, y: number, z: number): void {
    this.#prints.add(x, y, z, this.#random() * 3, 0.36, 0.29);
    this.#prints.add(x + 0.17, y, z + 0.12, this.#random() * 3, 0.17, 0.14);
  }

  step(dt: number): void {
    this.#drops.step(dt);
    this.#crowns.step(dt);
    this.#prints.step(dt);
  }

  update(time: number): void {
    this.#drops.update();
    this.#crowns.update();
    this.#prints.update();
    this.#rings.update(time);
  }

  /** The player was put somewhere else. */
  clear(): void {
    this.#drops.clear();
    this.#crowns.clear();
    this.#prints.clear();
  }
}
