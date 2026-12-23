import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { removeTestArtifacts, resetAndSeedDatabase } from '../helpers/testEnv.js';
import { addDaysToDateString, kathmanduNow } from '../../src/utils/dates.js';

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);

let app;
let prisma;
let mailOutbox;

const state = {};
const today = kathmanduNow().date;
const tomorrow = addDaysToDateString(today, 1);
const dayAfter = addDaysToDateString(today, 2);

const auth = (token) => ({ Authorization: `Bearer ${token}` });

function getCookie(res) {
  const cookies = res.headers['set-cookie'] || [];
  const raw = cookies.find((cookie) => cookie.startsWith('saral_refresh='));
  return raw ? raw.split(';')[0] : null;
}

function latestOtp(email) {
  for (let i = mailOutbox.length - 1; i >= 0; i -= 1) {
    const mail = mailOutbox[i];
    if (mail.to === email) {
      const match = mail.text.match(/\b(\d{6})\b/);
      if (match) return match[1];
    }
  }
  throw new Error(`No OTP email found for ${email}`);
}

async function login(email, password) {
  const loginRes = await request(app).post('/api/v1/auth/login').send({ email, password });
  assert.equal(loginRes.status, 200, `login failed for ${email}: ${JSON.stringify(loginRes.body)}`);
  const code = latestOtp(email);
  const verifyRes = await request(app).post('/api/v1/auth/verify-otp').send({ email, purpose: 'LOGIN', code });
  assert.equal(verifyRes.status, 200, `verify failed for ${email}: ${JSON.stringify(verifyRes.body)}`);
  return {
    accessToken: verifyRes.body.data.accessToken,
    user: verifyRes.body.data.user,
    cookie: getCookie(verifyRes),
    loginRes,
    verifyRes
  };
}

async function publicCatalog() {
  const [categoriesRes, servicesRes, providersRes] = await Promise.all([
    request(app).get('/api/v1/categories'),
    request(app).get('/api/v1/services'),
    request(app).get('/api/v1/providers')
  ]);
  assert.equal(categoriesRes.status, 200);
  assert.equal(servicesRes.status, 200);
  assert.equal(providersRes.status, 200);
  const categories = categoriesRes.body.data.categories;
  const services = servicesRes.body.data.services;
  const providers = providersRes.body.data.providers;
  return {
    categories,
    services,
    providers,
    categoryByCode: Object.fromEntries(categories.map((c) => [c.code, c])),
    serviceByCode: Object.fromEntries(services.map((s) => [s.code, s])),
    providerByEmail: Object.fromEntries(providers.map((p) => [p.email, p]))
  };
}

before(async () => {
  resetAndSeedDatabase();
  const appModule = await import('../../src/app.js');
  app = appModule.default;
  const mailerModule = await import('../../src/infra/mailer.js');
  mailOutbox = mailerModule.mailOutbox;
  const prismaModule = await import('../../src/config/prisma.js');
  prisma = prismaModule.default;

  state.admin = await login('admin@saralsewa.np', 'Admin@12345');
  state.customer = await login('aarav@example.com', 'Customer@12345');
  state.ram = await login('ram@example.com', 'Provider@12345');
  state.sita = await login('sita@example.com', 'Provider@12345');
  state.nabin = await login('nabin@example.com', 'Provider@12345');

  const catalog = await publicCatalog();
  state.catalog = catalog;
  state.ramProvider = catalog.providerByEmail['ram@example.com'];
  state.sitaProvider = catalog.providerByEmail['sita@example.com'];
  state.gitaProvider = catalog.providerByEmail['gita@example.com'];
});

after(async () => {
  if (prisma) await prisma.$disconnect();
  removeTestArtifacts();
});

describe('Health and public catalog', () => {
  it('reports API and database health', async () => {
    const res = await request(app).get('/api/v1/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.database, 'ok');
  });

  it('serves seeded categories, services and approved providers', () => {
    assert.equal(state.catalog.categories.length, 4);
    assert.equal(state.catalog.services.length, 9);
    assert.equal(state.catalog.providers.length, 4);
    assert.ok(state.catalog.providers.every((p) => p.approvalStatus === 'APPROVED'));
    assert.ok(!state.catalog.providers.some((p) => p.email === 'nabin@example.com'));
    for (const provider of state.catalog.providers) {
      assert.equal(provider.passwordHash, undefined);
      assert.ok(Array.isArray(provider.reviews));
    }
  });

  it('filters providers by category and city', async () => {
    const electrical = state.catalog.categoryByCode.ELECTRICAL;
    const res = await request(app).get('/api/v1/providers').query({ categoryId: electrical.id, city: 'Kathmandu' });
    assert.equal(res.status, 200);
    const providers = res.body.data.providers;
    assert.ok(providers.length >= 1);
    assert.ok(providers.every((p) => p.category.code === 'ELECTRICAL' && p.city === 'Kathmandu'));
  });

  it('exposes only unbooked future slots publicly', async () => {
    const res = await request(app).get(`/api/v1/providers/${state.ramProvider.id}/slots`);
    assert.equal(res.status, 200);
    const slots = res.body.data.slots;
    assert.ok(slots.length >= 1);
    assert.ok(slots.every((slot) => slot.isBooked === false && slot.date >= today));
  });
});

describe('Authentication, OTP and sessions', () => {
  it('requires password plus a real email OTP and never leaks the OTP in responses', async () => {
    const email = 'aarav@example.com';
    const loginRes = await request(app).post('/api/v1/auth/login').send({ email, password: 'Customer@12345' });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.body.data.requiresOtp, true);
    assert.equal(loginRes.body.data.purpose, 'LOGIN');
    assert.match(loginRes.body.data.maskedEmail, /\*{2,}@example\.com$/);

    const code = latestOtp(email);
    assert.match(code, /^\d{6}$/);
    assert.ok(!JSON.stringify(loginRes.body).includes(code), 'OTP must not be present in the API response');

    const wrongCode = code === '000000' ? '111111' : '000000';
    const wrongRes = await request(app).post('/api/v1/auth/verify-otp').send({ email, purpose: 'LOGIN', code: wrongCode });
    assert.equal(wrongRes.status, 400);

    const verifyRes = await request(app).post('/api/v1/auth/verify-otp').send({ email, purpose: 'LOGIN', code });
    assert.equal(verifyRes.status, 200);
    assert.ok(verifyRes.body.data.accessToken);
    assert.equal(verifyRes.body.data.user.role, 'CUSTOMER');

    const setCookie = verifyRes.headers['set-cookie'].find((c) => c.startsWith('saral_refresh='));
    assert.ok(setCookie, 'refresh cookie must be set');
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /SameSite=Lax/i);
    assert.match(setCookie, /Path=\/api\/v1\/auth/);

    // OTPs are single-use.
    const replayRes = await request(app).post('/api/v1/auth/verify-otp').send({ email, purpose: 'LOGIN', code });
    assert.equal(replayRes.status, 400);
  });

  it('rejects invalid credentials with a generic error', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ email: 'aarav@example.com', password: 'Wrong@12345' });
    assert.equal(res.status, 401);
    assert.equal(res.body.message, 'Invalid email or password');
  });

  it('protects authenticated endpoints and exposes the current user', async () => {
    const anonymous = await request(app).get('/api/v1/auth/current-user');
    assert.equal(anonymous.status, 401);

    const me = await request(app).get('/api/v1/auth/current-user').set(auth(state.customer.accessToken));
    assert.equal(me.status, 200);
    assert.equal(me.body.data.user.email, 'aarav@example.com');
    assert.equal(me.body.data.user.role, 'CUSTOMER');
    assert.equal(me.body.data.user.passwordHash, undefined);
  });

  it('rotates refresh tokens and revokes the whole session family on reuse', async () => {
    const session = await login('aarav@example.com', 'Customer@12345');
    const firstCookie = session.cookie;
    assert.ok(firstCookie);

    const rotate = await request(app).post('/api/v1/auth/refresh-token').set('Cookie', firstCookie);
    assert.equal(rotate.status, 200);
    const newAccessToken = rotate.body.data.accessToken;
    const newCookie = getCookie(rotate);
    assert.ok(newAccessToken);
    assert.ok(newCookie && newCookie !== firstCookie);

    const me = await request(app).get('/api/v1/auth/current-user').set(auth(newAccessToken));
    assert.equal(me.status, 200);

    // Reusing the old rotated cookie is treated as theft and kills the family.
    const reuse = await request(app).post('/api/v1/auth/refresh-token').set('Cookie', firstCookie);
    assert.equal(reuse.status, 401);
    const afterReuse = await request(app).post('/api/v1/auth/refresh-token').set('Cookie', newCookie);
    assert.equal(afterReuse.status, 401);
    const meAfterReuse = await request(app).get('/api/v1/auth/current-user').set(auth(newAccessToken));
    assert.equal(meAfterReuse.status, 401);

    // Reuse detection revoked every session for this account, so establish a fresh one.
    state.customer = await login('aarav@example.com', 'Customer@12345');
  });

  it('revokes the access token immediately on logout', async () => {
    const session = await login('aarav@example.com', 'Customer@12345');
    const logout = await request(app).post('/api/v1/auth/logout').set('Cookie', session.cookie);
    assert.equal(logout.status, 200);
    const me = await request(app).get('/api/v1/auth/current-user').set(auth(session.accessToken));
    assert.equal(me.status, 401);
  });

  it('returns a generic response for OTP resend to unknown emails', async () => {
    const res = await request(app).post('/api/v1/auth/resend-otp').send({ email: 'nobody@example.com', purpose: 'LOGIN' });
    assert.equal(res.status, 200);
    assert.match(res.body.message, /if the account is eligible/i);
  });
});

