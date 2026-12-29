"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Handshake, ShieldCheck, UserPlus } from "lucide-react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Logo } from "@/components/shared/logo";
import { siteConfig } from "@/config/site";
import { useAuth } from "@/features/auth/auth-provider";

const features = [
  {
    icon: Handshake,
    title: "Lead to deal pipeline",
    text: "Capture leads, convert them into customers and track every deal until it's won.",
  },
  {
    icon: ShieldCheck,
    title: "Roles & permissions",
    text: "Owner, Admin and Member roles, each with its own set of permissions.",
  },
  {
    icon: UserPlus,
    title: "Invite your team",
    text: "Invite people by email with a role attached. Nobody can invite above their own access.",
  },
];

function HomePage() {
  const { status } = useAuth();
  const router = useRouter();

  // Logged in? Go straight to the app.
  useEffect(() => {
    if (status === "authenticated") router.replace("/dashboard");
  }, [status, router]);

  // While checking (or redirecting), render nothing so the page doesn't flash
  if (status !== "unauthenticated") return null;

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
        <Logo />
        <div className="flex gap-2">
          <Link href="/login" className={cn(buttonVariants({ variant: "ghost" }), "h-9 px-4")}>
            Log in
          </Link>
          <Link href="/signup" className={cn(buttonVariants(), "h-9 px-4")}>
            Get started
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6">
        <section className="py-24 text-center">
          <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            {siteConfig.description}
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
            {siteConfig.name} is a CRM for small sales teams: track leads, customers and deals
            in one shared workspace.
          </p>
          <div className="mt-8 flex justify-center gap-3">
            <Link href="/signup" className={cn(buttonVariants(), "h-10 px-5")}>
              Create your workspace
            </Link>
            <Link href="/login" className={cn(buttonVariants({ variant: "outline" }), "h-10 px-5")}>
              Log in
            </Link>
          </div>
        </section>

        <section className="grid gap-4 pb-24 sm:grid-cols-3">
          {features.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-xl border p-6">
              <div className="flex size-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <Icon className="size-5" />
              </div>
              <h3 className="mt-4 font-medium">{title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{text}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}

export default HomePage;