import {
  BASKET_QUARTERS,
  BICYCLE_LEFT,
  BICYCLE_RIDDEN,
  CALLS_BOAT,
  CALLS_NOBODY,
  createMotion,
  LOAD_BASKET,
  LOAD_DENTED,
  LOAD_NONE,
  LOAD_PARCEL,
  LOAD_RING,
  POSE_FIELDS,
} from '../../shared/motion';
import type { Sitting } from '../../shared/boardGame';
import type { Report } from '../../shared/report';
import {
  BOAT_TABLE,
  DOG_TABLE,
  FERRY_TABLE,
  SANDAL_STATES,
  SANDAL_TABLE,
  type BoatRow,
  type DogRow,
  type SandalRow,
} from '../../shared/village';
import { angleOf, type Hold } from '../data/day';
import type { SoakLevel } from '../data/ditch';
import { EXPRESSION_IDS, type ExpressionId } from '../data/expressions';
import { OUTFITS, type OutfitId } from '../data/outfits';
import { craftCode, lanternCode, type Crafted, type LanternKind } from '../data/fair';
import { GIFTS, type Gift } from '../data/feast';
import { LANDINGS } from '../data/river';
import type { Dog } from '../game/entities/Dog/Dog';
import type { Load } from '../game/entities/Player/BackLoad';
import { TOOLS, type Tool } from '../game/entities/Player/HandTools';
import { wheelAngle } from '../game/entities/Friend/reported';
import type { PlayerPose, Posture } from '../game/entities/Player/PlayerAnimator';
import type { PlayerController } from '../game/entities/Player/PlayerController';
import { cageCode, type Cage } from '../data/livestock';
import type { ToldPig } from '../game/entities/Livestock/LoosePig';
import type { Sandal } from '../game/entities/Sandals/Sandal';
import type { BoatLift } from '../game/pastimes/BoatLift';
import type { Ferry } from '../game/pastimes/Ferry';
import type { Boat } from '../game/river/Boat';
import type { ToldLoan } from '../game/systems/Borrowing';
import type { RideSystem } from '../game/systems/RideSystem';
import type { Storm } from '../game/systems/Storm';
import type { ToldPuppy } from './PuppyStage';

/** What of the player and of the place is told to the others. */
export interface ReportSources {
  readonly player: PlayerController;
  /** How the player is posed; the same object, posed anew every step. */
  readonly pose: Readonly<PlayerPose>;
  readonly ride: RideSystem;
  /** The bicycle that they have borrowed, and to whom they have lent their own. */
  readonly loans: { readonly told: Readonly<ToldLoan>; readonly lent: number };
  readonly dogs: readonly Dog[];
  readonly sandals: readonly Sandal[];
  readonly looks: {
    readonly outfit: OutfitId;
    readonly patches: number;
    readonly sandals: number;
    readonly posture: Posture | null;
    /** What hangs from the player's hand for the feast; null for nothing. */
    readonly gift: Gift | null;
    /** What is on the player's back, and how full that is, from 0 to 1. */
    readonly load: Load | null;
    readonly share: number;
    /** Behind whom the player sits: their place in the room; null behind nobody. */
    readonly behind: number | null;
    /** Whether a dog has the player by the shorts. */
    readonly held: boolean;
    /** How often they have waved, and what of the story they have found, a bit for each thing. */
    readonly waves: number;
    readonly finds: number;
    /** Which lit lantern they carry, and which they make; null for none. */
    readonly lantern: LanternKind | null;
    readonly crafted: Crafted | null;
    /** Whether there is a fair tonight. */
    readonly fair: boolean;
    /** Whether they lie in bed, how dark their story wants it, and what time it is. */
    readonly asleep: boolean;
    /** How they have furnished their home, and how the beds in its yard look, as one number each. */
    readonly home: number;
    readonly garden: number;
    /** And their patches in the fields. */
    readonly farm: number;
    /** And the animals behind their house, a pig of theirs that is out, and who sits in their cage. */
    readonly yard: number;
    readonly pig: Readonly<ToldPig> | null;
    readonly cage: Cage | null;
    /** What they work with, or wave. */
    readonly tool: Tool | null;
    /** What is to be read in the player's face. */
    readonly face: ExpressionId;
    /** How wet they are, whether they sit in a ditch, and whom they pull out of one: by place. */
    readonly soak: SoakLevel;
    readonly sunk: boolean;
    readonly pulls: number | null;
    /** Their puppy, and what it is up to. */
    readonly puppy: Readonly<ToldPuppy> | null;
    /** The game of ô ăn quan that they sit at. */
    readonly sitting: Sitting | null;
    /** As whom they go in a game of trốn tìm; 0 as themselves. */
    readonly guise: number;
    /** How far their bicycle swings to a side under them, on top of how it leans into a bend. */
    readonly sway: number;
    readonly hold: Hold;
    readonly time: number;
    /** The storm that is over them, if one is. */
    readonly storm: Pick<Storm, 'on' | 'seed' | 'time'>;
  };
  /** Null where there is none. */
  readonly ferry: Ferry | null;
  readonly lift: BoatLift | null;
  /** The boats of the river: none where there is none. */
  readonly boats: readonly Boat[];
}

