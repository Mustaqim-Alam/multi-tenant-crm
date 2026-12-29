"use client";

import { useAuth } from "@/features/auth/auth-provider";
import { usePathname } from "next/navigation";
import React from "react";
import { navItems } from "./nav-config";
import Link from "next/link";
import { cn } from "cn";
import { Logo } from "@/components/shared/logo";

function AppSidebar() {
  const pathName = usePathname();
  const { can } = useAuth();

  const items = navItems.filter(
    (item) => !item.permission || can(item.permission),
  );
  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r bg-muted/30 md:flex">
      <div className="flex h-14 items-center border-b px-4">
        <Link href="/dashboard">
          <Logo />
        </Link>
      </div>
      <nav className="flex flex-1 flex-col gap-1 p-2">
        {items.map(({ title, href, icon: Icon }) => {
          // "/leads/123" should still highlight "Leads"
          const active = pathName === href || pathName.startsWith(`${href}/`);

          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="size-4" />
              {title}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

export default AppSidebar;
