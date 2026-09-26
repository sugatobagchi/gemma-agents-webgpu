const REALTIME_PATTERNS = [
  /\b(weather|forecast|temperature|humidity|rain|snow)\b/i,
  /\b(today|tonight|tomorrow|right now|currently|this week)\b/i,
  /\b(latest|current|live|real[- ]?time)\b/i,
  /\b(news|headlines|stock|score|exchange rate|price of)\b/i,
  /\b(who won|who wins|winner of|champions?)\b/i,
  /\b(ipl|cricket|premier league|world cup|olympics|t20)\b/i,
  /\b(202[4-9]|203\d)\b/,
  /\bsearch (for|the web|online)\b/i,
];

const KNOWLEDGE_REFUSAL =
  /do not have access|don't have access|cannot tell you|can't tell you|knowledge cutoff|future events|don't have (real[- ]time|internet|browsing)|cannot (browse|access) the (internet|web)/i;

export function needsWebSearch(text: string): boolean {
  return REALTIME_PATTERNS.some((pattern) => pattern.test(text));
}

export function looksLikeKnowledgeRefusal(text: string): boolean {
  return KNOWLEDGE_REFUSAL.test(text);
}

export function buildSearchQuery(userText: string): string {
  return userText
    .replace(/^search for\s+/i, "")
    .replace(/\.$/, "")
    .trim();
}
