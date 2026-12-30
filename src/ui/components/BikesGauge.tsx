import type { BikesView } from '../../game/GameplayHud';
import { raceClock, raceTime } from '../raceTime';
import { fill, strings } from '../strings';

const text = strings.play.games.bikes;

/**
 * What whoever rides has to see without looking away from the road: ba, hai, một, đi; their place,
 * the time, how far it still is, and how much breath they have.
 */
export function BikesGauge({ bikes }: { readonly bikes: BikesView }) {
  const { count, place, of, lap, laps, gate, gates, clock, breath, time, steady } = bikes;
  const { puffed, sheltered, off } = bikes;
  const percent = Math.round(breath * 100);
  const how = puffed ? 'puffed' : sheltered ? 'sheltered' : 'free';
  const rides = clock !== null;
  return (
    <>
      {count !== null && (
        <p className={`bikes-count${count === 0 ? ' bikes-count--go' : ''}`} aria-live="assertive">
          {/* Said anew, so that each word pops up. */}
          <span key={count}>{text.counts[count]}</span>
          {steady && count > 0 && <i key={`ring-${String(count)}`} aria-hidden="true" />}
        </p>
      )}
      {rides && (
        <div className="bikes-gauge">
          <p
            className={`bikes-gauge__place bikes-gauge__place--${place <= 3 ? String(place) : 'other'}`}
            aria-label={fill(text.place, { place, of })}
          >
            <strong key={place}>{place}</strong>
            <span>/{of}</span>
          </p>
          <div className="bikes-gauge__way">
            <p className="bikes-gauge__time">{time === null ? raceClock(clock) : raceTime(time)}</p>
            <p className={off ? 'bikes-gauge__off' : 'bikes-gauge__gate'}>
              {off
                ? text.off
                : laps > 1
                  ? `${fill(text.lap, { lap, laps })} · ${fill(text.gate, { gate, gates })}`
                  : fill(text.gate, { gate, gates })}
            </p>
          </div>
          <div className={`bikes-gauge__breath bikes-gauge__breath--${how}`}>
            <span className="bikes-gauge__label">
              {puffed ? text.puffed : sheltered ? text.sheltered : text.breathName}
            </span>
            <span
              className="bikes-gauge__bar"
              role="meter"
              aria-label={fill(text.breath, { percent })}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
            >
              <span style={{ width: `${String(percent)}%` }} />
            </span>
          </div>
        </div>
      )}
    </>
  );
}
