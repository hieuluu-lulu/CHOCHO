/** Nearer than this one is noticed also behind the back; farther than that nobody is made out. */
const SIGHT = { near: 3.5, far: 78 } as const;
/** Cosine of the angle on either side of where the camera looks that belongs to the picture. */
const EDGE = 0.45;

/**
 * Whether the village sleeps, and whom the player would see go to bed: nobody vanishes, or stands
 * there all at once, before anybody's eyes. Whoever goes home does it behind the player's back.
 */
export class Hush {
  /** It is the dead of night, and nothing keeps people up. Whoever knows sets it every step. */
  asleep = false;
  /** A thunderstorm drives everybody under a roof. Whoever knows sets it every step. */
  storm = false;
  /** From the first dark cloud to the last drop no boat sets out. Whoever knows sets it every step. */
  squall = false;
  /** Rain falls right now: later than people run from it. Whoever knows sets it every step. */
  wet = false;
  /** How much everybody still starts at the last clap right overhead, from 1 to 0. */
  clap = 0;
  /** The player's own eyes are shut: then everybody comes and goes at once. */
  blind = false;
  #x = 0;
  #z = 0;
  #dirX = 0;
  #dirZ = 0;
  #looks = false;

  /** The camera is here, and looks that way over the ground. */
  look(x: number, z: number, dirX: number, dirZ: number): void {
    const length = Math.hypot(dirX, dirZ);
    [this.#x, this.#z] = [x, z];
    this.#looks = length > 1e-4;
    if (this.#looks) [this.#dirX, this.#dirZ] = [dirX / length, dirZ / length];
  }

  /** Whether a spot is so far from the player that nobody could be made out there. */
  isFar(x: number, z: number): boolean {
    return this.#looks && Math.hypot(x - this.#x, z - this.#z) > SIGHT.far;
  }

  /** Whether the player would miss somebody there all at once: they need only turn round to look. */
  misses(x: number, z: number): boolean {
    return !this.blind && !this.isFar(x, z);
  }

  /** Whether somebody at a spot is in the picture, or would be if nothing stood in between. */
  sees(x: number, z: number): boolean {
    if (this.blind) return false;
    // Nobody knows where the player looks: then anything may be seen.
    if (!this.#looks) return true;
    const [dx, dz] = [x - this.#x, z - this.#z];
    const away = Math.hypot(dx, dz);
    if (away > SIGHT.far) return false;
    return away < SIGHT.near || dx * this.#dirX + dz * this.#dirZ > away * EDGE;
  }
}
