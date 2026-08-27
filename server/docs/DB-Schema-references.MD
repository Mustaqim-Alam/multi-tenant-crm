# Multi-Tenant SaaS CRM — Database Schema Reference


---

## Global Conventions (apply to every table unless noted)

- **UUID primary keys** (`gen_random_uuid()`) — avoids sequential ID guessing, works well in distributed systems
- **snake_case** column names
- **TIMESTAMPTZ**, never plain `TIMESTAMP` — avoids timezone bugs
- **Soft deletes** via nullable `deleted_at` (`NULL` = active) — used on user-facing/editable data, skipped on immutable logs (`activities`, `audit_logs`)
- **`org_id` never trusted from the frontend** — always derived from the authenticated user's session
- **ENUM types** over plain `VARCHAR` wherever a fixed, small set of valid values exists — gives database-level validation instead of relying only on app code
- **`NUMERIC`, never `FLOAT`**, for any money value — floats cause rounding errors unacceptable for currency

---

## Schema Map (how the tables connect)

```
organizations ──┬── roles ── role_permissions ── permissions
                ├── organization_members (user_id + role_id)
                ├── invitations
                ├── leads ── customers ── deals
                ├── activities / notes / tasks (attach to lead/customer/deal)
                └── audit_logs

users ──┬── organization_members (many orgs per user)
        └── refresh_tokens (login sessions)
```

---

## PART 1 — Identity & Access

### 1. `organizations`
**Purpose:** One row = one company (tenant) using the CRM. Every tenant-owned table traces back to this table's `id`.

```sql
CREATE TABLE organizations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ
);

CREATE INDEX idx_organizations_active ON organizations (id) WHERE deleted_at IS NULL;
```

**Notes:**
- `slug` = subdomain/URL identifier, must be unique
- `is_active` lets you suspend a tenant without deleting their data
- Descriptive-only columns (`phone`, `website`, `logo_url`, `industry`) can be added later cheaply — nullable columns with no default are metadata-only migrations in Postgres

---

### 2. `users`
**Purpose:** Global login identity. One person, one account, usable across multiple organizations. Contains **no** `organization_id` — org membership lives in a separate join table.

```sql
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ
);

CREATE INDEX idx_users_active ON users (id) WHERE deleted_at IS NULL;
```

**Notes:**
- `email` is globally unique — one identity across the whole platform (same model as GitHub)
- `password_hash` — never store plaintext; name makes the hashing requirement explicit
- A user can belong to 0, 1, or many organizations via `organization_members`

---

### 3. `roles`
**Purpose:** Per-organization, custom-named job roles (e.g. "Admin", "Sales Rep"). Each org creates and names its own roles — this is what enables custom RBAC per tenant, similar to Salesforce/Notion.

```sql
CREATE TABLE roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    is_system BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ,

    UNIQUE (organization_id, name)
);
```

**Notes:**
- `is_system = true` marks default seeded roles (Owner, Admin, Member) — created via an app-layer transaction when an org is created, **not** a database trigger (deliberate choice — keeps business logic visible/testable in the service layer)
- No approval workflow, no `created_by` tracking — a role is usable immediately (decided to keep this simple)
- `UNIQUE (organization_id, name)` — no duplicate role names within one org

---

### 4. `organization_members`
**Purpose:** The join table that actually connects a user to an org with a specific role. This is what makes multi-tenancy real.

```sql
CREATE TABLE organization_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ,

    UNIQUE (organization_id, user_id)
);

CREATE INDEX idx_org_members_user ON organization_members (user_id);
CREATE INDEX idx_org_members_org ON organization_members (organization_id);
CREATE INDEX idx_org_members_role ON organization_members (role_id);
```

**Notes:**
- `UNIQUE (organization_id, user_id)` — one membership row per person per org
- `role_id` uses `ON DELETE RESTRICT`, **not** `CASCADE` — deleting a role while people still hold it is blocked by Postgres, forcing an explicit reassignment first. Prevents silently stripping active members' access.
- `organization_id`/`user_id` use `CASCADE` — if the org or user is deleted, the membership should go too

---

### 5. `permissions`
**Purpose:** The fixed, global list of every action the system can perform (e.g. `deals.delete`, `leads.create`). Same across every tenant — orgs cannot invent their own permissions, since a permission only means something if code actually checks for it.

```sql
CREATE TABLE permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    module VARCHAR(50) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_permissions_module ON permissions (module);
```

**Notes:**
- `key` follows `module.action` naming convention (e.g. `"leads.create"`) — greppable, self-documenting
- No `organization_id` — this table is global by design
- Seeded via migration/seed script by the developer, never via the API
- A table (not an ENUM) because permissions grow continuously as features are added — ENUMs require a schema migration per new value

---

### 6. `role_permissions`
**Purpose:** Many-to-many join between `roles` and `permissions` — "this role grants these permissions."

