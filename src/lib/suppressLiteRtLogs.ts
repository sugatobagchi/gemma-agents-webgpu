const LITERT_LOG_PATTERNS = [
  /\[environment\.cc:/i,
  /\[npu_registry\.cc:/i,
  /\[gpu_registry\.cc:/i,
  /\[cpu_registry\.cc:/i,
  /\[accelerator_registry\.cc:/i,
  /mel_filterbank\.cc:/i,
  /litertlm_wasm_internal\.js/i,
  /RegisterAccelerator:/i,
  /accelerator registered/i,
  /Creating LiteRT environment/i,
];

function shouldSuppressLiteRtLog(args: unknown[]): boolean {
  const text = args.map((arg) => String(arg)).join(" ");
  return LITERT_LOG_PATTERNS.some((pattern) => pattern.test(text));
}

export function installLiteRtLogFilter(): () => void {
  if (typeof window === "undefined") return () => {};

  const methods = ["log", "info", "warn"] as const;
  const originals = new Map<
    (typeof methods)[number],
    (...args: unknown[]) => void
  >();

  for (const method of methods) {
    const original = console[method].bind(console);
    originals.set(method, original);
    console[method] = (...args: unknown[]) => {
      if (shouldSuppressLiteRtLog(args)) return;
      original(...args);
    };
  }

  return () => {
    for (const method of methods) {
      const original = originals.get(method);
      if (original) console[method] = original;
    }
  };
}
