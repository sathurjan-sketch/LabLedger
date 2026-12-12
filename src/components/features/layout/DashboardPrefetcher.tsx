"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function DashboardPrefetcher() {
  const router = useRouter();

  useEffect(() => {
    router.prefetch("/dashboard");
  }, [router]);

  return null;
}
