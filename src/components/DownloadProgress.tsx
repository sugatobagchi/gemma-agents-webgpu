type Props = {
  progress: number;
  received: number;
  total: number | null;
  onCancel: () => void;
  isCancelling?: boolean;
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function DownloadProgress({
  progress,
  received,
  total,
  onCancel,
  isCancelling = false,
}: Props) {
  const hasTotal = total !== null && total > 0;

  return (
    <div className="flex flex-col items-center justify-center min-h-[50vh] text-center animate-fade-in px-4">
      <div className="mb-6">
        <div className="size-16 rounded-full bg-gradient-to-br from-blue-500 via-violet-500 to-fuchsia-500 flex items-center justify-center text-white shadow-lg mx-auto">
          <svg
            viewBox="0 0 24 24"
            className="size-8 animate-pulse"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 3v12M8 11l4 4 4-4" />
            <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
          </svg>
        </div>
      </div>

      <h2 className="text-xl font-medium text-gray-800 dark:text-gray-100 mb-1">
        Downloading model
      </h2>
      <p className="text-sm text-gray-500 dark:text-gray-400 mb-8 max-w-sm">
        Saving Gemma to your machine. This only happens once.
      </p>

      <div className="w-full max-w-md space-y-3">
        <div className="h-2 w-full rounded-full bg-gray-200 dark:bg-gray-800 overflow-hidden">
          {hasTotal ? (
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-500 via-violet-500 to-fuchsia-500 transition-[width] duration-300 ease-out"
              style={{ width: `${progress}%` }}
            />
          ) : (
            <div className="h-full w-1/3 rounded-full bg-gradient-to-r from-blue-500 via-violet-500 to-fuchsia-500 animate-slide" />
          )}
        </div>

        <p className="text-sm text-gray-600 dark:text-gray-400 tabular-nums">
          {hasTotal ? (
            <>
              <span className="font-medium text-gray-800 dark:text-gray-200">
                {progress}%
              </span>
              {" · "}
              {formatBytes(received)} / {formatBytes(total)}
            </>
          ) : (
            <>{formatBytes(received)} downloaded</>
          )}
        </p>

        <button
          type="button"
          onClick={onCancel}
          disabled={isCancelling}
          className="mt-4 rounded-full border border-gray-300 dark:border-gray-600 px-5 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isCancelling ? "Cancelling…" : "Cancel download"}
        </button>
      </div>
    </div>
  );
}

export type DownloadState = {
  progress: number;
  received: number;
  total: number | null;
};
