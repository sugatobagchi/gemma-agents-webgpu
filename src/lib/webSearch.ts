"use server";

import {
  SEARCH_MAX_SOURCES,
  SEARCH_SNIPPET_MAX_CHARS,
  truncateText,
} from "@/lib/searchContext";

type TavilyResult = {
  title: string;
  url: string;
  content: string;
};

type TavilySearchResponse = {
  query: string;
  answer?: string | null;
  results: TavilyResult[];
};

function compactSnippet(content: string): string {
  const trimmed = content.trim();
  if (!trimmed) return "";

  if (trimmed.startsWith("{") && trimmed.length > 200) {
    const tempMatch = trimmed.match(/'temp_c':\s*([\d.]+)/);
    const conditionMatch = trimmed.match(/'text':\s*'([^']+)'/);
    const humidityMatch = trimmed.match(/'humidity':\s*(\d+)/);

    if (tempMatch || conditionMatch) {
      const parts: string[] = [];
      if (tempMatch) parts.push(`${tempMatch[1]}°C`);
      if (conditionMatch) parts.push(conditionMatch[1]);
      if (humidityMatch) parts.push(`${humidityMatch[1]}% humidity`);
      return parts.join(", ");
    }

    return truncateText(trimmed, 120);
  }

  return truncateText(trimmed, SEARCH_SNIPPET_MAX_CHARS);
}

function formatSearchResults(data: TavilySearchResponse): string {
  const sections: string[] = [];

  if (data.answer?.trim()) {
    sections.push(`Summary: ${data.answer.trim()}`);

    if (data.results?.length) {
      const citations = data.results
        .slice(0, 2)
        .map((result, index) => `${index + 1}. ${result.title} — ${result.url}`)
        .join("\n");
      sections.push(`Sources:\n${citations}`);
    }

    return sections.join("\n\n");
  }

  if (data.results?.length) {
    const snippets = data.results
      .slice(0, SEARCH_MAX_SOURCES)
      .map((result, index) => {
        const snippet = compactSnippet(result.content);
        const lines = [`${index + 1}. ${result.title}`, `   ${result.url}`];
        if (snippet) lines.push(`   ${snippet}`);
        return lines.join("\n");
      })
      .join("\n\n");

    sections.push(`Sources:\n${snippets}`);
  }

  if (sections.length === 0) {
    return `No web results found for "${data.query}".`;
  }

  return sections.join("\n\n");
}

async function fetchTavily(query: string): Promise<string> {
  const apiKey = process.env.TAVILY_API_KEY;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  } else {
    headers["X-Tavily-Access-Mode"] = "keyless";
  }

  const res = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers,
    body: JSON.stringify({
      query,
      search_depth: "basic",
      max_results: SEARCH_MAX_SOURCES,
      include_answer: "basic",
    }),
  });

  if (!res.ok) {
    if (res.status === 429) {
      return "Web search rate limit reached. Set TAVILY_API_KEY for 1,000 free searches per month at https://tavily.com.";
    }
    const detail = await res.text().catch(() => "");
    return `Web search failed (${res.status})${detail ? `: ${detail.slice(0, 200)}` : ""}.`;
  }

  const data = (await res.json()) as TavilySearchResponse;
  return formatSearchResults(data);
}

export async function executeWebSearch(query: string): Promise<string> {
  return fetchTavily(query);
}
