import { useCallback, useEffect, useRef, useState } from 'react';
import { describePrompt, type Question } from '../../src/core/engine/question';
import { mount } from '../../src/ui/mount';
import { useI18n } from '../../src/ui/i18n/useI18n';
import { Digits } from '../../src/ui/run/Digits';
import { Keypad } from '../../src/ui/run/Keypad';
import { LeaveDialog } from '../../src/ui/run/LeaveDialog';
import { answerCells, wrongColumns } from '../../src/ui/run/runView';
import '../../src/ui/run/run.css';
import { themeFiles } from '../../src/ui/theme/themeFiles';
import { MistakeHelp } from '../../src/ui/training/MistakeHelp';
import { paper } from '../../tests/themes';

// The help after a mistake alone, only in `npm run dev`, inside the shapes of the run screen. The address
// has the question and the wrong answer: ?question={...}&typed=1050. OK or Enter gives that answer.

const search = new URLSearchParams(location.search);
const question = JSON.parse(search.get('question') ?? '{}') as Question;
const typed = search.get('typed') ?? '';

const leaveTexts = {
  warning: 'run.leaveWarning',
  stay: 'run.stay',
  leave: 'run.leave',
} as const;

function Page() {
  const { text, message } = useI18n();
  const [isMiss, setIsMiss] = useState(false);
  const [continued, setContinued] = useState(0);
  const [isLeaving, setIsLeaving] = useState(false);
  const leaving = useRef<HTMLDialogElement>(null);

  const answer = useCallback((key: string) => {
    if (key === 'confirm') setIsMiss(true);
  }, []);
  const askToLeave = useCallback(() => {
    leaving.current?.showModal();
    setIsLeaving(true);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (leaving.current?.open || event.repeat) return;
      if (event.key === 'Escape') askToLeave();
      else if (event.key === 'Enter' && !isMiss) setIsMiss(true);
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [askToLeave, isMiss]);

  const { value } = question.answerSpec;
  const columns = isMiss ? wrongColumns(typed, value) : [];
  return (
    <main
      className="run"
      data-moment={isMiss ? 'miss' : undefined}
      data-continued={continued}
      onMouseDown={(event) => event.preventDefault()}
    >
      <h1 className="sr-only">{text('app.name')}</h1>
      <div className="run-corner">
        <p className="run-streak">
          {text('run.streak')} <Digits>0</Digits>
        </p>
      </div>
      <span />
      <button type="button" className="run-leave" aria-label={text('run.leave')} onClick={askToLeave}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
      <div className="run-stage">
        <p className="run-question" data-kind={question.prompt.kind}>
          <Digits>{message(describePrompt(question.prompt))}</Digits>
        </p>
        <p className="run-answer" role="img" aria-label={`${text('run.rightAnswer')} ${value}`}>
          {Array.from({ length: answerCells }, (_, i) => (
            <i key={i} className={columns[i]?.isWrong ? 'run-wrong' : undefined}>
              {columns[i]?.digit}
            </i>
          ))}
        </p>
        <p className="run-note">
          {isMiss ? (
            <>
              {text('run.typed')} <Digits>{typed}</Digits>
            </>
          ) : null}
        </p>
      </div>
      {isMiss ? (
        <MistakeHelp
          question={question}
          typed={typed}
          isPaused={isLeaving}
          onContinue={() => {
            setIsMiss(false);
            setContinued((count) => count + 1);
          }}
        />
      ) : (
        <Keypad onPress={answer} />
      )}
      <LeaveDialog
        ref={leaving}
        texts={leaveTexts}
        isRunning
        onOptions={() => undefined}
        onLeave={() => leaving.current?.close()}
        onClose={() => setIsLeaving(false)}
      />
      <p className="sr-only" role="status">
        {isMiss && !isLeaving ? text('run.saidMiss', { answer: value }) : ''}
      </p>
    </main>
  );
}

mount(<Page />, { ...themeFiles, 'themes/paper.json': paper });
