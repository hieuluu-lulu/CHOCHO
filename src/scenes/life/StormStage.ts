import { Group, MathUtils, Vector3, type Camera } from 'three';
import { FLASH, STORM_CONFIG as CONFIG } from '../../data/storm';
import type { Folk } from '../../game/entities/Folk/Folk';
import { Rain } from '../../game/entities/Weather/Rain';
import { Rainbow } from '../../game/entities/Weather/Rainbow';
import { RainGround } from '../../game/entities/Weather/RainGround';
import { Splashes } from '../../game/entities/Weather/Splashes';
import { isCovered } from '../../game/navigation/Shelters';
import type { CollisionWorld, Point3 } from '../../game/physics/CollisionWorld';
import type { Chance } from '../../game/systems/Chances';
import type { Hush } from '../../game/systems/Hush';
import { Storm, type Clap, type Strike } from '../../game/systems/Storm';
import type { Voices } from '../../game/systems/Voices';
import { FAIR, type Weather } from '../../game/world/weather/weather';
import type { LifePart } from './LifePart';
import { voiceOf } from './voiceOf';

/** Times in seconds, distances in meters. */
const STAGE = {
  /** The wind before the rain, and in it: every so often, and how loud. */
  gust: { from: 1.2, until: 64, every: 3.4, gain: 0.75 },
  /** Under a roof the rain is only heard on the tiles. */
  muffled: 0.5,
  /** Lightning is seen where the player looks, so far to either side of it. */
  aside: 0.62,
  /** Somebody within this calls everybody in; and what is said stays for so long. */
  calls: { reach: 24, at: 4.8 },
  said: 4.6,
  /** A near clap makes the player jump, for so long. */
  fright: 1.5,
  /** So far, in seconds, the storms of two friends may be apart. */
  apart: 1.5,
  /** Whether there is a roof over the player is looked for this often. */
  looks: 0.2,
} as const;
/** How large the bolt is drawn for how near it strikes; the far ones only light the clouds up. */
const BOLTS: Readonly<Record<Clap, number | null>> = { near: 1.15, mid: 0.72, far: null };

/** The weather as another window has it, which decides on it for everybody who plays together. */
export interface StormCompany {
  /** Whether there is such a window: then no storm comes up by itself in this one. */
  readonly follows: boolean;
  /** The storm it has, 0 for none, and how many seconds ago that came up. */
  readonly seed: number;
  readonly at: number;
}

export interface StormStageSources {
  /** Whoever may call the others in. */
  readonly folk: readonly Folk[];
  readonly player: Point3;
  readonly world: CollisionWorld;
  readonly hush: Hush;
  /** Seconds since sunrise, and whether something is being celebrated that rain would spoil. */
  readonly hour: () => number;
  readonly festive: () => boolean;
  /** Whether the player is in a house. */
  readonly indoors: () => boolean;
  readonly random: () => number;
  readonly voices: Voices;
  /** For whoever asked for less motion: only a little of the lightning. */
  readonly calm: boolean;
  /** What the others have to say about the weather; null while the player is on their own. */
  readonly company: () => StormCompany | null;
  /** How loud the rain is, every step while it lasts. */
  readonly onRain: (gain: number) => void;
  readonly onGust: (gain: number) => void;
  /** Thunder, from over there. */
  readonly onThunder: (clap: Clap, from: Point3) => void;
}

/**
 * Mưa giông, in a scene: the sky turns black, it lightens and thunders, everybody runs for a roof,
 * it pours, and once it is over there is a rainbow. What the storm does is up to `Storm`; what the
 * sky looks like for it is told to whoever asks for the `weather`.
 */
export class StormStage implements LifePart, Chance {
  readonly id = 'shower';
  readonly pastimes = [] as const;
  readonly object = new Group();
  readonly #sources: StormStageSources;
  readonly #storm: Storm;
  readonly #ground: RainGround;
  readonly #rain: Rain;
  readonly #splashes: Splashes;
  readonly #bow = new Rainbow();
  readonly #from = new Vector3();
  /** Which way the camera looks. */
  #yaw = 0;
  #bolt: Weather['bolt'] = null;
  #weather: Weather = FAIR;
  #untilGust = 0;
  #untilLook = 0;
  #covered = false;
  #fright = 0;
  /** What has been said of it so far. */
  readonly #said = new Set<string>();

