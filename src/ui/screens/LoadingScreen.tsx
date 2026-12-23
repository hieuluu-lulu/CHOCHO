import { useEffect, useState } from 'react';
import { DogMascot } from '../components/DogMascot';
import { Icon } from '../components/Icon';
import { ProgressBar } from '../components/ProgressBar';
import { strings } from '../strings';

interface LoadingScreenProps {
  /** What the loading bar shows, from 0 to 1. Omitted while booting, when the bar is still empty. */
  readonly progress?: number;
}

/** How long a tip stays before the next one, in milliseconds: long enough to be read. */
const TIP_TIME = 3200;

export function LoadingScreen({ progress }: LoadingScreenProps) {
  const label = progress === undefined ? strings.loading.booting : strings.loading.assets;
  const { tips } = strings.menu;
  // The reminder comes first, and is all that is seen of a quick load; a slow one goes on.
  const [tip, setTip] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => {
      setTip((shown) => (shown + 1) % tips.length);
    }, TIP_TIME);
    return () => {
      window.clearInterval(timer);
    };
  }, [tips.length]);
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
          {tips[tip]}
        </p>
      </section>
    </div>
  );
}
