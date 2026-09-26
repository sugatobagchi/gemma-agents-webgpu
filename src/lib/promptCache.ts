const STORAGE_KEY = "gemma-prompt-cache";
const TTL_MS = 12 * 60 * 60 * 1000;
const MAX_ENTRIES = 40;

type CacheEntry = {
  answer: string;
  expiresAt: number;
};

type CacheStore = Record<string, CacheEntry>;

export function normalizePrompt(prompt: string): string {
  return prompt.trim().replace(/\s+/g, " ").toLowerCase();
}

function readStore(): CacheStore {
  if (typeof window === "undefined") return {};

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};

    const parsed = JSON.parse(raw) as CacheStore;
    const now = Date.now();
    const fresh: CacheStore = {};

    for (const [key, entry] of Object.entries(parsed)) {
      if (
        entry &&
        typeof entry.answer === "string" &&
        entry.answer.length > 0 &&
        typeof entry.expiresAt === "number" &&
        entry.expiresAt > now
      ) {
        fresh[key] = entry;
      }
    }

    return fresh;
  } catch {
    return {};
  }
}

function writeStore(store: CacheStore): void {
  const entries = Object.entries(store)
    .sort((a, b) => b[1].expiresAt - a[1].expiresAt)
    .slice(0, MAX_ENTRIES);

  localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
}

export function getCachedPrompt(prompt: string): string | null {
  const key = normalizePrompt(prompt);
  if (!key) return null;

  const store = readStore();
  const answer = store[key]?.answer ?? null;
  if (!answer || looksLikeCachedRefusal(answer)) {
    if (answer) {
      delete store[key];
      try {
        writeStore(store);
      } catch {
        // Ignore quota and private-mode failures.
      }
    }
    return null;
  }

  return answer;
}

function looksLikeCachedRefusal(answer: string): boolean {
  return /do not have access|don't have access|cannot tell you|can't tell you|knowledge cutoff|future events/i.test(
    answer,
  );
}

const UNCACHEABLE_PREFIXES = [
  "I couldn't generate a response.",
  "Something went wrong while generating a response.",
  "Web search failed",
  "Web search rate limit",
];

export function setCachedPrompt(prompt: string, answer: string): void {
  const key = normalizePrompt(prompt);
  const trimmed = answer.trim();
  if (!key || !trimmed || typeof window === "undefined") return;
  if (UNCACHEABLE_PREFIXES.some((prefix) => trimmed.startsWith(prefix))) return;
  if (looksLikeCachedRefusal(trimmed)) return;

  try {
    const store = readStore();
    store[key] = {
      answer: trimmed,
      expiresAt: Date.now() + TTL_MS,
    };
    writeStore(store);
  } catch {
    // Ignore quota and private-mode failures.
  }
}
