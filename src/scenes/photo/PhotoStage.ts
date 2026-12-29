import { Group, type Camera, type PerspectiveCamera, type Vector3 } from 'three';
import type { CameraPose, PhotoRequest } from '../../../shared/photo';
import type { PlaceId } from '../../data/collectibles';
import type { DayPart } from '../../data/day';
import type { ExpressionId } from '../../data/expressions';
import { PHOTO_CONFIG as CONFIG, type PhotoRefusal } from '../../data/photo';
import type { SoundCue } from '../../game/audio/soundCues';
import { TripodParts } from '../../game/entities/Photo/TripodView';
import type { PlayerActions } from '../../game/input/PlayerActions';
import type { Spot } from '../../game/navigation/Spot';
import { findStand } from '../../game/photo/findStand';
import { PhotoShoot, type Steered } from '../../game/photo/PhotoShoot';
import type { PhotoFacts, PhotoView } from '../../game/photo/PhotoView';
import { placeOf } from '../../game/photo/placeOf';
import type { Point3 } from '../../game/physics/CollisionWorld';
import type { FriendCamera } from '../../net/Company';
import { PhotoLens } from './PhotoLens';
import { PhotoFlash, type LightAt } from './PhotoFlash';
import { HEAD, Sitters, type SitterSources } from './Sitters';
import { StandingCamera } from './StandingCamera';

/** A friend who may be on a picture, or takes one. */
export interface PhotoFriend {
  readonly seat: number;
  readonly name: string;
  readonly feet: Vector3;
  /** In a menu: then their camera only stands there. */
  readonly away: boolean;
  /** Whether nobody is to be told where they are: they hide. */
  readonly hidden: boolean;
}

export interface PhotoSources extends Omit<SitterSources, 'free'> {
  /** The cameras of the others in the room, and how they are told of the player's own. */
  readonly cameras: () => readonly FriendCamera[];
  readonly tell: (request: PhotoRequest) => void;
  readonly friends: () => readonly PhotoFriend[];
  readonly clock: { readonly part: DayPart; readonly day: number };
  readonly places: readonly (Spot & { readonly id: PlaceId; readonly radius: number })[];
  /** What the player is called; empty while nobody has asked them. */
  readonly name: () => string;
  /** Why there is no picture to be taken just now; null if there is one. */
  readonly refusal: () => PhotoRefusal | null;
  /** In whose house a spot is, the player's own or one of the others; null outside. */
  readonly houseAt: (spot: Point3) => 'home' | 'house' | null;
  readonly onHeard: (cue: SoundCue, spot: Spot, gain?: number) => void;
  /** The player has taken a picture with somebody else on it. */
  readonly onTogether: () => void;
  /** The player has had their laugh, and wants to see what has become of it. */
  readonly onReady: () => void;
  /** Whoever asked their device for less motion is not swung round. */
  readonly calm: boolean;
}

/** A picture that is to be taken in the frame to come. */
export interface DueShot {
  readonly pose: CameraPose;
  readonly facts: PhotoFacts;
}

/** The heads on the picture are counted so often while everybody finds their place. */
const COUNTING = 0.3;
/** Who is farther away than this is in nobody's way. */
const ABOUT = 8;
/** The middle of a picture is so far from the lens. */
const SUBJECT = 2.6;

/**
 * Chụp hình chung in a scene: the player's own camera on its tripod, those of friends in the
 * room, everybody who is before one of them, and what is to be seen through the lens. The picture
 * itself is taken by whoever draws the scene, see `due`.
 */
export class PhotoStage {
  readonly object = new Group();
  readonly #sources: PhotoSources;
  readonly #sitters: Sitters;
  readonly #lens: PhotoLens;
  readonly #flash = new PhotoFlash();
  readonly #shoot: PhotoShoot;
  /** Made when the first camera is put up. */
  #parts: TripodParts | null = null;
  readonly #standing = new Map<number | null, StandingCamera>();
  /** How often the camera of each friend had been set off when it was looked at last. */
  readonly #snaps = new Map<number, number>();
  #due: DueShot | null = null;
  /** A picture of the player's own has been taken, and not been shown yet. */
  #fresh = false;
  #refused: PhotoRefusal | null = null;
  #refusing = 0;
  #heads = 0;
  #untilCounted = 0;
  #view: PhotoView | null = null;

