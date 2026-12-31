import type {
  ActiveEncounter,
  DogWarning,
  EncounterResult,
  GameplayHud,
  InteractionPrompt as Prompt,
  PastimeView,
} from '../../game/GameplayHud';
import type { Cage } from '../../data/livestock';
import type { ProgressNews } from '../../game/ProgressView';
import { STUCK_KID } from '../../data/pastimes';
import { fill, lookUp, money, strings } from '../strings';
import { Icon } from './Icon';
import { Keys } from './Keys';
import { NewsToast } from './ProgressPanels';
import { CageCount } from './YardPanel';

const text = strings.play;

interface ScoreBadgeProps {
  readonly score: number;
  readonly keepsakes: { readonly found: number; readonly total: number };
}

/** The player's points and keepsakes, beside the pause button. Read out as sentences. */
export function ScoreBadge({ score, keepsakes }: ScoreBadgeProps) {
  return (
    <p className="score-badge">
      <Icon name="paw" />
      <span aria-hidden="true">{score}</span>
      <span className="visually-hidden">{fill(text.scoreLabel, { score })}</span>
      <Icon name="star" />
      <span aria-hidden="true">{`${String(keepsakes.found)}/${String(keepsakes.total)}`}</span>
      <span className="visually-hidden">{fill(strings.progress.keepsakeCount, keepsakes)}</span>
    </p>
  );
}

interface PurseBadgeProps {
  /** In đồng. */
  readonly amount: number;
  /** How many fish there are to be sold, and how much from the garden. */
  readonly fish: number;
  readonly produce: number;
  /** What is in the bamboo cage that they carry; null without one. */
  readonly cage: Cage | null;
}

/**
 * What the player has to spend, below their points, with the fish in their creel and what they
 * have picked in their garden, if any, and the animals in the cage that they carry.
 */
export function PurseBadge({ amount, fish, produce, cage }: PurseBadgeProps) {
  return (
    <p className="purse-badge">
      <Icon name="coin" />
      <span aria-hidden="true">{money(amount)}</span>
      <span className="visually-hidden">{fill(text.purse, { amount: money(amount) })}</span>
      {fish > 0 && (
        <>
          <Icon name="fish" />
          <span aria-hidden="true">{fish}</span>
          <span className="visually-hidden">{fill(text.creel, { count: fish })}</span>
        </>
      )}
      {produce > 0 && (
        <>
          <Icon name="sprout" />
          <span aria-hidden="true">{produce}</span>
          <span className="visually-hidden">{fill(text.basket, { count: produce })}</span>
        </>
      )}
      {cage && (
        <span className="purse-badge__cage">
          <CageCount cage={cage} />
        </span>
      )}
    </p>
  );
}

/**
 * The sun or the moon, with the part of the day and which day it is, below the purse; and that there
 * is a fair in the evening, for as long as there is something to look forward to.
 */
export function TimeBadge({ time }: { readonly time: NonNullable<GameplayHud['time']> }) {
  const { part, day, fair } = time;
  const isLight = part === 'morning' || part === 'noon' || part === 'afternoon';
  return (
    <p className={isLight ? 'time-badge' : 'time-badge time-badge--dark'}>
      <Icon name={isLight ? 'sun' : 'moon'} />
      <span>{text.time[part]}</span>
      <span className="time-badge__day">{fill(text.day, { day })}</span>
      {fair && (
        <span className="time-badge__fair">
          <Icon name="lantern" />
          <span>{text.fair}</span>
        </span>
      )}
    </p>
  );
}

/** Where the player sits: in the saddle, behind a friend, or not at all. */
export type Seat = 'saddle' | 'rack' | null;

interface EncounterBannerProps {
  readonly warning: DogWarning | null;
  readonly encounter: ActiveEncounter | null;
  /** Whoever sits on the bicycle is told to pedal instead of to run, or to have it done. */
  readonly seat: Seat;
}

/** What the banner says of an encounter: a chase, a route behind a dog, or a run. */
function bannerCopy(encounter: ActiveEncounter, seat: Seat) {
  switch (encounter.kind) {
    case 'escape': {
      const { title, hint, ridingHint, pillionHint } = text.escape;
      const advice = { saddle: ridingHint, rack: pillionHint } as const;
      return { title, hint: seat ? advice[seat] : hint, markers: null };
    }
    case 'pursuit':
      return text.pursuit;
    case 'run':
      return text.runs[encounter.run];
  }
}

