import type { GameFailure } from '../../game/GameStatus';
import { Dialog } from '../components/Dialog';
import { Icon } from '../components/Icon';
import { strings } from '../strings';

interface ErrorScreenProps {
  readonly failure: GameFailure;
  readonly onRetry: () => void;
}

export function ErrorScreen({ failure, onRetry }: ErrorScreenProps) {
  const { message, detail } = describe(failure);
  return (
    <Dialog role="alertdialog" tone="trouble" title={strings.error.title}>
      <p>{message}</p>
      {detail !== null && (
        <p className="hint">
          {strings.error.detail}: <code>{detail}</code>
        </p>
      )}
      <button type="button" className="button" onClick={onRetry} autoFocus>
        <Icon name="retry" />
        {strings.retry}
      </button>
    </Dialog>
  );
}

function describe(failure: GameFailure): { message: string; detail: string | null } {
  switch (failure.kind) {
    case 'webgl-unavailable':
      return { message: strings.error.webgl, detail: null };
    case 'asset':
      return { message: strings.error.asset, detail: failure.path };
    case 'unexpected':
      return { message: strings.error.unexpected, detail: failure.message };
  }
}
