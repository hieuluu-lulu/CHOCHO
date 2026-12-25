import type { CompanySource, CompassSource } from '../../app/gameStore';
import type { FriendPlight } from '../../game/GameplayHud';
import { useCompany, useCompass } from '../hooks/useGameStatus';
import { fill, strings } from '../strings';
import { MemberList } from './MemberList';

const text = strings.together;

interface CompanyPanelProps {
  readonly source: CompanySource;
  /** Knows how far away everybody is. */
  readonly compass: CompassSource;
  /** What a dog is up to with one of them. */
  readonly plight: FriendPlight | null;
}

/**
 * Who plays along, while playing: each friend with the way to them in meters, who has just come
 * or gone, whom a dog is after, and whether the connection holds. Nothing at all for whoever
 * plays alone.
 */
export function CompanyPanel({ source, compass, plight }: CompanyPanelProps) {
  const { phase, code, members, news, problem } = useCompany(source);
  if (phase === 'alone' || phase === 'knocking') {
    return problem === 'lost' ? (
      <aside className="company">
        <p className="company__news" role="status">
          {text.lost}
        </p>
      </aside>
    ) : null;
  }
  const friends = members.filter(({ me }) => !me);
  return (
    <aside className="company">
      <p className="company__room">{fill(text.room, { code: code ?? '' })}</p>
      {friends.length === 0 ? (
        <p className="company__waiting">{text.waiting}</p>
      ) : (
        <MemberList
          label={text.members}
          className="company__friends"
          members={friends}
          name={({ name }) => name}
          note={({ seat, away }) =>
            away ? text.away : <FriendDistance seat={seat} source={compass} />
          }
        />
      )}
      <div role="status">
        {phase === 'astray' ? (
          <p className="company__trouble">{text.astray}</p>
        ) : plight ? (
          <p className="company__plight">
            {fill(text[plight.kind], { dog: plight.dog, name: plight.friend })}
          </p>
        ) : (
          news && (
            <p key={news.id} className="company__news">
              {fill(text[news.kind], { name: news.name })}
            </p>
          )
        )}
      </div>
    </aside>
  );
}

/** On its own, since it changes with every few steps somebody takes. */
function FriendDistance({
  seat,
  source,
}: {
  readonly seat: number;
  readonly source: CompassSource;
}) {
  const friend = useCompass(source).friends.find((one) => one.seat === seat);
  return friend ? fill(text.meters, { distance: friend.distance }) : null;
}
