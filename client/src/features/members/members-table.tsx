"use client";

import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/features/auth/auth-provider";
import type { Member } from "@/types/api";
import { formatDate, fullName } from "./format";

export function MembersTable({ members }: { members: Member[] }) {
  const { me } = useAuth();

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Role</TableHead>
            <TableHead className="text-right">Joined</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {members.map((m) => (
            <TableRow key={m.membershipId}>
              <TableCell className="font-medium">
                {fullName(m)}
                {m.userId === me?.user.id && (
                  <span className="ml-2 text-xs text-muted-foreground">(you)</span>
                )}
                {!m.isActive && (
                  <Badge variant="outline" className="ml-2">
                    Inactive
                  </Badge>
                )}
              </TableCell>
              <TableCell className="text-muted-foreground">{m.email}</TableCell>
              <TableCell>
                <Badge variant={m.role.name === "Owner" ? "default" : "secondary"}>
                  {m.role.name}
                </Badge>
              </TableCell>
              <TableCell className="text-right text-muted-foreground">
                {formatDate(m.joinedAt)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
