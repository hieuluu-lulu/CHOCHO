import { useId, useState, type SyntheticEvent } from 'react';
import { cleanName, NAME_LENGTH } from '../../../shared/roomCode';
import { Dialog } from '../components/Dialog';
import { Icon } from '../components/Icon';
import { usePlayerName } from '../hooks/playerName';
import { strings } from '../strings';

interface NameScreenProps {
  /** The name is chosen, and the game can begin. */
  readonly onDone: () => void;
  readonly onClose: () => void;
}

const text = strings.menu.name;

/** Asked before the first game: what the village is to call the player. */
export function NameScreen({ onDone, onClose }: NameScreenProps) {
  const { name, onRename } = usePlayerName();
  const [typed, setTyped] = useState(name);
  const id = useId();
  const chosen = cleanName(typed);
  const submit = (event: SyntheticEvent): void => {
    event.preventDefault();
    if (chosen === '') return;
    onRename(chosen);
    onDone();
  };
  return (
    <Dialog role="dialog" tone="pause" title={text.title} onEscape={onClose}>
      <p>{text.intro}</p>
      <form className="entrance" onSubmit={submit}>
        <label className="field" htmlFor={id}>
          <span className="field__label">{text.label}</span>
          <input
            id={id}
            className="field__input"
            value={typed}
            maxLength={NAME_LENGTH}
            autoComplete="nickname"
            onChange={(event) => {
              setTyped(event.target.value);
            }}
            autoFocus
          />
        </label>
        <div className="name-ideas" role="group" aria-label={text.ideasLabel}>
          {text.ideas.map((idea) => (
            <button
              key={idea}
              type="button"
              className="name-ideas__one"
              aria-pressed={idea === chosen}
              onClick={() => {
                setTyped(idea);
              }}
            >
              {idea}
            </button>
          ))}
        </div>
        <button type="submit" className="button" data-sound="confirm" disabled={chosen === ''}>
          <Icon name="play" />
          {text.done}
        </button>
      </form>
      <button type="button" className="button button--quiet" data-sound="back" onClick={onClose}>
        <Icon name="back" />
        {text.back}
      </button>
    </Dialog>
  );
}
