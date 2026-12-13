"use client";

import { LogOut } from "lucide-react";
import { useClerkBridge } from "@/components/features/layout/ClerkBridge";
import { Button } from "@/components/ui/button";

export function DeactivatedSignOutButton() {
  const { requestSignOut, isSigningOut, warmClerk } = useClerkBridge();

  return (
    <Button
      type="button"
      variant="outline"
      disabled={isSigningOut}
      onPointerEnter={warmClerk}
      onFocus={warmClerk}
      onClick={requestSignOut}
    >
      <LogOut className="h-4 w-4" aria-hidden="true" />
      <span>{isSigningOut ? "Signing Out..." : "Sign Out"}</span>
    </Button>
  );
}