describe('Registration and provider onboarding', () => {
  it('registers a customer, verifies the email OTP, and blocks sign-in until verified', async () => {
    state.testCustomerEmail = 'test.customer@example.com';
    state.testCustomerPassword = 'Test@12345';

    const registerRes = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Test Customer',
      email: state.testCustomerEmail,
      password: state.testCustomerPassword,
      phone: '9811111111',
      city: 'Kathmandu',
      role: 'CUSTOMER'
    });
    assert.equal(registerRes.status, 201, JSON.stringify(registerRes.body));
    assert.equal(registerRes.body.data.requiresOtp, true);
    assert.equal(registerRes.body.data.purpose, 'REGISTER');

    const registerCode = latestOtp(state.testCustomerEmail);
    assert.ok(!JSON.stringify(registerRes.body).includes(registerCode));

    const earlyLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: state.testCustomerEmail, password: state.testCustomerPassword });
    assert.equal(earlyLogin.status, 403);
    assert.equal(earlyLogin.body.code, 'EMAIL_NOT_VERIFIED');

    const wrongOtp = await request(app).post('/api/v1/auth/verify-otp').send({
      email: state.testCustomerEmail,
      purpose: 'REGISTER',
      code: registerCode === '000000' ? '111111' : '000000'
    });
    assert.equal(wrongOtp.status, 400);

    const verifyRes = await request(app).post('/api/v1/auth/verify-otp').send({
      email: state.testCustomerEmail,
      purpose: 'REGISTER',
      code: registerCode
    });
    assert.equal(verifyRes.status, 200, JSON.stringify(verifyRes.body));
    assert.equal(verifyRes.body.data.user.role, 'CUSTOMER');
    assert.equal(verifyRes.body.data.user.emailVerified, true);
    state.testCustomer = {
      accessToken: verifyRes.body.data.accessToken,
      user: verifyRes.body.data.user,
      cookie: getCookie(verifyRes)
    };

    const duplicate = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Duplicate User',
      email: state.testCustomerEmail,
      password: 'Test@12345',
      role: 'CUSTOMER'
    });
    assert.equal(duplicate.status, 409);
  });

  it('validates provider registration and creates a pending provider profile', async () => {
    const missingCategory = await request(app).post('/api/v1/auth/register').send({
      fullName: 'New Provider',
      email: 'new.provider@example.com',
      password: 'Provider@12345',
      city: 'Kathmandu',
      role: 'PROVIDER'
    });
    assert.equal(missingCategory.status, 400);

    const registerRes = await request(app).post('/api/v1/auth/register').send({
      fullName: 'New Provider',
      email: 'new.provider@example.com',
      password: 'Provider@12345',
      phone: '9800000001',
      city: 'Kathmandu',
      role: 'PROVIDER',
      categoryId: state.catalog.categoryByCode.PLUMBING.id,
      experienceYears: 2,
      bio: 'Newly registered plumbing technician.'
    });
    assert.equal(registerRes.status, 201, JSON.stringify(registerRes.body));

    const code = latestOtp('new.provider@example.com');
    const verifyRes = await request(app)
      .post('/api/v1/auth/verify-otp')
      .send({ email: 'new.provider@example.com', purpose: 'REGISTER', code });
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.body.data.user.role, 'PROVIDER');
    assert.equal(verifyRes.body.data.user.providerProfile.approvalStatus, 'PENDING');
    state.newProvider = {
      accessToken: verifyRes.body.data.accessToken,
      user: verifyRes.body.data.user,
      cookie: getCookie(verifyRes)
    };

    const dashboard = await request(app)
      .get('/api/v1/providers/me/dashboard')
      .set(auth(state.newProvider.accessToken));
    assert.equal(dashboard.status, 200);
    assert.equal(dashboard.body.data.profile.approvalStatus, 'PENDING');

    const slotAttempt = await request(app)
      .post('/api/v1/slots')
      .set(auth(state.newProvider.accessToken))
      .send({ date: dayAfter, startTime: '08:00', endTime: '09:00' });
    assert.equal(slotAttempt.status, 403);
  });
});

