import { Group, Vector3, type Camera } from 'three';
import { Hearts } from '../Effects/Hearts';
import { HeadSigns } from '../Markers/HeadSigns';
import type { Dog } from './Dog';

/** Over its ears; and on its hind legs a dog is so much taller. */
const ABOVE = 0.34;
/** From farther off than this a sign grows along, up to so much, or nobody could read it. */
const READABLE = { from: 7, most: 2.2 } as const;
/** For the fish a dog has a heart to spare every so often. */
const LOVES = { first: 0.8, every: 3.4 } as const;
/** Slower than this it is where it wanted to be. */
const SETTLED = 0.15;

/**
 * What goes on in the head of a dog on duty, for whoever sneaks by: a sign once its ears are up, and
 * hearts for the fish. Those that sleep have their letters from `Slumber`.
 */
export class DogThoughts {
  readonly object = new Group();
  readonly #signs = new HeadSigns();
  readonly #hearts = new Hearts();
  readonly #at = new Vector3();
  #listens = 0;
  #begs = 0;
  /** Seconds since the last frame. */
  #passed = 0;

  constructor() {
    this.object.name = 'dog-thoughts';
    this.object.add(this.#signs.object, this.#hearts.object);
  }

  step(dt: number, { brain, body }: Dog): void {
    this.#listens = brain.state === 'LISTEN' ? this.#listens + dt : 0;
    const before = this.#begs;
    this.#begs = brain.state === 'BEG' && body.speed < SETTLED ? before + dt : 0;
    const { first, every } = LOVES;
    const loves = Math.floor((this.#begs - first) / every);
    if (this.#begs > 0 && loves > Math.floor((before - first) / every)) this.#hearts.start();
    this.#passed += dt;
  }

  /** `at` is where its paws are, `size` how large it is. */
  draw(at: Readonly<Vector3>, height: number, camera: Camera): void {
    const away = at.distanceTo(camera.position);
    const size = Math.min(Math.max(away / READABLE.from, 1), READABLE.most);
    this.#at.set(at.x, at.y + height + ABOVE, at.z);
    const what = this.#listens > 0 ? 'alarmed' : null;
    this.#signs.update(what, this.#at, this.#listens, camera, size * 0.8);
    const { object } = this.#hearts;
    object.position.copy(this.#at);
    object.scale.setScalar(size);
    this.#hearts.update(this.#passed, 0, camera);
    this.#passed = 0;
  }
}
