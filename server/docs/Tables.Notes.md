Database Notes — Tables

1. organizations

What it is: One row = one company using your CRM (a "tenant").

Key columns: id, name, slug, email, is_active, created_at, updated_at, deleted_at

Rules to remember:

slug and email are unique — no two companies can share them
deleted_at is nullable (soft delete) — NULL = still active
Everything else in the app hangs off this table's id

2. users

What it is: One row = one person's login identity (across the whole app, not tied to any single company).

Key columns: id, name, email, password_hash, is_active, created_at, updated_at, deleted_at

Rules to remember:

No organization_id here — a user is not owned by one company
email is globally unique — one login, many possible companies
password_hash — never store real passwords, only the hashed version

3. roles (updated — kept plain, no approval workflow)

What it is: Job titles/labels that each company creates for itself (like "Admin" or "Sales Rep").

Key columns: id, organization_id, name, description, is_system, created_at, updated_at, deleted_at

Rules to remember:

Belongs to one org (organization_id) — every company makes its own roles
is_system = true for default roles you auto-create (Owner, Admin, Member)
A role is usable the moment it's created — no approval step, no status tracking, no creator tracking (we decided this was unnecessary complexity for now)
UNIQUE (organization_id, name) — no duplicate role names inside the same company

4. organization_members

What it is: The table that actually connects a person to a company — "this user is part of this org, with this role."

Key columns: id, organization_id, user_id, role_id, is_active, joined_at, created_at, updated_at, deleted_at

Rules to remember:

UNIQUE (organization_id, user_id) — one person can only have one membership row per company
Deleting an org or user cascades here (CASCADE) — but deleting a role does not (RESTRICT), so you can't accidentally strip people's access by deleting a role

5. permissions

What it is: The fixed list of every action your app can actually do (e.g. deals.delete, leads.create). This list is the same for every company — no org can invent its own.

Key columns: id, key, description, module, created_at, updated_at

Rules to remember:

key uses the pattern module.action (e.g. "leads.create")
No organization_id — this table is global, not per-company
You (the developer) add rows here, not the app's users

6. role_permissions

What it is: The table that connects a role to the permissions it's allowed to use — e.g. "Admin role → can delete deals, can invite members."

Key columns: id, role_id, permission_id, created_at

Rules to remember:

UNIQUE (role_id, permission_id) — a role can't be given the same permission twice
Both foreign keys use CASCADE — if the role or the permission is deleted, the grant just disappears cleanly
