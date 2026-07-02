"use client";

import { useCallback, useEffect, useState } from "react";
import {
  type DownloadedModel,
  formatModelSize,
  getSavedModelDir,
  listDownloadedModels,
  deleteDownloadedModel,
  requestModelDirAccess,
} from "@/lib/modelStorage";

type Props = {
  open: boolean;
  onClose: () => void;
  loadedModelFilename: string | null;
  onModelDeleted: (filename: string) => void;
};

export function ModelManager({
  open,
  onClose,
  loadedModelFilename,
  onModelDeleted,
}: Props) {
  const [models, setModels] = useState<DownloadedModel[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const refreshModels = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const dirHandle = await getSavedModelDir();
      if (!dirHandle) {
        setModels([]);
        return;
      }

      const granted = await requestModelDirAccess(dirHandle);
      if (!granted) {
        setError("Permission denied to access the model folder.");
        setModels([]);
        return;
      }

      setModels(await listDownloadedModels(dirHandle));
    } catch (err) {
      console.error(err);
      setError("Could not read downloaded models.");
      setModels([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) void refreshModels();
  }, [open, refreshModels]);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const handleDelete = async (model: DownloadedModel) => {
    const confirmed = window.confirm(
      `Delete ${model.displayName}? This frees ${formatModelSize(model.size)} on disk.`,
    );
    if (!confirmed) return;

    setDeleting(model.filename);
    setError(null);

    try {
      const dirHandle = await getSavedModelDir();
      if (!dirHandle) throw new Error("No model folder selected");

      const granted = await requestModelDirAccess(dirHandle);
      if (!granted) throw new Error("Permission denied");

      await deleteDownloadedModel(dirHandle, model.filename);
      onModelDeleted(model.filename);
      await refreshModels();
    } catch (err) {
      console.error(err);
      setError("Failed to delete model.");
    } finally {
      setDeleting(null);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close model manager"
        className="absolute inset-0 bg-black/40"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="model-manager-title"
        className="relative w-full max-w-md rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-gray-200 dark:border-gray-800 px-5 py-4">
          <div>
            <h2
              id="model-manager-title"
              className="text-base font-semibold text-gray-900 dark:text-gray-100"
            >
              Downloaded models
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              Models saved in your selected folder
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="size-4"
              aria-hidden
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="px-5 py-4">
          {loading ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Loading models...
            </p>
          ) : models.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              No downloaded models yet. Use Set up model to download one.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {models.map((model) => {
                const isLoaded = loadedModelFilename === model.filename;
                const isDeleting = deleting === model.filename;

                return (
                  <li
                    key={model.filename}
                    className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 dark:border-gray-800 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                        {model.displayName}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                        {formatModelSize(model.size)}
                        {isLoaded ? " · Loaded" : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDelete(model)}
                      disabled={isDeleting}
                      className="shrink-0 rounded-full border border-red-200 dark:border-red-900/50 px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors disabled:opacity-50"
                    >
                      {isDeleting ? "Deleting..." : "Delete"}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {error && (
            <p className="mt-3 text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
