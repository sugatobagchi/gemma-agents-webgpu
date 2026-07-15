"use client";

import { useSyncExternalStore } from "react";
import {
  applyTheme,
  getResolvedTheme,
  subscribeTheme,
  type Theme,
} from "@/lib/theme";

function getServerTheme(): Theme {
  return "light";
}

function SunIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-5"
      aria-hidden
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-5"
      aria-hidden
    >
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

function useTheme() {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getResolvedTheme,
    getServerTheme,
  );
  const toggle = () => applyTheme(theme === "dark" ? "light" : "dark");
  return { theme, toggle };
}

type Props = {
  variant?: "floating" | "inline";
};

export function ThemeToggle({ variant = "floating" }: Props) {
  const { theme, toggle } = useTheme();
  const label = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";

  if (variant === "inline") {
    return (
      <button
        type="button"
        onClick={toggle}
        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
      >
        {theme === "dark" ? <SunIcon /> : <MoonIcon />}
        {theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      className="fixed bottom-6 right-6 z-50 hidden size-11 items-center justify-center rounded-full border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-200 shadow-lg shadow-gray-200/60 dark:shadow-none hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors sm:flex"
    >
      {theme === "dark" ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}
