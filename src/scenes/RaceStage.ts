import { Group, type Camera, type Object3D } from 'three';
import { isWithin, RACE_OVER, type VillageHour } from '../data/evening';
import { createToneRamp } from '../game/entities/celShading';
import type { PlayerController } from '../game/entities/Player/PlayerController';
import { RaceCrewView } from '../game/entities/Race/RaceCrewView';
import { RaceCrowdView } from '../game/entities/Race/RaceCrowdView';
import { RaceHulls } from '../game/entities/Race/RaceHulls';
import { RacePaddles } from '../game/entities/Race/RacePaddles';
import type { Spot } from '../game/navigation/Spot';
import type { Fellow } from '../game/pastimes/group/Fellow';
import type { WaysHome } from '../game/pastimes/group/Homegoers';
import { PassingBody, passersOf } from '../game/pastimes/group/PassingBody';
import type { OnPastime } from '../game/pastimes/Pastime';
import { BoatRace } from '../game/pastimes/race/BoatRace';
import type { RacePlace } from '../game/pastimes/race/RacePlace';
import type { RaceRoom } from '../game/pastimes/race/RaceTable';
import type { CollisionWorld } from '../game/physics/CollisionWorld';
import type { Hush } from '../game/systems/Hush';
import type { Passerby } from '../game/systems/Passerby';
import { createRandom } from '../utils/createRandom';
import type { Works } from '../utils/Works';
import { floorOf } from './floorOf';
import type { GameStage } from './GameStage';
import { MovingPosts } from './MovingPosts';

/** Fixes how well the crews of the village row, for somebody who plays alone. */
const RACE_SEED = 97;
/** Nothing of it is drawn from farther off than this. */
const SIGHT = 150;
/** Blades throw a shadow that is worth drawing up to here. */
const SHADOW = 30;

export interface RaceStageSources {
  readonly place: RacePlace;
  readonly world: CollisionWorld;
  readonly hush: Hush;
  readonly ways: WaysHome | null;
  readonly hour: () => VillageHour | null;
  readonly player: PlayerController;
  readonly name: () => string;
  readonly seat: () => number | null;
  readonly room: RaceRoom | null;
  readonly fellows: () => readonly Fellow[];
  readonly emit: OnPastime;
  /** What does not have to be made in the same breath as the rest. */
  readonly works: Works;
}

/** Đua ghe in a scene: the boats with their crews and paddles, and everybody who cheers for them. */
export class RaceStage implements GameStage {
  readonly object: Object3D = new Group();
  readonly pastime: BoatRace;
  /** Whoever is on the bank or on the pier, for a bicycle that rings; from a boat nobody jumps. */
  readonly passersby: readonly Passerby[];
  readonly #player: PlayerController;
  readonly #tones = createToneRamp();
  readonly #hulls: RaceHulls;
  // Made before anybody looks, see `works`.
  #crews!: RaceCrewView;
  #paddles!: RacePaddles;
  #crowd!: RaceCrowdView;
  readonly #posts: MovingPosts;
  readonly #middle: Spot;
  readonly #near = { x: 0, y: 0, z: 0 };
  readonly #loudest = { x: 0, z: 0 };
  /** Whether the paddles have gone in since the last picture. */
  #dips = false;

