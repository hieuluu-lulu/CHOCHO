import { useId, useState, type ReactNode } from 'react';
import { NAME_LENGTH } from '../../../shared/roomCode';
import {
  GRAPHICS_QUALITIES,
  JOYSTICK_SIZES,
  LANGUAGES,
  SETTINGS_LIMITS,
  type GameSettings,
  type QualityLevel,
} from '../../data/settings';
import { TET_MODES } from '../../data/tet';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Dialog } from '../components/Dialog';
import { Icon } from '../components/Icon';
import { Choice, Slider, Toggle } from '../components/SettingControls';
import { usePlayerName } from '../hooks/playerName';
import { fill, strings } from '../strings';

interface SettingsScreenProps {
  readonly settings: GameSettings;
  /** The level of quality in use, which `auto` chooses. */
  readonly quality: QualityLevel;
  /** Whether the player uses touch: only then is there a joystick to size. */
  readonly touch: boolean;
  readonly onChange: (change: Partial<GameSettings>) => void;
  /** Erases all progress. Asked about here first. */
  readonly onErase: () => void;
  readonly onClose: () => void;
}

const text = strings.menu.settings;
const erase = strings.progress.erase;
const percent = (value: number): string => fill(text.percent, { value: Math.round(value * 100) });

/**
 * Everything the player can set. A change holds at once and is kept for the next visit; there is
 * nothing to confirm and nothing to cancel.
 */
export function SettingsScreen({
  settings,
  quality,
  touch,
  onChange,
  onErase,
  onClose,
}: SettingsScreenProps) {
  const [erasing, setErasing] = useState(false);
  const languageId = useId();
  if (erasing) {
    return (
      <ConfirmDialog
        title={erase.title}
        body={erase.body}
        confirm={erase.confirm}
        cancel={erase.cancel}
        icon={<Icon name="trash" />}
        onConfirm={() => {
          setErasing(false);
          onErase();
        }}
        onCancel={() => {
          setErasing(false);
        }}
      />
    );
  }
  const { volume, sensitivity } = SETTINGS_LIMITS;
  const volumes = [
    ['masterVolume', text.masterVolume],
    ['musicVolume', text.musicVolume],
    ['sfxVolume', text.sfxVolume],
  ] as const;
  return (
    <Dialog role="dialog" tone="pause" title={text.title} wide onEscape={onClose}>
      {/* The way out comes first and has the focus, so that the screen opens at its top. */}
      <div className="journal__top">
        <button
          type="button"
          className="button button--secondary"
          data-sound="back"
          onClick={onClose}
          autoFocus
        >
          <Icon name="back" />
          {strings.progress.journal.back}
        </button>
        <p className="journal__saving">{text.saved}</p>
      </div>
      <div className="settings">
        <Section title={text.player}>
          <NameField />
        </Section>
        <Section title={text.audio}>
          {volumes.map(([key, label]) => (
            <Slider
              key={key}
              label={label}
              value={Math.round(settings[key] * 100)}
              min={volume.min * 100}
              max={volume.max * 100}
              step={volume.step * 100}
              text={percent(settings[key])}
              onChange={(value) => {
                onChange({ [key]: value / 100 });
              }}
            />
          ))}
        </Section>
        <Section title={text.controls}>
          <Slider
            label={text.sensitivity}
            value={Math.round(settings.sensitivity * 100)}
            min={sensitivity.min * 100}
            max={sensitivity.max * 100}
            step={sensitivity.step * 100}
            text={percent(settings.sensitivity)}
            onChange={(value) => {
              onChange({ sensitivity: value / 100 });
            }}
          />
          <Toggle
            label={text.invertY}
            checked={settings.invertY}
            onChange={(invertY) => {
              onChange({ invertY });
            }}
          />
          <Toggle
            label={text.controlHints}
            checked={settings.controlHints}
            onChange={(controlHints) => {
              onChange({ controlHints });
            }}
          />
          {touch && (
            <Choice
              label={text.joystickSize}
              value={settings.joystickSize}
              options={JOYSTICK_SIZES.map((value) => ({ value, label: text.joystick[value] }))}
              onChange={(joystickSize) => {
                onChange({ joystickSize });
              }}
            />
          )}
        </Section>
        <Section title={text.graphics}>
          <Choice
            label={text.quality}
            value={settings.graphicsQuality}
            options={GRAPHICS_QUALITIES.map((value) => ({ value, label: text.qualities[value] }))}
            onChange={(graphicsQuality) => {
              onChange({ graphicsQuality });
            }}
          >
            <p className="setting__note">
              {settings.graphicsQuality === 'auto'
                ? fill(text.autoNow, { level: text.qualities[quality].toLowerCase() })
                : text.qualityNotes[settings.graphicsQuality]}
            </p>
          </Choice>
        </Section>
        <Section title={text.tet}>
          <Choice
            label={text.tetWhen}
            value={settings.tet}
            options={TET_MODES.map((value) => ({ value, label: text.tetModes[value] }))}
            onChange={(tet) => {
              onChange({ tet });
            }}
          >
            <p className="setting__note">{text.tetNotes[settings.tet]}</p>
          </Choice>
        </Section>
        <Section title={text.language}>
          <div className="setting">
            <label htmlFor={languageId}>{text.language}</label>
            <select
              id={languageId}
              value={settings.language}
              onChange={(event) => {
                const language = LANGUAGES.find((known) => known === event.target.value);
                if (language) onChange({ language });
              }}
            >
              {LANGUAGES.map((language) => (
                <option key={language} value={language}>
                  {text.languages[language]}
                </option>
              ))}
            </select>
            <p className="setting__note">{text.languageNote}</p>
          </div>
        </Section>
        <Section title={text.data}>
          <p className="setting__note">{text.eraseNote}</p>
          <button
            type="button"
            className="button button--quiet"
            onClick={() => {
              setErasing(true);
            }}
          >
            <Icon name="trash" />
            {strings.progress.journal.erase}
          </button>
        </Section>
      </div>
      <button type="button" className="button" data-sound="back" onClick={onClose}>
        <Icon name="check" />
        {text.done}
      </button>
    </Dialog>
  );
}

/** The name holds as it is typed; one that was wiped out is not taken. */
function NameField() {
  const { name, onRename } = usePlayerName();
  const [typed, setTyped] = useState(name);
  const id = useId();
  return (
    <div className="setting setting--name">
      <label htmlFor={id}>{text.name}</label>
      <input
        id={id}
        className="field__input"
        value={typed}
        maxLength={NAME_LENGTH}
        autoComplete="nickname"
        onChange={(event) => {
          setTyped(event.target.value);
          onRename(event.target.value);
        }}
        onBlur={() => {
          setTyped(name);
        }}
      />
      <p className="setting__note">{text.nameNote}</p>
    </div>
  );
}

function Section({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  const id = useId();
  return (
    <section className="settings__section" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {children}
    </section>
  );
}
