import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { allowedProviderNextStatuses, canTransition } from '../../src/modules/bookings/booking-state-machine.js';

describe('booking state machine', () => {
  it('lets providers advance jobs one step at a time', () => {
    assert.equal(canTransition('CONFIRMED', 'ON_THE_WAY', 'PROVIDER'), true);
    assert.equal(canTransition('ON_THE_WAY', 'IN_PROGRESS', 'PROVIDER'), true);
    assert.equal(canTransition('IN_PROGRESS', 'COMPLETED', 'PROVIDER'), true);
  });

  it('prevents providers from skipping steps or cancelling', () => {
    assert.equal(canTransition('CONFIRMED', 'COMPLETED', 'PROVIDER'), false);
    assert.equal(canTransition('CONFIRMED', 'IN_PROGRESS', 'PROVIDER'), false);
    assert.equal(canTransition('ON_THE_WAY', 'COMPLETED', 'PROVIDER'), false);
    assert.equal(canTransition('CONFIRMED', 'CANCELLED', 'PROVIDER'), false);
  });

  it('prevents any transition out of terminal states', () => {
    for (const terminal of ['COMPLETED', 'CANCELLED']) {
      for (const next of ['CONFIRMED', 'ON_THE_WAY', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']) {
        assert.equal(canTransition(terminal, next, 'PROVIDER'), false);
        assert.equal(canTransition(terminal, next, 'ADMIN'), false);
        assert.equal(canTransition(terminal, next, 'CUSTOMER'), false);
      }
    }
  });

  it('lets customers cancel only while a booking is still confirmed', () => {
    assert.equal(canTransition('CONFIRMED', 'CANCELLED', 'CUSTOMER'), true);
    assert.equal(canTransition('ON_THE_WAY', 'CANCELLED', 'CUSTOMER'), false);
    assert.equal(canTransition('IN_PROGRESS', 'CANCELLED', 'CUSTOMER'), false);
    assert.equal(canTransition('CONFIRMED', 'ON_THE_WAY', 'CUSTOMER'), false);
  });

  it('lets admins cancel any active booking and complete in-progress work', () => {
    assert.equal(canTransition('CONFIRMED', 'CANCELLED', 'ADMIN'), true);
    assert.equal(canTransition('ON_THE_WAY', 'CANCELLED', 'ADMIN'), true);
    assert.equal(canTransition('IN_PROGRESS', 'CANCELLED', 'ADMIN'), true);
    assert.equal(canTransition('CONFIRMED', 'ON_THE_WAY', 'ADMIN'), true);
    assert.equal(canTransition('ON_THE_WAY', 'IN_PROGRESS', 'ADMIN'), true);
    assert.equal(canTransition('IN_PROGRESS', 'COMPLETED', 'ADMIN'), true);
  });

  it('rejects unknown actors and unknown statuses', () => {
    assert.equal(canTransition('CONFIRMED', 'ON_THE_WAY', 'UNKNOWN'), false);
    assert.equal(canTransition('UNKNOWN', 'ON_THE_WAY', 'PROVIDER'), false);
    assert.equal(canTransition('CONFIRMED', 'UNKNOWN', 'ADMIN'), false);
  });

  it('exposes the allowed next statuses for providers', () => {
    assert.deepEqual(allowedProviderNextStatuses('CONFIRMED'), ['ON_THE_WAY']);
    assert.deepEqual(allowedProviderNextStatuses('ON_THE_WAY'), ['IN_PROGRESS']);
    assert.deepEqual(allowedProviderNextStatuses('IN_PROGRESS'), ['COMPLETED']);
    assert.deepEqual(allowedProviderNextStatuses('COMPLETED'), []);
    assert.deepEqual(allowedProviderNextStatuses('CANCELLED'), []);
    assert.deepEqual(allowedProviderNextStatuses('NOPE'), []);
  });
});
