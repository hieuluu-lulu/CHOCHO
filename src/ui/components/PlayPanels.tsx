import type {
  ActiveEncounter,
  EncounterResult,
  InteractionPrompt as Prompt,
} from '../../game/GameplayHud';
import { fill, strings } from '../strings';
import { Icon } from './Icon';
import { Keys } from './Keys';

const text = strings.play;

/** The player's points, beside the pause button. */
export function ScoreBadge({ score }: { readonly score: number }) {
  return (
    <p className="score-badge" aria-label={fill(text.scoreLabel, { score })}>
      <Icon name="paw" />
      <span aria-hidden="true">{score}</span>
    </p>
  );
}

interface EncounterBannerProps {
  readonly warning: string | null;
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
            <strong>{fill(text.warning.title, { name: warning })}</strong>
            <span>{text.warning.hint}</span>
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
      {!touch && <Keys keys={['E']} />}
      {promptLabel(prompt)}
    </p>
  );
}

/** A notice the player is reading, as a sheet of paper. */
export function NoticeCard({ notice }: { readonly notice: string | null }) {
  const copy = notice === null ? undefined : text.notices[notice];
  if (!copy) return null;
  return (
    <section className="notice-card" aria-label={copy.title}>
      <h2>{copy.title}</h2>
      <ol>
        {copy.lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
    </section>
  );
}
