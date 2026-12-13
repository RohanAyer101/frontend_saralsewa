import { describe, expect, it } from 'vitest';
import { PERMISSIONS, ROLE_PERMISSIONS, can, homePathForRole } from '../../src/lib/permissions.js';

describe('permissions (UI helper)', () => {
  it('denies everything for an anonymous user', () => {
    expect(can(null, PERMISSIONS.BOOKING_CREATE)).toBe(false);
    expect(can(undefined, PERMISSIONS.PROFILE_MANAGE)).toBe(false);
  });

  it('allows customers to create and manage their own bookings only', () => {
    const customer = { role: 'CUSTOMER' };
    expect(can(customer, PERMISSIONS.BOOKING_CREATE)).toBe(true);
    expect(can(customer, PERMISSIONS.BOOKING_READ_OWN)).toBe(true);
    expect(can(customer, PERMISSIONS.BOOKING_CANCEL_OWN)).toBe(true);
    expect(can(customer, PERMISSIONS.BOOKING_REVIEW_OWN)).toBe(true);
    expect(can(customer, PERMISSIONS.ADMIN_STATS_READ)).toBe(false);
    expect(can(customer, PERMISSIONS.PROVIDER_DASHBOARD)).toBe(false);
  });

  it('allows providers to access provider tooling but not customer or admin permissions', () => {
    const provider = { role: 'PROVIDER' };
    expect(can(provider, PERMISSIONS.PROVIDER_DASHBOARD)).toBe(true);
    expect(can(provider, PERMISSIONS.PROVIDER_JOBS)).toBe(true);
    expect(can(provider, PERMISSIONS.PROVIDER_SLOTS)).toBe(true);
    expect(can(provider, PERMISSIONS.PROVIDER_DOCUMENTS)).toBe(true);
    expect(can(provider, PERMISSIONS.BOOKING_CREATE)).toBe(false);
    expect(can(provider, PERMISSIONS.ADMIN_USERS_MANAGE)).toBe(false);
  });

  it('grants administrators every defined permission', () => {
    const admin = { role: 'ADMIN' };
    for (const permission of Object.values(PERMISSIONS)) {
      expect(can(admin, permission)).toBe(true);
    }
    expect(ROLE_PERMISSIONS.ADMIN).toHaveLength(Object.values(PERMISSIONS).length);
  });

  it('does not grant unknown permissions to unknown roles', () => {
    expect(can({ role: 'GUEST' }, PERMISSIONS.PROFILE_MANAGE)).toBe(false);
    expect(can({ role: 'ADMIN' }, 'not:a:permission')).toBe(false);
  });

  it('maps each role to its portal home path', () => {
    expect(homePathForRole('ADMIN')).toBe('/admin');
    expect(homePathForRole('PROVIDER')).toBe('/technician');
    expect(homePathForRole('CUSTOMER')).toBe('/');
    expect(homePathForRole(undefined)).toBe('/');
  });
});
