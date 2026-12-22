import { DogMascot } from '../components/DogMascot';
import { Icon } from '../components/Icon';
import { ProgressBar } from '../components/ProgressBar';
import { strings } from '../strings';

interface LoadingScreenProps {
  /** What the loading bar shows, from 0 to 1. Omitted while booting, when the bar is still empty. */
  readonly progress?: number;
}

export function LoadingScreen({ progress }: LoadingScreenProps) {
  const label = progress === undefined ? strings.loading.booting : strings.loading.assets;
  return (
    <div className="screen screen--scene">
      <section className="panel" role="status">
        <div className="brand">
          <DogMascot mood="happy" />
          <h1 className="logo">
            <span className="logo__title">{strings.gameTitle}</span>
            <span className="logo__subtitle">{strings.gameSubtitle}</span>
          </h1>
        </div>
        <p>{label}</p>
        <ProgressBar label={label} progress={progress ?? 0} />
        <p className="tip">
          <Icon name="paw" />
          {strings.loading.reminder}
        </p>
      </section>
    </div>
  );
}
