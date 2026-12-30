import { MathUtils } from 'three';
import { PHOTO_COUNTDOWN, type CameraPose, type PhotoRequest } from '../../../shared/photo';
import { PHOTO_CONFIG as CONFIG } from '../../data/photo';
import type { PlayerActions } from '../input/PlayerActions';
import type { Spot } from '../navigation/Spot';
import type { Stand } from './findStand';

/**
 * `coming`: on the way to where the camera is put up. `setting`: it is put up. `placing`: back to
 * stand before it. `framing`: everybody finds their place. `counting`: smile! `laughing`: it is
 * taken. `fetching` and `folding`: it is put away again.
 */
export type ShootPhase =
  'coming' | 'setting' | 'placing' | 'framing' | 'counting' | 'laughing' | 'fetching' | 'folding';

/** What of the input there is left for the player to do, and which way is ahead. */
export interface Steered {
  readonly actions: PlayerActions;
  /** The way that "forward" goes; null as with any other camera. */
  readonly yaw: number | null;
}

export interface ShootHooks {
  /** The camera of the player is there, looks somewhere else, goes off, or is put away. */
  readonly tell: (request: PhotoRequest) => void;
  /** The hands have something to do, for so long: it is put up, or folded. */
  readonly onWork: (what: 'set' | 'fold', seconds: number) => void;
}

/** The lens is looked through in these. */
const LOOKING: readonly ShootPhase[] = ['placing', 'framing', 'counting', 'laughing'];
/** Going somewhere, somebody is there when they are this close to it. */
const THERE = 0.12;
/** From here on whoever pushes a stick means it. */
const MEANT = 0.2;

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };

/**
 * The player's own camera, from the moment it is taken out until it is put away: where it stands
 * and looks, and what becomes of the keys meanwhile. Simulation only: it knows neither who is in
 * the picture nor how one is made.
 */
