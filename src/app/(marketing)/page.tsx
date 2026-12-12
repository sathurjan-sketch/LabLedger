import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import {
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Plus,
  QrCode,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import { BrandLogo } from "@/components/features/layout/BrandLogo";
import { Button } from "@/components/ui/button";

const TOP_NAV_LINKS = [
  { label: "Features", href: "#features" },
  { label: "Inventory", href: "#inventory" },
  { label: "QR Lookup", href: "#qr-lookup" },
  { label: "Borrowing", href: "#borrowing" },
  { label: "Audit Trails", href: "#audit-trails" },
] as const;

export const dynamic = "force-dynamic";

export default async function MarketingPage() {
  let isSignedIn = false;
  if (process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    try {
      const { userId } = await auth();
      isSignedIn = Boolean(userId);
    } catch {
      isSignedIn = false;
    }
  }

  if (isSignedIn) {
    redirect("/dashboard");
  }

  return (
    <div
      className="relative min-h-screen overflow-x-clip text-slate-900"
      style={{
        backgroundColor: "#f6f8fc",
        backgroundImage:
          "radial-gradient(60% 55% at 12% 28%, rgba(251, 240, 222, 0.85) 0%, rgba(251, 240, 222, 0) 70%), radial-gradient(55% 55% at 88% 22%, rgba(214, 232, 255, 0.85) 0%, rgba(214, 232, 255, 0) 70%), radial-gradient(45% 45% at 72% 76%, rgba(232, 226, 255, 0.65) 0%, rgba(232, 226, 255, 0) 70%), linear-gradient(180deg, #faf7f2 0%, #f4f7fb 48%, #eef2fa 100%)",
      }}
    >
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/75 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link
            href="/"
            className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BrandLogo size="md" />
          </Link>

          <nav
            aria-label="Primary landing navigation"
            className="hidden items-center gap-1 rounded-full border border-slate-200/80 bg-white/90 px-2 py-1 shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:flex"
          >
            {TOP_NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="rounded-full px-3.5 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden items-center gap-1.5 rounded-full border border-[#c4ebd8] bg-[#e6f7ef] px-3 py-1 text-xs font-medium text-[#0f7a53] md:inline-flex">
              <span
                className="h-1.5 w-1.5 rounded-full bg-[#10b981]"
                aria-hidden="true"
              />
              <span>Live Inventory Ready</span>
            </span>

            <Button
              variant="ghost"
              size="sm"
              className="text-slate-700 hover:text-slate-900"
              asChild
            >
              <Link href="/sign-in">Sign In</Link>
            </Button>

            <Button
              size="sm"
              className="rounded-lg bg-[#2563eb] px-4 text-white shadow-sm shadow-blue-500/20 hover:bg-[#1d4ed8]"
              asChild
            >
              <Link href="/sign-up">Get Started</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-20 pt-12 sm:px-6 sm:pt-16 lg:pb-24 lg:pt-20">
        <section className="mx-auto max-w-3xl text-center">
          <div className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-[#c4ebd8] bg-[#e9f9f1]/90 px-3.5 py-1 text-xs font-medium text-[#0f7a53] shadow-sm">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>University Engineering Laboratory Management</span>
          </div>

          <h1 className="text-balance text-4xl font-extrabold tracking-tight text-[#111827] sm:text-5xl lg:text-[54px] lg:leading-[1.08]">
            Every lab instrument accounted for, from QR scan to return.
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-pretty text-base leading-relaxed text-slate-600 sm:text-lg">
            LabLedger replaces paper sign-out sheets with individual asset
            tracking, printable QR codes, structured 7-day borrowing workflows,
            maintenance logs, and immutable audit trails.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <Button
              size="lg"
              className="rounded-xl bg-[#2563eb] px-6 text-white shadow-md shadow-blue-600/20 hover:bg-[#1d4ed8]"
              asChild
            >
              <Link href="/dashboard">
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Open LabLedger</span>
              </Link>
            </Button>

            <Button
              size="lg"
              variant="outline"
              className="rounded-xl border-slate-200/90 bg-white/95 px-6 text-slate-800 shadow-sm hover:bg-white"
              asChild
            >
              <Link href="/sign-in">Sign In with Lab Account</Link>
            </Button>
          </div>

          <div
            aria-label="Quick feature highlights"
            className="mt-6 flex flex-wrap items-center justify-center gap-2"
          >
            <a
              href="#qr-lookup"
              className="inline-flex items-center gap-1 rounded-full border border-blue-200/70 bg-[#eef4ff]/90 px-3 py-1 text-xs font-medium text-[#2563eb] transition-colors hover:bg-[#e2ecff]"
            >
              <span>QR Label Lookup</span>
              <Sparkles className="h-3 w-3" aria-hidden="true" />
            </a>
            <a
              href="#audit-trails"
              className="inline-flex items-center gap-1 rounded-full border border-purple-200/70 bg-[#f5efff]/90 px-3 py-1 text-xs font-medium text-[#7c3aed] transition-colors hover:bg-[#ede2ff]"
            >
              <span>Audit Log Ledger</span>
              <Sparkles className="h-3 w-3" aria-hidden="true" />
            </a>
            <a
              href="#borrowing"
              className="inline-flex items-center gap-1 rounded-full border border-indigo-200/70 bg-[#eef1ff]/90 px-3 py-1 text-xs font-medium text-[#4f46e5] transition-colors hover:bg-[#e4e8ff]"
            >
              <span>Loan Approvals</span>
              <Sparkles className="h-3 w-3" aria-hidden="true" />
            </a>
            <Link
              href="/equipment"
              className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-white/90 px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-white"
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
              <span>Quick Scan</span>
            </Link>
          </div>
        </section>

        <section
          id="features"
          aria-label="Core capabilities"
          className="mt-14 grid gap-6 md:grid-cols-2 lg:mt-16"
        >
          {/* Card 1: Individual Asset Inventory */}
          <article
            id="inventory"
            className="grid gap-5 rounded-2xl border border-slate-200/80 bg-white/95 p-6 shadow-[0_6px_24px_rgba(15,23,42,0.04)] sm:grid-cols-[1fr_13.5rem] sm:items-center"
          >
            <div>
              <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#2563eb] text-white shadow-sm shadow-blue-500/25">
                <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="text-lg font-bold tracking-tight text-slate-900">
                Individual Asset Inventory
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Track every oscilloscope, microcontroller, and instrument by
                unique asset code, category, and lab bench location.
              </p>
            </div>

            <div
              aria-hidden="true"
              className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-[0_8px_20px_rgba(15,23,42,0.06)]"
            >
              <p className="truncate font-mono text-[11px] font-semibold text-slate-900">
                LL-OSC-204 · Tektronix MDO3024
              </p>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500">Bench 04-B</span>
                <span className="rounded-full bg-[#e6f7ef] px-2 py-0.5 text-[10px] font-semibold text-[#0f7a53]">
                  Operational
                </span>
              </div>
              <svg
                viewBox="0 0 180 48"
                className="mt-3 h-11 w-full"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <defs>
                  <linearGradient
                    id="inv-spark"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.24" />
                    <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M2 38 C 18 38, 22 30, 34 31 C 46 32, 52 24, 66 26 C 80 28, 86 18, 102 22 C 118 26, 126 12, 144 15 C 158 17, 166 10, 178 14 L 178 46 L 2 46 Z"
                  fill="url(#inv-spark)"
                />
                <path
                  d="M2 38 C 18 38, 22 30, 34 31 C 46 32, 52 24, 66 26 C 80 28, 86 18, 102 22 C 118 26, 126 12, 144 15 C 158 17, 166 10, 178 14"
                  stroke="#2563eb"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </article>

          {/* Card 2: Instant QR Label Scanning */}
          <article
            id="qr-lookup"
            className="grid gap-5 rounded-2xl border border-slate-200/80 bg-white/95 p-6 shadow-[0_6px_24px_rgba(15,23,42,0.04)] sm:grid-cols-[1fr_13.5rem] sm:items-center"
          >
            <div>
              <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#4f46e5] text-white shadow-sm shadow-indigo-500/25">
                <QrCode className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="text-lg font-bold tracking-tight text-slate-900">
                Instant QR Label Scanning
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Print unique QR stickers linked directly to each unit&apos;s
                detail page so students and staff can check status from any
                phone camera.
              </p>
            </div>

            <div aria-hidden="true" className="relative mx-auto w-full max-w-[13rem]">
              <div className="mx-auto w-32 rounded-[22px] border-[3px] border-slate-800 bg-gradient-to-b from-slate-800 to-slate-900 p-2.5 shadow-lg">
                <div className="mx-auto mb-2 h-1 w-9 rounded-full bg-slate-600" />
                <div className="relative flex aspect-square items-center justify-center rounded-xl bg-slate-700/70 p-3">
                  <div className="absolute left-2 top-2 h-3 w-3 rounded-tl border-l-2 border-t-2 border-sky-400" />
                  <div className="absolute right-2 top-2 h-3 w-3 rounded-tr border-r-2 border-t-2 border-sky-400" />
                  <div className="absolute bottom-2 left-2 h-3 w-3 rounded-bl border-b-2 border-l-2 border-sky-400" />
                  <div className="absolute bottom-2 right-2 h-3 w-3 rounded-br border-b-2 border-r-2 border-sky-400" />
                  <div className="rounded-md bg-white p-1.5 shadow-sm">
                    <QrCode className="h-10 w-10 text-slate-900" />
                  </div>
                  <div className="absolute inset-x-2 top-1/2 h-0.5 bg-sky-400/90 shadow-[0_0_8px_#38bdf8]" />
                </div>
              </div>
              <div className="relative -mt-4 flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white/95 px-2.5 py-2 shadow-md">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10b981]" />
                <span className="text-[11px] font-medium leading-tight text-slate-700">
                  Scan QR to checkout / view status
                </span>
              </div>
            </div>
          </article>

          {/* Card 3: Structured Borrowing & Maintenance */}
          <article
            id="borrowing"
            className="grid gap-5 rounded-2xl border border-[#cdebe5]/80 bg-gradient-to-br from-[#eafbf5] via-[#eef6fb] to-[#e9f1fc] p-6 shadow-[0_6px_24px_rgba(15,23,42,0.04)] sm:grid-cols-[1fr_13.5rem] sm:items-center"
          >
            <div>
              <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#2563eb] text-white shadow-sm shadow-blue-500/25">
                <Wrench className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="text-lg font-bold tracking-tight text-slate-900">
                Structured Borrowing &amp; Maintenance
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Manage 1-to-7 day loan requests, staff approvals, overdue
                alerts, damage verification, and repair notes in one workflow.
              </p>
            </div>

            <div
              aria-hidden="true"
              className="rounded-xl border border-slate-200/80 bg-white/95 p-3.5 shadow-[0_8px_20px_rgba(15,23,42,0.06)]"
            >
              <div className="flex items-center justify-between text-xs font-semibold text-slate-900">
                <span>7-Day Active Loan</span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              </div>
              <div className="mt-2.5 grid grid-cols-7 gap-1">
                <span className="h-1.5 rounded-full bg-[#3b82f6]" />
                <span className="h-1.5 rounded-full bg-[#2563eb]" />
                <span className="h-1.5 rounded-full bg-[#06b6d4]" />
                <span className="h-1.5 rounded-full bg-[#10b981]" />
                <span className="h-1.5 rounded-full bg-slate-200" />
                <span className="h-1.5 rounded-full bg-slate-200" />
                <span className="h-1.5 rounded-full bg-slate-200" />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                <span>Due in 3 days</span>
                <span className="font-mono text-slate-600">4 / 7d</span>
              </div>
              <div className="mt-3 flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 py-1.5 text-[11px] font-medium text-slate-700">
                <Plus className="h-3 w-3 text-[#2563eb]" />
                <span>Borrowing Approval</span>
              </div>
            </div>
          </article>

          {/* Card 4: Role-Based Access & Audit Trail */}
          <article
            id="audit-trails"
            className="grid gap-5 rounded-2xl border border-slate-200/80 bg-white/95 p-6 shadow-[0_6px_24px_rgba(15,23,42,0.04)] sm:grid-cols-[1fr_13.5rem] sm:items-center"
          >
            <div>
              <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#7c3aed] text-white shadow-sm shadow-purple-500/25">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="text-lg font-bold tracking-tight text-slate-900">
                Role-Based Access &amp; Audit Trail
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Enforce Student, Lab Assistant, and Admin permissions with
                immutable transactional audit logs on every critical change.
              </p>
            </div>

            <div
              aria-hidden="true"
              className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-[0_8px_20px_rgba(15,23,42,0.06)]"
            >
              <ul className="space-y-1.5 text-[11px] text-slate-700">
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#7c3aed]" />
                  <span className="truncate font-medium">
                    Student borrowed LL-OSC-204
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#3b82f6]" />
                  <span className="truncate">Lab Assistant approved</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#10b981]" />
                  <span className="truncate text-slate-500">
                    Audit log verified
                  </span>
                </li>
              </ul>

              <svg
                viewBox="0 0 180 40"
                className="mt-3 h-9 w-full"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <defs>
                  <linearGradient
                    id="audit-spark"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M2 34 C 24 32, 34 18, 54 22 C 74 26, 86 30, 102 14 C 118 2, 134 22, 152 14 C 164 9, 172 5, 178 4 L 178 39 L 2 39 Z"
                  fill="url(#audit-spark)"
                />
                <path
                  d="M2 34 C 24 32, 34 18, 54 22 C 74 26, 86 30, 102 14 C 118 2, 134 22, 152 14 C 164 9, 172 5, 178 4"
                  stroke="#7c3aed"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </article>
        </section>
      </main>
    </div>
  );
}
