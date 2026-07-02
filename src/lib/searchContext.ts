export const SEARCH_SNIPPET_MAX_CHARS = 280;
export const SEARCH_MAX_SOURCES = 3;
export const SEARCH_RESULT_MAX_CHARS = 2000;
export const SEARCH_PROMPT_MAX_CHARS = 2500;
export const SEARCH_RETRY_MAX_CHARS = 800;
export const MAX_HISTORY_TURNS_BEFORE_SEARCH = 2;

export function truncateText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars - 1).trimEnd()}…`;
}

export function extractAnswerOnly(searchResults: string): string | null {
  const match = searchResults.match(/^Summary:\s*(.+)$/m);
  return match?.[1]?.trim() ?? null;
}

export function buildSearchPrompt(userText: string, searchResults: string): string {
  const compactResults = truncateText(searchResults, SEARCH_RESULT_MAX_CHARS);
  const prompt = [
    `The user asked: "${userText}"`,
    "",
    "Web search results:",
    compactResults,
    "",
    "Answer the user's question directly using this data. Do not say you lack access to real-time information.",
  ].join("\n");

  return truncateText(prompt, SEARCH_PROMPT_MAX_CHARS);
}

export function buildSearchFallback(userText: string, searchResults: string): string {
  const summary = extractAnswerOnly(searchResults);
  if (summary) return summary;

  if (/no web results found/i.test(searchResults)) {
    return `I searched the web but couldn't find reliable results for: "${userText}". Try rephrasing your question.`;
  }

  return `I found this from a web search:\n\n${truncateText(searchResults, 1200)}`;
}

export function isLikelyContextLimitError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return /too many tokens/i.test(message);
}
