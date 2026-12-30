import type { ChoiCard } from '../../data/choi';
import { CHOI_ART } from '../../data/choiArt';
import { INKS, SHEET, type Mark } from '../../data/choiArt/pen';

function Stroke({ d, ink, line, at }: Mark) {
  const color = INKS[ink];
  const paint =
    line === undefined ? { fill: color } : { fill: 'none', stroke: color, strokeWidth: line };
  return <path d={d} {...paint} {...(at && { transform: `matrix(${at.join(' ')})` })} />;
}

/** The picture on a card of bài chòi. Its name stands beside it, for everybody to read. */
export function ChoiCardPicture({ card }: { readonly card: ChoiCard }) {
  return (
    <svg
      className="choi-picture"
      viewBox={`0 0 ${String(SHEET.width)} ${String(SHEET.height)}`}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {CHOI_ART[card].map((mark, index) => (
        <Stroke key={index} {...mark} />
      ))}
    </svg>
  );
}
