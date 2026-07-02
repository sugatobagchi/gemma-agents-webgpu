type Props = {
  size?: "sm" | "md";
};

export function GemAvatar({ size = "md" }: Props) {
  const sizeClass = size === "sm" ? "size-7" : "size-8";
  const iconClass = size === "sm" ? "size-3.5" : "size-4";

  return (
    <div
      className={`${sizeClass} shrink-0 rounded-full bg-gradient-to-br from-blue-500 via-violet-500 to-fuchsia-500 flex items-center justify-center text-white shadow-sm`}
    >
      <svg viewBox="0 0 24 24" className={iconClass} fill="currentColor">
        <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
      </svg>
    </div>
  );
}
