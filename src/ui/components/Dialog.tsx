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
  readonly children: ReactNode;
}

/** Centered noticeboard panel covering the game view. */
export function Dialog({ title, role, tone, children }: DialogProps) {
  const titleId = useId();
  return (
    <div className={tone === 'pause' ? 'screen screen--dimmed' : 'screen screen--scene'}>
      <section className="panel" role={role} aria-modal="true" aria-labelledby={titleId}>
        {tone === 'trouble' && <DogMascot mood="puzzled" />}
        <h1 id={titleId} className="panel__title">
          {title}
        </h1>
        {children}
      </section>
    </div>
  );
}
