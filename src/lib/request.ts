import type { NextRequest } from "next/server";
import { headers } from "next/headers";
import { z } from "zod";
import { getValidatedAppUrl } from "@/lib/env";
import {
  ForbiddenError,
  PayloadTooLargeError,
  ValidationError,
} from "@/lib/errors";

export const DEFAULT_MAX_JSON_BYTES = 32_768;

/**
 * Matches standard CUIDs as well as deterministic seed IDs (e.g. `seed_borrow_1`).
 * Rejects path traversal, whitespace, SQL metacharacters, and oversized strings.
 */
export const idParamSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_-]{1,64}$/, "Invalid ID format.");

export function parseIdParam(rawId: string, label = "ID"): string {
  const parsed = idParamSchema.safeParse(rawId);
  if (!parsed.success) {
    throw new ValidationError(`Invalid ${label} format.`, {
      fieldErrors: { id: [`${label} format is invalid.`] },
    });
  }
  return parsed.data;
}

export function parseBooleanParam(
  rawValue: string | null,
  fieldName: string
): boolean | undefined {
  if (rawValue === null || rawValue.trim() === "") {
    return undefined;
  }
  if (rawValue === "true") {
    return true;
  }
  if (rawValue === "false") {
    return false;
  }
  throw new ValidationError(`Invalid ${fieldName} parameter.`, {
    fieldErrors: {
      [fieldName]: [`${fieldName} must be true or false.`],
    },
  });
}

/**
 * Defense-in-depth CSRF check for cookie-authenticated mutations.
 * Skips requests without an Origin header (non-browser clients & unit tests).
 */
export function verifySameOrigin(request: NextRequest): void {
  const originHeader = request.headers.get("origin");
  if (!originHeader) {
    return;
  }

  let parsedOrigin: string;
  try {
    parsedOrigin = new URL(originHeader).origin;
  } catch {
    throw new ForbiddenError("Cross-origin request rejected.");
  }

  const allowedOrigins = new Set<string>([request.nextUrl.origin]);
  try {
    allowedOrigins.add(new URL(getValidatedAppUrl()).origin);
  } catch {
    // Ignore invalid optional env during unit tests
  }

  if (!allowedOrigins.has(parsedOrigin)) {
    throw new ForbiddenError("Cross-origin request rejected.");
  }
}

export interface ParseJsonBodyOptions {
  maxBytes?: number;
  checkOrigin?: boolean;
}

/**
 * Safely parses and validates a bounded JSON request body with Zod.
 */
export async function parseJsonBody<T>(
  request: NextRequest,
  schema: z.ZodType<T>,
  options: ParseJsonBodyOptions = {}
): Promise<T> {
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_JSON_BYTES;
  if (options.checkOrigin !== false) {
    verifySameOrigin(request);
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredBytes = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(declaredBytes) && declaredBytes > maxBytes) {
      throw new PayloadTooLargeError(
        `Request payload exceeds ${maxBytes} bytes.`
      );
    }
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    throw new ValidationError("Unable to read request body.");
  }

  if (Buffer.byteLength(rawText, "utf8") > maxBytes) {
    throw new PayloadTooLargeError(
      `Request payload exceeds ${maxBytes} bytes.`
    );
  }

  if (rawText.trim().length === 0) {
    throw new ValidationError("Invalid JSON request body.");
  }

  let body: unknown;
  try {
    body = JSON.parse(rawText);
  } catch {
    throw new ValidationError("Invalid JSON request body.");
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Validation failed.", parsed.error.flatten());
  }

  return parsed.data;
}

/**
 * Extracts the current request origin for safe server-side redirect validation.
 */
export async function getRequestOrigin(): Promise<string | undefined> {
  try {
    const requestHeaders = await headers();
    const rawHost =
      requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
    if (rawHost) {
      const host = rawHost.split(",")[0]?.trim();
      if (host) {
        const rawProto = requestHeaders.get("x-forwarded-proto");
        const proto =
          rawProto?.split(",")[0]?.trim() ||
          (host.startsWith("localhost") || host.startsWith("127.0.0.1")
            ? "http"
            : "https");
        return new URL(`${proto}://${host}`).origin;
      }
    }
  } catch {
    // Fall back to NEXT_PUBLIC_APP_URL if request headers are unavailable
  }

  if (!process.env.NEXT_PUBLIC_APP_URL) {
    return undefined;
  }
  try {
    return new URL(process.env.NEXT_PUBLIC_APP_URL).origin;
  } catch {
    return undefined;
  }
}
