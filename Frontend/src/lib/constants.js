export const CITIES = ['Kathmandu', 'Lalitpur', 'Bhaktapur', 'Pokhara'];

// Mirrors server pricing constants for the live estimate. The server recalculates and fixes the price on booking.
export const VISIT_FEE = 150;
export const EMERGENCY_FEE = 100;

export const BOOKING_STATUS = {
  CONFIRMED: { label: 'Confirmed', badge: 'badge-info', step: 2 },
  ON_THE_WAY: { label: 'Technician On The Way', badge: 'badge-warning', step: 3 },
  IN_PROGRESS: { label: 'Work In Progress', badge: 'badge-warning', step: 3 },
  COMPLETED: { label: 'Completed', badge: 'badge-success', step: 4 },
  CANCELLED: { label: 'Cancelled', badge: 'badge-danger', step: 0 }
};

export const DOCUMENT_TYPES = [
  { value: 'CTEVT_LICENSE', label: 'CTEVT License / Certificate' },
  { value: 'CITIZENSHIP', label: 'Citizenship Certificate' },
  { value: 'OTHER', label: 'Other Supporting Document' }
];

export const DOCUMENT_TYPE_LABELS = {
  CTEVT_LICENSE: 'CTEVT License',
  CITIZENSHIP: 'Citizenship',
  OTHER: 'Other Document'
};

export const DOCUMENT_STATUS = {
  PENDING: { label: 'Pending Review', badge: 'badge-warning' },
  VERIFIED: { label: 'Verified', badge: 'badge-success' },
  REJECTED: { label: 'Rejected', badge: 'badge-danger' }
};

export const APPROVAL_STATUS = {
  PENDING: { label: 'Pending Approval', badge: 'badge-warning' },
  APPROVED: { label: 'Approved', badge: 'badge-success' },
  REJECTED: { label: 'Rejected', badge: 'badge-danger' }
};

export const USER_STATUS = {
  ACTIVE: { label: 'Active', badge: 'badge-success' },
  PENDING_VERIFICATION: { label: 'Pending Verification', badge: 'badge-warning' },
  BLOCKED: { label: 'Blocked', badge: 'badge-danger' },
  DEACTIVATED: { label: 'Deactivated', badge: 'badge-danger' }
};

export const ROLE_LABELS = {
  CUSTOMER: 'Customer Account',
  PROVIDER: 'CTEVT Technician',
  ADMIN: 'Platform Administrator'
};

export const PAYMENT_METHOD_LABELS = {
  CASH: 'Cash on Service'
};

export const PAYMENT_STATUS_LABELS = {
  PENDING: 'Pay after service',
  COLLECTED: 'Collected in cash'
};
