const DEFAULT_POST_AUTH_PATH = "/dashboard";
const CONTROL_CHAR_PATTERN = /[\u0000-\u001f\u007f]/;

function isDisallowedAuthDestination(path: string): boolean {
  return (
    path === "/" ||
    path === "/sign-in" ||
    path.startsWith("/sign-in/") ||
    path.startsWith("/sign-in?") ||
    path === "/sign-up" ||
    path.startsWith("/sign-up/") ||
    path.startsWith("/sign-up?")
  );
}

function hasUnsafePathSequence(path: string): boolean {
  if (
    !path.startsWith("/") ||
    path.startsWith("//") ||
    path.includes("\\") ||
    /%5c/i.test(path) ||
    CONTROL_CHAR_PATTERN.test(path)
  ) {
    return true;
  }
  try {
    const check = new URL(path, "http://internal.local");
    return check.origin !== "http://internal.local";
  } catch {
    return true;
  }
}

/**
 * Resolves a safe internal post-authentication redirect destination.
 * Preserves explicit internal deep-links (e.g. `/equipment/[id]` from QR scans)
 * while blocking open redirects (including backslash/encoded variants) and
 * bouncing root/auth paths directly to `/dashboard`.
 */
export function resolveSafePostAuthRedirect(
  rawRedirectUrl: string | null | undefined,
  currentOrigin?: string
): string {
  const trimmed = rawRedirectUrl?.trim();
  if (!trimmed || CONTROL_CHAR_PATTERN.test(trimmed)) {
    return DEFAULT_POST_AUTH_PATH;
  }

  let candidate: string | null = null;

  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    candidate = trimmed;
  } else if (currentOrigin) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.origin === currentOrigin) {
        candidate = `${parsed.pathname}${parsed.search}${parsed.hash}`;
      }
    } catch {
      candidate = null;
    }
  }

  if (!candidate || hasUnsafePathSequence(candidate)) {
    return DEFAULT_POST_AUTH_PATH;
  }

  if (isDisallowedAuthDestination(candidate)) {
    return DEFAULT_POST_AUTH_PATH;
  }

  return candidate;
}
