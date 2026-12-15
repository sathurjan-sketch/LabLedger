import { NextResponse } from "next/server";
import { AppError, type ErrorDetails } from "@/lib/errors";
import { logError } from "@/lib/logger";

export interface ApiSuccessResponse<T> {
  data: T;
}

export interface ApiErrorBody {
  code: string;
  message: string;
  details: ErrorDetails;
  requestId?: string;
}

export interface ApiErrorResponse {
  error: ApiErrorBody;
}

interface ZodIssueLike {
  readonly path: ReadonlyArray<PropertyKey>;
  readonly message: string;
}

interface ZodFlattenedErrorLike {
  readonly formErrors: ReadonlyArray<string>;
  readonly fieldErrors: Readonly<Record<string, ReadonlyArray<string> | undefined>>;
}

interface ZodErrorLike extends Error {
  readonly name: "ZodError";
  readonly issues: ReadonlyArray<ZodIssueLike>;
  readonly flatten?: () => ZodFlattenedErrorLike;
}

function isZodIssueLike(value: unknown): value is ZodIssueLike {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    Array.isArray(candidate.path) && typeof candidate.message === "string"
  );
}

function isZodError(error: unknown): error is ZodErrorLike {
  if (!(error instanceof Error) || error.name !== "ZodError") {
    return false;
  }
  const candidate = error as unknown as Record<string, unknown>;
  return (
    Array.isArray(candidate.issues) &&
    candidate.issues.every(isZodIssueLike)
  );
}

function extractZodDetails(error: ZodErrorLike): ErrorDetails {
  if (typeof error.flatten === "function") {
    const flattened = error.flatten();
    const fieldErrors: Record<string, string[]> = {};
    for (const [key, messages] of Object.entries(flattened.fieldErrors)) {
      if (messages && messages.length > 0) {
        fieldErrors[key] = [...messages];
      }
    }
    return {
      formErrors: [...flattened.formErrors],
      fieldErrors,
    };
  }

  const formErrors: string[] = [];
  const fieldErrors: Record<string, string[]> = {};

  for (const issue of error.issues) {
    if (issue.path.length === 0) {
      formErrors.push(issue.message);
    } else {
      const fieldKey = String(issue.path[0]);
      const existing = fieldErrors[fieldKey] ?? [];
      existing.push(issue.message);
      fieldErrors[fieldKey] = existing;
    }
  }

  return {
    formErrors,
    fieldErrors,
  };
}

export function ok<T>(
  data: T,
  status = 200
): NextResponse<ApiSuccessResponse<T>> {
  return NextResponse.json({ data }, { status });
}

export function created<T>(data: T): NextResponse<ApiSuccessResponse<T>> {
  return NextResponse.json({ data }, { status: 201 });
}

export function handleApiError(
  error: unknown,
  requestId?: string
): NextResponse<ApiErrorResponse> {
  if (error instanceof AppError) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          details: error.details ?? {},
          ...(requestId ? { requestId } : {}),
        },
      },
      { status: error.statusCode }
    );
  }

  if (isZodError(error)) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Validation failed.",
          details: extractZodDetails(error),
          ...(requestId ? { requestId } : {}),
        },
      },
      { status: 400 }
    );
  }

  const resolvedRequestId = requestId ?? crypto.randomUUID();
  logError("api.unhandled_error", {
    requestId: resolvedRequestId,
    error,
  });

  return NextResponse.json(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred.",
        details: {},
        ...(requestId ? { requestId: resolvedRequestId } : {}),
      },
    },
    {
      status: 500,
      headers: {
        "x-request-id": resolvedRequestId,
      },
    }
  );
}
