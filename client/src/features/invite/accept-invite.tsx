"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { clearAfterLogin, setAfterLogin } from "@/features/auth/after-login";
import { useAuth } from "@/features/auth/auth-provider";
import { api, ApiError } from "@/lib/api-client";
import type { AcceptInviteResponse, VerifyInviteResponse } from "@/types/api";

export function AcceptInvite() {
  const token = useSearchParams()?.get("token") ?? "";
  // Once accepted, the token is used up: stop rendering the invite so a
  // refetch can't flash "no longer valid" while we navigate away
  const [joining, setJoining] = useState(false);

  // We've arrived, so the "come back here after login" note is done
  useEffect(() => clearAfterLogin(), []);

  const invite = useQuery({
    queryKey: ["invite", token],
    queryFn: () =>
      api<VerifyInviteResponse>("/invite/verify", {
        method: "POST",
        body: { token },
      }),
    enabled: token.length > 0 && !joining,
    retry: false, // a 404/410 won't fix itself
    staleTime: Infinity,
  });

  if (joining) {
    return <StatusCard title="Joining…" description="Setting up your workspace." />;
  }
  if (!token) {
    return <InvalidInvite message="This invitation link is incomplete." />;
  }
  if (invite.isLoading) {
    return <StatusCard title="Checking invitation…" />;
  }
  if (invite.isError) {
    const status = invite.error instanceof ApiError ? invite.error.status : 0;
    return (
      <InvalidInvite
        message={
          status === 404
            ? "This invitation link is invalid."
            : status === 410
              ? "This invitation has expired or was already used. Ask for a new one."
              : "We couldn't check this invitation. Try again later."
        }
      />
    );
  }

  const data = invite.data!;
  return data.hasAccount ? (
    <ExistingAccount token={token} invite={data} onJoining={() => setJoining(true)} />
  ) : (
    <NewAccountForm token={token} invite={data} onJoining={() => setJoining(true)} />
  );
}

// ---------- New user: create an account and join ----------

const newAccountSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required"),
  lastName: z.string().trim().optional(),
  password: z.string().min(8, "At least 8 characters"),
});
type NewAccountValues = z.infer<typeof newAccountSchema>;

function NewAccountForm({
  token,
  invite,
  onJoining,
}: {
  token: string;
  invite: VerifyInviteResponse;
  onJoining: () => void;
}) {
  const router = useRouter();
  const { startSession } = useAuth();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<NewAccountValues>({ resolver: zodResolver(newAccountSchema) });

  async function onSubmit(values: NewAccountValues) {
    try {
      const res = await api<AcceptInviteResponse>("/invite/accept", {
        method: "POST",
        body: { token, ...values, lastName: values.lastName || undefined },
      });
      onJoining();
      await startSession(res.accessToken);
      router.replace("/dashboard");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Something went wrong");
    }
  }

  return (
    <Card>
      <InviteHeader invite={invite} />
      <form onSubmit={handleSubmit(onSubmit)}>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            {/* The account must use the invited email, so it isn't editable */}
            <Input id="email" value={invite.email} readOnly disabled />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="firstName">First name</Label>
              <Input id="firstName" autoComplete="given-name" {...register("firstName")} />
              {errors.firstName && (
                <p className="text-sm text-destructive">{errors.firstName.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="lastName">Last name</Label>
              <Input id="lastName" autoComplete="family-name" {...register("lastName")} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              {...register("password")}
            />
            {errors.password && (
              <p className="text-sm text-destructive">{errors.password.message}</p>
            )}
          </div>
        </CardContent>
        <CardFooter className="mt-4">
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Creating account…" : "Create account and join"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}

// ---------- Existing user: log in (if needed), then accept ----------

function ExistingAccount({
  token,
  invite,
  onJoining,
}: {
  token: string;
  invite: VerifyInviteResponse;
  onJoining: () => void;
}) {
  const router = useRouter();
  const { status, me, startSession, logout } = useAuth();
  const [accepting, setAccepting] = useState(false);

  if (status === "loading") {
    return <StatusCard title="Checking your session…" />;
  }

  // Logged out: log in first, then come back to this page
  if (status === "unauthenticated") {
    return (
      <Card>
        <InviteHeader invite={invite} />
        <CardContent>
          <p className="text-sm text-muted-foreground">
            You already have an account. Log in as <b>{invite.email}</b> to accept.
          </p>
        </CardContent>
        <CardFooter className="mt-4">
          <Button
            className="w-full"
            onClick={() => {
              setAfterLogin(`/accept-invite?token=${encodeURIComponent(token)}`);
              router.push("/login");
            }}
          >
            Log in to accept
          </Button>
        </CardFooter>
      </Card>
    );
  }

  // Logged in as someone else: the server would refuse (403), so say why now
  if (me && me.user.email.toLowerCase() !== invite.email.toLowerCase()) {
    return (
      <Card>
        <InviteHeader invite={invite} />
        <CardContent>
          <p className="text-sm text-muted-foreground">
            You&apos;re logged in as <b>{me.user.email}</b>, but this invitation is
            for <b>{invite.email}</b>. Log out and log in with that account.
          </p>
        </CardContent>
        <CardFooter className="mt-4">
          <Button variant="outline" className="w-full" onClick={() => logout()}>
            Log out
          </Button>
        </CardFooter>
      </Card>
    );
  }

  async function accept() {
    setAccepting(true);
    try {
      const res = await api<AcceptInviteResponse>("/invite/accept-existing", {
        method: "POST",
        body: { token },
      });
      onJoining();
      // The new token is for the org they just joined: the app switches to it
      await startSession(res.accessToken);
      toast.success(`You joined ${invite.organizationName}`);
      router.replace("/dashboard");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Something went wrong");
      setAccepting(false);
    }
  }

  return (
    <Card>
      <InviteHeader invite={invite} />
      <CardFooter className="flex gap-2">
        <Link href="/dashboard" className={buttonVariants({ variant: "outline" })}>
          Not now
        </Link>
        <Button className="flex-1" onClick={accept} disabled={accepting}>
          {accepting ? "Joining…" : "Accept invitation"}
        </Button>
      </CardFooter>
    </Card>
  );
}

// ---------- Small shared pieces ----------

function InviteHeader({ invite }: { invite: VerifyInviteResponse }) {
  return (
    <CardHeader>
      <CardTitle>Join {invite.organizationName}</CardTitle>
      <CardDescription>
        You&apos;ve been invited as <b>{invite.role}</b>.
      </CardDescription>
    </CardHeader>
  );
}

function StatusCard({ title, description }: { title: string; description?: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
    </Card>
  );
}

function InvalidInvite({ message }: { message: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Invitation unavailable</CardTitle>
        <CardDescription>{message}</CardDescription>
      </CardHeader>
      <CardFooter>
        <Link href="/login" className={buttonVariants({ variant: "outline", className: "w-full" })}>
          Go to log in
        </Link>
      </CardFooter>
    </Card>
  );
}