  constructor(sources: RaceStageSources) {
    const { place, world, hush, ways, hour } = sources;
    this.#player = sources.player;
    const heightAt = floorOf(world);
    const random = createRandom(RACE_SEED);
    this.pastime = new BoatRace({
      ...{ place, world, random, room: sources.room, fellows: sources.fellows },
      ...{ seat: sources.seat, name: sources.name },
      open: () => !hush.asleep && !hush.squall && !hush.storm && !isWithin(RACE_OVER, hour()),
      ...{ hush, ways },
      emit: (event, id) => {
        if (event === 'thump') this.#dips = true;
        sources.emit(event, id);
      },
    });
    const { boats, hands, crowd, homegoers } = this.pastime;
    const fans = crowd.fans.map(({ walker }) => walker);
    const goneFan = (index: number): boolean => homegoers.isGone(hands.length + index);
    const { works } = sources;
    this.#hulls = new RaceHulls(boats, works);
    works.soon(() => {
      this.#crews = new RaceCrewView(this.pastime, this.#hulls, this.#tones, heightAt);
      this.#paddles = new RacePaddles(this.pastime, this.#crews, this.#hulls, random);
      this.object.add(this.#crews.object, this.#paddles.object);
    });
    works.soon(() => {
      this.#crowd = new RaceCrowdView(crowd, this.#tones, heightAt, {
        coverOf: (index) => homegoers.coverOf(hands.length + index),
        get clap() {
          return homegoers.clap;
        },
      });
      this.object.add(this.#crowd.object);
    });
    this.#posts = new MovingPosts(world, place.ground, hands.length + fans.length);
    this.passersby = [
      ...hands.map(
        ({ walker }, index) =>
          new PassingBody(walker.body, {
            ...{ seed: RACE_SEED * 100 + index, floorAt: heightAt },
            ease: () => (this.#isAshore(index) ? 'nimble' : null),
          }),
      ),
      ...passersOf(fans, {
        ...{ seed: RACE_SEED * 100 + hands.length, floorAt: heightAt },
        ...{ gone: goneFan, ease: {} },
      }),
    ];
    this.#middle = { x: place.meeting.x, z: (place.start + place.lanes[0].post.z) / 2 };
    this.object.name = 'race-stage';
    this.object.add(this.#hulls.object);
  }

  /** The boat that is closest to the player, from which the drum is heard. */
  get loudest(): Spot {
    const { x, z } = this.#player.position;
    let nearest = Infinity;
    for (const boat of this.pastime.boats) {
      boat.inside(DRUM, this.#near);
      const away = Math.hypot(this.#near.x - x, this.#near.z - z);
      if (away >= nearest) continue;
      nearest = away;
      [this.#loudest.x, this.#loudest.z] = [this.#near.x, this.#near.z];
    }
    return this.#loudest;
  }

  setOutlineDistance(distance: number): void {
    this.#crews.setOutlineDistance(distance);
    this.#crowd.setOutlineDistance(distance);
  }

  step(dt: number): void {
    this.#crews.step(dt);
    this.#crowd.step(dt);
    this.#paddles.step(dt);
    const { hands, crowd, homegoers } = this.pastime;
    hands.forEach(({ walker: { body, mood } }, index) => {
      this.#posts.put(index, body, this.#isAshore(index) && mood === 'idle');
    });
    crowd.fans.forEach(({ walker: { body, mood } }, index) => {
      const at = hands.length + index;
      this.#posts.put(at, body, !homegoers.isGone(at) && mood === 'idle');
    });
  }

  update(): void {
    // Everything goes by where the camera is: see `cull`.
  }

  cull(alpha: number, time: number, camera: Camera): void {
    const { x, z } = camera.position;
    const near = Math.hypot(x - this.#middle.x, z - this.#middle.z) < SIGHT;
    this.object.visible = near;
    if (!near) {
      this.#dips = false;
      return;
    }
    const { homegoers, hands } = this.pastime;
    this.#hulls.update(alpha, time, camera);
    this.#crews.update(alpha, camera);
    const { x: atX, z: atZ } = this.loudest;
    this.#paddles.update(time, this.#dips, Math.hypot(atX - x, atZ - z) < SHADOW);
    this.#crowd.update(alpha, camera, (index) => homegoers.isGone(hands.length + index));
    this.#dips = false;
  }

  describe(info: Record<string, number | string | boolean>): void {
    const { pastime } = this;
    const { board, state, boats, hands, homegoers } = pastime;
    const me = board?.roster.find((one) => one.me);
    const mine = state?.players.find(({ who }) => who === me?.who);
    info['race.phase'] = board?.phase ?? '';
    info['race.told'] = state?.phase ?? '';
    info['race.left'] = board?.seconds ?? 0;
    info['race.role'] = me?.role ?? '';
    info['race.side'] = mine?.side ?? -1;
    info['race.seat'] = mine?.seat ?? -1;
    info['race.beat'] = state?.beat ?? 0;
    info['race.share'] = Math.round((pastime.beat ?? -1) * 100) / 100;
    info['race.gone'] = boats.map(({ rowed }) => rowed.toFixed(1)).join(' ');
    info['race.speed'] = boats.map(({ speed }) => speed.toFixed(1)).join(' ');
    info['race.won'] = state?.won ?? -1;
    info['race.effort'] = board?.race?.effort ?? -1;
    info['race.aboard'] = hands.filter(({ seated }) => seated).length;
    info['race.gone-home'] = hands.filter((_, index) => homegoers.isGone(index)).length;
    info['race.port'] = pastime.port === null ? '' : pastime.port ? 'left' : 'right';
    info['race.doing'] = pastime.moment?.doing ?? '';
  }

  dispose(): void {
    this.#crews.dispose();
    this.#paddles.dispose();
    this.#crowd.dispose();
    this.#tones.dispose();
  }

  #isAshore(index: number): boolean {
    const { hands, homegoers } = this.pastime;
    return hands[index]?.afoot === true && !homegoers.isGone(index);
  }
}

/** Where the drum is, in a boat. */
const DRUM = { x: 0, z: -2.46 } as const;
