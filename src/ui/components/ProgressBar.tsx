interface ProgressBarProps {
  readonly label: string;
  /** Omitted while the amount of work is unknown; the bar then just shows activity. */
  readonly progress?: { readonly loaded: number; readonly total: number } | undefined;
}

export function ProgressBar({ label, progress }: ProgressBarProps) {
  const percent = progress && progress.total > 0 ? (progress.loaded / progress.total) * 100 : null;
  return (
    <div
      className={percent === null ? 'progress progress--busy' : 'progress'}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={progress?.total}
      aria-valuenow={progress?.loaded}
    >
      <div
        className="progress__fill"
        style={percent === null ? undefined : { width: `${String(percent)}%` }}
      />
    </div>
  );
}
