import type { CompanySource, CompassSource } from '../../app/gameStore';
import type { FriendPlight } from '../../game/GameplayHud';
import type { CompanyMember } from '../../net/CompanyView';
import { useCompany, useCompass } from '../hooks/useGameStatus';
import { fill, strings } from '../strings';
import { MemberList } from './MemberList';

const text = strings.together;
/** Of more friends than this only the nearest are listed, as in xóm chung. */
const LISTED = 8;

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
  const { phase, code, open, members, news, problem } = useCompany(source);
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
    <aside className={open ? 'company company--village' : 'company'}>
      <p className="company__room">
        {open
          ? fill(strings.village.people, { count: members.length })
          : fill(text.room, { code: code ?? '' })}
      </p>
      {friends.length === 0 ? (
        <p className="company__waiting">{open ? strings.village.lonely : text.waiting}</p>
      ) : open || friends.length > LISTED ? (
        <Neighbours members={friends} source={compass} />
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

/** Of a crowd only those who are on the compass, the nearest. */
function Neighbours({
  members,
  source,
}: {
  readonly members: readonly CompanyMember[];
  readonly source: CompassSource;
}) {
  const near = [...useCompass(source).friends].sort((one, two) => one.distance - two.distance);
  return (
    <MemberList
      label={text.members}
      className="company__friends"
      members={near.flatMap(({ seat }) => members.find((member) => member.seat === seat) ?? [])}
      name={({ name }) => name}
      note={({ seat, away }) => (away ? text.away : <FriendDistance seat={seat} source={source} />)}
    />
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
