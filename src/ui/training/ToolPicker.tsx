import { maxTools, toggleTool, tools, type Tool } from '../../core/engine/tools';
import { useI18n } from '../i18n/useI18n';
import { ToolIcon } from '../run/ToolIcon';
import './toolPicker.css';

interface Props {
  /** In the order they were chosen. */
  chosen: readonly Tool[];
  onChange(chosen: Tool[]): void;
}

/** No press is refused: one tool too many takes the place of the oldest. */
export function ToolPicker({ chosen, onChange }: Props) {
  const { text } = useI18n();
  const count = text('training.tools', { count: chosen.length, max: maxTools });
  return (
    <fieldset className="tools">
      <legend>{count}</legend>
      {tools.map((tool) => (
        <label key={tool} className="tool">
          <input
            type="checkbox"
            checked={chosen.includes(tool)}
            aria-describedby={`tool-${tool}`}
            onChange={() => onChange(toggleTool(chosen, tool))}
          />
          <ToolIcon tool={tool} />
          <span className="tool-name">{text(`tool.${tool}`)}</span>
          <span id={`tool-${tool}`} className="tool-how prose">
            {text(`tool.${tool}How`)}
          </span>
        </label>
      ))}
      <p className="prose">{text('training.keepHow')}</p>
      {/* A third one takes another off, which nobody pressed. */}
      <p className="sr-only" role="status">
        {[count, ...tools.filter((tool) => chosen.includes(tool)).map((tool) => text(`tool.${tool}`))].join(', ')}
      </p>
    </fieldset>
  );
}
