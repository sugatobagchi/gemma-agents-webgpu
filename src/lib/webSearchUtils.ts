const REALTIME_PATTERNS = [
  /\b(weather|forecast|temperature|humidity|rain|snow)\b/i,
  /\b(today|tonight|tomorrow|right now|currently|this week)\b/i,
  /\b(latest|current|live|real[- ]?time)\b/i,
  /\b(news|headlines|stock|score|exchange rate|price of)\b/i,
  /\bsearch (for|the web|online)\b/i,
];

export function needsWebSearch(text: string): boolean {
  return REALTIME_PATTERNS.some((pattern) => pattern.test(text));
}

export function buildSearchQuery(userText: string): string {
  return userText
    .replace(/^search for\s+/i, "")
    .replace(/\.$/, "")
    .trim();
}
