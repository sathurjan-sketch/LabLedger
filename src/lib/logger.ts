export type LogLevel = "debug" | "info" | "warn" | "error";

const REDACTED_KEY_PATTERN =
  /(password|secret|token|cookie|authorization|clerkid|database_url|apikey|api_key)/i;

const LEVEL_RANK: Readonly<Record<LogLevel, number>> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

function shouldLog(level: LogLevel): boolean {
  const raw = process.env.LOG_LEVEL;
  const configured: LogLevel =
    raw === "debug" || raw === "info" || raw === "warn" || raw === "error"
      ? raw
      : "info";
  return LEVEL_RANK[level] >= LEVEL_RANK[configured];
}

function redactValue(value: unknown, depth = 0): unknown {
  if (depth > 4) {
    return "[Truncated]";
  }
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      ...(process.env.NODE_ENV !== "production" && value.stack
        ? { stack: value.stack }
        : {}),
    };
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((entry) => redactValue(entry, depth + 1));
  }
  if (typeof value === "object" && value !== null) {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (REDACTED_KEY_PATTERN.test(key)) {
        out[key] = "[REDACTED]";
      } else {
        out[key] = redactValue(entry, depth + 1);
      }
    }
    return out;
  }
  return value;
}

function emit(
  level: LogLevel,
  event: string,
  meta: Record<string, unknown> = {}
): void {
  if (!shouldLog(level)) {
    return;
  }
  const entry = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    event,
    ...(redactValue(meta) as Record<string, unknown>),
  });

  if (level === "error") {
    console.error(entry);
  } else if (level === "warn") {
    console.warn(entry);
  } else {
    console.info(entry);
  }
}

export function logInfo(event: string, meta?: Record<string, unknown>): void {
  emit("info", event, meta);
}

export function logWarn(event: string, meta?: Record<string, unknown>): void {
  emit("warn", event, meta);
}

export function logError(event: string, meta?: Record<string, unknown>): void {
  emit("error", event, meta);
}