```sql
CREATE TABLE role_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    UNIQUE (role_id, permission_id)
);

CREATE INDEX idx_role_permissions_role ON role_permissions (role_id);
CREATE INDEX idx_role_permissions_permission ON role_permissions (permission_id);
```

**Notes:**
- Both FKs use `CASCADE` — unlike `organization_members`, there's no danger in cleanly removing grant rows when a role or permission is deleted
- `UNIQUE (role_id, permission_id)` — prevents duplicate grants
- No `updated_at`/`is_active` — a grant is binary: it exists, or it doesn't. `organization_id` is deliberately omitted too — it's already implied transitively through `role_id → roles.organization_id`

---

### 7. `invitations`
**Purpose:** Lets an existing org admin invite a new person by email, before that person necessarily has an account. Chosen model: **invite-only** (not open self-signup-to-any-org, not request-to-join).

```sql
CREATE TYPE invitation_status AS ENUM ('pending', 'accepted', 'expired', 'revoked');

CREATE TABLE invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
    invited_by UUID REFERENCES users(id) ON DELETE SET NULL,
    token TEXT NOT NULL UNIQUE,
    status invitation_status NOT NULL DEFAULT 'pending',
    expires_at TIMESTAMPTZ NOT NULL,
    accepted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    UNIQUE (organization_id, email, status)
);

CREATE INDEX idx_invitations_org ON invitations (organization_id);
CREATE INDEX idx_invitations_token ON invitations (token);
```

