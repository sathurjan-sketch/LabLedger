import { NextResponse } from "next/server";
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { resolveSafePostAuthRedirect } from "@/lib/auth-redirect";

const isPublicRoute = createRouteMatcher([
  "/",
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/api/health",
  "/icon.svg",
  "/apple-icon(.*)",
]);

const isAuthRoute = createRouteMatcher(["/sign-in(.*)", "/sign-up(.*)"]);

const CSP_REPORT_ONLY_VALUE = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.clerk.accounts.dev https://*.clerk.com https://cdn.protect.clerk.com https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://img.clerk.com https://*.clerk.com",
  "font-src 'self' data:",
  "connect-src 'self' https://*.clerk.accounts.dev https://*.clerk.com https://*.protect.clerk.com https://clerk-telemetry.com",
  "frame-src 'self' https://*.clerk.accounts.dev https://*.clerk.com https://challenges.cloudflare.com",
  "worker-src 'self' blob:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

function withObservabilityAndCsp(
  response: NextResponse,
  requestId: string
): NextResponse {
  response.headers.set("x-request-id", requestId);
  response.headers.set(
    "Content-Security-Policy-Report-Only",
    CSP_REPORT_ONLY_VALUE
  );
  return response;
}

export default clerkMiddleware(async (auth, req) => {
  const requestId = req.headers.get("x-request-id") ?? crypto.randomUUID();

  if (isAuthRoute(req)) {
    const { userId } = await auth();
    if (userId) {
      const targetPath = resolveSafePostAuthRedirect(
        req.nextUrl.searchParams.get("redirect_url"),
        req.nextUrl.origin
      );
      return withObservabilityAndCsp(
        NextResponse.redirect(new URL(targetPath, req.url)),
        requestId
      );
    }
    const requestHeaders = new Headers(req.headers);
    requestHeaders.set("x-request-id", requestId);
    return withObservabilityAndCsp(
      NextResponse.next({ request: { headers: requestHeaders } }),
      requestId
    );
  }

  if (!isPublicRoute(req)) {
    await auth.protect();
  }

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-request-id", requestId);
  return withObservabilityAndCsp(
    NextResponse.next({ request: { headers: requestHeaders } }),
    requestId
  );
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
