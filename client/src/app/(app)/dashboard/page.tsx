"use client";

import { useAuth } from "@/features/auth/auth-provider";

export default function DashboardPage() {
  const { me } = useAuth();

  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold">Welcome, {me?.user.firstName}</h1>
      <p className="text-sm text-muted-foreground">
        You are a* <b>{me?.role}</b> in <b>{me?.organization.name}</b> with{" "}
        {me?.permissions.length} permissions.
      </p>
    </div>
  );
}