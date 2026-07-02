"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { GemAvatar } from "./GemAvatar";

const markdownClasses = [
  "text-[15px] leading-relaxed text-gray-800 dark:text-gray-200",
  "[&_p]:mb-3 [&_p:last-child]:mb-0",
  "[&_h1]:text-xl [&_h1]:font-semibold [&_h1]:mb-2 [&_h1]:mt-4",
  "[&_h2]:text-lg [&_h2]:font-semibold [&_h2]:mb-2 [&_h2]:mt-3",
  "[&_h3]:text-base [&_h3]:font-semibold [&_h3]:mb-1.5 [&_h3]:mt-2",
  "[&_strong]:font-semibold",
  "[&_code]:bg-gray-100 [&_code]:dark:bg-gray-800 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded-md [&_code]:text-sm [&_code]:font-mono",
  "[&_pre]:bg-gray-900 [&_pre]:text-gray-100 [&_pre]:p-4 [&_pre]:rounded-xl [&_pre]:overflow-x-auto [&_pre]:my-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0",
  "[&_ul]:list-disc [&_ul]:pl-5 [&_ul]:mb-3 [&_ul]:space-y-1",
  "[&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:mb-3 [&_ol]:space-y-1",
  "[&_li]:leading-relaxed",
  "[&_a]:text-blue-600 [&_a]:dark:text-blue-400 [&_a]:underline [&_a]:underline-offset-2",
  "[&_blockquote]:border-l-4 [&_blockquote]:border-gray-300 [&_blockquote]:dark:border-gray-600 [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-gray-600 [&_blockquote]:dark:text-gray-400 [&_blockquote]:my-3",
  "[&_table]:w-full [&_table]:my-3 [&_table]:text-sm [&_table]:border-collapse",
  "[&_th]:border [&_th]:border-gray-200 [&_th]:dark:border-gray-700 [&_th]:px-3 [&_th]:py-2 [&_th]:bg-gray-50 [&_th]:dark:bg-gray-800 [&_th]:text-left [&_th]:font-medium",
  "[&_td]:border [&_td]:border-gray-200 [&_td]:dark:border-gray-700 [&_td]:px-3 [&_td]:py-2",
  "[&_hr]:my-4 [&_hr]:border-gray-200 [&_hr]:dark:border-gray-700",
].join(" ");

type Props = {
  role: "user" | "assistant";
  content: string;
  isStreaming?: boolean;
};

export function ChatMessage({ role, content, isStreaming }: Props) {
  if (role === "user") {
    return (
      <div className="flex justify-end animate-fade-in">
        <div className="max-w-[85%] rounded-3xl bg-gray-100 dark:bg-gray-800 px-5 py-3 text-[15px] leading-relaxed text-gray-900 dark:text-gray-100">
          {content}
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-3 items-start animate-fade-in">
      <GemAvatar />
      <div className="flex-1 min-w-0 pt-0.5">
        <div className={markdownClasses}>
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
          {isStreaming && (
            <span className="inline-block w-0.5 h-4 bg-gray-800 dark:bg-gray-200 animate-pulse ml-0.5 align-middle" />
          )}
        </div>
      </div>
    </div>
  );
}
