import { useId, useState, type SyntheticEvent } from 'react';
import { cleanName, NAME_LENGTH } from '../../../shared/roomCode';
import { PUPPY_NAMES } from '../../data/puppy';
import { Dialog } from '../components/Dialog';
import { Icon } from '../components/Icon';
import { fill, strings } from '../strings';

interface PuppyNameScreenProps {
  /** What it is called now. */
  readonly name: string;
  readonly onRename: (name: string) => void;
  readonly onClose: () => void;
}

const text = strings.menu.puppyName;

/** Another name for the player's puppy: one of the usual ones, or whatever they like to call it. */
export function PuppyNameScreen({ name, onRename, onClose }: PuppyNameScreenProps) {
  const [typed, setTyped] = useState(name);
  const id = useId();
  const chosen = cleanName(typed);
  const submit = (event: SyntheticEvent): void => {
    event.preventDefault();
    if (chosen === '') return;
    onRename(chosen);
    onClose();
  };
  return (
    <Dialog role="dialog" tone="pause" title={fill(text.title, { name })} onEscape={onClose}>
      <p>{text.intro}</p>
      <form className="entrance" onSubmit={submit}>
        <label className="field" htmlFor={id}>
          <span className="field__label">{text.label}</span>
          <input
            id={id}
            className="field__input"
            value={typed}
            maxLength={NAME_LENGTH}
            autoComplete="off"
            onFocus={(event) => {
              event.target.select();
            }}
            onChange={(event) => {
              setTyped(event.target.value);
            }}
            autoFocus
          />
        </label>
        <div className="name-ideas" role="group" aria-label={text.ideasLabel}>
          {PUPPY_NAMES.map(({ id: key, name: idea }) => (
            <button
              key={key}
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
          <Icon name="paw" />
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
