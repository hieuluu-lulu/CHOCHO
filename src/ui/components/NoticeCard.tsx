import { strings } from '../strings';
import type { NoticeText } from '../strings/vi';
import { Postcard } from './Postcard';

interface NoticeCardProps {
  readonly notice: string | null;
  /** With the on-screen controls the sheet keeps out of their way. */
  readonly touch: boolean;
}

/**
 * What the player is reading, as a sheet of paper, or the postcard in their hand. It scrolls when
 * the screen is too small. It opens beside whatever has the focus, so it is announced.
 */
export function NoticeCard({ notice, touch }: NoticeCardProps) {
  const copy = notice === null ? undefined : strings.play.notices[notice];
  return (
    <div aria-live="polite">
      {notice !== null && copy && <Card notice={notice} copy={copy} touch={touch} />}
    </div>
  );
}

interface CardProps {
  readonly notice: string;
  readonly copy: NoticeText;
  readonly touch: boolean;
}

function Card({ notice, copy, touch }: CardProps) {
  const isPostcard = copy.signed !== undefined;
  const classes = ['notice-card'];
  if (touch) classes.push('notice-card--touch');
  if (isPostcard) classes.push('notice-card--postcard');
  if (copy.find) classes.push('notice-card--find');
  return (
    <section className={classes.join(' ')} aria-label={copy.title}>
      {isPostcard ? <Postcard notice={notice} copy={copy} heading="h2" /> : <Sheet copy={copy} />}
    </section>
  );
}

/** Rules are counted; what there is to say about a find is told. */
function Sheet({ copy: { title, lines, find } }: { readonly copy: NoticeText }) {
  return (
    <>
      <h2>{title}</h2>
      {find ? (
        lines.map((line) => <p key={line}>{line}</p>)
      ) : (
        <ol>
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ol>
      )}
    </>
  );
}
