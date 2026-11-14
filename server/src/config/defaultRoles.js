/**
 * Roles created automatically for every new organization.
 * All three are marked is_system = true (cannot be deleted by the org).
 *
 * The permission keys below MUST match the `key` values you seed into the
 * global `permissions` table. If a key here does not exist there, that
 * permission is silently skipped (the SQL just matches fewer rows).
 */
const DEFAULT_ROLES = {
  owner: {
    name: 'Owner',
    description: 'Full access. Given to the person who creates the organization.',
    // Owner gets EVERY permission in the permissions table
  },
  admin: {
    name: 'Admin',
    description: 'Manages the team and CRM data. Cannot delete the organization.',
    // Admin gets everything EXCEPT deleting the organization
    excludedPermissions: ['organizations.delete'],
  },
  member: {
    name: 'Member',
    description: 'Day-to-day CRM work: leads, customers, deals, activities, notes, tasks.',
    permissions: [
      'leads.read', 'leads.create', 'leads.update',
      'customers.read',
      'deals.read', 'deals.create', 'deals.update',
      'activities.read', 'activities.create',
      'notes.read', 'notes.create', 'notes.update',
      'tasks.read', 'tasks.create', 'tasks.update',
    ],
  },
};

module.exports = { DEFAULT_ROLES };