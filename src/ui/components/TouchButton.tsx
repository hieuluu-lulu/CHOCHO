import { Icon, type IconName } from './Icon';

interface TouchButtonProps {
  readonly label: string;
  readonly icon: IconName;
  readonly className: string;
  /** Set for toggles. */
  readonly pressed?: boolean;
  readonly onPress: () => void;
}

/**
 * Game button that reacts on touch-down rather than on release. Clicks without a pointer, from a
 * keyboard or a screen reader, work as well.
 */
export function TouchButton({ label, icon, className, pressed, onPress }: TouchButtonProps) {
  return (
    <button
      type="button"
      className={`touch-button ${className}`}
      aria-pressed={pressed}
      onPointerDown={onPress}
      onClick={(event) => {
        if (event.detail === 0) onPress();
      }}
    >
      <Icon name={icon} />
      {label}
    </button>
  );
}
