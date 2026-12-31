import { useRef, type CSSProperties } from 'react';
import type { TrainingScenario } from '../../core/scenario/loadScenario';
import { useI18n } from '../i18n/useI18n';
import { PlayButton } from '../PlayButton';
import '../screens.css';
import { useEarlyPressGuard } from '../useEarlyPressGuard';
import { Water, WaterEdge } from '../water/Water';
import './placement.css';
import { minutesOfWholeTest } from './placementView';

interface Props {
  scenario: TrainingScenario;
  /** Whether the person already has a level to go back to. */
  hasProgress: boolean;
  onStart(): void;
  onSkip(): void;
}

export function PlacementIntro({ scenario, hasProgress, onStart, onSkip }: Props) {
  const { text } = useI18n();
  const ignoreEarlyPress = useEarlyPressGuard(true);
  const startButton = useRef<HTMLButtonElement>(null);
  const { questions, hitsToPass } = scenario.placement;
  const title = text('placement.title');
  return (
    <main className="screen placement placement-intro" onClickCapture={ignoreEarlyPress}>
      <Water hasCredits />
      <WaterEdge />
      <div className="screen-body">
        <h1 style={{ '--length': title.length } as CSSProperties}>{title}</h1>
        {/* The focus goes to the button, which brings this to a screen reader. */}
        <div id="placement-about" className="placement-about">
          <p>{text('placement.aim')}</p>
          <p className="prose">
            {text('placement.how', { questions, hitsToPass, minutes: minutesOfWholeTest(scenario) })}
          </p>
          <p className="prose">{text('placement.pace')}</p>
          <p className="prose">{text(hasProgress ? 'placement.again' : 'placement.optional')}</p>
        </div>
      </div>
      <div className="screen-actions">
        <PlayButton ref={startButton} describedBy="placement-about" onPlay={onStart}>
          {text('placement.start')}
        </PlayButton>
        <button type="button" className="to-start" data-back onClick={onSkip}>
          {text(hasProgress ? 'placement.back' : 'placement.skip')}
        </button>
      </div>
    </main>
  );
}