  constructor(sources: StormStageSources) {
    this.#sources = sources;
    const { world } = sources;
    this.#storm = new Storm({ onFlash: this.#strike, onThunder: this.#thunder });
    this.#ground = new RainGround((x, z) => world.skyHeight(x, z));
    this.#rain = new Rain(this.#ground);
    this.#splashes = new Splashes(this.#ground);
    this.object.name = 'storm';
    this.object.add(this.#rain.object, this.#splashes.object, this.#bow.object);
  }

  get on(): boolean {
    return this.#storm.on;
  }

  /** The storm itself, for whoever tells the others about it. */
  get storm(): Pick<Storm, 'on' | 'seed' | 'time'> {
    return this.#storm;
  }

  /** What the sky does right now: the same object for as long as nothing changes. */
  get weather(): Weather {
    return this.#weather;
  }

  /** Whether the player stands in the rain, or has a roof over their head while it pours. */
  get wet(): boolean {
    return this.#storm.rain > 0.1 && !this.#isDry;
  }

  get dry(): boolean {
    return this.#storm.rain > 0.1 && this.#isDry;
  }

  /** How much of a fright the last clap has given them, from 1 to 0. */
  get fright(): number {
    return this.#fright / STAGE.fright;
  }

  begin(): boolean {
    const { hour, festive, indoors, random, company } = this.#sources;
    if (company()?.follows === true) return false;
    const [from, until] = CONFIG.hours;
    const now = hour();
    if (this.on || indoors() || festive() || now < from || now > until) return false;
    this.start(1 + Math.floor(random() * 0xffff));
    return true;
  }

  /** The storm with this seed, from so many seconds into it on. */
  start(seed: number, time = 0): void {
    this.#storm.begin(seed, time);
    this.#said.clear();
    this.#untilGust = STAGE.gust.from;
  }

  step(dt: number): void {
    const { hush, onRain, onGust, festive } = this.#sources;
    // The day has flown by over a sleeper, or everybody celebrates: there is no storm in that.
    if (hush.asleep || festive()) {
      if (this.on) this.#storm.end();
    } else this.#follow();
    this.#storm.step(dt);
    hush.storm = this.#storm.drives;
    hush.squall = this.#storm.brews;
    hush.wet = this.#storm.rain > 0;
    this.#fright = Math.max(this.#fright - dt, 0);
    hush.clap = this.on ? this.fright : 0;
    this.#weather = this.#look();
    if (!this.on) return;
    const { time, rain } = this.#storm;
    this.#untilLook -= dt;
    if (this.#untilLook <= 0) {
      this.#untilLook = STAGE.looks;
      const { world, player } = this.#sources;
      this.#covered = isCovered(world, player.x, player.z);
    }
    const near = this.#isDry ? STAGE.muffled : 1;
    if (rain > 0) onRain(rain * near);
    this.#untilGust -= dt;
    const { until, every, gain } = STAGE.gust;
    if (this.#untilGust <= 0 && time < until) {
      this.#untilGust = every * (0.7 + this.#sources.random() * 0.6);
      onGust(gain * near);
    }
    this.#tell(time);
  }

  /** Has the storm that is over the others: from the beginning, or as far as it has got. */
  #follow(): void {
    const told = this.#sources.company();
    // One that is over for them runs out here as well.
    if (told?.follows !== true || told.seed === 0 || told.at >= CONFIG.over) return;
    const { on, seed, time } = this.#storm;
    if (!on || seed !== told.seed) this.start(told.seed, told.at);
    else if (Math.abs(time - told.at) > STAGE.apart) this.#storm.begin(seed, told.at);
  }

  update(): void {
    // All of it is shown once the camera has been placed.
  }