describe('RBAC and ownership enforcement', () => {
  it('blocks customers and providers from admin endpoints', async () => {
    const customerAttempt = await request(app).get('/api/v1/admin/stats/summary').set(auth(state.customer.accessToken));
    assert.equal(customerAttempt.status, 403);

    const providerAttempt = await request(app).get('/api/v1/admin/users').set(auth(state.ram.accessToken));
    assert.equal(providerAttempt.status, 403);

    const anonymousAttempt = await request(app).get('/api/v1/admin/users');
    assert.equal(anonymousAttempt.status, 401);
  });

  it('blocks cross-portal access', async () => {
    const customerDashboard = await request(app)
      .get('/api/v1/providers/me/dashboard')
      .set(auth(state.customer.accessToken));
    assert.equal(customerDashboard.status, 403);

    const customerSlots = await request(app).get('/api/v1/slots/me').set(auth(state.customer.accessToken));
    assert.equal(customerSlots.status, 403);

    const providerBooking = await request(app)
      .post('/api/v1/bookings')
      .set(auth(state.ram.accessToken))
      .send({
        serviceId: state.catalog.serviceByCode['SRV-PLUMB-01'].id,
        scheduledDate: tomorrow,
        scheduledTime: '16:00',
        address: 'House 10, Baneshwor, Kathmandu',
        city: 'Kathmandu'
      });
    assert.equal(providerBooking.status, 403);

    const adminAsCustomer = await request(app).get('/api/v1/bookings').set(auth(state.admin.accessToken));
    assert.equal(adminAsCustomer.status, 200); // admins can list all bookings
  });

  it('prevents customers from reading other customers bookings', async () => {
    const customerBookings = await request(app).get('/api/v1/bookings').set(auth(state.customer.accessToken));
    assert.equal(customerBookings.status, 200);
    const booking = customerBookings.body.data.bookings[0];
    assert.ok(booking);

    const foreignRead = await request(app)
      .get(`/api/v1/bookings/${booking.id}`)
      .set(auth(state.testCustomer.accessToken));
    assert.equal(foreignRead.status, 403);

    const adminRead = await request(app).get(`/api/v1/bookings/${booking.id}`).set(auth(state.admin.accessToken));
    assert.equal(adminRead.status, 200);
  });
});

