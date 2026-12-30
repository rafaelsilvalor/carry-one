import type { Tool } from '../../core/engine/tools';

/** The sketch of a tool, in small. */
export function ToolIcon({ tool }: { tool: Tool }) {
  return (
    <svg className="tool-icon" viewBox="0 0 128 46" aria-hidden="true">
      {drawings[tool]}
    </svg>
  );
}

const drawings: Record<Tool, React.ReactNode> = {
  places: <path d="M4 9H58V37H4ZM70 9H124V37H70Z" />,
  line: <path d="M4 36H124M14 36a22 22 0 0 1 44 0a17 18 0 0 1 34 0a11 12 0 0 1 22 0" />,
  rounding: <path d="M23 9H61a14 14 0 0 1 0 28H23a14 14 0 0 1 0-28ZM75 23H90M90 12H124V34H90Z" />,
};
