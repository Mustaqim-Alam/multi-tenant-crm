import AppSidebar from "@/components/layout/app-sidebar";
import { Topbar } from "@/components/layout/topbar";
import { AuthGuard } from "@/features/auth/auth-guard";
import React from "react";

// Every page inside (app)/ gets: login check + sidebar + topbar
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      <div className="flex min-h-screen">
        <AppSidebar />
        <div className="flex flex-1 flex-col">
          <Topbar />
          <main className="flex-1 p-6">{children}</main>
        </div>
      </div>
    </AuthGuard>
  );
}