/** Writes down what the others need to show the player, and all that this window keeps. */
export class ReportWriter {
  readonly #sources: ReportSources;
  readonly #motion = createMotion();
  readonly #dogs: readonly DogRow[];
  readonly #sandals: readonly SandalRow[];
  readonly #ferry = FERRY_TABLE.create();
  readonly #boats: readonly BoatRow[];
  #bells = 0;
  #sinceBell = Infinity;

  constructor(sources: ReportSources) {
    this.#sources = sources;
    this.#dogs = sources.dogs.map((_, index) => ({ ...DOG_TABLE.create(), dog: index }));
    this.#sandals = sources.sandals.map(() => SANDAL_TABLE.create());
    this.#boats = sources.boats.map(() => BOAT_TABLE.create());
  }

  /** Every ring of the bell is counted, whether or not a report is due. */
  step(): void {
    const { sinceBell } = this.#sources.ride;
    if (sinceBell < this.#sinceBell) this.#bells = (this.#bells + 1) % 65_536;
    this.#sinceBell = sinceBell;
  }

  /** The report for now. Its parts are used again for the next one: send it at once. */
  write(time: number, isMine: (kept: number) => boolean, ferryIsMine: boolean): Report {
    this.#readPlayer(time);
    this.#readBicycle();
    const { dogs, sandals, ferry, boats } = this.#sources;
    const kept = this.#dogs.filter((row, index) => {
      if (!isMine(index)) return false;
      dogs[index]?.describeTo(row);
      return true;
    });
    const out = sandals.some(({ state }) => state !== 'worn');
    if (out)
      sandals.forEach(({ state, position, yaw, spin }, index) => {
        const row = this.#sandals[index];
        if (!row) return;
        row.state = SANDAL_STATES.indexOf(state);
        [row.x, row.y, row.z] = [position.x, position.y, position.z];
        [row.yaw, row.spin] = [yaw, spin];
      });
    const tells = ferryIsMine && ferry !== null;
    if (tells) {
      ferry.describeTo(this.#ferry);
      boats.forEach((boat, index) => {
        const row = this.#boats[index];
        if (row) boat.describeTo(row);
      });
    }
    return {
      motion: this.#motion,
      dogs: kept,
      sandals: out ? this.#sandals : [],
      ferry: tells ? this.#ferry : null,
      boats: tells ? this.#boats : [],
      board: this.#sources.looks.sitting,
    };
  }

