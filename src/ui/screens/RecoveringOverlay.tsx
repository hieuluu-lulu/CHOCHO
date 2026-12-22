import { Dialog } from '../components/Dialog';
import { Icon } from '../components/Icon';
import { strings } from '../strings';

export function RecoveringOverlay({ onReload }: { readonly onReload: () => void }) {
  return (
    <Dialog role="alertdialog" tone="trouble" title={strings.recovering.title}>
      <p>{strings.recovering.body}</p>
      <button type="button" className="button" onClick={onReload} autoFocus>
        <Icon name="retry" />
        {strings.reload}
      </button>
    </Dialog>
  );
}
