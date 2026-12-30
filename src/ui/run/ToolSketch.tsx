import { memo } from 'react';
import type { Prompt } from '../../core/engine/question';
import { slotsOf, type Tool } from '../../core/engine/tools';
import type { MessageKey } from '../i18n/translator';
import { useI18n } from '../i18n/useI18n';
import { shownNumbers, type Keeping } from './keeping';
import { KeptNumber } from './KeptNumber';
import { LineSketch } from './LineSketch';
import './places.css';
import { toolName } from './toolText';

interface Props {
  tool: Tool;
  prompt: Prompt;
  keeping: Keeping;
  /** False under the feedback, where the numbers only stay to be read. */
  isAsking: boolean;
  onDrop(id: number): void;
}

/** What each free place says: while it is the next one, and before. Beyond the list, only the next one speaks. */
const placeTexts: Record<Exclude<Tool, 'line'>, readonly { next: MessageKey; before: MessageKey }[]> = {
  places: [],
  rounding: [
    { next: 'run.keepRound', before: 'run.round' },
    { next: 'run.keepFix', before: 'run.fix' },
  ],
};

/**
 * The numbers kept on the way to the answer, as the tool in use draws them. It never says whether they
 * are right. Without places in this question the row is empty, and nothing else moves.
 */
export const ToolSketch = memo(function ToolSketch({ tool, prompt, keeping, isAsking, onDrop }: Props) {
  const { text } = useI18n();
  const slots = slotsOf(tool, prompt);
  const numbers = shownNumbers(keeping);
  if (slots === 0) return <div className="run-places" />;
  return (
    <div className="run-places" role="group" aria-label={`${text('run.tool', { tool: toolName(tool) })}. ${text('run.kept')}`}>
      {tool === 'line' ? (
        <LineSketch prompt={prompt} numbers={numbers} isAsking={isAsking} onDrop={onDrop} />
      ) : (
        Array.from({ length: slots }, (_, place) => {
          const number = numbers.find((kept) => kept.place === place);
          if (number !== undefined) return <KeptNumber key={number.id} id={number.id} value={number.value} isAsking={isAsking} onDrop={onDrop} />;
          const isNext = isAsking && Array.from({ length: place }, (_, other) => other).every((other) => numbers.some((kept) => kept.place === other));
          const says = placeTexts[tool][place]?.[isNext ? 'next' : 'before'] ?? (isNext ? 'run.keepHint' : undefined);
          return (
            <span key={`free-${place}`} className="run-place">
              {says === undefined ? null : text(says)}
            </span>
          );
        })
      )}
    </div>
  );
});
