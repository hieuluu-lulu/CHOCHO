import type { ChatLine } from '../../net/CompanyView';
import { fill, strings } from '../strings';

const text = strings.together.chat;

/** What was said of late, the last at the bottom. */
export function ChatLines({ lines }: { readonly lines: readonly ChatLine[] }) {
  return (
    <ol className="chat__lines" role="log">
      {lines.map(({ id, name, text: said, me }) => (
        <li key={id} className={me ? 'chat__line chat__line--me' : 'chat__line'}>
          <b>{fill(text.said, { name })}</b> {said}
        </li>
      ))}
    </ol>
  );
}
