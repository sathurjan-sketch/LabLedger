const DEFAULT_POST_AUTH_PATH = "/dashboard";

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

/**
 * Resolves a safe internal post-authentication redirect destination.
 * Preserves explicit internal deep-links (e.g. `/equipment/[id]` from QR scans)
 * while blocking open redirects and bouncing root/auth paths directly to `/dashboard`.
 */
export function resolveSafePostAuthRedirect(
  rawRedirectUrl: string | null | undefined,
  currentOrigin?: string
): string {
  const trimmed = rawRedirectUrl?.trim();
  if (!trimmed) {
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

  if (!candidate || !candidate.startsWith("/") || candidate.startsWith("//")) {
    return DEFAULT_POST_AUTH_PATH;
  }

  if (isDisallowedAuthDestination(candidate)) {
    return DEFAULT_POST_AUTH_PATH;
  }

  return candidate;
}
