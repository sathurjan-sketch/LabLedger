import Link from "next/link";
import { QrCode, ClipboardCheck, Wrench, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const highlights = [
  {
    title: "Individual Asset Inventory",
    description:
      "Track every oscilloscope, microcontroller, and instrument by unique asset code, category, and lab bench location.",
    icon: ClipboardCheck,
  },
  {
    title: "Instant QR Label Scanning",
    description:
      "Print unique QR stickers linked directly to each unit's detail page so students and staff can check status from any phone camera.",
    icon: QrCode,
  },
  {
    title: "Structured Borrowing & Maintenance",
    description:
      "Manage 1-to-7 day loan requests, staff approvals, overdue alerts, damage verification, and repair notes in one workflow.",
    icon: Wrench,
  },
  {
    title: "Role-Based Access & Audit Trail",
    description:
      "Enforce Student, Lab Assistant, and Admin permissions with immutable transactional audit logs on every critical change.",
    icon: ShieldCheck,
  },
];

export default function MarketingPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-primary text-sm font-bold text-primary-foreground">
              LL
            </span>
            <span className="text-lg font-semibold tracking-tight">
              LabLedger
            </span>
          </div>
          <nav className="flex items-center gap-3">
            <Button variant="ghost" asChild>
              <Link href="/sign-in">Sign In</Link>
            </Button>
            <Button asChild>
              <Link href="/sign-up">Get Started</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
        <section className="mx-auto max-w-3xl text-center">
          <Badge variant="secondary" className="mb-4">
            University Engineering Laboratory Management
          </Badge>
          <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Every lab instrument accounted for, from QR scan to return.
          </h1>
          <p className="mt-6 text-lg leading-relaxed text-slate-600">
            LabLedger replaces paper sign-out sheets with individual asset
            tracking, printable QR codes, structured 7-day borrowing workflows,
            maintenance logs, and immutable audit trails.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Button size="lg" asChild>
              <Link href="/dashboard">Open LabLedger</Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/sign-in">Sign In with Lab Account</Link>
            </Button>
          </div>
        </section>

        <section
          aria-label="Core capabilities"
          className="mt-16 grid gap-6 sm:grid-cols-2 lg:mt-20"
        >
          {highlights.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title} className="bg-white">
                <CardHeader>
                  <div className="mb-2 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <CardTitle className="text-xl">{item.title}</CardTitle>
                  <CardDescription>{item.description}</CardDescription>
                </CardHeader>
                <CardContent />
              </Card>
            );
          })}
        </section>
      </main>
    </div>
  );
}