/**
 * Says what is going on while it is going on: a dog's warning, the chase, the route to follow, or
 * a run. Announced politely to screen readers; the countdown is not, or it would never stop.
 */
export function EncounterBanner({ warning, encounter, seat }: EncounterBannerProps) {
  if (!encounter) {
    const { title, hint, teasedHint, ridingHint, pillionHint } = text.warning;
    const advice = { saddle: ridingHint, rack: pillionHint } as const;
    return (
      <div className="play-status" role="status">
        {warning !== null && (
          <p className="banner banner--warning">
            <strong>{fill(title, { name: warning.dog })}</strong>
            <span>{seat ? advice[seat] : warning.teased ? teasedHint : hint}</span>
          </p>
        )}
      </div>
    );
  }
  const isEscape = encounter.kind === 'escape';
  const copy = bannerCopy(encounter, seat);
  const dog = encounter.kind === 'run' ? '' : encounter.dog;
  return (
    <div className="play-status" role="status">
      <p className={isEscape ? 'banner banner--escape' : 'banner banner--pursuit'}>
        <strong>{fill(copy.title, { name: dog })}</strong>
        <span>{copy.hint}</span>
        <span className="banner__meter">
          {encounter.kind !== 'escape' && copy.markers !== null && (
            <span className="banner__count">
              {fill(copy.markers, {
                collected: encounter.collected,
                total: encounter.total,
              })}
            </span>
          )}
          <span className="banner__time" aria-live="off">
            {fill(text.secondsLeft, { seconds: encounter.secondsLeft })}
          </span>
        </span>
      </p>
    </div>
  );
}

interface PastimePanelProps {
  readonly pastime: PastimeView;
  /** What it is called here, if that is not what it is always called. */
  readonly title?: string | undefined;
  readonly touch: boolean;
}

/**
 * How it stands with what the player is doing in the village: what to do next, how much of it is
 * done, and how full the boat is. The line is read out, the numbers are not, or it would never stop.
 * Where there is a keyboard it names the key for the other thing to do, like winding in the kite.
 */
export function PastimePanel({ pastime, title, touch }: PastimePanelProps) {
  const { id, line, subject, count, total, gauge, other } = pastime;
  const copy = text.pastimes.about[id];
  const label = copy.gauge ?? copy.title;
  const told = (value: number): string | number => (copy.money === true ? money(value) : value);
  const name = lookUp(text.pastimes.lanterns, subject ?? '') ?? subject ?? '';
  return (
    <div className="play-status">
      <div className={line === 'flood' || line === 'bite' ? 'banner banner--warning' : 'banner'}>
        <strong>{title ?? copy.title}</strong>
        <span role="status">{fill(lookUp(copy.lines, line) ?? '', { name })}</span>
        {((copy.count !== undefined && count !== null) || gauge !== null) && (
          <span className="banner__meter">
            {copy.count !== undefined && count !== null && (
              <span>
                {fill(copy.count, { count: told(count), total: told(total ?? count), name })}
              </span>
            )}
            {gauge !== null && (
              <span
                className={id === 'ferry' ? 'gauge gauge--water' : 'gauge'}
                role="meter"
                aria-label={label}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(gauge * 100)}
              >
                <span style={{ width: `${String(Math.round(gauge * 100))}%` }} />
              </span>
            )}
          </span>
        )}
        {other && !touch && (
          <span className="banner__other">
            <Keys keys={[strings.hud.throwKey]} />
            {text.prompt[other]}
          </span>
        )}
      </div>
    </div>
  );
}

interface OutcomePanelProps {
  readonly result: EncounterResult | null;
  readonly news: ProgressNews | null;
}

/** How an encounter ended, or else the latest news about the player's progress. */
export function OutcomePanel({ result, news }: OutcomePanelProps) {
  if (result) {
    return (
      <div className="play-result" role="status">
        <ResultToast result={result} />
      </div>
    );
  }
  return (
    <div className="play-result play-result--news" role="status">
      {news && <NewsToast news={news} />}
    </div>
  );
}