**Notes:**
- Stores `email`, not `user_id` — the invited person may not have an account yet
- `token` — random secret generated in app code, goes in the invite link URL
- **Acceptance must check 3 things:** token exists, `status = 'pending'`, `expires_at` still in the future — skipping any of these allows reuse of dead/expired/used links
- `UNIQUE (organization_id, email, status)` includes `status` so a person can be re-invited after an old invite expires/is revoked (new row, doesn't collide)

---

### 8. `refresh_tokens`
**Purpose:** Stores long-lived refresh tokens used to issue new short-lived access tokens without forcing re-login. Represents an active login session.

```sql
CREATE TABLE refresh_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    device_info TEXT,
    ip_address INET,
    is_revoked BOOLEAN NOT NULL DEFAULT false,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    revoked_at TIMESTAMPTZ
);

CREATE INDEX idx_refresh_tokens_user ON refresh_tokens (user_id);
CREATE INDEX idx_refresh_tokens_token_hash ON refresh_tokens (token_hash);
```

**Notes:**
- **Never store the raw token** — only `token_hash` (e.g. SHA-256). If the DB leaks, hashes alone can't be used to hijack sessions.
- Logout = set `is_revoked = true`, not a row delete — preserves session history
- **Validating a refresh token must check 3 things:** hash exists, `is_revoked = false`, `expires_at` still in the future
- `organization_id` records which org this session is "active" in (nullable — may be unset right after login, before an org is picked)

---

## PART 2 — CRM Core

### 9. `leads`
**Purpose:** A person/company who might become a customer — pre-sale. Entry point of the sales pipeline: **Lead → Customer → Deal**.

```sql
CREATE TYPE lead_status AS ENUM ('new', 'contacted', 'qualified', 'unqualified', 'converted', 'lost');

CREATE TABLE leads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100),
    email VARCHAR(255),
    phone VARCHAR(20),
    company_name VARCHAR(255),
    source VARCHAR(100),
    status lead_status NOT NULL DEFAULT 'new',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ
);

CREATE INDEX idx_leads_org ON leads (organization_id);
CREATE INDEX idx_leads_assigned_to ON leads (assigned_to);
CREATE INDEX idx_leads_status ON leads (status);
```

**Notes:**
- `assigned_to` — the salesperson responsible. **A plain FK can't guarantee this person belongs to the same org** — that check must happen in application code via `organization_members`, every time a lead is assigned
- `email`/`phone` both nullable — a lead might arrive with only partial contact info
- `source` is plain text (not ENUM) — a full lookup table would be over-engineering here

---

### 10. `customers`
**Purpose:** A converted lead — real, paying (or previously paying) contact. Chosen model: **every customer must come from a converted lead** (no direct customer creation).

```sql
CREATE TYPE customer_status AS ENUM ('active', 'inactive', 'churned');

CREATE TABLE customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    lead_id UUID NOT NULL UNIQUE REFERENCES leads(id) ON DELETE RESTRICT,
    assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100),
    email VARCHAR(255),
    phone VARCHAR(20),
    company_name VARCHAR(255),
    status customer_status NOT NULL DEFAULT 'active',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ
);

CREATE INDEX idx_customers_org ON customers (organization_id);
CREATE INDEX idx_customers_assigned_to ON customers (assigned_to);
```

**Notes:**
- `lead_id` is `NOT NULL UNIQUE` — every customer traces back to exactly one lead, and a lead can convert only once. `RESTRICT` prevents deleting a lead that a real customer still references.
- Contact fields (`first_name`, `email`, etc.) are **intentionally duplicated** from `leads`, not joined — a customer's data evolves independently after conversion ("snapshotting" pattern); the lead row stays a historical record of how they first came in
- Conversion (insert customer + update lead status) must happen in **one transaction** — otherwise you risk a lead stuck at `'new'` status even though a customer already exists from it

---

### 11. `deals`
**Purpose:** An active, in-progress sale with an existing customer. Chosen model: **deals only attach to customers**, never to leads directly.

```sql
CREATE TYPE deal_stage AS ENUM ('prospecting', 'proposal_sent', 'negotiation', 'won', 'lost');

CREATE TABLE deals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    amount NUMERIC(12, 2) NOT NULL,
    currency VARCHAR(3) NOT NULL DEFAULT 'INR',
    stage deal_stage NOT NULL DEFAULT 'prospecting',
    expected_close_date DATE,
    actual_close_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ
);

CREATE INDEX idx_deals_org ON deals (organization_id);
CREATE INDEX idx_deals_customer ON deals (customer_id);
CREATE INDEX idx_deals_assigned_to ON deals (assigned_to);
CREATE INDEX idx_deals_stage ON deals (stage);
```

**Notes:**
- `amount` is `NUMERIC(12,2)` — **never** `FLOAT`/`REAL` for money; floats introduce rounding errors unacceptable for currency
- `currency` stored separately, even if only one currency is supported today — cheap to add now, painful to retrofit later
- `expected_close_date`/`actual_close_date` are `DATE`, not `TIMESTAMPTZ` — a close date is a calendar day, not a specific moment
- `customer_id` uses `CASCADE` (unlike `leads.id → customers`, which uses `RESTRICT`) — if a customer is deleted, their deals reasonably go with them

---

### 12. `activities`
**Purpose:** Immutable log of interactions — calls, emails, meetings. Must attach to **exactly one** of lead / customer / deal.

```sql
CREATE TYPE activity_type AS ENUM ('call', 'email', 'meeting', 'note_logged', 'status_change');

CREATE TABLE activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    lead_id UUID REFERENCES leads(id) ON DELETE CASCADE,
    customer_id UUID REFERENCES customers(id) ON DELETE CASCADE,
    deal_id UUID REFERENCES deals(id) ON DELETE CASCADE,
    performed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    type activity_type NOT NULL,
    description TEXT NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CHECK (
        (lead_id IS NOT NULL)::int +
        (customer_id IS NOT NULL)::int +
        (deal_id IS NOT NULL)::int = 1
    )
);

CREATE INDEX idx_activities_org ON activities (organization_id);
CREATE INDEX idx_activities_lead ON activities (lead_id);
CREATE INDEX idx_activities_customer ON activities (customer_id);
CREATE INDEX idx_activities_deal ON activities (deal_id);
CREATE INDEX idx_activities_performed_by ON activities (performed_by);
```

**Notes:**
- **Design pattern: strict multi-parent linking.** Three nullable FK columns + a `CHECK` constraint requiring exactly one to be filled — chosen over a loose polymorphic (`related_to_type` + `related_to_id`) design to keep real, DB-enforced foreign key integrity
- No `updated_at`/`deleted_at` — this is a permanent history log, not editable content
- `occurred_at` vs `created_at` can differ — someone may log an event after it actually happened

---

### 13. `notes`
**Purpose:** Editable, user-authored text attached to a lead, customer, or deal. Same linking pattern as `activities`, but mutable content.

```sql
CREATE TABLE notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    lead_id UUID REFERENCES leads(id) ON DELETE CASCADE,
    customer_id UUID REFERENCES customers(id) ON DELETE CASCADE,
    deal_id UUID REFERENCES deals(id) ON DELETE CASCADE,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ,

    CHECK (
        (lead_id IS NOT NULL)::int +
        (customer_id IS NOT NULL)::int +
        (deal_id IS NOT NULL)::int = 1
    )
);

CREATE INDEX idx_notes_org ON notes (organization_id);
CREATE INDEX idx_notes_lead ON notes (lead_id);
CREATE INDEX idx_notes_customer ON notes (customer_id);
CREATE INDEX idx_notes_deal ON notes (deal_id);
```

**Notes:**
- Kept separate from `activities` on purpose — notes need `updated_at`/`deleted_at` (editable, deletable), activities don't (permanent log). Mixing the two would force compromises on one or the other.
- Same `CHECK` constraint pattern as `activities` — exactly one parent required

---

### 14. `tasks`
**Purpose:** To-dos / follow-ups. Unlike `activities`/`notes`, tasks **can be standalone** — not every task needs to relate to a specific lead/customer/deal.

```sql
CREATE TYPE task_status AS ENUM ('pending', 'in_progress', 'completed', 'cancelled');
CREATE TYPE task_priority AS ENUM ('low', 'medium', 'high');

CREATE TABLE tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    lead_id UUID REFERENCES leads(id) ON DELETE CASCADE,
    customer_id UUID REFERENCES customers(id) ON DELETE CASCADE,
    deal_id UUID REFERENCES deals(id) ON DELETE CASCADE,
    assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    status task_status NOT NULL DEFAULT 'pending',
    priority task_priority NOT NULL DEFAULT 'medium',
    due_date TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ,

    CHECK (
        (lead_id IS NOT NULL)::int +
        (customer_id IS NOT NULL)::int +
        (deal_id IS NOT NULL)::int <= 1
    )
);

CREATE INDEX idx_tasks_org ON tasks (organization_id);
CREATE INDEX idx_tasks_assigned_to ON tasks (assigned_to);
CREATE INDEX idx_tasks_status ON tasks (status);
CREATE INDEX idx_tasks_due_date ON tasks (due_date);
```

**Notes:**
- `CHECK` uses `<= 1`, not `= 1` — the one deliberate difference from `activities`/`notes`: zero links (standalone task) is allowed, but two links at once is not
- `assigned_to` (who should do it) vs `created_by` (who made the task) — two distinct people
- **`completed_at` and `status = 'completed'` must always be updated together** in application code — a `CHECK` constraint can't easily enforce two columns changing in sync
- `due_date` is `TIMESTAMPTZ`, not `DATE` — unlike a deal's close date, a task deadline often has a specific time

---

## PART 3 — System

### 15. `audit_logs`
**Purpose:** Write-once security/system log — tracks sensitive actions (deletes, permission changes, role edits) across the whole app. Different from `activities`, which logs CRM business events specifically.

```sql
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
    performed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID,
    old_values JSONB,
    new_values JSONB,
    ip_address INET,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_logs_org ON audit_logs (organization_id);
CREATE INDEX idx_audit_logs_performed_by ON audit_logs (performed_by);
CREATE INDEX idx_audit_logs_entity ON audit_logs (entity_type, entity_id);
CREATE INDEX idx_audit_logs_created_at ON audit_logs (created_at);
```

**Notes — this table intentionally breaks several conventions used elsewhere, on purpose:**
- `organization_id` uses `SET NULL`, **not** `CASCADE` — an audit trail should survive even after the org it's about is deleted
- `entity_id` has **no foreign key** — it can point to a row in any table in the system (deal, role, user, etc.); forcing real FKs for every possible entity type would require dozens of nullable columns. Acceptable tradeoff since this is a write-once, rarely-joined log table, unlike `activities`.
- `action`/`entity_type` are plain text, not ENUMs — this list grows constantly as features are added, and a typo here doesn't threaten security the way a bad `permissions.key` would
- **No `updated_at`, no `deleted_at`** — audit logs must never be editable, even by admins, or they stop being trustworthy. In a real production system, the app's DB user would ideally be restricted to `INSERT`-only on this table.

---

## Recurring Design Patterns Used Throughout

| Pattern | Where used | Why |
|---|---|---|
| `ON DELETE CASCADE` | Most parent→child FKs | Child data has no meaning without the parent |
| `ON DELETE RESTRICT` | `roles → organization_members`, `leads → customers` | Prevents accidentally destroying access or losing conversion history |
| `ON DELETE SET NULL` | `users → assigned_to/performed_by/created_by`, `organization_id` in `audit_logs`/`refresh_tokens` | Preserves the record even if the referenced person/org is gone |
| ENUM types | `status`/`stage`/`priority`/`role` fields | Fixed value sets validated at the database level |
| `NOT NULL DEFAULT <value>` vs nullable | Careful distinction throughout | Never combine `NOT NULL` with a default on a column meant to represent "absence of something" (e.g. `deleted_at`) |
| Multi-parent CHECK constraint | `activities`, `notes` (`= 1`), `tasks` (`<= 1`) | Real FK integrity for "attaches to one of several types," instead of a loose polymorphic pattern |
| App-layer transactions over DB triggers | Default role seeding, lead→customer conversion | Keeps business logic visible/testable in code rather than hidden in the database |
| Snapshotting | `customers` duplicating `leads` contact fields | Converted record must evolve independently from its origin record |

---

## Still To Do (post-schema)

- Write actual `CREATE TABLE` migrations in order (respecting FK dependencies)
- Seed `permissions` table with the real list of app actions
- Seed default roles + role_permissions per org on signup
- Build repository → service → controller layers per table
- Decide JWT payload shape (active org, user id, permissions snapshot vs. per-request lookup)