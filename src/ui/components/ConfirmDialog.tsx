import type { ReactNode } from 'react';
import { Dialog } from './Dialog';

interface ConfirmDialogProps {
  readonly title: string;
  readonly body: string;
  /** What goes ahead, and the answer that changes nothing. */
  readonly confirm: string;
  readonly cancel: string;
  /** An icon for the button that goes ahead. */
  readonly icon?: ReactNode;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

/** Asks before something is lost. The answer that changes nothing has the focus, and Escape. */
export function ConfirmDialog({
  title,
  body,
  confirm,
  cancel,
  icon,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Dialog role="alertdialog" tone="pause" title={title} onEscape={onCancel}>
      <p>{body}</p>
      <div className="button-row">
        <button
          type="button"
          className="button button--secondary"
          data-sound="back"
          onClick={onCancel}
          autoFocus
        >
          {cancel}
        </button>
        <button type="button" className="button" data-sound="confirm" onClick={onConfirm}>
          {icon}
          {confirm}
        </button>
      </div>
    </Dialog>
  );
}
