interface ProgressBarProps {
  readonly label: string;
  /** Share of the work that is done, from 0 to 1. */
  readonly progress: number;
}

/** A bar that fills up, with the percentage written beside it. */
export function ProgressBar({ label, progress }: ProgressBarProps) {
  const share = Math.min(Math.max(progress, 0), 1);
  const percent = Math.round(share * 100);
  return (
    <div className="progress-row">
      <div
        className="progress"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div className="progress__fill" style={{ width: `${String(share * 100)}%` }} />
      </div>
      {/* The bar itself announces the value; read out again it would only be noise. */}
      <span className="progress__percent" aria-hidden="true">
        {percent}%
      </span>
    </div>
  );
}