  cull(camera: Camera): void {
    const { time, rain, rainbow } = this.#storm;
    const ahead = camera.getWorldDirection(this.#from);
    this.#yaw = Math.atan2(-ahead.x, -ahead.z);
    const { flash } = this.#weather;
    this.#rain.show(rain, time, flash, camera);
    this.#splashes.show(rain, time, flash);
    this.#bow.show(rainbow, camera);
  }

  describe(info: Record<string, number | string | boolean>): void {
    const { time, gloom, rain, rainbow, drives } = this.#storm;
    info['storm.time'] = time;
    info['storm.gloom'] = gloom;
    info['storm.rain'] = rain;
    info['storm.rainbow'] = rainbow;
    info['storm.drives'] = drives;
    info['storm.dry'] = this.dry;
  }

  /** Wherever the player is put, it rains on. */
  reset(): void {
    this.#fright = 0;
    this.#untilLook = 0;
  }

  /** It never was. */
  restart(): void {
    this.reset();
    this.#storm.end();
    Object.assign(this.#sources.hush, { storm: false, squall: false, wet: false, clap: 0 });
    this.#weather = FAIR;
  }

  dispose(): void {
    this.#ground.dispose();
  }

  get #isDry(): boolean {
    return this.#covered || this.#sources.indoors();
  }

  #look(): Weather {
    const { on, gloom, rain, flash } = this.#storm;
    if (!on) return FAIR;
    const light = this.#sources.calm ? flash * FLASH.calm : flash;
    const { gloom: was, rain: fell, flash: shone } = this.#weather;
    if (gloom === was && rain === fell && light === shone) return this.#weather;
    return { gloom, rain, flash: light, bolt: flash > 0 ? this.#bolt : null };
  }

  /** It strikes where whoever plays can see it. */
  readonly #strike = ({ bearing, shape, away }: Strike): void => {
    const { near, mid } = CONFIG.claps;
    const size = BOLTS[away < near ? 'near' : away < mid ? 'mid' : 'far'];
    const aside = (bearing / Math.PI - 1) * STAGE.aside;
    this.#bolt = size === null ? null : { bearing: this.#yaw + aside, shape, size };
  };

  readonly #thunder = ({ bearing }: Strike, clap: Clap): void => {
    const { player, onThunder } = this.#sources;
    const yaw = this.#bolt?.bearing ?? bearing;
    const { x, z } = player;
    onThunder(clap, this.#from.set(x - Math.sin(yaw) * 30, 0, z - Math.cos(yaw) * 30));
    if (clap !== 'near') return;
    this.#fright = STAGE.fright * (this.#isDry ? 0.6 : 1);
    if (!this.#said.has('rain')) return;
    this.#note('thunder');
  };

  /** What the player thinks of it, and who calls everybody in. */
  #tell(time: number): void {
    if (time > 0.8) this.#note('clouds');
    if (time > STAGE.calls.at) this.#callIn();
    if (time > CONFIG.rain.from + CONFIG.rain.pours && !this.#isDry) this.#note('rain');
    if (time > CONFIG.rainbow.from + 2) this.#note('rainbow');
  }

  #note(line: 'clouds' | 'rain' | 'thunder' | 'rainbow'): void {
    if (this.#said.has(line)) return;
    this.#said.add(line);
    this.#sources.voices.say({ who: 'self', line, tone: 'note' }, STAGE.said);
  }

  /** The nearest grown-up shouts it to everybody around. */
  #callIn(): void {
    if (this.#said.has('storm')) return;
    this.#said.add('storm');
    const { folk, player, voices } = this.#sources;
    let [caller, least]: [Folk | null, number] = [null, STAGE.calls.reach];
    for (const person of folk) {
      const away = Math.hypot(person.x - player.x, person.z - player.z);
      if (person.home || away >= least) continue;
      [caller, least] = [person, away];
    }
    if (!caller) return;
    voices.say({ who: voiceOf(caller), line: 'storm', tone: 'kind' }, STAGE.said);
  }
}

/** How the haze of a scene closes in for a weather: how much nearer it begins and ends. */
export const hazeIn = ({
  gloom,
  rain,
}: Weather): { readonly from: number; readonly to: number } => ({
  from: 1 - MathUtils.clamp(gloom * 0.2 + rain * 0.45, 0, 1),
  to: 1 - rain * 0.3,
});
