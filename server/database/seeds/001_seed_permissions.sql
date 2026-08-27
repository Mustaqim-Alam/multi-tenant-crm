-- Seed 001: permissions
-- All 32 permission keys this app will ever check against.
-- Uses ON CONFLICT DO NOTHING — safe to re-run at any time without errors.
--
-- Naming convention: module.action  (always lowercase, dot separator)
-- The 'key' column matches exactly what is checked in authorize() middleware.

-- ─────────────────────────────────────────────
-- organizations
-- ─────────────────────────────────────────────
INSERT INTO permissions (key, module, description) VALUES
    ('organizations.read',   'organizations', 'View organization details'),
    ('organizations.update', 'organizations', 'Edit organization name, slug, email'),
    ('organizations.delete', 'organizations', 'Soft-delete the organization (Owner only)')
ON CONFLICT (key) DO NOTHING;

-- ─────────────────────────────────────────────
-- members (organization_members)
-- ─────────────────────────────────────────────
INSERT INTO permissions (key, module, description) VALUES
    ('members.invite',      'members', 'Send an invitation to a new member'),
    ('members.remove',      'members', 'Remove an existing member from the org'),
    ('members.update_role', 'members', 'Change the role assigned to a member')
ON CONFLICT (key) DO NOTHING;

-- ─────────────────────────────────────────────
-- roles
-- ─────────────────────────────────────────────
INSERT INTO permissions (key, module, description) VALUES
    ('roles.create', 'roles', 'Create a new custom role in this org'),
    ('roles.read',   'roles', 'List and view roles'),
    ('roles.update', 'roles', 'Edit role name, description, or permissions'),
    ('roles.delete', 'roles', 'Delete a non-system role (members must be reassigned first)')
ON CONFLICT (key) DO NOTHING;

-- ─────────────────────────────────────────────
-- leads
-- ─────────────────────────────────────────────
INSERT INTO permissions (key, module, description) VALUES
    ('leads.create',  'leads', 'Create a new lead'),
    ('leads.read',    'leads', 'View leads list and lead details'),
    ('leads.update',  'leads', 'Edit lead fields'),
    ('leads.delete',  'leads', 'Soft-delete a lead'),
    ('leads.assign',  'leads', 'Assign or reassign a lead to a team member'),
    ('leads.convert', 'leads', 'Convert a lead to a customer')
ON CONFLICT (key) DO NOTHING;

-- ─────────────────────────────────────────────
-- customers
-- ─────────────────────────────────────────────
INSERT INTO permissions (key, module, description) VALUES
    ('customers.create', 'customers', 'Create a customer directly (admin override — normally via lead conversion)'),
    ('customers.read',   'customers', 'View customers list and customer details'),
    ('customers.update', 'customers', 'Edit customer fields'),
    ('customers.delete', 'customers', 'Soft-delete a customer'),
    ('customers.assign', 'customers', 'Assign or reassign a customer to a team member')
ON CONFLICT (key) DO NOTHING;

-- ─────────────────────────────────────────────
-- deals
-- ─────────────────────────────────────────────
INSERT INTO permissions (key, module, description) VALUES
    ('deals.create', 'deals', 'Create a new deal for a customer'),
    ('deals.read',   'deals', 'View deals list and deal details'),
    ('deals.update', 'deals', 'Edit deal fields, change stage'),
    ('deals.delete', 'deals', 'Soft-delete a deal'),
    ('deals.assign', 'deals', 'Assign or reassign a deal to a team member')
ON CONFLICT (key) DO NOTHING;

-- ─────────────────────────────────────────────
-- activities
-- ─────────────────────────────────────────────
INSERT INTO permissions (key, module, description) VALUES
    ('activities.create', 'activities', 'Log a new activity (call, email, meeting, etc.)'),
    ('activities.read',   'activities', 'View activity history for a lead/customer/deal')
ON CONFLICT (key) DO NOTHING;

-- ─────────────────────────────────────────────
-- notes
-- ─────────────────────────────────────────────
INSERT INTO permissions (key, module, description) VALUES
    ('notes.create', 'notes', 'Add a note to a lead, customer, or deal'),
    ('notes.read',   'notes', 'View notes'),
    ('notes.update', 'notes', 'Edit own notes'),
    ('notes.delete', 'notes', 'Delete notes')
ON CONFLICT (key) DO NOTHING;

-- ─────────────────────────────────────────────
-- tasks
-- ─────────────────────────────────────────────
INSERT INTO permissions (key, module, description) VALUES
    ('tasks.create', 'tasks', 'Create a new task'),
    ('tasks.read',   'tasks', 'View tasks'),
    ('tasks.update', 'tasks', 'Edit task details, mark as complete'),
    ('tasks.delete', 'tasks', 'Delete a task'),
    ('tasks.assign', 'tasks', 'Assign a task to another team member')
ON CONFLICT (key) DO NOTHING;

-- ─────────────────────────────────────────────
-- audit_logs
-- ─────────────────────────────────────────────
INSERT INTO permissions (key, module, description) VALUES
    ('audit_logs.read', 'audit_logs', 'View the security audit log (Owner/Admin only)')
ON CONFLICT (key) DO NOTHING;
