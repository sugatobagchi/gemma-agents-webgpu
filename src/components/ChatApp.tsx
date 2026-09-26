"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import {
  Engine,
  type Conversation,
  type Message as LlmMessage,
} from "@litert-lm/core";
import { get, set } from "idb-keyval";
import { AgentStatus, type AgentState } from "@/components/AgentStatus";
import { ChatMessage } from "@/components/ChatMessage";
import { ChatInput } from "@/components/ChatInput";
import {
  DownloadProgress,
  type DownloadState,
} from "@/components/DownloadProgress";
import { ModelManager } from "@/components/ModelManager";
import { ThemeToggle } from "@/components/ThemeToggle";
import { installLiteRtLogFilter } from "@/lib/suppressLiteRtLogs";
import { MODEL_DIR_KEY, MODEL_FILENAME, MODEL_URL } from "@/lib/modelStorage";
import { executeWebSearch } from "@/lib/webSearch";
import {
  buildSearchQuery,
  looksLikeKnowledgeRefusal,
  needsWebSearch,
} from "@/lib/webSearchUtils";
import {
  buildSearchFallback,
  buildSearchPrompt,
  extractAnswerOnly,
  isLikelyContextLimitError,
  truncateText,
  SEARCH_RETRY_MAX_CHARS,
} from "@/lib/searchContext";
import {
  appendCachedExchange,
  trimConversationForSearch,
} from "@/lib/conversationTrim";
import { getCachedPrompt, setCachedPrompt } from "@/lib/promptCache";
import { GemAvatar } from "@/components/GemAvatar";

type Props = {
  isMobileDevice: boolean;
};

const SYSTEM_PROMPT = `You are a helpful AI assistant with access to a web search tool.

When the user asks about real-time or current information (weather, news, scores, prices, sports results, who won a recent event, anything about 2024 or later), you MUST respond with ONLY this exact format and nothing else:
[SEARCH: "concise search query"]

Examples:
- User: "weather in Kolkata today" → [SEARCH: "Kolkata weather today"]
- User: "latest news on AI" → [SEARCH: "latest AI news"]
- User: "who won IPL 2026" → [SEARCH: "IPL 2026 winner"]

Do NOT say you lack internet access or cannot know future or recent events. Use [SEARCH: "..."] instead.
For general knowledge that does not require current data, answer normally.`;

type Message = { role: "user" | "assistant"; content: string };

function getMessageText({ content }: LlmMessage): string {
  if (typeof content === "string") return content;
  return content?.[0]?.text ?? "";
}

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === "AbortError";
}

async function cleanupPartialDownload(
  dirHandle: FileSystemDirectoryHandle,
  writable: FileSystemWritableFileStream | null,
) {
  await writable?.abort().catch(() => {});
  await dirHandle.removeEntry(MODEL_FILENAME).catch(() => {});
}

async function downloadModelToFile(
  dirHandle: FileSystemDirectoryHandle,
  fileHandle: FileSystemFileHandle,
  signal: AbortSignal,
  onProgress: (state: DownloadState) => void,
  onReader?: (reader: ReadableStreamDefaultReader<Uint8Array> | null) => void,
) {
  const response = await fetch(MODEL_URL, { signal });
  if (!response.ok) {
    throw new Error(`Download failed (${response.status})`);
  }

  const total = Number(response.headers.get("Content-Length")) || null;
  onProgress({ progress: 0, received: 0, total });

  const writable = await fileHandle.createWritable();
  const reader = response.body?.getReader();
  if (!reader) {
    await writable.abort();
    throw new Error("No response body");
  }

  onReader?.(reader);
  let received = 0;

  try {
    while (true) {
      if (signal.aborted) {
        throw new DOMException("Download cancelled", "AbortError");
      }

      const { done, value } = await reader.read();
      if (done) break;

      await writable.write(value);
      received += value.length;
      onProgress({
        received,
        total,
        progress: total
          ? Math.min(100, Math.round((received / total) * 100))
          : 0,
      });
    }

    await writable.close();
  } catch (err) {
    await cleanupPartialDownload(dirHandle, writable);
    throw err;
  } finally {
    onReader?.(null);
  }
}

