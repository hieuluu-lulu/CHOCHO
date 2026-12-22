import { Component, type ReactNode } from 'react';
import { strings } from '../strings';
import { Dialog } from './Dialog';
import { Icon } from './Icon';

interface ErrorBoundaryProps {
  readonly onReload: () => void;
  readonly children?: ReactNode;
}

interface ErrorBoundaryState {
  readonly failed: boolean;
}

/** Last resort for UI bugs: offers a reload instead of leaving a blank overlay. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { failed: true };
  }

  override render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <Dialog role="alertdialog" tone="trouble" title={strings.error.title}>
        <p>{strings.error.unexpected}</p>
        <button type="button" className="button" onClick={this.props.onReload} autoFocus>
          <Icon name="retry" />
          {strings.reload}
        </button>
      </Dialog>
    );
  }
}
