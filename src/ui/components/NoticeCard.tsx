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
  return <div aria-live="polite">{copy && <Card copy={copy} touch={touch} />}</div>;
}

function Card({ copy, touch }: { readonly copy: NoticeText; readonly touch: boolean }) {
  const isPostcard = copy.signed !== undefined;
  const classes = ['notice-card'];
  if (touch) classes.push('notice-card--touch');
  if (isPostcard) classes.push('notice-card--postcard');
  return (
    <section className={classes.join(' ')} aria-label={copy.title}>
      {isPostcard ? <Postcard copy={copy} heading="h2" /> : <Rules copy={copy} />}
    </section>
  );
}

function Rules({ copy }: { readonly copy: NoticeText }) {
  return (
    <>
      <h2>{copy.title}</h2>
      <ol>
        {copy.lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
    </>
  );
}
