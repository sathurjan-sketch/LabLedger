"use client";

import { useState } from "react";
import { Check, Copy, KeyRound } from "lucide-react";

interface DemoAccountCard {
  readonly roleLabel: string;
  readonly name: string;
  readonly email: string;
  readonly password: string;
}

const PORTFOLIO_DEMO_ACCOUNTS: ReadonlyArray<DemoAccountCard> = [
  {
    roleLabel: "Admin",
    name: "Dr. Elena Vance",
    email: "admin.demo+clerk_test@example.com",
    password: "LabLedger#Admin2026!",
  },
  {
    roleLabel: "Lab Assistant",
    name: "Marcus Chen",
    email: "assistant.demo+clerk_test@example.com",
    password: "LabLedger#Staff2026!",
  },
  {
    roleLabel: "Student",
    name: "Sophia Lin",
    email: "student.demo+clerk_test@example.com",
    password: "LabLedger#Student2026!",
  },
];

export function DemoCredentialsPanel() {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  async function handleCopy(key: string, value: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 1800);
    } catch {
      // Ignore clipboard permission errors in restricted contexts
    }
  }

  return (
    <section
      aria-labelledby="demo-accounts-heading"
      className="w-full max-w-[400px] rounded-lg border border-slate-200 bg-white p-4"
    >
      <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
        <KeyRound
          className="h-3.5 w-3.5 stroke-[1.75] text-slate-500"
          aria-hidden="true"
        />
        <div>
          <h2
            id="demo-accounts-heading"
            className="text-xs font-semibold text-slate-900"
          >
            Portfolio Demo Accounts
          </h2>
          <p className="text-[11px] text-slate-500">
            Copy credentials to evaluate Student, Lab Assistant, and Admin
            permissions.
          </p>
        </div>
      </div>

      <ul className="mt-3 space-y-2.5">
        {PORTFOLIO_DEMO_ACCOUNTS.map((account) => {
          const emailKey = `${account.roleLabel}-email`;
          const passwordKey = `${account.roleLabel}-password`;

          return (
            <li
              key={account.email}
              className="rounded-md border border-slate-200/80 bg-slate-50/70 p-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  {account.roleLabel}
                </span>
                <span className="text-[11px] text-slate-500">
                  {account.name}
                </span>
              </div>

              <div className="mt-1.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <code className="truncate font-mono text-[11px] text-slate-700">
                    {account.email}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopy(emailKey, account.email)}
                    className="inline-flex shrink-0 items-center gap-1 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 transition-colors hover:border-blue-300 hover:text-blue-700"
                    aria-label={`Copy ${account.roleLabel} email`}
                  >
                    {copiedKey === emailKey ? (
                      <>
                        <Check
                          className="h-2.5 w-2.5 text-emerald-600"
                          aria-hidden="true"
                        />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-2.5 w-2.5" aria-hidden="true" />
                        <span>Email</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <code className="truncate font-mono text-[11px] text-slate-600">
                    {account.password}
                  </code>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopy(passwordKey, account.password)
                    }
                    className="inline-flex shrink-0 items-center gap-1 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 transition-colors hover:border-blue-300 hover:text-blue-700"
                    aria-label={`Copy ${account.roleLabel} password`}
                  >
                    {copiedKey === passwordKey ? (
                      <>
                        <Check
                          className="h-2.5 w-2.5 text-emerald-600"
                          aria-hidden="true"
                        />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-2.5 w-2.5" aria-hidden="true" />
                        <span>Password</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <p className="mt-2.5 text-[11px] text-slate-500">
        If Clerk requests an email verification code in test mode, enter{" "}
        <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[10px] text-slate-700">
          424242
        </code>
        .
      </p>
    </section>
  );
}
