type LogLevel = "debug" | "info" | "warn" | "error";

/** Minimal emoji-based prefixes to make CSRF logs easy to grep. */
const prefixEmoji: Record<LogLevel, string> = {
  debug: "🟦",
  info: "🛡️",
  warn: "⚠️",
  error: "❌",
};

/**
 * Central logger used by all CSRF helpers so we get consistent prefixes and
 * metadata formatting regardless of the runtime environment.
 */
export const csrfLogger = {
  debug(message: unknown, metadata?: unknown): void {
    logWithLevel("debug", message, metadata);
  },
  info(message: unknown, metadata?: unknown): void {
    logWithLevel("info", message, metadata);
  },
  warn(message: unknown, metadata?: unknown): void {
    logWithLevel("warn", message, metadata);
  },
  error(message: unknown, metadata?: unknown): void {
    logWithLevel("error", message, metadata);
  },
};

/** Delegate to the appropriate console method while adding a shared prefix. */
function logWithLevel(
  level: LogLevel,
  message: unknown,
  metadata?: unknown,
): void {
  const emoji = prefixEmoji[level];
  const base = `${emoji} [CSRF]`;
  const formatted = `${base} ${String(message)}`;

  if (metadata !== undefined) {
    switch (level) {
      case "debug":
        console.debug(formatted, metadata);
        break;
      case "info":
        console.info(formatted, metadata);
        break;
      case "warn":
        console.warn(formatted, metadata);
        break;
      case "error":
        console.error(formatted, metadata);
        break;
      default:
        console.log(formatted, metadata);
    }
  } else {
    switch (level) {
      case "debug":
        console.debug(formatted);
        break;
      case "info":
        console.info(formatted);
        break;
      case "warn":
        console.warn(formatted);
        break;
      case "error":
        console.error(formatted);
        break;
      default:
        console.log(formatted);
    }
  }
}
