"use client";

import type { AgentState } from "./AgentStatus";

type Props = {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  disabled: boolean;
  agentState: AgentState;
  placeholder?: string;
};

export function ChatInput({
  value,
  onChange,
  onSend,
  disabled,
  agentState,
  placeholder = "Ask Gemma anything...",
}: Props) {
  const isBusy = agentState !== "idle";

  return (
    <div className="w-full max-w-3xl mx-auto px-3 sm:px-4 pb-4 sm:pb-6">
      <div
        className={`flex items-center gap-2 rounded-full border bg-white dark:bg-gray-900 px-2 py-2 shadow-lg shadow-gray-200/50 dark:shadow-none transition-all ${
          isBusy
            ? "border-violet-200 dark:border-violet-800/50 opacity-80"
            : "border-gray-200 dark:border-gray-700 focus-within:border-violet-300 dark:focus-within:border-violet-600 focus-within:ring-2 focus-within:ring-violet-100 dark:focus-within:ring-violet-900/30"
        }`}
      >
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              onSend();
            }
          }}
          disabled={disabled || isBusy}
          placeholder={isBusy ? "Gemma is responding..." : placeholder}
          className="flex-1 min-w-0 bg-transparent px-3 sm:px-4 py-2.5 text-base sm:text-[15px] text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 outline-none disabled:cursor-not-allowed"
          suppressHydrationWarning
        />
        <button
          onClick={onSend}
          disabled={disabled || isBusy || !value.trim()}
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 transition-all hover:scale-105 active:scale-95 disabled:bg-gray-200 dark:disabled:bg-gray-700 disabled:text-gray-400 disabled:scale-100 disabled:cursor-not-allowed"
          aria-label="Send message"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-5"
          >
            <path d="M12 19V5M5 12l7-7 7 7" />
          </svg>
        </button>
      </div>
      <p className="mt-3 text-center text-xs text-gray-400 dark:text-gray-500">
        Runs locally on your device · No cloud required
      </p>
    </div>
  );
}
