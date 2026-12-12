"use client";

import Link from "next/link";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-slate-50 p-4 text-slate-900 antialiased">
        <main
          role="alert"
          className="w-full max-w-md rounded-lg border bg-white p-6 text-center shadow-sm"
        >
          <h1 className="text-xl font-bold text-slate-900">
            Application Error
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            LabLedger encountered an unexpected server error. Please try again
            or return to the home page.
            {error.digest ? ` (Reference: ${error.digest})` : ""}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={reset}
              className="inline-flex h-10 items-center justify-center rounded-md bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
            >
              Try Again
            </button>
            <Link
              href="/"
              className="inline-flex h-10 items-center justify-center rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-900 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
            >
              Back to Home
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
