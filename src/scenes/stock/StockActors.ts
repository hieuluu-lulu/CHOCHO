import { Vector3 } from 'three';
import { STOCK_CONFIG } from '../../data/livestock';
import { TOOLS, type Tool } from '../../game/entities/Player/HandTools';
import type { YardProps } from '../../game/entities/Stock/YardProps';
import type { Barnyard } from '../../game/entities/Livestock/Barnyard';
import type { BackyardPlace } from '../../game/pastimes/HomePlaces';

/** Things that one carries about in a yard, and may put down anywhere in it. */
type Portable = 'bucket' | 'empty-bucket' | 'pole';
const isPortable = (tool: Tool | null): tool is Portable =>
  tool === 'bucket' || tool === 'empty-bucket' || tool === 'pole';

/** While both hands are needed the bucket stands so far to the right, and a little behind. */
const BESIDE = { x: 0.44, z: 0.06 } as const;
/** Whoever has had nothing in their hands for so long has put it away, in seconds. */
const LETS_GO = 0.5;
/** What was put down elsewhere is back in its place once nobody is this near any more. */
const FORGOTTEN = 14;
/** The pole lies flat on the ground. */
const FLAT = { pitch: -1.55, up: 0.02 } as const;

/** Somebody in one of the yards, by what they have in their hands: the player, or a friend. */
export class StockActor {
  readonly feet = new Vector3();
  yaw = 0;
  tool: Tool | null = null;
  /** What they carry about, whether or not it is in their hands just now. */
  #carries: Portable | null = null;
  #empty = 0;
  /** Where it stands, once it is on the ground. */
  readonly #spot = new Vector3();
  #turn = 0;
  #down = false;

  /** What is not in its place in the yard, because they have it or have left it somewhere. */
  get carries(): Tool | null {
    return this.#carries;
  }

  /** `keeps`: whether they have it all the same, though both of their hands are busy. */
  step(
    dt: number,
    tool: Tool | null,
    keeps: boolean,
    place: BackyardPlace | null,
    eye: Readonly<Vector3>,
  ): void {
    this.tool = tool;
    if (isPortable(tool)) {
      this.#carries = tool;
      this.#empty = 0;
      this.#down = false;
      return;
    }
    if (this.#carries === null) return;
    if (!this.#down) this.#putDown();
    if (keeps || tool !== null) {
      this.#empty = 0;
      return;
    }
    this.#empty += dt;
    if (this.#empty < LETS_GO) return;
    // Close to where it belongs they have put it there; or else it stays where it is for now.
    if (place && this.#isHome(place)) this.#carries = null;
    else if (eye.distanceTo(this.#spot) > FORGOTTEN) this.#carries = null;
  }

  /** What they have put down stands there. */
  show(props: YardProps, floorAt: (x: number, z: number) => number): void {
    if (this.#carries === null || !this.#down) return;
    const { x, z } = this.#spot;
    const lies = this.#carries === 'pole';
    const up = lies ? FLAT.up : 0;
    props.put(this.#carries, x, floorAt(x, z) + up, z, this.#turn, lies ? FLAT.pitch : 0);
  }

  #putDown(): void {
    const { x, z } = BESIDE;
    const [sin, cos] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    this.#spot.set(this.feet.x + x * cos + z * sin, this.feet.y, this.feet.z - x * sin + z * cos);
    this.#turn = this.yaw;
    this.#down = true;
  }

  #isHome({ bran, pole }: BackyardPlace): boolean {
    const home = this.#carries === 'pole' ? pole : bran;
    return Math.hypot(this.feet.x - home.x, this.feet.z - home.z) <= STOCK_CONFIG.reach * 1.3;
  }
}

/** What is missing in each of the yards, since somebody has it. */
export class MissingThings {
  readonly tools = new Set<Tool>();
  cage = false;
  lid = 0;

  of(barn: Barnyard, actors: readonly StockActor[], cage: boolean, lid: number): this {
    this.tools.clear();
    [this.cage, this.lid] = [cage, lid];
    const { minX, maxX, minZ, maxZ } = barn.place.bounds;
    for (const { feet, tool, carries } of actors) {
      const { x, z } = feet;
      const near = x > minX - 2 && x < maxX + 2 && z > minZ - 2 && z < maxZ + 2;
      if (!near) continue;
      if (tool) this.tools.add(tool);
      if (carries) this.tools.add(carries);
    }
    return this;
  }
}

/** A tool as a friend's window tells of it. */
export const toolOf = (code: number): Tool | null => TOOLS[code - 1] ?? null;
