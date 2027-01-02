"use client";

import { useAuth } from "@/features/auth/auth-provider";
import { useMembers } from "./api";
import { InviteMemberDialog } from "./invite-member-dialog";
import { MembersTable } from "./members-table";
import { PendingInvitations } from "./pending-invitations";

export function MembersView() {
  const { me, can } = useAuth();
  const members = useMembers();
  const canInvite = can("members.invite");

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold">Team</h1>
          <p className="text-sm text-muted-foreground">
            Everyone in {me?.organization.name}
            {members.data ? ` · ${members.data.length} members` : ""}
          </p>
        </div>
        {/* Hiding the button is only UX: the server checks the permission again */}
        {canInvite && <InviteMemberDialog />}
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-medium">Members</h2>
        {members.isLoading && (
          <p className="text-sm text-muted-foreground">Loading members…</p>
        )}
        {members.isError && (
          <p className="text-sm text-destructive">Couldn&apos;t load members.</p>
        )}
        {members.data && <MembersTable members={members.data} />}
      </section>

      {canInvite && (
        <section className="space-y-3">
          <h2 className="text-sm font-medium">Pending invitations</h2>
          <PendingInvitations />
        </section>
      )}
    </div>
  );
}
