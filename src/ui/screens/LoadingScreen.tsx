import { DogMascot } from '../components/DogMascot';
import { Icon } from '../components/Icon';
import { ProgressBar } from '../components/ProgressBar';
import { strings } from '../strings';

interface LoadingScreenProps {
  /** Omitted while booting, before the amount of work is known. */
  readonly progress?: { readonly loaded: number; readonly total: number };
}

export function LoadingScreen({ progress }: LoadingScreenProps) {
  const label = progress ? strings.loading.assets : strings.loading.booting;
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
        <ProgressBar label={label} progress={progress} />
        <p className="tip">
          <Icon name="paw" />
          {strings.loading.reminder}
        </p>
      </section>
    </div>
  );
}
