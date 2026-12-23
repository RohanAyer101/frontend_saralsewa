import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculatePricing } from '../../src/modules/bookings/pricing.js';
import { env } from '../../src/config/env.js';

describe('booking pricing (server-side)', () => {
  it('adds the standard visit fee to the service base price', () => {
    const pricing = calculatePricing({ basePrice: 500 });
    assert.deepEqual(pricing, {
      basePrice: 500,
      visitFee: env.VISIT_FEE,
      emergencyFee: 0,
      totalPrice: 500 + env.VISIT_FEE
    });
  });

  it('adds the emergency fee only for emergency bookings', () => {
    const pricing = calculatePricing({ basePrice: 1200 }, { isEmergency: true });
    assert.equal(pricing.emergencyFee, env.EMERGENCY_FEE);
    assert.equal(pricing.totalPrice, 1200 + env.VISIT_FEE + env.EMERGENCY_FEE);
  });

  it('uses the documented NPR fee defaults', () => {
    assert.equal(env.VISIT_FEE, 150);
    assert.equal(env.EMERGENCY_FEE, 100);
    assert.equal(calculatePricing({ basePrice: 1500 }).totalPrice, 1650);
    assert.equal(calculatePricing({ basePrice: 1500 }, { isEmergency: true }).totalPrice, 1750);
  });

  it('supports a zero base price without losing fees', () => {
    const pricing = calculatePricing({ basePrice: 0 }, { isEmergency: false });
    assert.equal(pricing.totalPrice, env.VISIT_FEE);
  });
});