const SUGGESTIONS = [
  "Explain how WebGPU works",
  "Who won IPL 2026?",
  "Write a haiku about local AI",
];

function getReadinessBadge(
  isReady: boolean,
  download: DownloadState | null,
  status: string,
) {
  if (isReady) {
    return {
      label: "Ready",
      className:
        "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
    };
  }

  if (download) {
    return {
      label: "Downloading",
      className:
        "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
    };
  }

  const lower = status.toLowerCase();
  if (lower.includes("error") || lower.includes("denied")) {
    return {
      label: "Error",
      className: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
    };
  }

  if (
    lower.includes("loading") ||
    lower.includes("checking") ||
    lower.includes("downloading")
  ) {
    return {
      label: "Loading",
      className:
        "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 animate-pulse",
    };
  }

  return {
    label: "Not Ready",
    className:
      "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 animate-pulse",
  };
}

async function streamText(
  text: string,
  onChunk: (partial: string) => void,
  chunkSize = 3,
  delayMs = 12,
) {
  for (let i = chunkSize; i <= text.length; i += chunkSize) {
    onChunk(text.slice(0, i));
    await new Promise((r) => setTimeout(r, delayMs));
  }
  onChunk(text);
}

export function ChatApp({ isMobileDevice }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isReady, setIsReady] = useState(false);
  const [status, setStatus] = useState("Waiting for directory selection...");
  const [agentState, setAgentState] = useState<AgentState>("idle");
  const [searchQuery, setSearchQuery] = useState("");
  const [streamingContent, setStreamingContent] = useState("");
  const [download, setDownload] = useState<DownloadState | null>(null);
  const [isCancellingDownload, setIsCancellingDownload] = useState(false);
  const [showModelManager, setShowModelManager] = useState(false);
  const [showMobileWarning, setShowMobileWarning] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [loadedModelFilename, setLoadedModelFilename] = useState<string | null>(
    null,
  );

  const conversationRef = useRef<Conversation | null>(null);
  const engineRef = useRef<Engine | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const downloadAbortRef = useRef<AbortController | null>(null);
  const downloadReaderRef =
    useRef<ReadableStreamDefaultReader<Uint8Array> | null>(null);
  const downloadCancelledRef = useRef(false);

  const scrollToBottom = useCallback(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, []);

  useEffect(() => {
    return installLiteRtLogFilter();
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, agentState, streamingContent, scrollToBottom]);

  useEffect(() => {
    if (!showMobileMenu) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowMobileMenu(false);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showMobileMenu]);

  const cancelDownload = useCallback(() => {
    if (!downloadAbortRef.current) return;
    downloadCancelledRef.current = true;
    setIsCancellingDownload(true);
    downloadAbortRef.current.abort();
    void downloadReaderRef.current?.cancel().catch(() => {});
  }, []);

  const initializeLocalModel = async () => {
    try {
      let dirHandle = await get(MODEL_DIR_KEY);

      if (!dirHandle) {
        dirHandle = await (
          window as unknown as {
            showDirectoryPicker: (options?: {
              mode?: "read" | "readwrite";
            }) => Promise<FileSystemDirectoryHandle>;
          }
        ).showDirectoryPicker({ mode: "readwrite" });
        await set(MODEL_DIR_KEY, dirHandle);
      } else {
        const permission = await dirHandle.requestPermission({
          mode: "readwrite",
        });
        if (permission !== "granted") {
          setStatus("Permission denied to access model folder.");
          return;
        }
      }

      setStatus("Checking folder for Gemma 4 E2B model...");
      const fileHandle = await dirHandle.getFileHandle(MODEL_FILENAME, {
        create: true,
      });
      let file = await fileHandle.getFile();

      if (file.size === 0) {
        setStatus("Downloading model...");
        downloadCancelledRef.current = false;
        setIsCancellingDownload(false);

        const abortController = new AbortController();
        downloadAbortRef.current = abortController;

        try {
          await downloadModelToFile(
            dirHandle,
            fileHandle,
            abortController.signal,
            setDownload,
            (reader) => {
              downloadReaderRef.current = reader;
            },
          );
        } finally {
          downloadAbortRef.current = null;
          downloadReaderRef.current = null;
          setDownload(null);
          setIsCancellingDownload(false);
        }

        file = await fileHandle.getFile();
      }

      setStatus("Loading model into WebGPU...");
      const engine = await Engine.create({
        model: file.stream(),
      });

      engineRef.current = engine;
      conversationRef.current = await engine.createConversation({
        preface: {
          messages: [
            {
              role: "system",
              content: SYSTEM_PROMPT,
            },
          ],
        },
      });

      setIsReady(true);
      setLoadedModelFilename(MODEL_FILENAME);
      setStatus("Ready");
    } catch (err) {
      setDownload(null);
      setIsCancellingDownload(false);
      downloadAbortRef.current = null;
      downloadReaderRef.current = null;

      if (isAbortError(err)) {
        if (downloadCancelledRef.current) {
          downloadCancelledRef.current = false;
          setStatus("Download cancelled. Click “Set up model” to try again.");
          return;
        }
        setStatus(
          "Folder selection cancelled. Click “Set up model” to try again.",
        );
        return;
      }
      console.error(err);
      setStatus("Error loading model. Check console.");
    }
  };

  const synthesizeSearchAnswer = async (
    conversation: Conversation,
    userText: string,
    searchResults: string,
  ): Promise<string> => {
    const prompt = buildSearchPrompt(userText, searchResults);
    const response = await conversation.sendMessage({
      role: "user",
      content: prompt,
    });
    return getMessageText(response)
      .replace(/\[SEARCH:.*?\]/g, "")
      .trim();
  };

  const runSearchFlow = async (
    conversation: Conversation,
    userText: string,
    query: string,
  ): Promise<string> => {
    setAgentState("deciding");
    await new Promise((r) => setTimeout(r, 400));
    setSearchQuery(query);
    setAgentState("searching");

    const searchResults = await executeWebSearch(query);

    let activeConversation = conversation;
    if (engineRef.current) {
      activeConversation = await trimConversationForSearch(
        engineRef.current,
        conversation,
      );
      if (activeConversation !== conversation) {
        conversationRef.current = activeConversation;
      }
    }

    setAgentState("thinking");

    try {
      return await synthesizeSearchAnswer(
        activeConversation,
        userText,
        searchResults,
      );
    } catch (err) {
      if (!isLikelyContextLimitError(err)) {
        console.error("Search synthesis failed:", err);
        return buildSearchFallback(userText, searchResults);
      }

      const compactResults =
        extractAnswerOnly(searchResults) ??
        truncateText(searchResults, SEARCH_RETRY_MAX_CHARS);

      try {
        return await synthesizeSearchAnswer(
          activeConversation,
          userText,
          compactResults,
        );
      } catch (retryErr) {
        console.error("Search synthesis retry failed:", retryErr);
        return buildSearchFallback(userText, searchResults);
      }
    }
  };

  const handleSend = async (text?: string) => {
    const userText = (text ?? input).trim();
    if (!userText || !conversationRef.current) return;

    const conversation = conversationRef.current;

    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: userText }]);

    const cached = getCachedPrompt(userText);
    if (cached && engineRef.current) {
      try {
        setAgentState("thinking");
        await new Promise((resolve) => setTimeout(resolve, 2000));
        setAgentState("composing");
        setStreamingContent("");
        await streamText(cached, setStreamingContent);
        setMessages((prev) => [...prev, { role: "assistant", content: cached }]);

        const next = await appendCachedExchange(
          engineRef.current,
          conversation,
          userText,
          cached,
        );
        conversationRef.current = next;
      } catch (err) {
        console.error("Cached reply failed:", err);
        const fallback =
          "Something went wrong while generating a response. Please try again.";
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: fallback },
        ]);
      } finally {
        setStreamingContent("");
        setAgentState("idle");
        setSearchQuery("");
      }
      return;
    }

    setAgentState("thinking");

    let aiText = "";

    try {
      if (needsWebSearch(userText)) {
        aiText = await runSearchFlow(
          conversation,
          userText,
          buildSearchQuery(userText),
        );
      } else {
        const response = await conversation.sendMessage({
          role: "user",
          content: userText,
        });
        aiText = getMessageText(response);

        if (
          aiText.includes("[SEARCH:") ||
          looksLikeKnowledgeRefusal(aiText)
        ) {
          const match = aiText.match(/\[SEARCH:\s*"(.*?)"\]/);
          const query = match ? match[1] : buildSearchQuery(userText);
          aiText = await runSearchFlow(conversation, userText, query);
        }
      }

      aiText = aiText.replace(/\[SEARCH:.*?\]/g, "").trim();
      if (!aiText) {
        aiText =
          "I couldn't generate a response. Please try asking again in a different way.";
      }

      setAgentState("composing");
      setStreamingContent("");

      await streamText(aiText, setStreamingContent);
      setMessages((prev) => [...prev, { role: "assistant", content: aiText }]);
      setCachedPrompt(userText, aiText);
    } catch (err) {
      console.error("Message handling failed:", err);
      const fallback =
        "Something went wrong while generating a response. Please try again.";
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: fallback },
      ]);
    } finally {
      setStreamingContent("");
      setAgentState("idle");
      setSearchQuery("");
    }
  };

  const handleSetupModelClick = () => {
    setShowMobileMenu(false);

    if (isMobileDevice) {
      setShowMobileWarning(true);
      return;
    }

    void initializeLocalModel();
  };

  const handleModelDeleted = (filename: string) => {
    if (loadedModelFilename !== filename) return;

    conversationRef.current = null;
    engineRef.current = null;
    setIsReady(false);
    setLoadedModelFilename(null);
    setMessages([]);
    setStatus("Model deleted. Click “Set up model” to download again.");
  };

  const isBusy = agentState !== "idle";
  const readiness = getReadinessBadge(isReady, download, status);

  return (
    <div className="flex flex-col h-dvh bg-[var(--background)]">
      {/* Header */}
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 sm:px-6 py-3 sm:py-4 border-b border-gray-200/80 dark:border-gray-800">
        <div className="flex items-center gap-3 min-w-0">
          <GemAvatar />
          <div className="min-w-0">
            <h1 className="text-base font-semibold text-gray-900 dark:text-gray-100">
              Gemma
            </h1>
            <p className="text-xs text-gray-500 dark:text-gray-400 truncate max-w-[55vw] sm:max-w-none">
              {status}
            </p>
          </div>
        </div>
        {/* Desktop controls */}
        <div className="hidden sm:flex items-center gap-3 flex-wrap justify-end">
          <span
            className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${readiness.className}`}
          >
            {readiness.label}
          </span>
          <button
            type="button"
            onClick={() => setShowModelManager(true)}
            className="whitespace-nowrap rounded-full border border-gray-200 dark:border-gray-700 px-4 py-1.5 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
          >
            Models
          </button>
          {!isReady && !download && (
            <button
              onClick={handleSetupModelClick}
              className="whitespace-nowrap rounded-full bg-gray-900 dark:bg-gray-100 px-4 py-1.5 text-sm font-medium text-white dark:text-gray-900 hover:opacity-90 transition-opacity"
            >
              Set up model
            </button>
          )}
        </div>

        {/* Mobile menu */}
        <div className="relative sm:hidden">
          <button
            type="button"
            onClick={() => setShowMobileMenu((v) => !v)}
            aria-label="Open menu"
            aria-haspopup="menu"
            aria-expanded={showMobileMenu}
            className="relative flex size-9 items-center justify-center rounded-full border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              className="size-5"
              aria-hidden
            >
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
            {!isReady && !download && (
              <span
                className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-amber-500 ring-2 ring-[var(--background)] animate-pulse"
                aria-hidden
              />
            )}
          </button>

          {showMobileMenu && (
            <>
              <button
                type="button"
                aria-label="Close menu"
                className="fixed inset-0 z-40"
                onClick={() => setShowMobileMenu(false)}
              />
              <div
                role="menu"
                className="absolute right-0 top-full z-50 mt-2 w-60 rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-xl p-2 flex flex-col gap-1"
              >
                <div className="flex items-center justify-between px-3 py-1.5">
                  <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                    Status
                  </span>
                  <span
                    className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${readiness.className}`}
                  >
                    {readiness.label}
                  </span>
                </div>

                {!isReady && !download && (
                  <button
                    type="button"
                    onClick={handleSetupModelClick}
                    className="flex w-full items-center gap-3 rounded-xl bg-gray-900 dark:bg-gray-100 px-3 py-2.5 text-sm font-medium text-white dark:text-gray-900 hover:opacity-90 transition-opacity"
                  >
                    Set up model
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileMenu(false);
                    setShowModelManager(true);
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                >
                  Models
                </button>

                <div className="my-1 border-t border-gray-200 dark:border-gray-800" />

                <ThemeToggle variant="inline" />
              </div>
            </>
          )}
        </div>
      </header>

      <ModelManager
        open={showModelManager}
        onClose={() => setShowModelManager(false)}
        loadedModelFilename={loadedModelFilename}
        onModelDeleted={handleModelDeleted}
      />

      {showMobileWarning && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close"
            className="absolute inset-0 bg-black/40"
            onClick={() => setShowMobileWarning(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-warning-title"
            className="relative w-full max-w-sm rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-xl p-5 text-center"
          >
            <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-6"
                aria-hidden
              >
                <rect x="2" y="4" width="20" height="12" rx="2" />
                <path d="M2 20h20" />
              </svg>
            </div>
            <h2
              id="mobile-warning-title"
              className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1"
            >
              Not optimized for mobile
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-5">
              Setting up the model needs desktop features (WebGPU and local
              file access) that mobile browsers don&apos;t support yet.
              Please open this app on a laptop to set up the model.
            </p>
            <button
              type="button"
              onClick={() => setShowMobileWarning(false)}
              className="w-full rounded-full bg-gray-900 dark:bg-gray-100 px-4 py-2.5 text-sm font-medium text-white dark:text-gray-900 hover:opacity-90 transition-opacity"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-4 py-6 sm:py-8 flex flex-col gap-6 sm:gap-8">
          {download ? (
            <DownloadProgress
              progress={download.progress}
              received={download.received}
              total={download.total}
              onCancel={cancelDownload}
              isCancelling={isCancellingDownload}
            />
          ) : messages.length === 0 && !isBusy ? (
            <div className="flex flex-col items-center justify-center min-h-[50vh] text-center animate-fade-in">
              <div className="mb-6">
                <div className="size-16 rounded-full bg-gradient-to-br from-blue-500 via-violet-500 to-fuchsia-500 flex items-center justify-center text-white shadow-lg mx-auto">
                  <svg
                    viewBox="0 0 24 24"
                    className="size-8"
                    fill="currentColor"
                  >
                    <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                  </svg>
                </div>
              </div>
              <h2 className="text-3xl font-normal text-gray-800 dark:text-gray-100 mb-2">
                Hello
              </h2>
              <p className="text-gray-500 dark:text-gray-400 mb-8 max-w-sm">
                Ask me anything. Everything runs locally on your machine.
              </p>
              {!isReady && !download && (
                <p className="sm:hidden -mt-6 mb-8 flex items-center justify-center gap-1.5 text-xs text-gray-400 dark:text-gray-500">
                  Tap
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    className="size-3.5"
                    aria-hidden
                  >
                    <path d="M4 7h16M4 12h16M4 17h16" />
                  </svg>
                  in the top right to select a model
                </p>
              )}
              <div className="flex flex-wrap gap-2 justify-center">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => handleSend(s)}
                    disabled={!isReady}
                    className="rounded-full border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {messages.map((msg, idx) => (
            <ChatMessage key={idx} role={msg.role} content={msg.content} />
          ))}

          {isBusy && agentState !== "composing" && (
            <AgentStatus
              state={agentState as Exclude<AgentState, "idle">}
              searchQuery={searchQuery}
            />
          )}

          {agentState === "composing" && streamingContent && (
            <ChatMessage
              role="assistant"
              content={streamingContent}
              isStreaming
            />
          )}
        </div>
      </div>

      {/* Input */}
      <div className="shrink-0 border-t border-gray-200/80 dark:border-gray-800 bg-[var(--background)] pt-4">
        <ChatInput
          value={input}
          onChange={setInput}
          onSend={() => handleSend()}
          disabled={!isReady}
          agentState={agentState}
        />
      </div>
    </div>
  );
}
