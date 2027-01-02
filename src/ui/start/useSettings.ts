import type { MessageKey } from '../i18n/translator';
import { useI18n } from '../i18n/useI18n';
import { usePadConnected } from '../navigation/padInUse';
import { padGuides, padSizes, padWays, usePadGuide, usePadSize, usePadWay, type PadGuide, type PadSize, type PadWay } from '../navigation/padWay';
import { useMusic } from '../music/useMusic';
import { useSound } from '../sound/useSound';
import type { Tilt } from '../theme/tilts';
import { useTheme } from '../theme/useTheme';
import { paces, useMotion, type Pace } from '../water/motion';
import type { SettingId } from './menu';

export interface Option {
  id: string;
  name: string;
  /** For a name in a language of its own. */
  lang?: string;
}

export type Setting =
  | { kind: 'switch'; isOn: boolean; set(isOn: boolean): void }
  /** A scale stops at its ends. The others go around. */
  | { kind: 'options'; options: readonly Option[]; value: string; isScale?: boolean; set(id: string): void };

const tiltNames: Record<Tilt, MessageKey> = { deg4: 'tilt.deg4', deg10: 'tilt.deg10', frame: 'tilt.frame', straight: 'tilt.straight' };
const paceNames: Record<Pace, MessageKey> = { full: 'motion.full', soft: 'motion.soft', still: 'motion.still' };
const wayNames: Record<PadWay, MessageKey> = { digits: 'pad.digits', soroban: 'pad.soroban' };
const guideNames: Record<PadGuide, MessageKey> = { bar: 'pad.guideBar', drawing: 'pad.guideDrawing', both: 'pad.guideBoth', none: 'pad.guideNone' };
const sizeNames: Record<PadSize, MessageKey> = { large: 'pad.sizeLarge', real: 'pad.sizeReal' };
/** From 5 to 100. */
const volumes = Array.from({ length: 20 }, (_, i) => 5 * (i + 1));

/** What each setting is now and can be. One that does not matter on this screen is undefined, and leaves the menu. */
export function useSettings(): Record<SettingId, Setting | undefined> {
  const { text, pick, languages, locale, setLocale } = useI18n();
  const { themes, theme, setThemeId, tilts, tilt, setTilt, water } = useTheme();
  const [motion, setMotion] = useMotion();
  const { isOn, setOn } = useSound();
  const { choice: music, choose: setMusic } = useMusic();
  const [padWay, setPadWay] = usePadWay();
  const [padGuide, setPadGuide] = usePadGuide();
  const [padSize, setPadSize] = usePadSize();
  const hasPad = usePadConnected();
  const inQuestions = (part: 'waterInQuestions' | 'constantsInQuestions'): Setting | undefined =>
    water === undefined || motion.pace === 'still'
      ? undefined
      : { kind: 'switch', isOn: motion[part], set: (isMoving) => setMotion({ ...motion, [part]: isMoving }) };

  return {
    theme: optionsOf(themes.map(({ id, name }) => ({ id, name: pick(name) })), theme?.id, setThemeId),
    tilt: optionsOf(tilts.map((id) => ({ id, name: text(tiltNames[id]) })), tilt, setTilt),
    pace:
      water === undefined
        ? undefined
        : optionsOf(
            paces.map((id) => ({ id, name: text(paceNames[id]) })),
            motion.pace,
            (id) => setMotion({ ...motion, pace: paces.find((pace) => pace === id) ?? motion.pace }),
          ),
    waterInQuestions: inQuestions('waterInQuestions'),
    constantsInQuestions: inQuestions('constantsInQuestions'),
    sound: { kind: 'switch', isOn, set: setOn },
    music: { kind: 'switch', isOn: music.isOn, set: (isPlaying) => setMusic({ ...music, isOn: isPlaying }) },
    volume: music.isOn
      ? {
          kind: 'options',
          isScale: true,
          options: volumes.map((percent) => ({ id: String(percent), name: text('result.percent', { percent }) })),
          value: String(music.volume),
          set: (id) => setMusic({ ...music, volume: Number(id) }),
        }
      : undefined,
    locale: optionsOf(languages.map(({ locale: id, name }) => ({ id, name, lang: id })), locale, setLocale),
    padWay: hasPad
      ? optionsOf(
          padWays.map((id) => ({ id, name: text(wayNames[id]) })),
          padWay,
          (id) => setPadWay(padWays.find((way) => way === id) ?? padWay),
        )
      : undefined,
    padGuide: hasPad
      ? optionsOf(
          padGuides.map((id) => ({ id, name: text(guideNames[id]) })),
          padGuide,
          (id) => setPadGuide(padGuides.find((guide) => guide === id) ?? padGuide),
        )
      : undefined,
    padSize:
      hasPad && (padGuide === 'drawing' || padGuide === 'both')
        ? optionsOf(
            padSizes.map((id) => ({ id, name: text(sizeNames[id]) })),
            padSize,
            (id) => setPadSize(padSizes.find((size) => size === id) ?? padSize),
          )
        : undefined,
  };
}

/** With a single option there is nothing to choose. */
function optionsOf(options: readonly Option[], value: string | undefined, set: (id: string) => void): Setting | undefined {
  return options.length < 2 || value === undefined ? undefined : { kind: 'options', options, value, set };
}

/** One value to the side. On and off are side by side, with on to the left. */
export function step(setting: Setting, by: 1 | -1): void {
  if (setting.kind === 'switch') return setting.set(by === -1);
  const { options, value, isScale = false } = setting;
  const next = options.findIndex(({ id }) => id === value) + by;
  const wanted = options[isScale ? next : (next + options.length) % options.length];
  if (wanted !== undefined) setting.set(wanted.id);
}

/** What Enter, a click and A do. */
export function advance(setting: Setting): void {
  if (setting.kind === 'switch') setting.set(!setting.isOn);
  else step(setting, 1);
}
