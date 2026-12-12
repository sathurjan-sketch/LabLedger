import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LabLedger — Engineering Lab Equipment & Borrowing Tracker",
  description:
    "Track individual university engineering laboratory equipment, QR labels, borrowing workflows, maintenance reports, and audit logs.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}

