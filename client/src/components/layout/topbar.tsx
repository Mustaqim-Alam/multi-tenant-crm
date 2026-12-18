"use client";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/auth-provider";

export function Topbar() {
  const { me, logout } = useAuth();

  return (
    <header className="flex h-14 items-center justify-between border-b px-6">
      <div className="text-sm">
        <span className="font-medium">{me?.organization.name}</span>
        <span className="ml-2 text-muted-foreground">· {me?.role}</span>
      </div>
      <div className="flex items-center gap-3">
        <span className="text-sm text-muted-foreground">
          {me?.user.firstName} {me?.user.lastName}
        </span>
        {/* After logout, status becomes "unauthenticated" and AuthGuard redirects to /login */}
        <Button variant="outline" size="sm" onClick={logout}>
          Log out
        </Button>
      </div>
    </header>
  );
}