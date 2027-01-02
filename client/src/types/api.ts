export type User = {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string;
}

export type Me = {
  user: User
  organization: {
    id: string;
    name: string;
    slug: string;
  };
  role: string;
  permissions: string[];
};

export type OrgOption = {
  id: string;
  name: string;
  slug: string;
  role: string;
};

export type LoginResponse =
  | {
      requireOrgSelection: true;
      organizations: OrgOption[];
      preAuthToken: string;
    }
  | {
      requireOrgSelection?: false; // the server leaves this field out for single-org logins
      accessToken: string;
      organizationId: string;
    };

export type SignUpResponse = {
  accessToken: string;
  user: User;
  orgId: string;
  organizationName: string;
};

export type SessionResponse = {
  accessToken: string;
  organizationId: string;
};

// ---------- Team / invitations ----------

export type Role = {
  id: string;
  name: string;
  description: string | null;
  isSystem: boolean;
};

export type Member = {
  membershipId: string;
  userId: string;
  firstName: string;
  lastName: string | null;
  email: string;
  role: { id: string; name: string };
  isActive: boolean;
  joinedAt: string; // ISO date string: JSON has no Date type
};

export type PendingInvitation = {
  id: string;
  email: string;
  role: { id: string; name: string };
  expiresAt: string;
  createdAt: string;
};

export type SendInviteResponse = {
  invitation: {
    id: string;
    email: string;
    role: string;
    status: string;
    expiresAt: string;
  };
  inviteLink?: string; // only returned outside production (no email sending yet)
};

export type VerifyInviteResponse = {
  email: string;
  organizationName: string;
  role: string;
  expiresAt: string;
  hasAccount: boolean;
};

export type AcceptInviteResponse = {
  accessToken: string;
  orgId: string;
};
