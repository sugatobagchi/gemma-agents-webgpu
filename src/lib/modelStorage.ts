import { get } from "idb-keyval";

export const MODEL_DIR_KEY = "gemma-model-dir";
export const MODEL_FILENAME = "gemma-4-E2B.litertlm";
export const MODEL_URL =
  "https://huggingface.co/litert-community/gemma-4-E2B-it-litert-lm/resolve/main/gemma-4-E2B-it-web.litertlm";

type WritableDirectoryHandle = FileSystemDirectoryHandle & {
  requestPermission: (options: {
    mode: "read" | "readwrite";
  }) => Promise<PermissionState>;
  values: () => AsyncIterableIterator<FileSystemHandle>;
};

export type DownloadedModel = {
  filename: string;
  displayName: string;
  size: number;
};

export function formatModelSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1,
  );
  const value = bytes / 1024 ** index;
  return `${value >= 10 || index === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[index]}`;
}

export function formatModelName(filename: string): string {
  return filename
    .replace(/\.litertlm$/i, "")
    .replace(/-/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export async function getSavedModelDir(): Promise<FileSystemDirectoryHandle | null> {
  const dirHandle = await get<FileSystemDirectoryHandle>(MODEL_DIR_KEY);
  return dirHandle ?? null;
}

export async function requestModelDirAccess(
  dirHandle: FileSystemDirectoryHandle,
): Promise<boolean> {
  const permission = await (
    dirHandle as WritableDirectoryHandle
  ).requestPermission({ mode: "readwrite" });
  return permission === "granted";
}

export async function listDownloadedModels(
  dirHandle: FileSystemDirectoryHandle,
): Promise<DownloadedModel[]> {
  const models: DownloadedModel[] = [];

  for await (const handle of (dirHandle as WritableDirectoryHandle).values()) {
    if (handle.kind !== "file") continue;

    const name = handle.name;
    if (!name.endsWith(".litertlm")) continue;

    const file = await (handle as FileSystemFileHandle).getFile();
    if (file.size === 0) continue;

    models.push({
      filename: name,
      displayName: formatModelName(name),
      size: file.size,
    });
  }

  return models.sort((a, b) => a.displayName.localeCompare(b.displayName));
}

export async function deleteDownloadedModel(
  dirHandle: FileSystemDirectoryHandle,
  filename: string,
): Promise<void> {
  await dirHandle.removeEntry(filename);
}
