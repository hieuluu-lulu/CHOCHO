import type { RunId } from '../../data/collectibles';
import type { DayPart } from '../../data/day';
import type { Cage } from '../../data/livestock';
import type { Word } from '../../data/words';
import type {
  ActiveEncounter,
  DialogueView,
  DogWarning,
  EncounterResult,
  FriendPlight,
  GameplayHud,
  GameBoard,
  InteractionAction,
  PastimeView,
  SungVerse,
  YardBoard,
} from '../GameplayHud';
import type { PhotoView } from '../photo/PhotoView';
import type { ProgressNews, ProgressView } from '../ProgressView';
import type { EncounterKind, EncounterSystem } from './EncounterSystem';
import type { InteractionSystem } from './InteractionSystem';
import type { NewsFeed } from './NewsFeed';
import type { ProgressSystem } from './ProgressSystem';

export interface HudSources {
  readonly encounters: EncounterSystem;
  readonly interactions: InteractionSystem;
  readonly progress: ProgressSystem;
  readonly news: NewsFeed;
  readonly sandals: { readonly worn: number };
  readonly ride: { readonly riding: boolean };
  readonly story: { readonly dialogue: DialogueView | null };
  readonly pastimes: { readonly view: PastimeView | null };
  /** The game that the player plays with others, and what they hear of one that others play. */
  readonly games: { readonly board: GameBoard | null; readonly verse: SungVerse | null };
  readonly pillion: { readonly riding: boolean };
  /** What a dog is up to with a friend; the same object until that changes. */
  readonly friends: { readonly plight: FriendPlight | null };
  /** Null where nobody lives, and the day stands still. */
  readonly clock: { readonly part: DayPart; readonly day: number } | null;
  /** Whether there is a fair tonight that is not over yet. */
  readonly fair: { readonly ahead: boolean };
  /** What somebody calls out, the same object until that changes; and how full the player is. */
  readonly life: { readonly word: Word | null; readonly hunger: number | null };
  /** The camera on its tripod; the same object until something of it changes. */
  readonly photo: { readonly view: PhotoView | null };
  /** The animals behind the houses: both the same objects until something of them changes. */
  readonly stock: { readonly board: YardBoard | null; readonly cage: Cage | null } | null;
}

/**
 * Tells the HUD about the play: it looks at the systems after every step and publishes a new
 * snapshot only when something the HUD shows has changed. Comparing costs nothing; a snapshot is
 * built a few times per second at most, since times are whole seconds.
 */
export class HudReporter {
  readonly #sources: HudSources;
  readonly #publish: (hud: GameplayHud) => void;
  #started = false;
  #progress: ProgressView | null = null;
  #news: ProgressNews | null = null;
  #action: InteractionAction | null = null;
  #target: string | null = null;
  #amount: number | null = null;
  #warning: string | null = null;
  #warningTeased = false;
  #kind: EncounterKind = 'none';
  #dog: string | null = null;
  #run: RunId | null = null;
  #secondsLeft = 0;
  #collected = 0;
  #result: EncounterResult | null = null;
  #notice: string | null = null;
  #sandals = 0;
  #riding = false;
  #dialogue: DialogueView | null = null;
  #pastime: PastimeView | null = null;
  #game: GameBoard | null = null;
  #verse: SungVerse | null = null;
  #pillion = false;
  #plight: FriendPlight | null = null;
  #part: DayPart | null = null;
  #day = 0;
  #fair = false;
  #word: Word | null = null;
  #hunger: number | null = null;
  #photo: PhotoView | null = null;
  #yard: YardBoard | null = null;
  #cage: Cage | null = null;

  constructor(sources: HudSources, publish: (hud: GameplayHud) => void) {
    this.#sources = sources;
    this.#publish = publish;
  }