describe('Bookings lifecycle, pricing and tracking', () => {
  it('creates a booking with server-side pricing and auto-assigns a provider', async () => {
    const service = state.catalog.serviceByCode['SRV-PLUMB-01'];
    const res = await request(app)
      .post('/api/v1/bookings')
      .set(auth(state.customer.accessToken))
      .send({
        serviceId: service.id,
        scheduledDate: tomorrow,
        scheduledTime: '10:00',
        address: 'House 45, New Baneshwor, Kathmandu',
        city: 'Kathmandu',
        notes: 'Kitchen sink is leaking.',
        isEmergency: true,
        // Client-supplied pricing fields must be ignored.
        basePrice: 1,
        visitFee: 0,
        emergencyFee: 0,
        totalPrice: 1
      });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    const booking = res.body.data.booking;
    assert.match(booking.bookingCode, /^BK-[A-F0-9]{8}$/);
    assert.equal(booking.status, 'CONFIRMED');
    assert.equal(booking.paymentMethod, 'CASH');
    assert.equal(booking.paymentStatus, 'PENDING');
    assert.equal(booking.basePrice, service.basePrice);
    assert.equal(booking.visitFee, 150);
    assert.equal(booking.emergencyFee, 100);
    assert.equal(booking.totalPrice, service.basePrice + 250);
    assert.equal(booking.provider.fullName, 'Ram Shrestha');
    assert.equal(booking.statusHistory.length, 1);
    assert.equal(booking.statusHistory[0].toStatus, 'CONFIRMED');
    state.bookingB3 = booking;

    const notifications = await request(app).get('/api/v1/notifications').set(auth(state.customer.accessToken));
    assert.equal(notifications.status, 200);
    assert.ok(notifications.body.data.unreadCount >= 1);
  });

  it('rejects past schedules and mismatched provider categories', async () => {
    const past = await request(app)
      .post('/api/v1/bookings')
      .set(auth(state.customer.accessToken))
      .send({
        serviceId: state.catalog.serviceByCode['SRV-PLUMB-01'].id,
        scheduledDate: addDaysToDateString(today, -1),
        scheduledTime: '10:00',
        address: 'House 45, New Baneshwor, Kathmandu',
        city: 'Kathmandu'
      });
    assert.equal(past.status, 400);

    const mismatch = await request(app)
      .post('/api/v1/bookings')
      .set(auth(state.customer.accessToken))
      .send({
        serviceId: state.catalog.serviceByCode['SRV-ELEC-01'].id,
        providerId: state.ramProvider.id,
        scheduledDate: tomorrow,
        scheduledTime: '11:00',
        address: 'House 45, New Baneshwor, Kathmandu',
        city: 'Kathmandu'
      });
    assert.equal(mismatch.status, 400);
  });

  it('reserves and releases slots atomically with booking creation and cancellation', async () => {
    const slotRes = await request(app)
      .post('/api/v1/slots')
      .set(auth(state.ram.accessToken))
      .send({ date: dayAfter, startTime: '14:00', endTime: '16:00' });
    assert.equal(slotRes.status, 201, JSON.stringify(slotRes.body));
    const slot = slotRes.body.data.slot;

    const bookingPayload = {
      serviceId: state.catalog.serviceByCode['SRV-PLUMB-01'].id,
      providerId: state.ramProvider.id,
      slotId: slot.id,
      scheduledDate: dayAfter,
      scheduledTime: '14:00',
      address: 'House 45, New Baneshwor, Kathmandu',
      city: 'Kathmandu'
    };

    const first = await request(app).post('/api/v1/bookings').set(auth(state.customer.accessToken)).send(bookingPayload);
    assert.equal(first.status, 201, JSON.stringify(first.body));
    const bookingB1 = first.body.data.booking;
    assert.equal(bookingB1.slot.id, slot.id);

    const doubleBook = await request(app).post('/api/v1/bookings').set(auth(state.customer.accessToken)).send(bookingPayload);
    assert.equal(doubleBook.status, 409);

    const bookedSlotDelete = await request(app).delete(`/api/v1/slots/${slot.id}`).set(auth(state.ram.accessToken));
    assert.equal(bookedSlotDelete.status, 400);

    const cancel = await request(app)
      .post(`/api/v1/bookings/${bookingB1.id}/cancel`)
      .set(auth(state.customer.accessToken))
      .send({ reason: 'Rescheduling to next week' });
    assert.equal(cancel.status, 200, JSON.stringify(cancel.body));
    assert.equal(cancel.body.data.booking.status, 'CANCELLED');
    assert.equal(cancel.body.data.booking.cancellationReason, 'Rescheduling to next week');
    assert.equal(cancel.body.data.booking.slot, null);

    const publicSlots = await request(app).get(`/api/v1/providers/${state.ramProvider.id}/slots`);
    assert.ok(publicSlots.body.data.slots.some((s) => s.id === slot.id && s.isBooked === false));

    // Slot is released and can be booked again.
    const rebook = await request(app).post('/api/v1/bookings').set(auth(state.customer.accessToken)).send(bookingPayload);
    assert.equal(rebook.status, 201, JSON.stringify(rebook.body));
    state.bookingB2 = rebook.body.data.booking;
    state.bookingSlotId = slot.id;
  });

  it('enforces provider ownership and the booking state machine', async () => {
    const booking = state.bookingB2;

    const customerAttempt = await request(app)
      .patch(`/api/v1/bookings/${booking.id}/status`)
      .set(auth(state.customer.accessToken))
      .send({ status: 'ON_THE_WAY' });
    assert.equal(customerAttempt.status, 403);

    const otherProvider = await request(app)
      .patch(`/api/v1/bookings/${booking.id}/status`)
      .set(auth(state.sita.accessToken))
      .send({ status: 'ON_THE_WAY' });
    assert.equal(otherProvider.status, 403);

    const skipStep = await request(app)
      .patch(`/api/v1/bookings/${booking.id}/status`)
      .set(auth(state.ram.accessToken))
      .send({ status: 'COMPLETED' });
    assert.equal(skipStep.status, 400);

    const onTheWay = await request(app)
      .patch(`/api/v1/bookings/${booking.id}/status`)
      .set(auth(state.ram.accessToken))
      .send({ status: 'ON_THE_WAY' });
    assert.equal(onTheWay.status, 200);
    assert.equal(onTheWay.body.data.booking.status, 'ON_THE_WAY');

    const lateCancel = await request(app)
      .post(`/api/v1/bookings/${booking.id}/cancel`)
      .set(auth(state.customer.accessToken))
      .send({ reason: 'Too late' });
    assert.equal(lateCancel.status, 400);

    const inProgress = await request(app)
      .patch(`/api/v1/bookings/${booking.id}/status`)
      .set(auth(state.ram.accessToken))
      .send({ status: 'IN_PROGRESS' });
    assert.equal(inProgress.status, 200);

    const completed = await request(app)
      .patch(`/api/v1/bookings/${booking.id}/status`)
      .set(auth(state.ram.accessToken))
      .send({ status: 'COMPLETED' });
    assert.equal(completed.status, 200);
    const done = completed.body.data.booking;
    assert.equal(done.status, 'COMPLETED');
    assert.equal(done.paymentStatus, 'COLLECTED');
    assert.ok(done.completedAt);
    assert.equal(done.statusHistory.length, 4);

    const afterComplete = await request(app)
      .patch(`/api/v1/bookings/${booking.id}/status`)
      .set(auth(state.ram.accessToken))
      .send({ status: 'IN_PROGRESS' });
    assert.equal(afterComplete.status, 400);
  });

  it('allows reviews only on completed bookings, once, and updates public ratings', async () => {
    const beforeReview = await request(app).get(`/api/v1/providers/${state.ramProvider.id}`);
    assert.equal(beforeReview.status, 200);
    const beforeCount = beforeReview.body.data.provider.reviewCount;

    const reviewRes = await request(app)
      .post(`/api/v1/bookings/${state.bookingB2.id}/review`)
      .set(auth(state.customer.accessToken))
      .send({ rating: 5, comment: 'Excellent plumbing work and very punctual.' });
    assert.equal(reviewRes.status, 200, JSON.stringify(reviewRes.body));
    assert.equal(reviewRes.body.data.booking.review.rating, 5);

    const duplicate = await request(app)
      .post(`/api/v1/bookings/${state.bookingB2.id}/review`)
      .set(auth(state.customer.accessToken))
      .send({ rating: 4, comment: 'Second review' });
    assert.equal(duplicate.status, 409);

    const afterReview = await request(app).get(`/api/v1/providers/${state.ramProvider.id}`);
    assert.equal(afterReview.body.data.provider.reviewCount, beforeCount + 1);
    assert.equal(afterReview.body.data.provider.averageRating, 5);

    const notCompleted = await request(app)
      .post(`/api/v1/bookings/${state.bookingB3.id}/review`)
      .set(auth(state.customer.accessToken))
      .send({ rating: 5, comment: 'Not finished yet' });
    assert.equal(notCompleted.status, 400);

    const foreignCancel = await request(app)
      .post(`/api/v1/bookings/${state.bookingB3.id}/cancel`)
      .set(auth(state.testCustomer.accessToken))
      .send({ reason: 'Not mine' });
    assert.equal(foreignCancel.status, 403);

    const ownCancel = await request(app)
      .post(`/api/v1/bookings/${state.bookingB3.id}/cancel`)
      .set(auth(state.customer.accessToken))
      .send({ reason: 'Found another option' });
    assert.equal(ownCancel.status, 200);
  });

  it('tracks bookings publicly without exposing private details', async () => {
    const res = await request(app).get(`/api/v1/bookings/track/${state.bookingB2.bookingCode}`);
    assert.equal(res.status, 200);
    const booking = res.body.data.booking;

    assert.deepEqual(Object.keys(booking).sort(), [
      'bookingCode',
      'cancelledAt',
      'city',
      'completedAt',
      'createdAt',
      'isEmergency',
      'paymentMethod',
      'paymentStatus',
      'provider',
      'scheduledDate',
      'scheduledTime',
      'service',
      'status',
      'statusHistory',
      'totalPrice'
    ]);
    assert.deepEqual(Object.keys(booking.provider).sort(), ['categoryName', 'fullName', 'isVerified']);
    assert.deepEqual(Object.keys(booking.service).sort(), ['categoryIcon', 'categoryName', 'name']);
    assert.ok(booking.statusHistory.every((entry) => Object.keys(entry).sort().join(',') === 'createdAt,toStatus'));

    const raw = JSON.stringify(booking);
    assert.ok(!raw.includes('House 45'), 'address must not be exposed');
    assert.ok(!raw.includes('Kitchen sink'), 'private notes must not be exposed');
    assert.ok(!raw.includes('aarav@example.com'), 'customer email must not be exposed');
    assert.ok(!raw.includes('9841234567'), 'customer phone must not be exposed');

    const invalid = await request(app).get('/api/v1/bookings/track/NOT-A-CODE');
    assert.equal(invalid.status, 404);
  });
});

