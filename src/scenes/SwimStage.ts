import { Group } from 'three';
import { DustPuffs } from '../game/entities/Effects/DustPuffs';
import type { Folk } from '../game/entities/Folk/Folk';
import { slapOf } from '../game/entities/Folk/bathing';
import type { PlayerAnimator } from '../game/entities/Player/PlayerAnimator';
import type { PlayerController } from '../game/entities/Player/PlayerController';
import { WaterRings } from '../game/entities/River/WaterRings';
import type { SoundDirector } from '../game/systems/SoundDirector';
import type { Surf } from '../game/world/Area';

export interface SwimSources {
  readonly surf: Surf;
  readonly player: PlayerController;
  readonly animator: PlayerAnimator;
  readonly now: () => number;
  /** Children who splash about in the shallows. */
  readonly splashing: readonly Folk[];
  /** Whether the player sits on something, and has their feet out of the water. */
  readonly seated: () => boolean;
}

/** Sea water with the light in it. */
const DROPS = '#E4F3F1';
/** Meters and seconds. */
const SWIM = {
  /** Rings spread this wide for so long. */
  ring: { time: 1.25, size: 1.15, count: 18 },
  /** Whoever wades leaves a ring behind at every so many meters, where it is deeper than this. */
  wade: { every: 0.75, depth: 0.12 },
  /** Falling in from higher than a hop makes a splash, a bigger one from the tower. */
  plunge: { least: 1.2, full: 8, drops: [7, 22], size: [0.2, 0.36] },
  /** Children are seen to splash from this far, and heard from half as far. */
  seen: 40,
} as const;

/** What the sea does with whoever is in it: rings, drops, and what is heard of them. */
export class SwimStage {
  readonly object = new Group();
  readonly #sources: SwimSources;
  readonly #sounds: SoundDirector;
  readonly #drops: DustPuffs;
  readonly #rings = new WaterRings('sea-rings', SWIM.ring.count, SWIM.ring);
  readonly #random: () => number;
  #stroke = 0;
  #waded = 0;
  /** How fast the player was falling a step ago, towards deep water; 0 on their feet. */
  #falling = 0;
  readonly #slaps: number[];

  constructor(sources: SwimSources, sounds: SoundDirector, random: () => number) {
    this.#sources = sources;
    this.#sounds = sounds;
    this.#random = random;
    this.#drops = new DustPuffs(random, DROPS);
    this.#slaps = sources.splashing.map(slapOf);
    this.object.name = 'swim';
    this.object.add(this.#drops.object, this.#rings.object);
  }

  /** One simulation step, after everybody has moved. */
  step(dt: number): void {
    this.#drops.step(dt);
    this.#followPlayer(dt);
    this.#followChildren();
  }

  /** Poses drops and rings on the water as it lies now. */
  update(): void {
    const { surf, now } = this.#sources;
    const time = now();
    this.#drops.update();
    this.#rings.update(time, (x, z) => surf.heightAt(x, z, time));
  }

  /** The player was put somewhere else. */
  reset(): void {
    this.#falling = 0;
    this.#stroke = Math.floor(this.#sources.animator.strokes);
  }

  #followPlayer(dt: number): void {
    const { player, animator, seated } = this.#sources;
    const { x, z } = player.position;
    const { depth } = player;
    if (player.swimming && this.#falling > SWIM.plunge.least) this.#plunge(this.#falling);
    this.#falling = player.plunging ? -player.velocity.y : 0;

    const stroke = Math.floor(animator.strokes);
    const pulled = stroke !== this.#stroke;
    this.#stroke = stroke;
    if (seated() || depth <= SWIM.wade.depth) return;
    const speed = player.horizontalSpeed;
    if (player.swimming) {
      if (!pulled) return;
      const fast = speed > 2;
      this.#ring(x, z, fast ? 1 : 0.8);
      this.#sounds.near('step-water', {
        gain: speed < 0.4 ? 0.25 : fast ? 0.8 : 0.5,
        rate: this.#sounds.vary(0.16) * 0.86,
      });
      // The feet beat up the water behind whoever is in a hurry.
      if (!fast) return;
      const [behindX, behindZ] = [Math.sin(player.facing), Math.cos(player.facing)];
      this.#burst(x + behindX * 0.75, z + behindZ * 0.75, 4, 0.16);
      this.#burst(x - behindX * 0.7, z - behindZ * 0.7, 2, 0.12);
      return;
    }
    if (!player.grounded) return;
    this.#waded += speed * dt;
    if (this.#waded < SWIM.wade.every) return;
    this.#waded = 0;
    this.#ring(x, z, 0.62);
    if (speed > 3) this.#burst(x, z, 3, 0.16);
  }

  /** Tùm! */
  #plunge(speed: number): void {
    const { least, full, drops, size } = SWIM.plunge;
    const hard = Math.min((speed - least) / (full - least), 1);
    const { x, z } = this.#sources.player.position;
    this.#burst(
      x,
      z,
      Math.round(drops[0] + (drops[1] - drops[0]) * hard),
      size[0] + (size[1] - size[0]) * hard,
    );
    this.#ring(x, z, 1.1 + hard);
    this.#ring(x, z, 0.7 + hard * 0.6);
    this.#sounds.near('splash', { gain: 0.6 + 0.4 * hard, rate: 1.1 - hard * 0.3 });
  }

  /** They slap the water with both hands, and shriek without a sound. */
  #followChildren(): void {
    const { splashing, player } = this.#sources;
    splashing.forEach((child, index) => {
      const slap = slapOf(child);
      if (slap === this.#slaps[index]) return;
      this.#slaps[index] = slap;
      const away = Math.hypot(child.x - player.position.x, child.z - player.position.z);
      if (away > SWIM.seen) return;
      const [x, z] = [child.x - Math.sin(child.yaw) * 0.5, child.z - Math.cos(child.yaw) * 0.5];
      this.#burst(x, z, 5, 0.2);
      if (this.#random() < 0.5) this.#ring(x, z, 0.6);
      const choice = { gain: 0.4, key: 'bathers', every: 0.3, rate: this.#sounds.vary(0.3) };
      if (away < SWIM.seen / 2) this.#sounds.at('step-water', { x, z }, choice);
    });
  }

  #ring(x: number, z: number, size: number): void {
    this.#rings.add(x, 0, z, size);
  }

  #burst(x: number, z: number, count: number, size: number): void {
    const { surf, now } = this.#sources;
    this.#drops.burst(x, surf.heightAt(x, z, now()), z, count, size);
  }
}
