import type {
  ActiveEncounter,
  DogWarning,
  EncounterResult,
  InteractionPrompt as Prompt,
} from '../../game/GameplayHud';
import { fill, strings } from '../strings';
import { Icon } from './Icon';
import { Keys } from './Keys';

const text = strings.play;

/** The player's points, beside the pause button. Read out as "Điểm: 100", shown as a number. */
export function ScoreBadge({ score }: { readonly score: number }) {
  return (
    <p className="score-badge">
      <Icon name="paw" />
      <span aria-hidden="true">{score}</span>
      <span className="visually-hidden">{fill(text.scoreLabel, { score })}</span>
    </p>
  );
}

interface EncounterBannerProps {
  readonly warning: DogWarning | null;
  readonly encounter: ActiveEncounter | null;
}

/**
 * Says what is going on with a dog while it is going on: its warning, the chase, or the route to
 * follow. Announced politely to screen readers; the countdown is not, or it would never stop.
 */
export function EncounterBanner({ warning, encounter }: EncounterBannerProps) {
  if (!encounter) {
    return (
      <div className="play-status" role="status">
        {warning !== null && (
          <p className="banner banner--warning">
            <strong>{fill(text.warning.title, { name: warning.dog })}</strong>
            <span>{warning.teased ? text.warning.teasedHint : text.warning.hint}</span>
          </p>
        )}
      </div>
    );
  }
  const isEscape = encounter.kind === 'escape';
  const copy = isEscape ? text.escape : text.pursuit;
  return (
    <div className="play-status" role="status">
      <p className={isEscape ? 'banner banner--escape' : 'banner banner--pursuit'}>
        <strong>{fill(copy.title, { name: encounter.dog })}</strong>
        <span>{copy.hint}</span>
        <span className="banner__meter">
          {encounter.kind === 'pursuit' && (
            <span className="banner__count">
              {fill(text.pursuit.markers, {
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

/** How an encounter ended and what it was worth. Stays for a few seconds. */
export function ResultToast({ result }: { readonly result: EncounterResult | null }) {
  if (!result) return <div className="play-result" role="status" />;
  const copy = text.results[result.outcome];
  const values = { name: result.dog, points: result.points, seconds: result.waitSeconds };
  const won = result.points > 0 || result.waitSeconds > 0;
  return (
    <div className="play-result" role="status">
      <p className={won ? 'toast toast--won' : 'toast toast--lost'}>
        <strong>{fill(copy.title, values)}</strong>
        <span>{fill(copy.detail, values)}</span>
        {result.points > 0 && <span className="toast__points">{fill(text.points, values)}</span>}
        {result.waitSeconds > 0 && <span>{fill(text.noPoints, values)}</span>}
      </p>
    </div>
  );
}

/** What a prompt says, e.g. "Chọc Vàng". */
export function promptLabel({ action, target }: Prompt): string {
  return fill(text.prompt[action], { name: target });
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

interface NoticeCardProps {
  readonly notice: string | null;
  /** With the on-screen controls the sheet keeps out of their way. */
  readonly touch: boolean;
}

/** A notice the player is reading, as a sheet of paper. It scrolls when the screen is too small. */
export function NoticeCard({ notice, touch }: NoticeCardProps) {
  const copy = notice === null ? undefined : text.notices[notice];
  if (!copy) return null;
  return (
    <section
      className={touch ? 'notice-card notice-card--touch' : 'notice-card'}
      aria-label={copy.title}
    >
      <h2>{copy.title}</h2>
      <ol>
        {copy.lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
    </section>
  );
}
