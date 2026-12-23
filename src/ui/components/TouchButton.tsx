import { Icon, type IconName } from './Icon';

interface TouchButtonProps {
  readonly label: string;
  readonly icon: IconName;
  readonly className: string;
  /** Set for toggles. */
  readonly pressed?: boolean;
  /** A count in the corner of the button, e.g. of what is left to throw. */
  readonly badge?: number;
  /** What a screen reader calls it, where the label and the badge do not say enough. */
  readonly name?: string;
  readonly onPress: () => void;
}

/**
 * Game button that reacts on touch-down rather than on release. Clicks without a pointer, from a
 * keyboard or a screen reader, work as well.
 */
export function TouchButton({
  label,
  icon,
  className,
  pressed,
  badge,
  name,
  onPress,
}: TouchButtonProps) {
  return (
    <button
      type="button"
      className={`touch-button ${className}`}
      aria-pressed={pressed}
      aria-label={name}
      onPointerDown={onPress}
      onClick={(event) => {
        if (event.detail === 0) onPress();
      }}
    >
      <Icon name={icon} />
      {label}
      {badge !== undefined && (
        <span className="touch-button__badge" aria-hidden="true">
          {badge}
        </span>
      )}
    </button>
  );
}
