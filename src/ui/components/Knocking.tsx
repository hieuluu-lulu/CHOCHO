import { useEffect, useState } from 'react';
import { strings } from '../strings';

/** Going in takes a moment. After so many milliseconds it is said why it takes longer. */
const LONG_WAIT = 7000;

/** Said for as long as the player is on the way into a room. */
export function Knocking({ label }: { readonly label: string }) {
  const [isLong, setIsLong] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLong(true);
    }, LONG_WAIT);
    return () => {
      clearTimeout(timer);
    };
  }, []);
  return (
    <p className="entrance__busy" role="status">
      {isLong ? strings.together.searching : label}
    </p>
  );
}
