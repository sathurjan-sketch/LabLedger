import Link from "next/link";
import { SignIn } from "@clerk/nextjs";
import { BrandLogo } from "@/components/features/layout/BrandLogo";

export const dynamic = "force-dynamic";

export default function SignInPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-[#eef3f8] p-4">
      <Link
        href="/"
        className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <BrandLogo size="lg" />
      </Link>
      <SignIn />
    </main>
  );
}
