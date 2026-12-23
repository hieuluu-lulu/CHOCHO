import { Dialog } from '../components/Dialog';
import { Icon } from '../components/Icon';
import { strings } from '../strings';

const text = strings.menu.credits;

/** Focuses the way out where it is: scrolling to it would open the story at its end on a phone. */
const focusInPlace = (button: HTMLButtonElement | null): void => {
  button?.focus({ preventScroll: true });
};

/** What the game is and how its story begins. Whose work is in it: `ASSET_CREDITS.md` (D-117). */
export function CreditsScreen({ onClose }: { readonly onClose: () => void }) {
  return (
    <Dialog role="dialog" tone="pause" title={text.title} onEscape={onClose}>
      <div className="credits">
        {text.lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
      <p className="tip">
        <Icon name="paw" />
        {text.reminder}
      </p>
      <button
        type="button"
        className="button button--secondary"
        data-sound="back"
        onClick={onClose}
        ref={focusInPlace}
      >
        <Icon name="back" />
        {text.back}
      </button>
    </Dialog>
  );
}
