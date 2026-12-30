import { useI18n } from '../i18n/useI18n';
import { MusicToggle } from './MusicToggle';
import { useMusic } from './useMusic';

/** Apart from the sounds of the answers, which have their own button. */
export function MusicPicker() {
  const { text } = useI18n();
  const { choice, choose } = useMusic();
  return (
    <span className="start-music">
      <MusicToggle />
      {choice.isOn ? (
        <input
          type="range"
          min="5"
          max="100"
          step="5"
          value={choice.volume}
          aria-label={text('music.volume')}
          aria-valuetext={text('result.percent', { percent: choice.volume })}
          onChange={({ target }) => choose({ ...choice, volume: target.valueAsNumber })}
        />
      ) : null}
    </span>
  );
}
