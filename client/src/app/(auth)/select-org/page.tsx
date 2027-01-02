"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { api, ApiError } from "@/lib/api-client";
import { getAfterLogin } from "@/features/auth/after-login";
import { useAuth } from "@/features/auth/auth-provider";
import type { OrgOption, SessionResponse } from "@/types/api";

type OrgSelection = { preAuthToken: string; organizations: OrgOption[] };

export default function SelectOrgPage() {
  const router = useRouter();
  const { startSession } = useAuth();
  const [selection, setSelection] = useState<OrgSelection | null>(null);
  const [pendingOrgId, setPendingOrgId] = useState<string | null>(null);

  // sessionStorage only exists in the browser, so read it in an effect
  useEffect(() => {
    const saved = sessionStorage.getItem("orgSelection");
    if (!saved) {
      router.replace("/login");
      return;
    }
    setSelection(JSON.parse(saved));
  }, [router]);

  async function choose(orgId: string) {
    if (!selection) return;
    setPendingOrgId(orgId);
    try {
      const res = await api<SessionResponse>("/auth/select-org", {
        method: "POST",
        body: { preAuthToken: selection.preAuthToken, orgId },
      });
      sessionStorage.removeItem("orgSelection");
      await startSession(res.accessToken);
      router.replace(getAfterLogin());
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Something went wrong");
      // preAuthToken expired (5 min): start over
      if (err instanceof ApiError && err.status === 401) {
        sessionStorage.removeItem("orgSelection");
        router.replace("/login");
      }
    } finally {
      setPendingOrgId(null);
    }
  }

  if (!selection) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Choose an organization</CardTitle>
        <CardDescription>You are a member of more than one.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {selection.organizations.map((org) => (
          <Button
            key={org.id}
            variant="outline"
            className="w-full justify-between"
            disabled={pendingOrgId !== null}
            onClick={() => choose(org.id)}
          >
            <span>{org.name}</span>
            <span className="text-xs text-muted-foreground">
              {pendingOrgId === org.id ? "Opening…" : org.role}
            </span>
          </Button>
        ))}
      </CardContent>
    </Card>
  );
}