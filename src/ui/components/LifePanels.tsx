import type { Word } from '../../data/words';
import { fill, strings } from '../strings';
import { Icon } from './Icon';

const text = strings.life;

const capital = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);

/**
 * What somebody calls out to the player in passing: a bubble with their name on it, which goes by
 * itself. Read out politely, like everything that happens.
 */
export function WordBubble({ word }: { readonly word: Word | null }) {
  const { name, me, you } = text.who[word?.who ?? 'self'];
  const child = word?.child ?? text.friend;
  const spoken = {
    ...{ me, you, Me: capital(me), You: capital(you) },
    ...{ child, name: word?.name ?? '' },
  };
  return (
    <div className="word-place" role="status">
      {word && (
        <p key={`${word.who}-${child}-${word.line}`} className={`word word--${word.tone}`}>
          <strong className="word__name">{fill(name, { child })}</strong>
          <span>{fill(text.lines[word.line], spoken)}</span>
        </p>
      )}
    </div>
  );
}

/** A bowl that empties, below the time of the day. Only there once there is something to say. */
export function HungerBadge({ fullness }: { readonly fullness: number }) {
  const { low, empty, label } = text.hunger;
  const percent = Math.round(fullness * 100);
  return (
    <p className={fullness > 0 ? 'hunger-badge' : 'hunger-badge hunger-badge--empty'}>
      <Icon name="bowl" />
      <span>{fullness > 0 ? low : empty}</span>
      <span className="hunger-badge__bar" aria-hidden="true">
        <span style={{ width: `${String(percent)}%` }} />
      </span>
      <span className="visually-hidden">{fill(label, { percent })}</span>
    </p>
  );
}