  /** Publishes the state of play if it differs from what was published last. */
  report(): void {
    const { encounters, interactions } = this.#sources;
    const { kind, collected, result } = encounters;
    // A new object after every change, so comparing it compares everything in it.
    const progress = this.#sources.progress.getSnapshot();
    const news = this.#sources.news.current;
    const action = interactions.action;
    const { target, amount } = interactions;
    const warning = encounters.warningDog?.profile.displayName ?? null;
    const warningTeased = encounters.warningIsPromise;
    const dog = encounters.dog?.profile.displayName ?? null;
    const run = encounters.run?.id ?? null;
    const secondsLeft = kind === 'none' ? 0 : encounters.secondsLeft;
    const notice = interactions.openNotice;
    const sandals = this.#sources.sandals.worn;
    const { riding } = this.#sources.ride;
    const { dialogue } = this.#sources.story;
    const pastime = this.#sources.pastimes.view;
    const { board: game, verse } = this.#sources.games;
    const pillion = this.#sources.pillion.riding;
    const { plight } = this.#sources.friends;
    const part = this.#sources.clock?.part ?? null;
    const day = this.#sources.clock?.day ?? 0;
    const fair = this.#sources.fair.ahead;
    const { word, hunger } = this.#sources.life;
    const photo = this.#sources.photo.view;
    const yard = this.#sources.stock?.board ?? null;
    const cage = this.#sources.stock?.cage ?? null;

    const same =
      this.#started &&
      progress === this.#progress &&
      news === this.#news &&
      action === this.#action &&
      target === this.#target &&
      amount === this.#amount &&
      warning === this.#warning &&
      warningTeased === this.#warningTeased &&
      kind === this.#kind &&
      dog === this.#dog &&
      run === this.#run &&
      secondsLeft === this.#secondsLeft &&
      collected === this.#collected &&
      result === this.#result &&
      notice === this.#notice &&
      sandals === this.#sandals &&
      riding === this.#riding &&
      dialogue === this.#dialogue &&
      pastime === this.#pastime &&
      game === this.#game &&
      verse === this.#verse &&
      pillion === this.#pillion &&
      plight === this.#plight &&
      part === this.#part &&
      day === this.#day &&
      fair === this.#fair &&
      word === this.#word &&
      hunger === this.#hunger &&
      photo === this.#photo &&
      yard === this.#yard &&
      cage === this.#cage;
    if (same) return;

    this.#started = true;
    this.#progress = progress;
    this.#news = news;
    this.#action = action;
    this.#target = target;
    this.#amount = amount;
    this.#warning = warning;
    this.#warningTeased = warningTeased;
    this.#kind = kind;
    this.#dog = dog;
    this.#run = run;
    this.#secondsLeft = secondsLeft;
    this.#collected = collected;
    this.#result = result;
    this.#notice = notice;
    this.#sandals = sandals;
    this.#riding = riding;
    this.#dialogue = dialogue;
    this.#pastime = pastime;
    this.#game = game;
    this.#verse = verse;
    this.#pillion = pillion;
    this.#plight = plight;
    this.#part = part;
    this.#day = day;
    this.#fair = fair;
    this.#word = word;
    this.#hunger = hunger;
    this.#photo = photo;
    this.#yard = yard;
    this.#cage = cage;

    let encounter: ActiveEncounter | null = null;
    if (kind === 'escape' && dog !== null) {
      encounter = { kind, dog, secondsLeft };
    } else if (kind === 'pursuit' && dog !== null) {
      encounter = { kind, dog, secondsLeft, collected, total: encounters.markers.length };
    } else if (kind === 'run' && run !== null) {
      encounter = { kind, run, secondsLeft, collected, total: encounters.markers.length };
    }
    const alert: DogWarning | null =
      warning === null ? null : { dog: warning, teased: warningTeased };
    const { score, money, fish, produce, objective, keepsakes } = progress;
    const price = amount === null ? {} : { amount };
    this.#publish({
      score,
      money,
      fish,
      produce,
      keepsakes: {
        found: keepsakes.filter(({ found }) => found).length,
        total: keepsakes.length,
      },
      objective,
      news,
      prompt: action !== null && target !== null ? { action, target, ...price } : null,
      warning: alert,
      encounter,
      result,
      notice,
      sandals,
      riding,
      dialogue,
      pastime,
      game,
      verse,
      pillion,
      plight,
      time: part === null ? null : { part, day, fair },
      word,
      hunger,
      photo,
      yard,
      cage,
    });
  }
}