export class PhotoShoot {
  readonly #hooks: ShootHooks;
  #phase: ShootPhase | null = null;
  #stand: Stand | null = null;
  /** For how long this has been going on. */
  #time = 0;
  #yaw = 0;
  #pitch = 0;
  #view: number = CONFIG.view;
  /** How much the player sees through the lens, from 0 to 1. */
  #through = 0;
  #sinceTold = 0;
  /** Whether it looks somewhere that the others have not been told of. */
  #turned = false;
  readonly #left: Mutable<PlayerActions> = {
    ...{ moveX: 0, moveY: 0, lookX: 0, lookY: 0, sprint: false, jumpPressed: false },
    ...{ interactPressed: false, throwPressed: false, skipPressed: false, resetPressed: false },
    ...{ pausePressed: false, photoPressed: false, emote: null },
  };
  readonly #steered: Mutable<Steered> = { actions: this.#left, yaw: null };

  constructor(hooks: ShootHooks) {
    this.#hooks = hooks;
  }

  /** Null while the camera is not there. */
  get phase(): ShootPhase | null {
    return this.#phase;
  }

  get stand(): Stand | null {
    return this.#stand;
  }

  /** Whether the keys belong to the camera. */
  get active(): boolean {
    return this.#phase !== null;
  }

  /** Whether it is looked through, and people look into it. */
  get looking(): boolean {
    return this.#phase !== null && LOOKING.includes(this.#phase);
  }

  /** How much of what is seen is seen through the lens. */
  get through(): number {
    return this.#through;
  }

  /** How far it is unfolded, from 0 to 1. */
  get open(): number {
    if (this.#phase === 'setting') return MathUtils.clamp(this.#time / CONFIG.setUp, 0, 1);
    if (this.#phase === 'folding') return MathUtils.clamp(1 - this.#time / CONFIG.fold, 0, 1);
    return this.looking || this.#phase === 'fetching' ? 1 : 0;
  }

  /** At which of the steps of `PHOTO_CONFIG.views` it is, from the widest on. */
  get zoom(): number {
    return this.#view;
  }

  /** Where it stands and looks; null while there is none. */
  get pose(): CameraPose | null {
    if (!this.#stand) return null;
    const { x, y, z } = this.#stand;
    const view = CONFIG.views[this.#view] ?? CONFIG.views[CONFIG.view];
    return { x, y, z, yaw: this.#yaw, pitch: this.#pitch, view };
  }

  begin(stand: Stand): void {
    this.#stand = stand;
    this.#yaw = stand.yaw;
    this.#pitch = stand.pitch;
    this.#view = CONFIG.view;
    this.#through = 0;
    this.#enter('coming');
  }

  /**
   * One step, before the player moves. Returns what is left for them to do of what was pressed:
   * walk, jump and strike poses as ever, and nothing else.
   */
  steer(dt: number, actions: PlayerActions, at: Spot): Steered {
    const steered = this.#steered;
    [steered.actions, steered.yaw] = [actions, null];
    const { through: before } = this;
    const step = dt / CONFIG.look;
    this.#through = MathUtils.clamp(before + (this.looking ? step : -step), 0, 1);
    const stand = this.#stand;
    if (!this.#phase || !stand) return steered;
    this.#time += dt;
    this.#clear(actions);
    steered.actions = this.#left;
    if (actions.throwPressed || actions.pausePressed || actions.photoPressed) this.putAway();
    // Away from whoever looks through it is ahead, unless they are on their way somewhere.
    if (this.looking) steered.yaw = this.#yaw;
    this.#play(dt, actions, stand, at);
    if (this.looking) this.#keepTold(dt);
    return steered;
  }

  /** Folds it up: whoever stands about goes and does it, unless they are off somewhere already. */
  putAway(): void {
    if (this.looking) this.#enter('fetching');
    else if (this.#phase === 'coming' || this.#phase === 'setting') this.drop();
  }

  /** It is gone at once: something else has come up. */
  drop(): void {
    if (this.#phase === null) return;
    this.#phase = null;
    this.#stand = null;
    this.#hooks.tell({ act: 'away', pose: null });
  }

  #enter(phase: ShootPhase): void {
    this.#phase = phase;
    this.#time = 0;
  }

  /** What the player goes on with is what the camera does not need. */
  #clear({ emote, jumpPressed }: PlayerActions): void {
    const left = this.#left;
    [left.moveX, left.moveY] = [0, 0];
    left.jumpPressed = this.looking && jumpPressed;
    left.emote = this.looking ? emote : null;
  }

  #play(dt: number, actions: PlayerActions, stand: Stand, at: Spot): void {
    const wants = Math.hypot(actions.moveX, actions.moveY) > MEANT;
    switch (this.#phase) {
      case 'coming':
        if (!this.#goTo(stand.work, at)) return;
        this.#enter('setting');
        this.#hooks.onWork('set', CONFIG.setUp);
        this.#tell('set');
        return;
      case 'setting':
        if (this.#time >= CONFIG.setUp) this.#enter('placing');
        return;
      case 'placing':
        // Whoever would rather go somewhere else goes there.
        if (wants || this.#goTo(stand.place, at)) this.#enter('framing');
        this.#aim(dt, actions);
        return;
      case 'framing':
        this.#aim(dt, actions);
        if (!actions.interactPressed) return;
        this.#enter('counting');
        this.#tell('snap');
        return;
      case 'counting':
        this.#aim(dt, actions);
        if (this.#time >= PHOTO_COUNTDOWN) this.#enter('laughing');
        return;
      case 'laughing':
        this.#aim(dt, actions);
        if (this.#time >= CONFIG.laugh) this.#enter('framing');
        return;
      case 'fetching':
        // Whoever has somewhere to go does not see to it any more.
        if (wants) this.drop();
        else if (this.#goTo(stand.work, at)) {
          this.#enter('folding');
          this.#hooks.onWork('fold', CONFIG.fold);
        }
        return;
      case 'folding':
        if (wants || this.#time >= CONFIG.fold) this.drop();
        return;
      case null:
    }
  }

  /** Lets the player walk to a spot. Returns whether they are there, or will never be. */
  #goTo({ x, z }: Spot, at: Spot): boolean {
    const [dx, dz] = [x - at.x, z - at.z];
    const away = Math.hypot(dx, dz);
    if (away < THERE || this.#time > CONFIG.patience) return true;
    // Slower for the last few steps, so that nobody runs past it.
    const pace = Math.min(away * 1.6 + 0.12, 1);
    // As if the camera looked north: then right is east.
    [this.#left.moveX, this.#left.moveY] = [(dx / away) * pace, (-dz / away) * pace];
    this.#steered.yaw = 0;
    return false;
  }

  /** A drag turns the camera, and so do the keys that walk, with the one held that runs. */
  #aim(dt: number, actions: PlayerActions): void {
    const { yaw: most, pitch: highest, rate, drag } = CONFIG.aim;
    const stand = this.#stand;
    if (!stand) return;
    let [turn, tilt] = [-actions.lookX * drag, -actions.lookY * drag];
    if (actions.sprint) {
      turn -= actions.moveX * rate * dt;
      tilt += actions.moveY * rate * dt;
    } else if (this.#phase !== 'placing') {
      [this.#left.moveX, this.#left.moveY] = [actions.moveX, actions.moveY];
    }
    const yaw = MathUtils.clamp(this.#yaw + turn, stand.yaw - most, stand.yaw + most);
    const pitch = MathUtils.clamp(this.#pitch + tilt, -highest, highest);
    const step = (actions.resetPressed ? 1 : 0) - (actions.skipPressed ? 1 : 0);
    const view = MathUtils.clamp(this.#view + step, 0, CONFIG.views.length - 1);
    this.#turned ||= yaw !== this.#yaw || pitch !== this.#pitch || view !== this.#view;
    [this.#yaw, this.#pitch, this.#view] = [yaw, pitch, view];
  }

  /** The others see it turn, and whoever has just come sees it at all. */
  #keepTold(dt: number): void {
    const { turning, always } = CONFIG.tell;
    this.#sinceTold += dt;
    if (this.#sinceTold >= (this.#turned ? turning : always)) this.#tell('set');
  }

  #tell(act: 'set' | 'snap'): void {
    const { pose } = this;
    if (!pose) return;
    this.#sinceTold = 0;
    this.#turned = false;
    this.#hooks.tell({ act, pose });
  }
}
