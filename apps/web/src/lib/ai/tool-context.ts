import type { ToolExecution } from './tools/types';

/**
 * Formats the output of a local (trusted) tool for the model.
 *
 * Search results are wrapped with an explicit "untrusted web data" warning;
 * Hackers Colony's own catalog is the opposite — it is bundled site data — so
 * it is labelled trusted. The delimiters are still stripped from every value
 * so a future data change can never break out of the wrapper.
 */

const MAX_ROWS = 12;

function oneLine(value: string, max = 300): string {
  return value
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function withoutDelimiters(value: string): string {
  return value.replace(/<\/?(?:hco_resources|web_search_results)[^>]*>/gi, ' ');
}

export function formatLocalToolResults(execution: ToolExecution): string {
  const lines = [
    `<hco_resources tool="${oneLine(execution.tool, 40)}">`,
    'This is trusted data bundled with the Hackers Colony website. Use it to answer directly.',
  ];

  if (execution.context) {
    lines.push('', withoutDelimiters(execution.context));
  }

  if (execution.results.length === 0) {
    lines.push('', 'No catalog entries matched this lookup.');
  } else {
    lines.push('', 'Matching tools:');
    execution.results.slice(0, MAX_ROWS).forEach((result, index) => {
      lines.push(
        `[${index + 1}] ${withoutDelimiters(oneLine(result.title, 120))}`,
        `URL: ${withoutDelimiters(oneLine(result.url, 2048))}`,
        `Details: ${withoutDelimiters(oneLine(result.snippet, 500))}`
      );
    });
  }

  lines.push('</hco_resources>');
  return lines.join('\n');
}
