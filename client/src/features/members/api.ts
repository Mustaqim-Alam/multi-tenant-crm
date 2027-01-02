// Server data for the team page, fetched and cached by TanStack Query.
// Components never call api() for this directly: they use these hooks, so the
// query keys (cache addresses) live in one place.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type {
  Member,
  PendingInvitation,
  Role,
  SendInviteResponse,
} from "@/types/api";

export const teamKeys = {
  members: ["members"] as const,
  roles: ["roles"] as const,
  invitations: ["invitations"] as const,
};

export function useMembers() {
  return useQuery({
    queryKey: teamKeys.members,
    queryFn: async () => (await api<{ members: Member[] }>("/members")).members,
  });
}

// `enabled: false` = don't even send the request. A Member has no
// "roles.read" / "members.invite", so these calls would only return 403.
export function useRoles(enabled: boolean) {
  return useQuery({
    queryKey: teamKeys.roles,
    queryFn: async () => (await api<{ roles: Role[] }>("/roles")).roles,
    enabled,
    staleTime: 5 * 60_000, // roles rarely change
  });
}

export function usePendingInvitations(enabled: boolean) {
  return useQuery({
    queryKey: teamKeys.invitations,
    queryFn: async () =>
      (await api<{ invitations: PendingInvitation[] }>("/members/invitations"))
        .invitations,
    enabled,
  });
}

export function useSendInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { email: string; roleId: string }) =>
      api<SendInviteResponse>("/invite/send-invite", {
        method: "POST",
        body: input,
      }),
    // Mark the cached list as stale: TanStack refetches it, so the new
    // invite shows up without us editing the cache by hand
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: teamKeys.invitations }),
  });
}