describe('Provider portal, slots and private documents', () => {
  it('returns the provider dashboard with profile, stats and reviews', async () => {
    const res = await request(app).get('/api/v1/providers/me/dashboard').set(auth(state.ram.accessToken));
    assert.equal(res.status, 200);
    const { profile, stats, recentReviews } = res.body.data;
    assert.equal(profile.approvalStatus, 'APPROVED');
    assert.equal(profile.isVerified, true);
    assert.ok(stats.completedJobs >= 2);
    assert.ok(stats.totalEarnings > 0);
    assert.ok(stats.reviewCount >= 2);
    assert.ok(Array.isArray(recentReviews) && recentReviews.length >= 1);
  });

  it('validates and manages availability slots', async () => {
    const badRange = await request(app)
      .post('/api/v1/slots')
      .set(auth(state.ram.accessToken))
      .send({ date: dayAfter, startTime: '16:00', endTime: '15:00' });
    assert.equal(badRange.status, 400);

    const pastSlot = await request(app)
      .post('/api/v1/slots')
      .set(auth(state.ram.accessToken))
      .send({ date: addDaysToDateString(today, -1), startTime: '10:00', endTime: '11:00' });
    assert.equal(pastSlot.status, 400);

    const overlap = await request(app)
      .post('/api/v1/slots')
      .set(auth(state.ram.accessToken))
      .send({ date: dayAfter, startTime: '14:30', endTime: '15:30' });
    assert.equal(overlap.status, 400);

    const createRes = await request(app)
      .post('/api/v1/slots')
      .set(auth(state.ram.accessToken))
      .send({ date: dayAfter, startTime: '17:00', endTime: '18:00' });
    assert.equal(createRes.status, 201);
    const slot = createRes.body.data.slot;

    const mySlots = await request(app).get('/api/v1/slots/me').set(auth(state.ram.accessToken));
    assert.equal(mySlots.status, 200);
    assert.ok(mySlots.body.data.slots.some((s) => s.id === slot.id));

    const foreignDelete = await request(app).delete(`/api/v1/slots/${slot.id}`).set(auth(state.sita.accessToken));
    assert.equal(foreignDelete.status, 403);

    const deleteRes = await request(app).delete(`/api/v1/slots/${slot.id}`).set(auth(state.ram.accessToken));
    assert.equal(deleteRes.status, 200);
  });

  it('uploads private documents, validates type/size, and restricts file access', async () => {
    const invalidMime = await request(app)
      .post('/api/v1/documents')
      .set(auth(state.ram.accessToken))
      .field('type', 'OTHER')
      .attach('file', Buffer.from('plain text'), { filename: 'note.txt', contentType: 'text/plain' });
    assert.equal(invalidMime.status, 400);

    const tooLarge = await request(app)
      .post('/api/v1/documents')
      .set(auth(state.ram.accessToken))
      .field('type', 'OTHER')
      .attach('file', Buffer.alloc(1024 * 1024 + 64, 1), { filename: 'big.png', contentType: 'image/png' });
    assert.equal(tooLarge.status, 400);
    assert.equal(tooLarge.body.message, 'File is too large');

    const missingFile = await request(app)
      .post('/api/v1/documents')
      .set(auth(state.ram.accessToken))
      .field('type', 'OTHER');
    assert.equal(missingFile.status, 400);

    const uploadRes = await request(app)
      .post('/api/v1/documents')
      .set(auth(state.ram.accessToken))
      .field('type', 'CTEVT_LICENSE')
      .attach('file', TINY_PNG, { filename: 'fresh-license.png', contentType: 'image/png' });
    assert.equal(uploadRes.status, 201, JSON.stringify(uploadRes.body));
    const doc = uploadRes.body.data.document;
    assert.equal(doc.type, 'CTEVT_LICENSE');
    assert.equal(doc.originalName, 'fresh-license.png');
    assert.equal(doc.verificationStatus, 'PENDING');
    assert.equal(doc.size, TINY_PNG.length);
    state.uploadedDocId = doc.id;

    const myDocs = await request(app).get('/api/v1/documents/me').set(auth(state.ram.accessToken));
    assert.equal(myDocs.status, 200);
    assert.ok(myDocs.body.data.documents.some((d) => d.id === doc.id));

    const ownerView = await request(app).get(`/api/v1/documents/${doc.id}/file`).set(auth(state.ram.accessToken));
    assert.equal(ownerView.status, 200);
    assert.match(ownerView.headers['content-type'], /^image\/png/);
    assert.match(ownerView.headers['cache-control'], /private/);

    const otherProviderView = await request(app)
      .get(`/api/v1/documents/${doc.id}/file`)
      .set(auth(state.sita.accessToken));
    assert.equal(otherProviderView.status, 403);

    const customerView = await request(app)
      .get(`/api/v1/documents/${doc.id}/file`)
      .set(auth(state.customer.accessToken));
    assert.equal(customerView.status, 403);

    const adminView = await request(app)
      .get(`/api/v1/documents/${doc.id}/file`)
      .set(auth(state.admin.accessToken));
    assert.equal(adminView.status, 200);

    const anonymousView = await request(app).get(`/api/v1/documents/${doc.id}/file`);
    assert.equal(anonymousView.status, 401);

    // Verified documents cannot be removed.
    const verifiedDoc = myDocs.body.data.documents.find((d) => d.verificationStatus === 'VERIFIED');
    assert.ok(verifiedDoc);
    const verifiedDelete = await request(app)
      .delete(`/api/v1/documents/${verifiedDoc.id}`)
      .set(auth(state.ram.accessToken));
    assert.equal(verifiedDelete.status, 400);

    const foreignDelete = await request(app)
      .delete(`/api/v1/documents/${doc.id}`)
      .set(auth(state.sita.accessToken));
    assert.equal(foreignDelete.status, 403);

    const deleteRes = await request(app).delete(`/api/v1/documents/${doc.id}`).set(auth(state.ram.accessToken));
    assert.equal(deleteRes.status, 200);

    const afterDelete = await request(app).get(`/api/v1/documents/${doc.id}/file`).set(auth(state.ram.accessToken));
    assert.equal(afterDelete.status, 404);
  });

  it('keeps pending providers out of slot management', async () => {
    const slots = await request(app).get('/api/v1/slots/me').set(auth(state.nabin.accessToken));
    assert.equal(slots.status, 403);
    const create = await request(app)
      .post('/api/v1/slots')
      .set(auth(state.nabin.accessToken))
      .send({ date: dayAfter, startTime: '08:00', endTime: '09:00' });
    assert.equal(create.status, 403);
  });
});

