import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  APPROVAL_STATUS,
  BOOKING_STATUS,
  BOOKING_TRANSITIONS,
  CITIES,
  DOCUMENT_STATUS,
  DOCUMENT_TYPES,
  PAYMENT_METHODS,
  PERMISSIONS,
  PROVIDER_ALLOWED_TRANSITIONS,
  ROLE_PERMISSIONS,
  ROLES,
  USER_STATUS
} from '../../src/config/constants.js';

describe('RBAC constants', () => {
  const allPermissions = Object.values(PERMISSIONS);

  it('defines a complete role matrix for every role', () => {
    assert.deepEqual(ROLES, ['CUSTOMER', 'PROVIDER', 'ADMIN']);
    for (const role of ROLES) {
      assert.ok(Array.isArray(ROLE_PERMISSIONS[role]), `${role} should have permissions`);
      assert.ok(ROLE_PERMISSIONS[role].length > 0);
    }
  });

  it('only references defined permissions', () => {
    for (const role of ROLES) {
      for (const permission of ROLE_PERMISSIONS[role]) {
        assert.ok(allPermissions.includes(permission), `${permission} is not defined`);
      }
    }
  });

  it('keeps admin permissions exclusive to admins', () => {
    const adminPermissions = allPermissions.filter((p) => p.startsWith('admin:'));
    for (const permission of adminPermissions) {
      assert.ok(ROLE_PERMISSIONS.ADMIN.includes(permission));
      assert.ok(!ROLE_PERMISSIONS.CUSTOMER.includes(permission));
      assert.ok(!ROLE_PERMISSIONS.PROVIDER.includes(permission));
    }
  });

  it('does not grant customer or provider permissions across roles', () => {
    assert.ok(!ROLE_PERMISSIONS.PROVIDER.includes(PERMISSIONS.BOOKING_CREATE));
    assert.ok(!ROLE_PERMISSIONS.PROVIDER.includes(PERMISSIONS.BOOKING_CANCEL_OWN));
    assert.ok(!ROLE_PERMISSIONS.CUSTOMER.includes(PERMISSIONS.PROVIDER_DASHBOARD));
    assert.ok(!ROLE_PERMISSIONS.CUSTOMER.includes(PERMISSIONS.PROVIDER_DOCUMENTS));
    assert.ok(ROLE_PERMISSIONS.ADMIN.length === allPermissions.length);
  });
});

describe('domain constants', () => {
  it('supports only cash payments', () => {
    assert.deepEqual(PAYMENT_METHODS, ['CASH']);
  });

  it('defines supported cities and document types', () => {
    assert.deepEqual(CITIES, ['Kathmandu', 'Lalitpur', 'Bhaktapur', 'Pokhara']);
    assert.deepEqual(DOCUMENT_TYPES, ['CITIZENSHIP', 'CTEVT_LICENSE', 'OTHER']);
  });

  it('keeps booking transitions consistent', () => {
    for (const status of Object.values(BOOKING_STATUS)) {
      assert.ok(Array.isArray(BOOKING_TRANSITIONS[status]));
      assert.ok(Array.isArray(PROVIDER_ALLOWED_TRANSITIONS[status]));
    }
    assert.deepEqual(BOOKING_TRANSITIONS.COMPLETED, []);
    assert.deepEqual(BOOKING_TRANSITIONS.CANCELLED, []);
    assert.deepEqual(PROVIDER_ALLOWED_TRANSITIONS.IN_PROGRESS, ['COMPLETED']);
  });

  it('defines approval, document and user status enums', () => {
    assert.deepEqual(Object.values(APPROVAL_STATUS), ['PENDING', 'APPROVED', 'REJECTED']);
    assert.deepEqual(Object.values(DOCUMENT_STATUS), ['PENDING', 'VERIFIED', 'REJECTED']);
    assert.ok(USER_STATUS.ACTIVE && USER_STATUS.BLOCKED && USER_STATUS.PENDING_VERIFICATION);
  });
});
