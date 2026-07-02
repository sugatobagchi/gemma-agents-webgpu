"use client";

import { GemAvatar } from "./GemAvatar";

export type AgentState =
  | "idle"
  | "thinking"
  | "deciding"
  | "searching"
  | "composing";

const STATUS_CONFIG: Record<
  Exclude<AgentState, "idle">,
  { label: string; sublabel?: string }
> = {
  thinking: { label: "Thinking", sublabel: "Processing your request" },
  deciding: { label: "Deciding", sublabel: "Choosing the best approach" },
  searching: { label: "Searching", sublabel: "Looking up information" },
  composing: { label: "Composing", sublabel: "Writing your answer" },
};

type Props = {
  state: Exclude<AgentState, "idle">;
  searchQuery?: string;
};

export function AgentStatus({ state, searchQuery }: Props) {
  const config = STATUS_CONFIG[state];
  const sublabel =
    state === "searching" && searchQuery
      ? `"${searchQuery}"`
      : config.sublabel;

  return (
    <div className="flex gap-3 items-start animate-fade-in">
      <div className="mt-0.5">
        <GemAvatar size="sm" />
      </div>
      <div className="flex flex-col gap-1.5 pt-0.5">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-gray-800 dark:text-gray-100 animate-pulse">
            {config.label}
          </span>
          <ThinkingDots />
        </div>
        {sublabel && (
          <p className="text-sm text-gray-500 dark:text-gray-400">{sublabel}</p>
        )}
        <div className="flex gap-1 mt-0.5">
          {[0, 150, 300].map((delay) => (
            <span
              key={delay}
              className="h-0.5 w-8 rounded-full bg-gradient-to-r from-blue-400 to-violet-400 animate-pulse"
              style={{ animationDelay: `${delay}ms` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function ThinkingDots() {
  return (
    <span className="inline-flex items-center gap-0.5 h-4">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="size-1 rounded-full bg-violet-500 animate-bounce"
          style={{ animationDelay: `${i * 150}ms` }}
        />
      ))}
    </span>
  );
}
