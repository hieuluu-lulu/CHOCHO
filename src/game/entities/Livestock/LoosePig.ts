import { MathUtils } from 'three';
import { PIG_DOINGS, type Growth, type PigDoing } from '../../../data/livestock';
import type { Spot } from '../../navigation/Spot';
import type { BackyardPlace } from '../../pastimes/HomePlaces';
import type { CollisionWorld } from '../../physics/CollisionWorld';
import { wrapAngle, yawTowards, type OnCall, type Visitor } from '../Fauna/AnimalBody';
import { BarnGround } from './BarnGround';
import { PigLead } from './PigLead';
import { PigPose } from './PigPose';
import { PigRun } from './PigRun';
import { shapeOf, StockBody } from './StockBody';

export interface LoosePigSources {
  readonly place: BackyardPlace;
  readonly world: CollisionWorld;
  readonly random: () => number;
  readonly call: OnCall;
  /** The ground of the yard, if somebody knows it already. */
  readonly ground?: BarnGround;
  /** The body of the one in this place of the sty: it is the same pig, and goes on from there. */
  readonly bodyOf?: (slot: number) => StockBody | null;
  /** That one has been in the mud. */
  readonly soil?: (slot: number) => void;
}

/** Whoever has it by the rope, or walks before it with a bucket of bran. */
export interface Leader extends Spot {
  readonly facing: number;
}

/** What the windows of friends are told of it. */
export interface ToldPig {
  /** Its place in the sty, and one more; 0 while none is out. */
  pig: number;
  x: number;
  y: number;
  z: number;
  facing: number;
  /** Its place in `PIG_DOINGS`. */
  doing: number;
}

/** In somebody's arms it lies across them: so far before their feet, and its middle so high. */
export const ARMS = { ahead: 0.33, high: 0.36 } as const;
/** Let down out of them it stands on its own feet, head first, so much farther ahead. */
export const DOWN = { ahead: 0.27 } as const;
/** How fast it gets out by the gap: at a run, and on a rope; and how far beyond that it is out. */
const OUT = { runs: 3, led: 0.9, past: 0.42 } as const;
/** Elsewhere it is where its owner says, a moment later; farther off than this it is there at once. */
const MIRROR = { damping: 13, leap: 3.5 } as const;

/** Who has it, or has not: it gets out, runs, is led, or lies in somebody's arms. */
type Course = 'leaves' | 'runs' | 'led' | 'held';

/**
 * A pig that is out of its sty: because it has broken out, or on the rope of whoever leads it to the
 * market. The window of its owner thinks for it; everywhere else it is where that one says.
 */
export class LoosePig {
  /** How high the ground of its yard is. */
  readonly ground: number;
  readonly #sources: LoosePigSources;
  readonly #barn: BarnGround;
  readonly #run: PigRun;
  readonly #lead: PigLead;
  readonly #pose: PigPose;
  #body: StockBody;
  #slot: number | null = null;
  #growth: Growth = 'half';
  #doing: PigDoing = 'stands';
  #course: Course = 'runs';
  /** What comes once it is through the gap. */
  #then: 'runs' | 'led' = 'runs';
  #isThrough = false;
  /** Whoever leads it, and whoever has it in their arms. */
  #leader: Leader | null = null;
  #arms: Spot | null = null;
  #isSoiled = false;

  constructor(sources: LoosePigSources) {
    this.#sources = sources;
    const { place, world, random, call } = sources;
    const { x, z } = place.sty.gap;
    this.ground = world.terrainHeight(x, z);
    this.#barn = sources.ground ?? new BarnGround(place, world);
    this.#run = new PigRun(this.#barn, random);
    this.#lead = new PigLead(world, this.#barn, random);
    this.#pose = new PigPose(random, call);
    this.#body = new StockBody('shoat', x, this.ground, z, 0);
  }

  get body(): StockBody {
    return this.#body;
  }

  /** Its place in the sty; null while none is out. */
  get slot(): number | null {
    return this.#slot;
  }

  get growth(): Growth {
    return this.#growth;
  }

  get doing(): PigDoing {
    return this.#doing;
  }

  /** How worn out it is from being chased, from 0 to 1. */
  get tired(): number {
    return this.#run.tired;
  }

  /** How far whoever has it in their arms has let it down, from 0 to 1; see `StockShow`. */
  lowered = 0;

  /** Over the boards of the sty and off into the yard. */
  breakOut(slot: number, growth: Growth): void {
    this.#leave(slot, growth, 'runs');
    this.#run.start(this.#body, 0);
    this.#doing = 'bolts';
    this.#sources.call('squeal', this.#body);
  }

  /** Out by the gap, calmly, on a rope. */
  takeOut(slot: number, growth: Growth): void {
    this.#leave(slot, growth, 'led');
    this.#run.calm(this.#body);
    this.#run.tired = 0;
    this.#doing = 'led';
  }

