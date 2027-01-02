"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Copy, UserPlus } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ApiError } from "@/lib/api-client";
import { useRoles, useSendInvite } from "./api";

const inviteSchema = z.object({
  email: z.email("Enter a valid email"),
  roleId: z.string().min(1, "Choose a role"),
});
type InviteValues = z.infer<typeof inviteSchema>;

export function InviteMemberDialog() {
  const [open, setOpen] = useState(false);
  // Set after a successful invite in development, so the link can be copied
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Only fetch roles once the dialog is opened
  const roles = useRoles(open);
  const sendInvite = useSendInvite();

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<InviteValues>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { email: "", roleId: "" },
  });

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      // Start fresh next time it opens
      reset();
      setInviteLink(null);
      setCopied(false);
    }
  }

  async function onSubmit(values: InviteValues) {
    try {
      const res = await sendInvite.mutateAsync(values);
      toast.success(`Invitation sent to ${res.invitation.email}`);
      if (res.inviteLink) {
        setInviteLink(res.inviteLink);
      } else {
        handleOpenChange(false);
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Something went wrong");
    }
  }

  async function copyLink() {
    if (!inviteLink) return;
    await navigator.clipboard.writeText(inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  // Base UI Select shows the label of the chosen value using this list
  const roleItems = (roles.data ?? []).map((r) => ({
    value: r.id,
    label: r.name,
  }));

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={<Button />}>
        <UserPlus />
        Invite member
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {inviteLink ? "Invitation created" : "Invite a team member"}
          </DialogTitle>
          <DialogDescription>
            {inviteLink
              ? "Emails aren't sent yet. Share this link with them; it works once and expires in 7 days."
              : "They'll get a link to join your organization with the role you choose."}
          </DialogDescription>
        </DialogHeader>

        {inviteLink ? (
          <>
            <div className="flex gap-2">
              <Input readOnly value={inviteLink} onFocus={(e) => e.target.select()} />
              <Button type="button" variant="outline" size="icon" onClick={copyLink}>
                {copied ? <Check /> : <Copy />}
                <span className="sr-only">Copy link</span>
              </Button>
            </div>
            <DialogFooter showCloseButton>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  reset();
                  setInviteLink(null);
                }}
              >
                Invite another
              </Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4">
            <div className="space-y-2">
              <Label htmlFor="invite-email">Email</Label>
              <Input
                id="invite-email"
                type="email"
                placeholder="name@company.com"
                autoComplete="off"
                {...register("email")}
              />
              {errors.email && (
                <p className="text-sm text-destructive">{errors.email.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Role</Label>
              {/* Select isn't a native input, so register() can't wire it:
                  Controller connects its value/onValueChange to the form */}
              <Controller
                control={control}
                name="roleId"
                render={({ field }) => (
                  <Select
                    items={roleItems}
                    value={field.value || null}
                    onValueChange={(v) => field.onChange(v ?? "")}
                    disabled={roles.isLoading}
                  >
                    <SelectTrigger className="w-full" aria-invalid={!!errors.roleId}>
                      <SelectValue
                        placeholder={roles.isLoading ? "Loading roles…" : "Choose a role"}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {roles.data?.map((role) => (
                        <SelectItem key={role.id} value={role.id}>
                          {role.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.roleId && (
                <p className="text-sm text-destructive">{errors.roleId.message}</p>
              )}
              {roles.isError && (
                <p className="text-sm text-destructive">Couldn&apos;t load roles.</p>
              )}
            </div>

            <DialogFooter>
              <Button type="submit" disabled={sendInvite.isPending}>
                {sendInvite.isPending ? "Sending…" : "Send invitation"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
