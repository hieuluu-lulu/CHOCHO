import { useId, type ReactNode } from 'react';
import { DogMascot } from './DogMascot';

interface DialogProps {
  readonly title: string;
  /** `alertdialog` for problems, `dialog` for ordinary interruptions. */
  readonly role: 'dialog' | 'alertdialog';
  /**
   * `pause` dims the frozen game behind the panel. `trouble` covers the canvas, which may have
   * nothing to show, and brings the puzzled mascot.
   */
  readonly tone: 'pause' | 'trouble';
  /** Room for more than a few lines. */
  readonly wide?: boolean;
  /** Leaves the dialog the harmless way, if there is one. */
  readonly onEscape?: () => void;
  readonly children: ReactNode;
}

/** Centered noticeboard panel covering the game view. */
export function Dialog({ title, role, tone, wide = false, onEscape, children }: DialogProps) {
  const titleId = useId();
  return (
    <div className={tone === 'pause' ? 'screen screen--dimmed' : 'screen screen--scene'}>
      <section
        className={wide ? 'panel panel--wide' : 'panel'}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={(event) => {
          if (event.key === 'Escape') onEscape?.();
        }}
      >
        {tone === 'trouble' && <DogMascot mood="puzzled" />}
        <h1 id={titleId} className="panel__title">
          {title}
        </h1>
        {children}
      </section>
    </div>
  );
}