describe('Admin governance', () => {
  it('returns platform statistics and paged users', async () => {
    const stats = await request(app).get('/api/v1/admin/stats/summary').set(auth(state.admin.accessToken));
    assert.equal(stats.status, 200);
    const summary = stats.body.data;
    assert.ok(summary.stats.totalUsers >= 9);
    assert.ok(summary.stats.pendingProviders >= 2);
    assert.ok(summary.stats.pendingDocuments >= 1);
    assert.ok(Array.isArray(summary.categoryStats) && summary.categoryStats.length === 4);
    assert.ok(Array.isArray(summary.recentBookings));
    assert.ok(summary.bookingsByStatus.CONFIRMED >= 1);

    const users = await request(app)
      .get('/api/v1/admin/users')
      .query({ role: 'CUSTOMER', search: 'Aarav' })
      .set(auth(state.admin.accessToken));
    assert.equal(users.status, 200);
    assert.ok(users.body.data.items.length >= 1);
    assert.ok(users.body.data.items.every((u) => u.role === 'CUSTOMER'));
    assert.ok(users.body.data.items.some((u) => u.email === 'aarav@example.com'));
    assert.ok(users.body.data.pagination.total >= 1);
  });

  it('blocks and reactivates users while protecting admin accounts', async () => {
    const selfBlock = await request(app)
      .patch(`/api/v1/admin/users/${state.admin.user.id}/status`)
      .set(auth(state.admin.accessToken))
      .send({ status: 'BLOCKED' });
    assert.equal(selfBlock.status, 400);

    const bikash = await login('bikash@example.com', 'Provider@12345');

    const block = await request(app)
      .patch(`/api/v1/admin/users/${bikash.user.id}/status`)
      .set(auth(state.admin.accessToken))
      .send({ status: 'BLOCKED' });
    assert.equal(block.status, 200);
    assert.equal(block.body.data.user.status, 'BLOCKED');

    const blockedToken = await request(app).get('/api/v1/auth/current-user').set(auth(bikash.accessToken));
    assert.ok([401, 403].includes(blockedToken.status));

    const blockedLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'bikash@example.com', password: 'Provider@12345' });
    assert.equal(blockedLogin.status, 403);

    const reactivate = await request(app)
      .patch(`/api/v1/admin/users/${bikash.user.id}/status`)
      .set(auth(state.admin.accessToken))
      .send({ status: 'ACTIVE' });
    assert.equal(reactivate.status, 200);

    const relogin = await login('bikash@example.com', 'Provider@12345');
    assert.equal(relogin.user.status, 'ACTIVE');
  });

  it('approves and rejects provider applications with mandatory reasons', async () => {
    const pending = await request(app)
      .get('/api/v1/admin/providers')
      .query({ approvalStatus: 'PENDING', search: 'Nabin' })
      .set(auth(state.admin.accessToken));
    assert.equal(pending.status, 200);
    const nabinProfile = pending.body.data.items.find((p) => p.email === 'nabin@example.com');
    assert.ok(nabinProfile);
    state.nabinProfileId = nabinProfile.id;

    const approve = await request(app)
      .patch(`/api/v1/admin/providers/${nabinProfile.id}/approval`)
      .set(auth(state.admin.accessToken))
      .send({ approvalStatus: 'APPROVED' });
    assert.equal(approve.status, 200);

    const publicAfterApprove = await request(app).get('/api/v1/providers');
    assert.equal(publicAfterApprove.body.data.providers.length, 5);
    assert.ok(publicAfterApprove.body.data.providers.some((p) => p.email === 'nabin@example.com'));

    const slotAsApproved = await request(app)
      .post('/api/v1/slots')
      .set(auth(state.nabin.accessToken))
      .send({ date: dayAfter, startTime: '08:00', endTime: '09:00' });
    assert.equal(slotAsApproved.status, 201);

    const rejectWithoutReason = await request(app)
      .patch(`/api/v1/admin/providers/${nabinProfile.id}/approval`)
      .set(auth(state.admin.accessToken))
      .send({ approvalStatus: 'REJECTED' });
    assert.equal(rejectWithoutReason.status, 400);

    const reject = await request(app)
      .patch(`/api/v1/admin/providers/${nabinProfile.id}/approval`)
      .set(auth(state.admin.accessToken))
      .send({ approvalStatus: 'REJECTED', reason: 'CTEVT license could not be verified.' });
    assert.equal(reject.status, 200);
    assert.equal(reject.body.data.provider.rejectionReason, 'CTEVT license could not be verified.');

    const publicAfterReject = await request(app).get('/api/v1/providers');
    assert.ok(!publicAfterReject.body.data.providers.some((p) => p.email === 'nabin@example.com'));

    const nabinDashboard = await request(app)
      .get('/api/v1/providers/me/dashboard')
      .set(auth(state.nabin.accessToken));
    assert.equal(nabinDashboard.body.data.profile.approvalStatus, 'REJECTED');
  });

  it('verifies and rejects private provider documents', async () => {
    const gitaDocs = await request(app)
      .get('/api/v1/admin/documents')
      .query({ status: 'PENDING', search: 'Gita' })
      .set(auth(state.admin.accessToken));
    assert.equal(gitaDocs.status, 200);
    const gitaDoc = gitaDocs.body.data.items.find((d) => d.provider.email === 'gita@example.com');
    assert.ok(gitaDoc);

    const verify = await request(app)
      .patch(`/api/v1/admin/documents/${gitaDoc.id}/verification`)
      .set(auth(state.admin.accessToken))
      .send({ verificationStatus: 'VERIFIED' });
    assert.equal(verify.status, 200);

    const gitaPublic = await request(app).get(`/api/v1/providers/${state.gitaProvider.id}`);
    assert.equal(gitaPublic.body.data.provider.isVerified, true);

    const sitaDocs = await request(app)
      .get('/api/v1/admin/documents')
      .query({ status: 'PENDING', search: 'Sita' })
      .set(auth(state.admin.accessToken));
    const sitaDoc = sitaDocs.body.data.items.find((d) => d.provider.email === 'sita@example.com');
    assert.ok(sitaDoc);

    const rejectWithoutNote = await request(app)
      .patch(`/api/v1/admin/documents/${sitaDoc.id}/verification`)
      .set(auth(state.admin.accessToken))
      .send({ verificationStatus: 'REJECTED' });
    assert.equal(rejectWithoutNote.status, 400);

    const reject = await request(app)
      .patch(`/api/v1/admin/documents/${sitaDoc.id}/verification`)
      .set(auth(state.admin.accessToken))
      .send({ verificationStatus: 'REJECTED', note: 'Scan is too blurry to read.' });
    assert.equal(reject.status, 200);

    const sitaNotifications = await request(app)
      .get('/api/v1/notifications')
      .set(auth(state.sita.accessToken));
    assert.ok(sitaNotifications.body.data.notifications.some((n) => n.title === 'Document rejected'));
  });

  it('moderates reviews and hides them from public profiles', async () => {
    const reviewsRes = await request(app)
      .get('/api/v1/admin/reviews')
      .set(auth(state.admin.accessToken));
    assert.equal(reviewsRes.status, 200);
    const items = reviewsRes.body.data.items;
    assert.ok(items.length >= 3);
    const review = items[0];

    const hide = await request(app)
      .patch(`/api/v1/admin/reviews/${review.id}/visibility`)
      .set(auth(state.admin.accessToken))
      .send({ isVisible: false });
    assert.equal(hide.status, 200);

    const hiddenList = await request(app)
      .get('/api/v1/admin/reviews')
      .query({ visibility: 'HIDDEN' })
      .set(auth(state.admin.accessToken));
    assert.ok(hiddenList.body.data.items.some((r) => r.id === review.id));

    const providerReviews = await request(app).get(`/api/v1/reviews/provider/${review.provider.profileId}`);
    assert.ok(!providerReviews.body.data.reviews.some((r) => r.id === review.id));

    const restore = await request(app)
      .patch(`/api/v1/admin/reviews/${review.id}/visibility`)
      .set(auth(state.admin.accessToken))
      .send({ isVisible: true });
    assert.equal(restore.status, 200);

    const missing = await request(app)
      .patch('/api/v1/admin/reviews/00000000-0000-0000-0000-000000000000/visibility')
      .set(auth(state.admin.accessToken))
      .send({ isVisible: false });
    assert.equal(missing.status, 404);
  });

  it('manages catalog categories and services safely', async () => {
    const categoryRes = await request(app)
      .post('/api/v1/admin/categories')
      .set(auth(state.admin.accessToken))
      .send({ code: 'PAINTING', name: 'Painting Services', icon: '🎨', description: 'Interior and exterior painting', sortOrder: 5 });
    assert.equal(categoryRes.status, 201, JSON.stringify(categoryRes.body));
    const category = categoryRes.body.data.category;

    const duplicateCategory = await request(app)
      .post('/api/v1/admin/categories')
      .set(auth(state.admin.accessToken))
      .send({ code: 'PAINTING', name: 'Duplicate Painting' });
    assert.equal(duplicateCategory.status, 409);

    const serviceRes = await request(app)
      .post('/api/v1/admin/services')
      .set(auth(state.admin.accessToken))
      .send({ categoryId: category.id, code: 'SRV-PAINT-01', name: 'Room Painting', description: 'Single room repaint', basePrice: 2500, estimatedMinutes: 180 });
    assert.equal(serviceRes.status, 201, JSON.stringify(serviceRes.body));
    const service = serviceRes.body.data.service;

    const updateService = await request(app)
      .patch(`/api/v1/admin/services/${service.id}`)
      .set(auth(state.admin.accessToken))
      .send({ basePrice: 2700 });
    assert.equal(updateService.status, 200);
    assert.equal(updateService.body.data.service.basePrice, 2700);

    const publicServices = await request(app).get('/api/v1/services');
    assert.ok(publicServices.body.data.services.some((s) => s.code === 'SRV-PAINT-01' && s.basePrice === 2700));

    // Removing a category with services deactivates instead of deleting.
    const deleteCategory = await request(app)
      .delete(`/api/v1/admin/categories/${category.id}`)
      .set(auth(state.admin.accessToken));
    assert.equal(deleteCategory.status, 200);

    const adminCategories = await request(app).get('/api/v1/admin/categories').set(auth(state.admin.accessToken));
    const deactivated = adminCategories.body.data.categories.find((c) => c.id === category.id);
    assert.equal(deactivated.isActive, false);
    assert.ok(deactivated.services.every((s) => s.isActive === false));

    const publicCategories = await request(app).get('/api/v1/categories');
    assert.ok(!publicCategories.body.data.categories.some((c) => c.id === category.id));

    // A service without bookings can be permanently deleted; an empty category too.
    const tempCategoryRes = await request(app)
      .post('/api/v1/admin/categories')
      .set(auth(state.admin.accessToken))
      .send({ code: 'GARDENING', name: 'Gardening Services', icon: '🌿' });
    assert.equal(tempCategoryRes.status, 201);
    const tempCategory = tempCategoryRes.body.data.category;

    const tempServiceRes = await request(app)
      .post('/api/v1/admin/services')
      .set(auth(state.admin.accessToken))
      .send({ categoryId: tempCategory.id, code: 'SRV-GARDEN-01', name: 'Garden Cleanup', basePrice: 800 });
    assert.equal(tempServiceRes.status, 201);
    const tempService = tempServiceRes.body.data.service;

    const deleteService = await request(app)
      .delete(`/api/v1/admin/services/${tempService.id}`)
      .set(auth(state.admin.accessToken));
    assert.equal(deleteService.status, 200);

    const deleteTempCategory = await request(app)
      .delete(`/api/v1/admin/categories/${tempCategory.id}`)
      .set(auth(state.admin.accessToken));
    assert.equal(deleteTempCategory.status, 200);

    const finalCategories = await request(app).get('/api/v1/admin/categories').set(auth(state.admin.accessToken));
    assert.ok(!finalCategories.body.data.categories.some((c) => c.id === tempCategory.id));
  });

  it('force-completes and cancels bookings with audit records', async () => {
    const serviceId = state.catalog.serviceByCode['SRV-PLUMB-02'].id;

    const createA = await request(app)
      .post('/api/v1/bookings')
      .set(auth(state.customer.accessToken))
      .send({ serviceId, scheduledDate: tomorrow, scheduledTime: '16:00', address: 'House 45, New Baneshwor, Kathmandu', city: 'Kathmandu' });
    assert.equal(createA.status, 201);
    const bookingA = createA.body.data.booking;

    const complete = await request(app)
      .post(`/api/v1/admin/bookings/${bookingA.id}/complete`)
      .set(auth(state.admin.accessToken));
    assert.equal(complete.status, 200);
    assert.equal(complete.body.data.booking.status, 'COMPLETED');
    assert.equal(complete.body.data.booking.paymentStatus, 'COLLECTED');

    const completeAgain = await request(app)
      .post(`/api/v1/admin/bookings/${bookingA.id}/complete`)
      .set(auth(state.admin.accessToken));
    assert.equal(completeAgain.status, 400);

    const cancelCompleted = await request(app)
      .post(`/api/v1/admin/bookings/${bookingA.id}/cancel`)
      .set(auth(state.admin.accessToken))
      .send({ reason: 'Should not work' });
    assert.equal(cancelCompleted.status, 400);

    const createB = await request(app)
      .post('/api/v1/bookings')
      .set(auth(state.customer.accessToken))
      .send({ serviceId, scheduledDate: tomorrow, scheduledTime: '17:00', address: 'House 45, New Baneshwor, Kathmandu', city: 'Kathmandu' });
    assert.equal(createB.status, 201);
    const bookingB = createB.body.data.booking;

    const cancel = await request(app)
      .post(`/api/v1/admin/bookings/${bookingB.id}/cancel`)
      .set(auth(state.admin.accessToken))
      .send({ reason: 'Customer called support to cancel.' });
    assert.equal(cancel.status, 200);
    assert.equal(cancel.body.data.booking.status, 'CANCELLED');
    assert.equal(cancel.body.data.booking.cancellationReason, 'Customer called support to cancel.');

    const filtered = await request(app)
      .get('/api/v1/admin/bookings')
      .query({ status: 'CANCELLED', search: bookingB.bookingCode })
      .set(auth(state.admin.accessToken));
    assert.equal(filtered.status, 200);
    assert.ok(filtered.body.data.items.some((b) => b.id === bookingB.id));
  });

  it('exports data as CSV/JSON and records the audit trail', async () => {
    const csv = await request(app)
      .get('/api/v1/admin/exports/users')
      .query({ format: 'csv' })
      .set(auth(state.admin.accessToken));
    assert.equal(csv.status, 200);
    assert.match(csv.headers['content-type'], /text\/csv/);
    assert.match(csv.headers['content-disposition'], /attachment; filename="users-\d{4}-\d{2}-\d{2}\.csv"/);
    assert.ok(csv.text.includes('Full Name'));
    assert.ok(csv.text.includes('aarav@example.com'));

    const json = await request(app)
      .get('/api/v1/admin/exports/providers')
      .query({ format: 'json' })
      .set(auth(state.admin.accessToken));
    assert.equal(json.status, 200);
    const rows = Array.isArray(json.body) ? json.body : JSON.parse(json.text);
    assert.ok(Array.isArray(rows));
    assert.ok(rows.some((row) => row.email === 'ram@example.com'));
    assert.ok(rows.every((row) => row.passwordHash === undefined));

    const invalid = await request(app)
      .get('/api/v1/admin/exports/unknown')
      .set(auth(state.admin.accessToken));
    assert.equal(invalid.status, 400);

    const audit = await request(app)
      .get('/api/v1/admin/audit-logs')
      .query({ limit: 100 })
      .set(auth(state.admin.accessToken));
    assert.equal(audit.status, 200);
    const logs = audit.body.data.items;
    assert.ok(logs.length > 0);
    assert.ok(logs.some((log) => log.action === 'ADMIN_DATA_EXPORTED'));
    assert.ok(logs.some((log) => log.action === 'ADMIN_PROVIDER_APPROVAL'));
    assert.ok(logs.some((log) => log.action === 'AUTH_LOGIN'));
    const exportLog = logs.find((log) => log.action === 'ADMIN_DATA_EXPORTED');
    assert.equal(exportLog.actor.email, 'admin@saralsewa.np');
    assert.equal(typeof exportLog.metadata, 'object');
  });
});

