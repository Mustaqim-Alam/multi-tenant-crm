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
