import type { ToolDefinition, ToolSchema } from './types';
import { hcoResourcesTool } from './hco-resources';
import { webSearchTool } from './web-search';

/**
 * Tool registry.
 *
 * The single list every other module reads from: the orchestrator offers only
 * these schemas to the model, and only these names can be executed. An unknown
 * name from the model is rejected, not looked up dynamically.
 */
const registry = new Map<string, ToolDefinition>([
  [webSearchTool.name, webSearchTool],
  [hcoResourcesTool.name, hcoResourcesTool],
]);

export function getTool(name: string): ToolDefinition | null {
  return registry.get(name) ?? null;
}

/** Tools the server is actually configured to run right now. */
export function availableTools(): ToolDefinition[] {
  return Array.from(registry.values()).filter((tool) => tool.available());
}

/** OpenAI `tools[]` payload for the model. Empty when nothing is configured. */
export function toolSchemas(): ToolSchema[] {
  return availableTools().map((tool) => ({
    type: 'function',
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
    },
  }));
}
