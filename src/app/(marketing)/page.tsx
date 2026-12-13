import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  QrCode,
  ShieldCheck,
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
    <div className="relative min-h-screen overflow-x-clip bg-[#F3F5F8] text-[#172335]">
      <header className="sticky top-0 z-30 border-b border-[#E1E6ED] bg-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link
            href="/"
            prefetch={false}
            className="rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#356AE6]/25"
          >
            <BrandLogo size="md" variant="light" />
          </Link>

          <nav
            aria-label="Primary landing navigation"
            className="hidden items-center gap-1 lg:flex"
          >
            {TOP_NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="rounded-[6px] px-3 py-1.5 text-sm font-medium text-[#64748B] transition-colors hover:bg-[#F3F5F8] hover:text-[#172335]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <span className="hidden items-center gap-1.5 rounded-[4px] border border-[#16835D]/25 bg-[#16835D]/10 px-2 py-0.5 font-mono text-[11px] font-medium text-[#16835D] md:inline-flex">
              <span
                className="h-1.5 w-1.5 rounded-full bg-[#16835D]"
                aria-hidden="true"
              />
              <span>Live Inventory Ready</span>
            </span>

            <Button variant="ghost" size="sm" asChild>
              <Link href="/sign-in" prefetch={false}>
                Sign In
              </Link>
            </Button>

            <Button size="sm" asChild>
              <Link href="/sign-up" prefetch={false}>
                Get Started
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-20 pt-12 sm:px-6 sm:pt-16 lg:pb-24 lg:pt-20">
        <section className="mx-auto max-w-3xl text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-[4px] border border-[#E1E6ED] bg-white px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#16263B]">
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#356AE6]"
              aria-hidden="true"
            />
            <span>University Engineering Laboratory Management</span>
          </div>

          <h1 className="text-balance text-3xl font-bold tracking-tight text-[#172335] sm:text-5xl lg:leading-[1.1]">
            Every lab instrument accounted for, from QR scan to return.
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-pretty text-base leading-relaxed text-[#64748B] sm:text-lg">
            LabLedger replaces paper sign-out sheets with individual asset
            tracking, printable QR codes, structured 7-day borrowing workflows,
            maintenance logs, and immutable audit trails.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button size="lg" asChild>
              <Link href="/dashboard" prefetch={false}>
                <span>Open LabLedger</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>

            <Button size="lg" variant="outline" asChild>
              <Link href="/sign-in" prefetch={false}>
                Sign In with Lab Account
              </Link>
            </Button>
          </div>

          <div
            aria-label="Quick feature highlights"
            className="mt-6 flex flex-wrap items-center justify-center gap-2"
          >
            <a
              href="#qr-lookup"
              className="inline-flex items-center rounded-[4px] border border-[#E1E6ED] bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-[#172335] transition-colors hover:border-[#356AE6] hover:text-[#356AE6]"
            >
              QR Label Lookup
            </a>
            <a
              href="#audit-trails"
              className="inline-flex items-center rounded-[4px] border border-[#E1E6ED] bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-[#172335] transition-colors hover:border-[#356AE6] hover:text-[#356AE6]"
            >
              Audit Log Ledger
            </a>
            <a
              href="#borrowing"
              className="inline-flex items-center rounded-[4px] border border-[#E1E6ED] bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-[#172335] transition-colors hover:border-[#356AE6] hover:text-[#356AE6]"
            >
              Loan Approvals
            </a>
            <Link
              href="/equipment"
              prefetch={false}
              className="inline-flex items-center rounded-[4px] border border-[#356AE6]/25 bg-[#356AE6]/10 px-2.5 py-1 font-mono text-[11px] font-medium text-[#356AE6] transition-colors hover:bg-[#356AE6]/15"
            >
              Asset Registry
            </Link>
          </div>
        </section>

        <section
          id="features"
          aria-label="Core capabilities"
          className="mt-14 grid gap-5 md:grid-cols-2 lg:mt-16"
        >
          {/* Card 1: Individual Asset Inventory */}
          <article
            id="inventory"
            className="grid gap-5 rounded-[8px] border border-[#E1E6ED] bg-white p-6 shadow-[0_1px_2px_rgba(22,38,59,0.03)] sm:grid-cols-[1fr_13rem] sm:items-center"
          >
            <div>
              <div className="mb-4 inline-flex h-9 w-9 items-center justify-center rounded-[6px] bg-[#16263B] text-white">
                <ClipboardCheck
                  className="h-4 w-4 stroke-[1.75]"
                  aria-hidden="true"
                />
              </div>
              <h2 className="text-base font-semibold tracking-tight text-[#172335]">
                Individual Asset Inventory
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#64748B]">
                Track every oscilloscope, microcontroller, and instrument by
                unique Asset ID, Serial Number, category, and lab bench
                location.
              </p>
            </div>

            <div
              aria-hidden="true"
              className="rounded-[6px] border border-[#E1E6ED] bg-[#F3F5F8] p-3.5"
            >
              <p className="truncate font-mono text-[11px] font-semibold text-[#172335]">
                LL-OSC-204
              </p>
              <p className="mt-0.5 truncate text-xs font-medium text-[#172335]">
                Tektronix MDO3024
              </p>
              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#E1E6ED] pt-2">
                <span className="font-mono text-[10px] text-[#64748B]">
                  Room 402
                </span>
                <span className="rounded-[4px] border border-[#16835D]/25 bg-[#16835D]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#16835D]">
                  Available
                </span>
              </div>
            </div>
          </article>

          {/* Card 2: Instant QR Label Scanning */}
          <article
            id="qr-lookup"
            className="grid gap-5 rounded-[8px] border border-[#E1E6ED] bg-white p-6 shadow-[0_1px_2px_rgba(22,38,59,0.03)] sm:grid-cols-[1fr_13rem] sm:items-center"
          >
            <div>
              <div className="mb-4 inline-flex h-9 w-9 items-center justify-center rounded-[6px] bg-[#356AE6] text-white">
                <QrCode className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
              </div>
              <h2 className="text-base font-semibold tracking-tight text-[#172335]">
                Instant QR Label Scanning
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#64748B]">
                Print unique QR stickers linked directly to each unit&apos;s
                detail page so students and staff can verify custody from any
                phone camera.
              </p>
            </div>

            <div
              aria-hidden="true"
              className="rounded-[6px] border border-[#E1E6ED] bg-[#F3F5F8] p-3.5 text-center"
            >
              <div className="mx-auto inline-flex rounded-[6px] border border-[#E1E6ED] bg-white p-2.5">
                <QrCode className="h-10 w-10 text-[#16263B]" />
              </div>
              <p className="mt-2 font-mono text-[10px] font-medium text-[#172335]">
                /equipment/LL-OSC-204
              </p>
              <div className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-medium text-[#16835D]">
                <CheckCircle2 className="h-3 w-3" />
                <span>Direct deep-link lookup</span>
              </div>
            </div>
          </article>

          {/* Card 3: Structured Borrowing & Maintenance */}
          <article
            id="borrowing"
            className="grid gap-5 rounded-[8px] border border-[#E1E6ED] bg-white p-6 shadow-[0_1px_2px_rgba(22,38,59,0.03)] sm:grid-cols-[1fr_13rem] sm:items-center"
          >
            <div>
              <div className="mb-4 inline-flex h-9 w-9 items-center justify-center rounded-[6px] bg-[#16263B] text-white">
                <Wrench className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
              </div>
              <h2 className="text-base font-semibold tracking-tight text-[#172335]">
                Structured Borrowing &amp; Maintenance
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#64748B]">
                Manage 1-to-7 day loan requests, staff approvals, overdue
                tracking, damage verification, and repair notes in one workflow.
              </p>
            </div>

            <div
              aria-hidden="true"
              className="rounded-[6px] border border-[#E1E6ED] bg-[#F3F5F8] p-3.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#172335]">
                <span>7-Day Custody</span>
                <span className="rounded-[4px] border border-[#356AE6]/25 bg-[#356AE6]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#356AE6]">
                  Issued
                </span>
              </div>
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-[2px] bg-[#E1E6ED]">
                <div className="h-full w-4/7 bg-[#356AE6]" style={{ width: "57%" }} />
              </div>
              <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-[#64748B]">
                <span>Due in 3 days</span>
                <span>4 / 7d</span>
              </div>
            </div>
          </article>

          {/* Card 4: Role-Based Access & Audit Trail */}
          <article
            id="audit-trails"
            className="grid gap-5 rounded-[8px] border border-[#E1E6ED] bg-white p-6 shadow-[0_1px_2px_rgba(22,38,59,0.03)] sm:grid-cols-[1fr_13rem] sm:items-center"
          >
            <div>
              <div className="mb-4 inline-flex h-9 w-9 items-center justify-center rounded-[6px] bg-[#16263B] text-white">
                <ShieldCheck
                  className="h-4 w-4 stroke-[1.75]"
                  aria-hidden="true"
                />
              </div>
              <h2 className="text-base font-semibold tracking-tight text-[#172335]">
                Role-Based Access &amp; Audit Trail
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#64748B]">
                Enforce Student, Lab Assistant, and Admin permissions with
                immutable transactional audit logs on every critical change.
              </p>
            </div>

            <div
              aria-hidden="true"
              className="rounded-[6px] border border-[#E1E6ED] bg-[#F3F5F8] p-3.5"
            >
              <ul className="space-y-1.5 font-mono text-[10px] text-[#172335]">
                <li className="flex items-center justify-between gap-2">
                  <span className="truncate">ISSUE_EQUIPMENT</span>
                  <span className="text-[#356AE6]">LL-PWR-089</span>
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span className="truncate">VERIFY_DAMAGE</span>
                  <span className="text-[#9A6B16]">LL-VNA-012</span>
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span className="truncate">RETURN_GOOD</span>
                  <span className="text-[#16835D]">LL-MCU-301</span>
                </li>
              </ul>
            </div>
          </article>
        </section>
      </main>
    </div>
  );
}
