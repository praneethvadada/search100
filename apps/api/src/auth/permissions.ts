/** Every permission the admin panel checks. Roles are groups of these. */
export const PERMISSIONS = {
  'institutions.read': 'View listings',
  'institutions.create': 'Create listings',
  'institutions.update': 'Edit listings',
  'institutions.publish': 'Publish and unpublish listings',
  'institutions.verify': 'Mark listings as verified',
  'taxonomy.manage': 'Manage locations, categories, boards and courses',
  'claims.review': 'Review ownership claims',
  'seo.manage': 'Manage SEO overrides and redirects',
  'media.manage': 'Upload and remove photos and videos',
  'users.manage': 'Manage staff accounts and roles',
  'audit.read': 'View the audit log',
} as const;

export type PermissionKey = keyof typeof PERMISSIONS;

/** A super admin's token carries "*" instead of a list. */
export const ALL_PERMISSIONS = '*';

export const ROLES: Record<string, { name: string; description: string; permissions: PermissionKey[] | '*' }> = {
  super_admin: { name: 'Super admin', description: 'Full access', permissions: '*' },
  editor: {
    name: 'Editor',
    description: 'Adds, edits and publishes listings',
    permissions: ['institutions.read', 'institutions.create', 'institutions.update', 'institutions.publish', 'media.manage'],
  },
  verifier: {
    name: 'Verifier',
    description: 'Checks listings and ownership claims',
    permissions: ['institutions.read', 'institutions.verify', 'claims.review'],
  },
  seo_manager: {
    name: 'SEO manager',
    description: 'Manages titles, descriptions and redirects',
    permissions: ['institutions.read', 'seo.manage'],
  },
  viewer: {
    name: 'Viewer',
    description: 'Read-only access',
    permissions: ['institutions.read', 'audit.read'],
  },
};
