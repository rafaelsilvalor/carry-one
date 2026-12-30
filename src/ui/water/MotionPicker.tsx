import type { MessageKey } from '../i18n/translator';
import { useI18n } from '../i18n/useI18n';
import { useTheme } from '../theme/useTheme';
import { paces, useMotion, type Pace } from './motion';

const names: Record<Pace, MessageKey> = { full: 'motion.full', soft: 'motion.soft', still: 'motion.still' };

/** Only there while the theme draws water on this screen. */
export function MotionPicker() {
  const { water } = useTheme();
  return water === undefined ? null : <Pickers />;
}

function Pickers() {
  const { text } = useI18n();
  const [motion, setMotion] = useMotion();
  const parts = [
    ['waterInQuestions', 'motion.water'],
    ['constantsInQuestions', 'motion.constants'],
  ] as const;
  return (
    <>
      <label>
        {text('motion.label')}{' '}
        <select value={motion.pace} onChange={({ target }) => setMotion({ ...motion, pace: paces.find((pace) => pace === target.value) ?? motion.pace })}>
          {paces.map((pace) => (
            <option key={pace} value={pace}>
              {text(names[pace])}
            </option>
          ))}
        </select>
      </label>
      {motion.pace === 'still'
        ? null
        : parts.map(([part, name]) => (
            <label key={part} className="start-check">
              <input type="checkbox" checked={motion[part]} onChange={({ target }) => setMotion({ ...motion, [part]: target.checked })} /> {text(name)}
            </label>
          ))}
    </>
  );
}