describe('Password reset and change', () => {
  it('resets a forgotten password via email OTP and revokes existing sessions', async () => {
    const email = state.testCustomerEmail;
    const forgot = await request(app).post('/api/v1/auth/forgot-password').send({ email });
    assert.equal(forgot.status, 200);
    const code = latestOtp(email);

    const wrongCode = code === '000000' ? '111111' : '000000';
    const badReset = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ email, code: wrongCode, newPassword: 'Reset@12345' });
    assert.equal(badReset.status, 400);

    const reset = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ email, code, newPassword: 'Reset@12345' });
    assert.equal(reset.status, 200);

    const oldSession = await request(app)
      .get('/api/v1/auth/current-user')
      .set(auth(state.testCustomer.accessToken));
    assert.equal(oldSession.status, 401);

    const oldPassword = await request(app)
      .post('/api/v1/auth/login')
      .send({ email, password: state.testCustomerPassword });
    assert.equal(oldPassword.status, 401);

    state.testCustomerPassword = 'Reset@12345';
    state.testCustomer = await login(email, state.testCustomerPassword);
  });

  it('changes a password with verification and signs out all devices', async () => {
    const email = state.testCustomerEmail;
    const token = state.testCustomer.accessToken;

    const wrongCurrent = await request(app)
      .post('/api/v1/auth/change-password')
      .set(auth(token))
      .send({ currentPassword: 'NotThePassword1', newPassword: 'Final@12345' });
    assert.equal(wrongCurrent.status, 400);

    const samePassword = await request(app)
      .post('/api/v1/auth/change-password')
      .set(auth(token))
      .send({ currentPassword: 'Reset@12345', newPassword: 'Reset@12345' });
    assert.equal(samePassword.status, 400);

    const changed = await request(app)
      .post('/api/v1/auth/change-password')
      .set(auth(token))
      .send({ currentPassword: 'Reset@12345', newPassword: 'Final@12345' });
    assert.equal(changed.status, 200);

    const revoked = await request(app).get('/api/v1/auth/current-user').set(auth(token));
    assert.equal(revoked.status, 401);

    const oldPassword = await request(app).post('/api/v1/auth/login').send({ email, password: 'Reset@12345' });
    assert.equal(oldPassword.status, 401);

    const newPassword = await login(email, 'Final@12345');
    assert.equal(newPassword.user.email, email);
  });
});