  constructor(sources: PhotoSources) {
    this.#sources = sources;
    this.object.name = 'photo';
    this.#sitters = new Sitters({ ...sources, free: () => sources.refusal() === null });
    this.#lens = new PhotoLens(sources.world);
    this.#shoot = new PhotoShoot({
      tell: (request) => {
        this.#tell(request);
      },
      onWork: (what, seconds) => {
        sources.animator.startLabour(what === 'set' ? 'setup' : 'fold', seconds);
        sources.onHeard(what === 'set' ? 'rustle' : 'step-wood', sources.player.position, 0.5);
      },
    });
  }

  /** For the HUD: the same object until something of it changes. */
  get view(): PhotoView | null {
    return this.#view;
  }

  /** Whether the player has their camera out: the keys belong to it, and so does Escape. */
  get active(): boolean {
    return this.#shoot.active;
  }

  /** Whether the player looks through the lens, and not over their own shoulder. */
  get looking(): boolean {
    return this.#shoot.looking;
  }

  /** What is to be read in the player's face for a picture, and what they look at. */
  get mood(): ExpressionId | null {
    return this.#sitters.mood;
  }

  get gaze(): Spot | null {
    return this.#sitters.lens;
  }

  /** The picture to be taken in this frame; it is taken once. */
  get due(): DueShot | null {
    return this.#due;
  }

  taken(): void {
    this.#due = null;
  }

  /**
   * The step begins: takes the camera out, or puts it away, and returns what is left of the input
   * for the player.
   */
  steer(dt: number, actions: PlayerActions): Steered {
    const { player, refusal } = this.#sources;
    const shoot = this.#shoot;
    const why = shoot.active || actions.photoPressed ? refusal() : null;
    if (why !== null) {
      shoot.drop();
      this.#refuse(why);
    } else if (!shoot.active && actions.photoPressed) {
      this.#setUp();
      // That press has been answered.
      return shoot.steer(dt, { ...actions, photoPressed: false }, player.position);
    }
    const { stand, phase } = shoot;
    if (
      stand &&
      Math.hypot(player.position.x - stand.x, player.position.z - stand.z) > CONFIG.leash
    )
      shoot.drop();
    const steered = shoot.steer(dt, actions, player.position);
    if (phase === 'laughing' && shoot.phase === 'framing' && this.#fresh) {
      this.#fresh = false;
      this.#sources.onReady();
    }
    return steered;
  }

  /** The player is somewhere else all of a sudden, or behind the title: it is all over. */
  drop(): void {
    this.#shoot.drop();
    this.#due = null;
    this.#fresh = false;
    this.#refused = null;
    const own = this.#standing.get(null);
    if (own) this.#remove(own);
    this.#report(null);
  }

  /** The step goes on, once everybody is where they have got to. */
  step(dt: number): void {
    this.#refusing = Math.max(this.#refusing - dt, 0);
    if (this.#refusing <= 0) this.#refused = null;
    this.#watchFriends(dt);
    const { pose } = this.#shoot;
    const own = this.#standing.get(null);
    if (own && pose) own.turn(pose);
    for (const camera of this.#standing.values()) this.#run(dt, camera);
    const nearest = this.#nearest();
    const mine = nearest?.seat === null;
    this.#sitters.step(
      dt,
      nearest?.pose ?? null,
      nearest?.left ?? null,
      nearest?.amuses ?? false,
      mine && this.#shoot.looking && this.#shoot.phase !== 'placing',
    );
    this.#count(dt);
    this.#report(nearest);
  }

  update(): void {
    const hidden = this.#shoot.through > 0.5;
    for (const camera of this.#standing.values()) camera.update(hidden && camera.seat === null);
  }

  /** Puts the camera behind the lens, or on the way there. Call it once it has been placed. */
  look(camera: PerspectiveCamera, subject: Vector3): void {
    const { pose, through } = this.#shoot;
    if (pose && through > 0)
      this.#lens.look(camera, pose, this.#sources.calm ? 1 : through, subject);
    for (const each of this.#standing.values()) each.face(camera);
  }

  /**
   * How the flash of the picture that is due lights people, on top of whatever lamps there are;
   * null by day, when there is light enough.
   */
  flashFor(dusk: number, lamps: LightAt): LightAt | null {
    return this.#due && dusk > 0 ? this.#flash.from(this.#due.pose, dusk, lamps) : null;
  }

  /** Puts it where the picture is taken from. */
  aim(camera: PerspectiveCamera, pose: CameraPose): void {
    this.#lens.take(camera, pose);
    // The one that takes the picture is not on it; that of a friend may well be.
    for (const each of this.#standing.values())
      if (each.pose.x === pose.x && each.pose.z === pose.z) each.update(true);
  }

  face(camera: Camera): void {
    for (const each of this.#standing.values()) each.face(camera);
  }

  describe(info: Record<string, number | string | boolean>): void {
    const own = this.#standing.get(null);
    info['photo.phase'] = this.#shoot.phase ?? '';
    info['photo.left'] = this.#nearest()?.left ?? -1;
    info['photo.cameras'] = this.#standing.size;
    info['photo.heads'] = this.#heads;
    info['photo.refused'] = this.#refused ?? '';
    if (own) [info['photo.x'], info['photo.z']] = [own.pose.x, own.pose.z];
  }

  dispose(): void {
    for (const camera of this.#standing.values()) camera.dispose();
    this.#standing.clear();
    this.#parts?.dispose();
  }

  #setUp(): void {
    const { world, player, houseAt, folk, others } = this.#sources;
    const { position } = player;
    const about = [...folk.filter(({ home }) => !home), ...others()].filter(
      ({ x, z }) => Math.hypot(x - position.x, z - position.z) < ABOUT,
    );
    const indoors = (spot: Point3): boolean => houseAt(spot) !== null;
    const stand = findStand(world, position, player.facing, indoors, about);
    if (stand) this.#shoot.begin(stand);
    else this.#refuse('cramped');
  }

  #refuse(why: PhotoRefusal): void {
    this.#refused = why;
    this.#refusing = CONFIG.refusal;
  }

  /** What becomes of the player's own camera is seen here first, and then everywhere. */
  #tell(request: PhotoRequest): void {
    const own = this.#standing.get(null);
    if (request.act === 'away') own?.fold();
    else {
      const camera = own ?? this.#put(null, request.pose);
      camera.stay();
      camera.turn(request.pose);
      if (request.act === 'snap') camera.setOff();
    }
    this.#sources.tell(request);
  }

  #put(seat: number | null, pose: CameraPose): StandingCamera {
    this.#parts ??= new TripodParts();
    const camera = new StandingCamera(this.#parts, seat, pose);
    this.#standing.set(seat, camera);
    this.object.add(camera.object);
    return camera;
  }

  #remove(camera: StandingCamera): void {
    camera.dispose();
    this.#standing.delete(camera.seat);
  }

  /** Friends put theirs up, turn them, set them off, and take them away. */
  #watchFriends(dt: number): void {
    const cameras = this.#sources.cameras();
    for (const { seat, pose, snaps } of cameras) {
      const camera = this.#standing.get(seat) ?? this.#put(seat, pose);
      camera.stay();
      camera.turn(pose, dt);
      if (snaps > (this.#snaps.get(seat) ?? 0)) camera.setOff();
      this.#snaps.set(seat, snaps);
    }
    for (const camera of this.#standing.values()) {
      const { seat } = camera;
      if (seat === null || cameras.some((each) => each.seat === seat)) continue;
      camera.fold();
      this.#snaps.delete(seat);
    }
  }

  #run(dt: number, camera: StandingCamera): void {
    const { onHeard } = this.#sources;
    const { active, open } = this.#shoot;
    const beat = camera.step(dt, camera.seat === null && active ? open : null);
    if (camera.gone) {
      this.#remove(camera);
      return;
    }
    if (beat === 'tick') onHeard('tick', camera.pose);
    if (beat !== 'shot') return;
    onHeard('shutter', camera.pose);
    this.#sitters.flash();
    this.#shot(camera);
  }

  /** It went off: whoever is on the picture gets it. */
  #shot({ seat, pose }: StandingCamera): void {
    const { player, friends, clock, places, houseAt, name, onTogether } = this.#sources;
    const isOn = (feet: Point3): boolean => this.#sitters.isOn(pose, feet, HEAD.child);
    const others = friends().filter(({ feet, hidden }) => !hidden && isOn(feet));
    const present = isOn(player.position);
    // Somebody else's picture is of no interest to whoever is not on it.
    if (seat !== null && !present) return;
    const aside = ({ x, z }: Spot): number =>
      (x - pose.x) * Math.cos(pose.yaw) - (z - pose.z) * Math.sin(pose.yaw);
    const all = others.map((one) => ({ name: one.name, at: aside(one.feet) }));
    if (present) all.push({ name: name(), at: aside(player.position) });
    all.sort((one, two) => one.at - two.at);
    const subject = {
      x: pose.x - Math.sin(pose.yaw) * SUBJECT,
      z: pose.z - Math.cos(pose.yaw) * SUBJECT,
    };
    const { day, part } = clock;
    this.#due = {
      pose: { ...pose },
      facts: {
        by: seat === null ? null : this.#nameOf(seat),
        place: houseAt(pose) ?? placeOf(places, subject),
        names: all.map((one) => one.name).filter((each) => each !== ''),
        ...{ day, part },
      },
    };
    if (seat !== null) return;
    this.#fresh = true;
    if (others.length > 0 || this.#sitters.hasPet(pose) || this.#sitters.count(pose) > 0)
      onTogether();
  }

  #nameOf(seat: number): string {
    return this.#sources.friends().find((friend) => friend.seat === seat)?.name ?? '';
  }

  /** The camera that the player has to do with: their own, or the nearest that is about to go off. */
  #nearest(): StandingCamera | null {
    const own = this.#standing.get(null);
    if (own?.stands) return own;
    const { position } = this.#sources.player;
    let nearest: StandingCamera | null = null;
    let least: number = CONFIG.heard;
    for (const camera of this.#standing.values()) {
      if (!camera.stands || camera.seat === null || this.#isIdle(camera.seat)) continue;
      const { x, z } = camera.pose;
      const away = Math.hypot(position.x - x, position.z - z);
      // One that counts comes before any that only stands there.
      const rank = camera.left === null && !camera.amuses ? away : away / CONFIG.heard - 1;
      if (away < CONFIG.heard && rank < least) [nearest, least] = [camera, rank];
    }
    return nearest;
  }

  /** Whoever looks at their last picture takes no other one meanwhile. */
  #isIdle(seat: number): boolean {
    const camera = this.#standing.get(seat);
    if (camera && (camera.left !== null || camera.amuses)) return false;
    return this.#sources.friends().find((friend) => friend.seat === seat)?.away ?? true;
  }

  /** How many are on it now, for whoever arranges them. */
  #count(dt: number): void {
    const { pose, looking } = this.#shoot;
    this.#untilCounted -= dt;
    if (!pose || !looking) {
      this.#untilCounted = this.#heads = 0;
      return;
    }
    if (this.#untilCounted > 0) return;
    this.#untilCounted = COUNTING;
    const { player, friends } = this.#sources;
    const seen = friends().filter(({ hidden }) => !hidden);
    this.#heads = this.#sitters.count(pose, [player.position, ...seen.map(({ feet }) => feet)]);
  }

  #report(nearest: StandingCamera | null): void {
    const next = this.#next(nearest);
    if (!isSame(this.#view, next)) this.#view = next;
  }

  #next(nearest: StandingCamera | null): PhotoView | null {
    const { phase, zoom } = this.#shoot;
    const count = nearest?.left == null ? null : Math.ceil(nearest.left);
    if (phase !== null)
      return { kind: 'mine', phase, count, zoom, zooms: CONFIG.views.length, heads: this.#heads };
    if (this.#refused) return { kind: 'refused', why: this.#refused };
    if (!nearest || nearest.seat === null) return null;
    const { position } = this.#sources.player;
    const framed = this.#sitters.isOn(nearest.pose, position, HEAD.child);
    return { kind: 'friend', by: this.#nameOf(nearest.seat), count, framed };
  }
}

/** Whether nothing of what the HUD shows has changed. */
function isSame(one: PhotoView | null, two: PhotoView | null): boolean {
  if (one === null || two === null) return one === two;
  if (one.kind === 'mine' && two.kind === 'mine')
    return (
      one.phase === two.phase &&
      one.count === two.count &&
      one.zoom === two.zoom &&
      one.heads === two.heads
    );
  if (one.kind === 'friend' && two.kind === 'friend')
    return one.by === two.by && one.count === two.count && one.framed === two.framed;
  return one.kind === 'refused' && two.kind === 'refused' && one.why === two.why;
}
