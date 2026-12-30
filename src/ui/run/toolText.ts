import type { Message } from '../../core/engine/question';
import type { Tool } from '../../core/engine/tools';

/** To go inside another text. */
export const toolName = (tool: Tool): Message => ({ key: `tool.${tool}`, values: {} });
