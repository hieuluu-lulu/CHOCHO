import { useEffect, useId, useState, type SyntheticEvent } from 'react';
import { ROOM_CAPACITY } from '../../../shared/protocol';
import { cleanName, CODE_LENGTH, NAME_LENGTH, readCode } from '../../../shared/roomCode';
import type { CompanySource } from '../../app/gameStore';
import { Dialog } from '../components/Dialog';
import { Icon } from '../components/Icon';
import { InvitePanel } from '../components/InvitePanel';
import { MemberList } from '../components/MemberList';
import { usePlayerName } from '../hooks/playerName';
import { useCompany } from '../hooks/useGameStatus';
import { fill, strings } from '../strings';

const text = strings.together;
/** Going in takes a moment. After so many milliseconds it is said why it takes longer. */
const LONG_WAIT = 7000;

export interface TogetherActions {
  /** Opens a room, under this name. */
  readonly onCreateRoom: (name: string) => void;
  /** Goes into the room with this code, and into the game as soon as that worked. */
  readonly onJoinRoom: (code: string, name: string) => void;
  readonly onLeaveRoom: () => void;
}

interface TogetherScreenProps extends TogetherActions {
  readonly company: CompanySource;
  /** The code in the link that the page was opened with. */
  readonly invite: string | null;
  readonly onPlay: () => void;
  readonly onClose: () => void;
}

/** Where friends meet: open a room and hand out its code, or type the one somebody gave you. */
export function TogetherScreen({
  company: source,
  invite,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onPlay,
  onClose,
}: TogetherScreenProps) {
  const { phase, code, members, problem } = useCompany(source);
  if (code !== null) {
    return (
      <Dialog role="dialog" tone="pause" title={text.lobby}>
        <p>{text.invite}</p>
        <InvitePanel code={code} />
        <MemberList
          label={text.members}
          className="lobby__members"
          members={members}
          name={({ name, me }) => (me ? fill(text.me, { name }) : name)}
        />
        <div className="button-row">
          <button
            type="button"
            className="button button--secondary"
            data-sound="back"
            onClick={onLeaveRoom}
          >
            <Icon name="back" />
            {text.leave}
          </button>
          <button type="button" className="button" data-sound="confirm" onClick={onPlay} autoFocus>
            <Icon name="play" />
            {text.enter}
          </button>
        </div>
      </Dialog>
    );
  }
  const goBack = (): void => {
    // Whoever goes back while on the way in does not want to be taken into the game.
    if (phase === 'knocking') onLeaveRoom();
    onClose();
  };
  return (
    <Dialog role="dialog" tone="pause" title={text.open} onEscape={goBack}>
      <p>
        {fill(text.intro, { count: ROOM_CAPACITY })} {text.own}
      </p>
      <Entrance
        busy={phase === 'knocking'}
        trouble={problem && text.problems[problem]}
        invite={invite}
        onCreateRoom={onCreateRoom}
        onJoinRoom={onJoinRoom}
      />
      <button type="button" className="button button--quiet" data-sound="back" onClick={goBack}>
        <Icon name="back" />
        {text.back}
      </button>
    </Dialog>
  );
}

interface EntranceProps extends Omit<TogetherActions, 'onLeaveRoom'> {
  /** On the way into a room. */
  readonly busy: boolean;
  /** Why the last try led nowhere. */
  readonly trouble: string | null;
  readonly invite: string | null;
}

/** One's name, and then either a new room or the code of one. Enter does what is filled in. */
function Entrance({ busy, trouble, invite, onCreateRoom, onJoinRoom }: EntranceProps) {
  const { name: playerName } = usePlayerName();
  const [name, setName] = useState(playerName);
  const [typed, setTyped] = useState(invite ?? '');
  const [misspelt, setMisspelt] = useState(false);
  const [nameId, codeId, troubleId] = [useId(), useId(), useId()];
  const called = (): string => cleanName(name) || strings.menu.name.someone;
  const create = (): void => {
    setMisspelt(false);
    onCreateRoom(called());
  };
  const submit = (event: SyntheticEvent): void => {
    event.preventDefault();
    if (busy) return;
    if (typed.trim() === '') {
      create();
      return;
    }
    const code = readCode(typed);
    setMisspelt(code === null);
    if (code !== null) onJoinRoom(code, called());
  };
  const complaint = misspelt ? fill(text.badCode, { count: CODE_LENGTH }) : trouble;
  return (
    <form className="entrance" onSubmit={submit}>
      <label className="field" htmlFor={nameId}>
        <span className="field__label">{text.name}</span>
        <input
          id={nameId}
          className="field__input"
          value={name}
          maxLength={NAME_LENGTH}
          placeholder={strings.menu.name.someone}
          autoComplete="nickname"
          onChange={(event) => {
            setName(event.target.value);
          }}
          autoFocus={playerName === ''}
        />
      </label>
      <button
        type="button"
        className={invite === null ? 'button' : 'button button--secondary'}
        data-sound="confirm"
        disabled={busy}
        onClick={create}
      >
        <Icon name="home" />
        {text.create}
      </button>
      <p className="entrance__or">{text.or}</p>
      <div className="entrance__code">
        <label className="field" htmlFor={codeId}>
          <span className="field__label">{text.code}</span>
          <input
            id={codeId}
            className="field__input field__input--code"
            value={typed}
            // A little longer than a code: spaces and dashes are forgiven.
            maxLength={CODE_LENGTH + 3}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            aria-invalid={misspelt}
            aria-describedby={complaint ? troubleId : undefined}
            onChange={(event) => {
              setTyped(event.target.value.toUpperCase());
              setMisspelt(false);
            }}
          />
        </label>
        <button
          type="submit"
          className={invite === null ? 'button button--secondary' : 'button'}
          data-sound="confirm"
          disabled={busy || typed.trim() === ''}
          autoFocus={invite !== null && playerName !== ''}
        >
          {text.join}
        </button>
      </div>
      <p id={troubleId} className="entrance__trouble" role="alert">
        {busy ? null : complaint}
      </p>
      {busy && <Knocking />}
    </form>
  );
}

/** Said for as long as the player is on the way into a room. */
function Knocking() {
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
      {isLong ? text.waking : text.knocking}
    </p>
  );
}
