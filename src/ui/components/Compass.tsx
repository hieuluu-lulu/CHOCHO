import type { CompassSource } from '../../app/gameStore';
import { seatOf } from '../../data/company';
import { useCompass } from '../hooks/useGameStatus';
import { fill, strings } from '../strings';

const text = strings.hud.compass;
const DEGREES = 180 / Math.PI;

/** A house with its foot on the rim of the dial, as it is seen when it lies straight ahead. */
const HOUSE = 'M24 -3 31 3.2H29V9.4H19V3.2H17Z';
/** The middle of it, around which it is kept upright. */
const UPRIGHT = 3.4;

/** Which of eight ways something lies, seen from the camera; `left` is positive, as angles are. */
function wayOf(relative: number): keyof typeof text.ways {
  const eighth = Math.round((relative / (Math.PI * 2)) * 8);
  const ways = [
    'ahead',
    'aheadLeft',
    'left',
    'behindLeft',
    'behind',
    'behindRight',
    'right',
    'aheadRight',
  ];
  return ways[((eighth % 8) + 8) % 8] as keyof typeof text.ways;
}

/**
 * The compass in the corner of the HUD: a dial that turns with the camera, north marked on it,
 * and a golden pointer on its rim towards where the current mission leads, with the distance
 * below, a small house towards the player's home, and a dot for every friend who plays along.
 * While the mission leads nowhere, the distance is that to the home. It listens to a store of its
 * own, so that turning the camera redraws nothing else.
 */
export function Compass({ source }: { readonly source: CompassSource }) {
  const { heading, target, home, friends } = useCompass(source);
  // On the screen, up is where the camera looks and angles turn clockwise.
  const north = heading * DEGREES;
  const relative = target ? target.bearing - heading : 0;
  const goal = target
    ? fill(text.target, { way: text.ways[wayOf(relative)], distance: target.distance })
    : text.none;
  const homeward = home ? home.bearing - heading : 0;
  const label = home
    ? goal + fill(text.home, { way: text.ways[wayOf(homeward)], distance: home.distance })
    : goal;
  const shown = target ?? home;
  return (
    <div className="compass" role="img" aria-label={label}>
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <circle className="compass__face" cx="24" cy="24" r="21" />
        <g transform={`rotate(${String(north)} 24 24)`}>
          <path className="compass__needle" d="M24 10 28 22h-8z" />
          <path className="compass__tail" d="M24 40 28 26h-8z" />
          {/* North has its letter on the rim, on a badge of the needle's colour. */}
          <circle className="compass__needle" cx="24" cy="6.6" r="4.6" />
          <text className="compass__north" x="24" y="9.1" textAnchor="middle">
            {text.north}
          </text>
        </g>
        <circle className="compass__hub" cx="24" cy="24" r="2.6" />
        {home && (
          <g transform={`rotate(${String(-homeward * DEGREES)} 24 24)`}>
            <path
              className="compass__home"
              d={HOUSE}
              transform={`rotate(${String(homeward * DEGREES)} 24 ${String(UPRIGHT)})`}
            />
          </g>
        )}
        {friends.map(({ seat, bearing }) => (
          <circle
            key={seat}
            className="compass__friend"
            cx="24"
            cy="4"
            r="4.4"
            fill={seatOf(seat).color}
            transform={`rotate(${String((heading - bearing) * DEGREES)} 24 24)`}
          />
        ))}
        {/* The pointer rides outside the rim, so that it never lies over north. */}
        {target && (
          <path
            className="compass__target"
            d="M24 -6 29.5 2h-11z"
            transform={`rotate(${String(-relative * DEGREES)} 24 24)`}
          />
        )}
      </svg>
      {shown && (
        <span className="compass__distance" aria-hidden="true">
          {!target && (
            <svg className="compass__house" viewBox="16 -4 16 14.4">
              <path className="compass__home" d={HOUSE} />
            </svg>
          )}
          {fill(text.meters, { distance: shown.distance })}
        </span>
      )}
    </div>
  );
}
