import { VILLAGE_CAPACITY } from '../../../shared/protocol';
import type { CompanySource } from '../../app/gameStore';
import { Dialog } from '../components/Dialog';
import { Icon } from '../components/Icon';
import { Knocking } from '../components/Knocking';
import { useCompany } from '../hooks/useGameStatus';
import { fill, strings } from '../strings';

const text = strings.village;

interface VillageScreenProps {
  readonly company: CompanySource;
  /** Goes there, and into the game as soon as that worked. */
  readonly onStroll: () => void;
  readonly onLeaveRoom: () => void;
  readonly onClose: () => void;
}

/** On the way into xóm chung: what is different there, and what to do if nobody answers. */
export function VillageScreen({ company, onStroll, onLeaveRoom, onClose }: VillageScreenProps) {
  const { phase, problem } = useCompany(company);
  const busy = phase === 'knocking';
  const goBack = (): void => {
    if (busy) onLeaveRoom();
    onClose();
  };
  return (
    <Dialog role="dialog" tone="pause" title={text.open} onEscape={goBack}>
      <p>{fill(text.intro, { count: VILLAGE_CAPACITY })}</p>
      <p>{text.manners}</p>
      <div className="entrance">
        {busy ? (
          <Knocking label={text.entering} />
        ) : (
          problem && (
            <p className="entrance__trouble" role="alert">
              {strings.together.problems[problem]}
            </p>
          )
        )}
        <button
          type="button"
          className="button"
          data-sound="confirm"
          disabled={busy}
          onClick={onStroll}
        >
          <Icon name="play" />
          {text.again}
        </button>
      </div>
      <button
        type="button"
        className="button button--quiet"
        data-sound="back"
        onClick={goBack}
        autoFocus
      >
        <Icon name="back" />
        {strings.together.back}
      </button>
    </Dialog>
  );
}
