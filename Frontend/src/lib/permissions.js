export const PERMISSIONS = {
  PROFILE_MANAGE: 'profile:manage',
  BOOKING_CREATE: 'booking:create',
  BOOKING_READ_OWN: 'booking:read:own',
  BOOKING_CANCEL_OWN: 'booking:cancel:own',
  BOOKING_REVIEW_OWN: 'booking:review:own',
  NOTIFICATION_OWN: 'notification:own',
  PROVIDER_DASHBOARD: 'provider:dashboard',
  PROVIDER_JOBS: 'provider:jobs',
  PROVIDER_SLOTS: 'provider:slots',
  PROVIDER_DOCUMENTS: 'provider:documents',
  ADMIN_USERS_MANAGE: 'admin:users:manage',
  ADMIN_PROVIDERS_MANAGE: 'admin:providers:manage',
  ADMIN_BOOKINGS_MANAGE: 'admin:bookings:manage',
  ADMIN_REVIEWS_MANAGE: 'admin:reviews:manage',
  ADMIN_DOCUMENTS_MANAGE: 'admin:documents:manage',
  ADMIN_CATALOG_MANAGE: 'admin:catalog:manage',
  ADMIN_STATS_READ: 'admin:stats:read',
  ADMIN_EXPORTS_READ: 'admin:exports:read',
  ADMIN_AUDIT_READ: 'admin:audit:read'
};

export const ROLE_PERMISSIONS = {
  CUSTOMER: [
    PERMISSIONS.PROFILE_MANAGE,
    PERMISSIONS.BOOKING_CREATE,
    PERMISSIONS.BOOKING_READ_OWN,
    PERMISSIONS.BOOKING_CANCEL_OWN,
    PERMISSIONS.BOOKING_REVIEW_OWN,
    PERMISSIONS.NOTIFICATION_OWN
  ],
  PROVIDER: [
    PERMISSIONS.PROFILE_MANAGE,
    PERMISSIONS.NOTIFICATION_OWN,
    PERMISSIONS.PROVIDER_DASHBOARD,
    PERMISSIONS.PROVIDER_JOBS,
    PERMISSIONS.PROVIDER_SLOTS,
    PERMISSIONS.PROVIDER_DOCUMENTS
  ],
  ADMIN: Object.values(PERMISSIONS)
};

// UI-only helper. The backend is the source of truth for every permission check.
export function can(user, permission) {
  if (!user) return false;
  return (ROLE_PERMISSIONS[user.role] || []).includes(permission);
}

export function homePathForRole(role) {
  if (role === 'ADMIN') return '/admin';
  if (role === 'PROVIDER') return '/technician';
  return '/';
}