  #readPlayer(time: number): void {
    const { player, pose, looks, ferry, lift } = this.#sources;
    const motion = this.#motion;
    motion.time = time;
    motion.x = player.position.x;
    motion.y = player.position.y;
    motion.z = player.position.z;
    motion.facing = player.facing;
    motion.grounded = player.grounded ? 1 : 0;
    motion.settled = looks.posture === null ? 0 : 1;
    motion.gift = looks.gift === null ? 0 : GIFTS.indexOf(looks.gift) + 1;
    motion.load = loadOf(looks);
    motion.outfit = Math.max(
      OUTFITS.findIndex(({ id }) => id === looks.outfit),
      0,
    );
    motion.patches = looks.patches;
    motion.sandals = looks.sandals;
    motion.bells = this.#bells;
    motion.waves = looks.waves % 65_536;
    motion.finds = looks.finds;
    motion.lantern = lanternCode(looks.lantern);
    motion.craft = craftCode(looks.crafted);
    motion.fair = looks.fair ? 1 : 0;
    motion.swimming = player.swimming ? 1 : 0;
    motion.asleep = looks.asleep ? 1 : 0;
    motion.home = looks.home;
    motion.garden = looks.garden;
    motion.farm = looks.farm;
    motion.yard = looks.yard;
    const { pig } = looks;
    motion.pig = pig?.pig ?? 0;
    motion.pigX = pig?.x ?? 0;
    motion.pigY = pig?.y ?? 0;
    motion.pigZ = pig?.z ?? 0;
    motion.pigFacing = pig?.facing ?? 0;
    motion.pigDoing = pig?.doing ?? 0;
    motion.cage = cageCode(looks.cage);
    motion.tool = looks.tool ? TOOLS.indexOf(looks.tool) + 1 : 0;
    motion.face = EXPRESSION_IDS.indexOf(looks.face);
    motion.soak = looks.soak;
    motion.sunk = looks.sunk ? 1 : 0;
    motion.pulls = looks.pulls === null ? 0 : looks.pulls + 1;
    const { puppy } = looks;
    motion.puppy = puppy?.code ?? 0;
    motion.puppyX = puppy?.x ?? 0;
    motion.puppyY = puppy?.y ?? 0;
    motion.puppyZ = puppy?.z ?? 0;
    motion.puppyFacing = puppy?.facing ?? 0;
    motion.puppyDoing = puppy?.doing ?? 0;
    motion.guise = looks.guise;
    motion.hold = looks.hold;
    motion.clock = angleOf(looks.time);
    const { storm } = looks;
    motion.storm = storm.on ? storm.seed : 0;
    motion.stormAt = storm.on ? storm.time : 0;
    motion.aboard = looks.behind === null ? 0 : looks.behind + 1;
    motion.held = looks.held ? 1 : 0;
    motion.afloat = ferry?.active === true ? 1 : 0;
    const landing = lift?.called ?? null;
    motion.calls =
      landing === null ? (ferry?.calls ?? CALLS_NOBODY) : CALLS_BOAT + LANDINGS.indexOf(landing);
    motion.lift = (lift?.index ?? -1) + 1;
    motion.strokes = lift?.strokes ?? 0;
    for (const joint of POSE_FIELDS) motion[joint] = pose[joint];
  }

  #readBicycle(): void {
    const { ride, loans } = this.#sources;
    const { bicycle } = ride;
    if (!bicycle) return;
    const motion = this.#motion;
    const { position } = bicycle;
    motion.bicycle = bicycle.ridden ? BICYCLE_RIDDEN : BICYCLE_LEFT;
    motion.bicycleX = position.x;
    motion.bicycleY = position.y;
    motion.bicycleZ = position.z;
    motion.bicycleFacing = bicycle.facing;
    motion.lent = loans.lent;
    const { loan, state, at, facing } = loans.told;
    motion.loan = loan;
    motion.loanState = state;
    motion.loanX = at.x;
    motion.loanY = at.y;
    motion.loanZ = at.z;
    motion.loanFacing = facing;
    // Whichever they sit on, or else the one that they have borrowed.
    const { ridden, borrowed } = ride;
    const shown = ridden ?? borrowed ?? bicycle;
    const { steering, crank, pitch, fallen } = shown;
    motion.steering = steering;
    motion.crank = crank;
    motion.wheel = wheelAngle(shown.rolledAt(1));
    motion.pitch = pitch;
    motion.roll = ridden ? ridden.lean + this.#sources.looks.sway : 0;
    motion.fallen = fallen;
  }
}

function loadOf({ load, share }: ReportSources['looks']): number {
  switch (load) {
    case null:
      return LOAD_NONE;
    case 'parcel':
      return LOAD_PARCEL;
    case 'dented':
      return LOAD_DENTED;
    case 'ring':
      return LOAD_RING;
    case 'basket':
      return LOAD_BASKET + Math.round(share * BASKET_QUARTERS);
  }
}