  /** Somebody throws themselves at it: they have it, it slips out of their arms, or they miss it. */
  grab(by: Spot): 'held' | 'slips' | 'missed' {
    if (this.#slot === null || this.#course === 'held') return 'missed';
    if (this.#course === 'leaves') return 'missed';
    if (this.#course === 'led') this.#course = 'runs';
    const got = this.#run.grab(this.#body, by);
    if (got === 'held') [this.#course, this.#arms, this.#doing] = ['held', by, 'held'];
    else if (got === 'slips') this.#doing = 'slips';
    if (got !== 'missed') this.#sources.call('squeal', this.#body);
    return got;
  }

  /** From now on it goes after whoever this is; null: it is left to itself again. */
  follow(leader: Leader | null): void {
    this.#leader = leader;
    if (this.#slot === null) return;
    if (this.#course === 'held') {
      if (!leader) this.#wriggleFree();
      return;
    }
    if (this.#course === 'leaves') {
      this.#then = leader ? 'led' : this.#then;
      return;
    }
    if (leader || !this.#isAtHome) {
      this.#lead.begin(this.#body, leader);
      this.#course = 'led';
      return;
    }
    this.#course = 'runs';
    this.#run.calm(this.#body);
  }

  /** Back in its sty, or given to somebody else. */
  home(): void {
    this.#slot = null;
    this.#doing = 'stands';
    this.#leader = this.#arms = null;
    this.#course = 'runs';
    this.#run.tired = 0;
  }

  /** One step in the window of its owner. `chasers`: everybody in the yard whom it runs away from. */
  step(dt: number, chasers: readonly Visitor[]): void {
    if (this.#slot === null) return;
    const body = this.#body;
    body.remember();
    switch (this.#course) {
      case 'leaves':
        this.#getOut(dt);
        break;
      case 'held':
        this.#hang(dt);
        break;
      case 'led':
        this.#lead.step(dt, body);
        this.#doing = 'led';
        break;
      case 'runs':
        this.#run.step(dt, body, chasers);
        this.#doing = this.#run.mood === 'sits' ? 'stands' : this.#run.mood;
        this.#stand(dt);
    }
    this.#getMuddy(dt);
    const run = this.#course === 'runs' ? this.#run : null;
    this.#pose.step(dt, body, this.#doing, {
      tired: this.tired,
      sits: run?.mood === 'sits',
      roots: this.#course === 'led' && this.#lead.isRooting,
      pulled: this.#course === 'led' ? this.#lead.pulled : 0,
      bump: run?.bump ?? 0,
      slide: run?.slide(body.yaw) ?? 0,
      watch: this.#nearest(chasers),
    });
  }

  /** One step anywhere else: it is where its owner says. */
  mirror(dt: number, told: Readonly<ToldPig>, growth: Growth): void {
    if (told.pig === 0) {
      this.#slot = null;
      return;
    }
    const slot = told.pig - 1;
    if (this.#slot !== slot) this.#become(slot, growth);
    const body = this.#body;
    this.#growth = growth;
    body.become(shapeOf('pig', growth));
    this.#doing = PIG_DOINGS[told.doing] ?? 'stands';
    body.remember();
    const away = body.distanceTo(told.x, told.z);
    if (away > MIRROR.leap) body.put(told.x, told.y, told.z, told.facing);
    else {
      const share = 1 - Math.exp(-MIRROR.damping * dt);
      body.x += (told.x - body.x) * share;
      const low = this.#doing === 'held' ? ARMS.high * this.lowered : 0;
      body.y += (Math.max(told.y - low, this.ground) - body.y) * share;
      body.z += (told.z - body.z) * share;
      body.yaw += wrapAngle(told.facing - body.yaw) * share;
    }
    this.#getMuddy(dt);
    this.#pose.step(dt, body, this.#doing, {
      ...{ tired: 0, sits: false, roots: false, pulled: 0, bump: 0, slide: 0, watch: null },
    });
  }

  /** Writes down what friends have to know. */
  tell(told: ToldPig): void {
    const { x, y, z, yaw } = this.#body;
    told.pig = this.#slot === null ? 0 : this.#slot + 1;
    [told.x, told.y, told.z, told.facing] = [x, y, z, yaw];
    told.doing = PIG_DOINGS.indexOf(this.#doing);
  }

  get #isAtHome(): boolean {
    const { x, z } = this.#body;
    const { minX, maxX, minZ, maxZ } = this.#sources.place.bounds;
    return x > minX && x < maxX && z > minZ && z < maxZ;
  }

  /** It is this one now: the very pig that has just been in the sty, if there is one. */
  #become(slot: number, growth: Growth): void {
    const own = this.#sources.bodyOf?.(slot) ?? null;
    [this.#slot, this.#growth, this.#isSoiled] = [slot, growth, false];
    if (own) this.#body = own;
    else {
      const { gap, trough } = this.#sources.place.sty;
      const { x, z } = gap;
      // Just within the gap, on its way out.
      const [inX, inZ] = [(trough.x - x) * 0.5, (trough.z - z) * 0.5];
      this.#body = new StockBody(shapeOf('pig', growth), x + inX, this.ground, z + inZ, 0, 1, slot);
    }
    const body = this.#body;
    body.become(shapeOf('pig', growth));
    [body.lie, body.flop, body.rear, body.foam, body.kick] = [0, 0, 0, 0, 0];
  }

  #leave(slot: number, growth: Growth, then: 'runs' | 'led'): void {
    this.#become(slot, growth);
    [this.#course, this.#then, this.#isThrough] = ['leaves', then, false];
    this.#leader = this.#arms = null;
  }

  /** To the gap from wherever it stands in there, and through the middle of it. */
  #getOut(dt: number): void {
    const { gap, stand, trough } = this.#sources.place.sty;
    const body = this.#body;
    const [dx, dz] = [stand.x - trough.x, stand.z - trough.z];
    const isAcross = Math.abs(dx) > Math.abs(dz);
    const [outX, outZ] = isAcross ? [Math.sign(dx), 0] : [0, Math.sign(dz)];
    const off = Math.abs((body.x - gap.x) * outZ) + Math.abs((body.z - gap.z) * outX);
    // First it gets in line with the gap, still behind the wall; then straight out.
    if (off < 0.12) this.#isThrough = true;
    const past = this.#isThrough ? OUT.past : -0.75;
    const [x, z] = [gap.x + outX * past, gap.z + outZ * past];
    const away = body.distanceTo(x, z);
    const speed = this.#then === 'runs' ? OUT.runs : OUT.led;
    const left = body.turn(yawTowards(x - body.x, z - body.z), 7 * dt);
    const step = Math.min(speed * dt * (left > 0.9 ? 0.25 : 1), away);
    if (away > 1e-4) {
      body.x += ((x - body.x) / away) * step;
      body.z += ((z - body.z) / away) * step;
    }
    if (!this.#isThrough && away < 0.1) this.#isThrough = true;
    this.#stand(dt);
    if (!this.#isThrough || away > 0.12) return;
    this.#course = this.#then;
    if (this.#then === 'led') this.#lead.begin(body, this.#leader);
    else this.#run.start(body, 0);
  }

  /** Across somebody's arms, wherever they go, legs going at nothing. */
  #hang(dt: number): void {
    const by = this.#arms;
    if (!by) return;
    const body = this.#body;
    const facing = 'facing' in by && typeof by.facing === 'number' ? by.facing : body.yaw;
    const { lowered } = this;
    const ahead = ARMS.ahead + DOWN.ahead * lowered;
    const x = by.x - Math.sin(facing) * ahead;
    const z = by.z - Math.cos(facing) * ahead;
    const y = this.#barn.heightAt(by.x, by.z) + ARMS.high * (1 - lowered);
    // Up into them in a moment, and from then on where they are.
    const share = 1 - Math.exp(-16 * dt);
    body.x += (x - body.x) * share;
    body.y += (y - body.y) * share;
    body.z += (z - body.z) * share;
    body.yaw += wrapAngle(facing + (Math.PI / 2) * (1 - lowered) - body.yaw) * share;
    this.#doing = 'held';
  }

  #wriggleFree(): void {
    const from = this.#arms ?? this.#body;
    const body = this.#body;
    const spot = { x: body.x, z: body.z };
    this.#course = 'runs';
    this.#run.slip(body, from);
    this.#arms = null;
    this.#doing = 'slips';
    if (this.#barn.nearest('pig', body, spot) && body.distanceTo(spot.x, spot.z) < 0.6)
      [body.x, body.z] = [spot.x, spot.z];
    this.#sources.call('squeal', body);
  }

  #stand(dt: number): void {
    const body = this.#body;
    body.y = MathUtils.damp(body.y, this.#barn.heightAt(body.x, body.z), 13, dt);
  }

  #getMuddy(dt: number): void {
    const body = this.#body;
    const { mud } = this.#sources.place;
    if (this.#slot === null || this.#course === 'held') return;
    if (body.distanceTo(mud.x, mud.z) > mud.radius) return;
    const lies = this.#doing === 'wallows';
    body.mud = Math.min(body.mud + dt * (lies ? 0.6 : 0.9), 1);
    if (this.#isSoiled) return;
    this.#isSoiled = true;
    this.#sources.soil?.(this.#slot);
  }

  #nearest(chasers: readonly Visitor[]): Spot | null {
    let best: Spot | null = null;
    let least = 5;
    for (const chaser of chasers) {
      const away = this.#body.distanceTo(chaser.x, chaser.z);
      if (away < least) [best, least] = [chaser, away];
    }
    return best;
  }
}
