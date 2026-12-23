import { Dialog } from '../components/Dialog';
import { Icon } from '../components/Icon';
import { strings } from '../strings';

const text = strings.menu.credits;

/** What the game is, what it is made of and whose work is in it. */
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
        autoFocus
      >
        <Icon name="back" />
        {text.back}
      </button>
    </Dialog>
  );
}
