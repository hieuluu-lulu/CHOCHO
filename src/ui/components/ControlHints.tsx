import type { ControlHint } from '../strings/vi';
import { Keys } from './Keys';

interface ControlHintsProps {
  readonly label: string;
  readonly hints: readonly ControlHint[];
}

/** Reference list: which key or control does what. */
export function ControlHints({ label, hints }: ControlHintsProps) {
  return (
    <dl className="controls-list" aria-label={label}>
      {hints.map(([inputs, effect]) => (
        <div key={effect}>
          <dt>
            <Keys keys={inputs} />
          </dt>
          <dd>{effect}</dd>
        </div>
      ))}
    </dl>
  );
}