/** How an encounter ended and what it was worth. */
function ResultToast({ result }: { readonly result: EncounterResult }) {
  const copy = text.results[result.outcome];
  const { score, points, best } = result;
  const name = result.run === null ? result.dog : strings.progress.records[result.run];
  const values = { name, score, points, best };
  const won = score > 0;
  return (
    <p className={won ? 'toast toast--won' : 'toast toast--lost'}>
      <strong>{fill(copy.title, values)}</strong>
      <span>{fill(copy.detail, values)}</span>
      {points > 0 && <span className="toast__points">{fill(text.points, values)}</span>}
      {/* The first win is a record too, but says so by its points alone. */}
      {points > 0 && points < score && <span>{fill(text.newRecord, values)}</span>}
      {won && points === 0 && <span>{fill(text.noRecord, values)}</span>}
    </p>
  );
}

/**
 * What a prompt says, e.g. "Chọc Vàng", and what it costs or brings in. Somebody to talk to is
 * named by the story's strings, and a run by those of the records.
 */
export function promptLabel({ action, target, amount = 0 }: Prompt): string {
  if (action === 'close' && text.notices[target]?.signed !== undefined) return text.keep;
  const sum = money(Math.abs(amount));
  const change = amount < 0 ? text.change.less : text.change.more;
  return fill(text.prompt[action], {
    name: nameOf(action, target),
    amount: action === 'swap' ? fill(change, { amount: sum }) : sum,
  });
}

function nameOf(action: Prompt['action'], target: string): string {
  if (action === 'talk' || action === 'wake' || action === 'knock')
    return lookUp(strings.story.speakers, target) ?? target;
  if (action === 'run') return lookUp(strings.progress.records, target) ?? target;
  if (action === 'ferry' || action === 'lift') return lookUp(text.pastimes.ways, target) ?? target;
  if (action === 'gift' || action === 'swap') return lookUp(text.pastimes.gifts, target) ?? target;
  if (action === 'deliver') return lookUp(text.pastimes.customers, target) ?? target;
  if (action === 'furnish') return lookUp(text.pastimes.spots, target) ?? target;
  if (action === 'pullOut' && target === STUCK_KID) return strings.life.who.kid.name;
  if (action === 'taunt') return lookUp(text.pastimes.cattle, target) ?? target;
  if (action === 'buyStock') return lookUp(text.pastimes.stock, target) ?? target;
  if (action === 'greetHost') return lookUp(text.pastimes.hosts, target) ?? target;
  if (action === 'water' || action === 'harvest')
    return lookUp(text.pastimes.crops, target) ?? target;
  return target;
}

/** What "interact" would do here, with the key for it where there is a keyboard. */
export function InteractionPrompt({
  prompt,
  touch,
}: {
  readonly prompt: Prompt | null;
  readonly touch: boolean;
}) {
  if (!prompt) return null;
  return (
    <p className={touch ? 'prompt prompt--touch' : 'prompt'}>
      {!touch && <Keys keys={[strings.hud.interactKey]} />}
      {promptLabel(prompt)}
    </p>
  );
}

interface KitHintProps {
  readonly sandals: number;
  readonly seat: Seat;
}

/**
 * Where there is a keyboard: which key throws a sandal and how many are left, on a bicycle the key
 * for getting off, and from the saddle the one for the bell. On touch the buttons say all of that
 * themselves.
 */
export function KitHint({ sandals, seat }: KitHintProps) {
  const { kit } = strings.hud;
  return (
    <ul className="kit">
      {seat && (
        <li>
          <Keys keys={[strings.hud.dismountKey]} />
          {kit.dismount}
        </li>
      )}
      {seat === 'saddle' && (
        <li>
          <Keys keys={[strings.hud.interactKey]} />
          {kit.bell}
        </li>
      )}
      <li className={sandals > 0 ? undefined : 'kit__spent'}>
        <Keys keys={[strings.hud.throwKey]} />
        <span aria-hidden="true">{kit.throw}</span>
        <Icon name="sandal" />
        <span aria-hidden="true">{fill(kit.sandals, { count: sandals })}</span>
        <span className="visually-hidden">{fill(strings.hud.throwCount, { count: sandals })}</span>
      </li>
    </ul>
  );
}
