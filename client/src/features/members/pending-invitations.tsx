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
import { usePendingInvitations } from "./api";
import { formatDate } from "./format";

export function PendingInvitations() {
  const { data, isLoading, isError } = usePendingInvitations(true);

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Loading invitations…</p>;
  }
  if (isError) {
    return <p className="text-sm text-destructive">Couldn&apos;t load invitations.</p>;
  }
  if (!data?.length) {
    return <p className="text-sm text-muted-foreground">No pending invitations.</p>;
  }

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Email</TableHead>
            <TableHead>Role</TableHead>
            <TableHead className="text-right">Expires</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((inv) => (
            <TableRow key={inv.id}>
              <TableCell className="font-medium">{inv.email}</TableCell>
              <TableCell>
                <Badge variant="outline">{inv.role.name}</Badge>
              </TableCell>
              <TableCell className="text-right text-muted-foreground">
                {formatDate(inv.expiresAt)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
