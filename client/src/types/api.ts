export type Me = {
  user: {
    id: string;
    firstName: string;
    lastName: string | null;
    email: string;
  };
  organization: {
    id: string;
    name: string;
    slug: string;
  };
  role: string;
  permissions: string[];
};

export type OrgOptions = {
  id: string;
  name: string;
  slug: string;
  role: string;
};

export type LoginResponse =
  | {
      requireOrgSelection: true;
      organization: OrgOptions[];
      preAuthToken: string;
    }
  | {
      requireOrgSelection: false;
      accessToken: string;
      organizationId: string;
    };

export type SessionResponse = {
  accessToken: string;
  organizationId: string;
};