describe('Profile and notifications', () => {
  it('lets a user read and update their own profile with validation', async () => {
    const me = await request(app).get('/api/v1/users/me').set(auth(state.customer.accessToken));
    assert.equal(me.status, 200);
    assert.equal(me.body.data.user.email, 'aarav@example.com');

    const invalid = await request(app)
      .patch('/api/v1/users/me')
      .set(auth(state.customer.accessToken))
      .send({ phone: '12345' });
    assert.equal(invalid.status, 400);

    const updated = await request(app)
      .patch('/api/v1/users/me')
      .set(auth(state.customer.accessToken))
      .send({ fullName: 'Aarav Sharma', phone: '9841234567', city: 'Lalitpur' });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.user.city, 'Lalitpur');
    assert.equal(updated.body.data.user.phone, '9841234567');
  });

  it('manages only the signed-in user notifications', async () => {
    const inbox = await request(app).get('/api/v1/notifications').set(auth(state.customer.accessToken));
    assert.equal(inbox.status, 200);
    assert.ok(inbox.body.data.unreadCount >= 1);
    const notification = inbox.body.data.notifications.find((n) => !n.isRead);
    assert.ok(notification);

    const ramInbox = await request(app).get('/api/v1/notifications').set(auth(state.ram.accessToken));
    const ramNotification = ramInbox.body.data.notifications[0];
    assert.ok(ramNotification);
    const foreignRead = await request(app)
      .patch(`/api/v1/notifications/${ramNotification.id}/read`)
      .set(auth(state.customer.accessToken));
    assert.equal(foreignRead.status, 403);

    const read = await request(app)
      .patch(`/api/v1/notifications/${notification.id}/read`)
      .set(auth(state.customer.accessToken));
    assert.equal(read.status, 200);
    assert.equal(read.body.data.notification.isRead, true);

    const readAll = await request(app)
      .post('/api/v1/notifications/read-all')
      .set(auth(state.customer.accessToken));
    assert.equal(readAll.status, 200);

    const afterAll = await request(app).get('/api/v1/notifications').set(auth(state.customer.accessToken));
    assert.equal(afterAll.body.data.unreadCount, 0);
  });
});
