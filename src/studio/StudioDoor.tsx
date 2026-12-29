import { lazy, Suspense, useState } from 'react';
import { isInside, leave, letIn } from './gate/gate';
import { LoginScreen } from './gate/LoginScreen';
import type { ReviewStore } from './review/reviewStore';

/** Everything behind the door is a file of its own, which nobody loads who is not let in. */
const Workshop = lazy(async () => ({ default: (await import('./Workshop')).Workshop }));

interface StudioDoorProps {
  readonly reviews: ReviewStore;
}

export function StudioDoor({ reviews }: StudioDoorProps) {
  const [inside, setInside] = useState(() => isInside(window.localStorage));
  if (!inside)
    return (
      <LoginScreen
        onEnter={() => {
          letIn(window.localStorage);
          setInside(true);
        }}
      />
    );
  return (
    <Suspense fallback={<p className="wait">Đang mở xưởng…</p>}>
      <Workshop
        reviews={reviews}
        onLeave={() => {
          leave(window.localStorage);
          setInside(false);
        }}
      />
    </Suspense>
  );
}
