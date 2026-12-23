import fs from 'node:fs';
import path from 'node:path';
import prisma from '../src/config/prisma.js';
import { hashPassword } from '../src/infra/password.js';
import { DOCUMENTS_DIR, ensureStorageDirs } from '../src/config/paths.js';
import { PERMISSIONS, ROLE_PERMISSIONS, ROLES } from '../src/config/constants.js';
import { kathmanduNow, addDaysToDateString } from '../src/utils/dates.js';
import { env } from '../src/config/env.js';

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);

const roleNames = {
  CUSTOMER: 'Customer',
  PROVIDER: 'Service Provider',
  ADMIN: 'Platform Administrator'
};

const permissionDescriptions = {
  [PERMISSIONS.PROFILE_MANAGE]: 'View and update own profile',
  [PERMISSIONS.BOOKING_CREATE]: 'Create bookings',
  [PERMISSIONS.BOOKING_READ_OWN]: 'View own bookings',
  [PERMISSIONS.BOOKING_CANCEL_OWN]: 'Cancel own confirmed bookings',
  [PERMISSIONS.BOOKING_REVIEW_OWN]: 'Review own completed bookings',
  [PERMISSIONS.NOTIFICATION_OWN]: 'Read and manage own notifications',
  [PERMISSIONS.PROVIDER_DASHBOARD]: 'View provider dashboard and earnings',
  [PERMISSIONS.PROVIDER_JOBS]: 'View and progress assigned jobs',
  [PERMISSIONS.PROVIDER_SLOTS]: 'Manage own availability slots',
  [PERMISSIONS.PROVIDER_DOCUMENTS]: 'Upload and manage own verification documents',
  [PERMISSIONS.ADMIN_USERS_MANAGE]: 'View and block/unblock users',
  [PERMISSIONS.ADMIN_PROVIDERS_MANAGE]: 'Review and approve providers',
  [PERMISSIONS.ADMIN_BOOKINGS_MANAGE]: 'Govern all bookings',
  [PERMISSIONS.ADMIN_REVIEWS_MANAGE]: 'Moderate reviews',
  [PERMISSIONS.ADMIN_DOCUMENTS_MANAGE]: 'Verify provider documents',
  [PERMISSIONS.ADMIN_CATALOG_MANAGE]: 'Manage categories and services',
  [PERMISSIONS.ADMIN_STATS_READ]: 'View platform statistics',
  [PERMISSIONS.ADMIN_EXPORTS_READ]: 'Export platform data',
  [PERMISSIONS.ADMIN_AUDIT_READ]: 'View audit logs'
};

const categories = [
  { code: 'PLUMBING', name: 'Plumbing Services', icon: '🚰', sortOrder: 1, description: 'Leak repair, pipe fitting, tap fix, commode repair & water tank pump installation' },
  { code: 'ELECTRICAL', name: 'Electrical Services', icon: '⚡', sortOrder: 2, description: 'Wiring, switchboard repair, MCB fix, inverter, backup battery & home lighting' },
  { code: 'APPLIANCE', name: 'AC & Home Appliances', icon: '❄️', sortOrder: 3, description: 'AC servicing, gas refill, geyser repair, washing machine & microwave maintenance' },
  { code: 'CARPENTRY', name: 'Carpentry & Maintenance', icon: '🪚', sortOrder: 4, description: 'Door lock repair, furniture fix, modular kitchen alignment & drilling works' }
];

const services = [
  { code: 'SRV-PLUMB-01', categoryCode: 'PLUMBING', name: 'Tap & Pipe Leakage Repair', basePrice: 500, estimatedMinutes: 45, description: 'Fix dripping faucets, concealed pipe leaks, clogged kitchen drains & valve replacements.' },
  { code: 'SRV-PLUMB-02', categoryCode: 'PLUMBING', name: 'Water Tank & Pump Installation', basePrice: 1200, estimatedMinutes: 120, description: 'Overhead water tank connection, bypass plumbing line, and automatic water motor pump fitting.' },
  { code: 'SRV-PLUMB-03', categoryCode: 'PLUMBING', name: 'Bathroom Sanitary Fixture Repair', basePrice: 700, estimatedMinutes: 60, description: 'Commode flush cistern repair, hot/cold shower mixer, wash basin drain & angle valve setup.' },
  { code: 'SRV-ELEC-01', categoryCode: 'ELECTRICAL', name: 'Short Circuit & Wiring Repair', basePrice: 600, estimatedMinutes: 60, description: 'Emergency fault diagnostics, burning smell check, MCB trip fix & concealed wire repair.' },
  { code: 'SRV-ELEC-02', categoryCode: 'ELECTRICAL', name: 'Switchboard & MCB Fuse Fitting', basePrice: 500, estimatedMinutes: 45, description: 'Modular switchboard installation, heavy power outlet, breaker replacement & surge protection.' },
  { code: 'SRV-ELEC-03', categoryCode: 'ELECTRICAL', name: 'Inverter & Backup Battery Installation', basePrice: 900, estimatedMinutes: 90, description: 'Home inverter wiring, tubular battery terminal connection, solar backup & load line division.' },
  { code: 'SRV-APPL-01', categoryCode: 'APPLIANCE', name: 'AC Servicing & Gas Refill', basePrice: 1500, estimatedMinutes: 90, description: 'Split AC deep foam jet cleaning, refrigerant gas pressure check & leak sealing.' },
  { code: 'SRV-APPL-02', categoryCode: 'APPLIANCE', name: 'Geyser & Water Heater Repair', basePrice: 800, estimatedMinutes: 60, description: 'Electric & gas geyser coil replacement, thermostat repair & pipe descaling.' },
  { code: 'SRV-CARP-01', categoryCode: 'CARPENTRY', name: 'Door Lock & Furniture Repair', basePrice: 550, estimatedMinutes: 60, description: 'Door lock replacement, hinge alignment, drawer channel repair & furniture tightening.' }
];

async function seedRolesAndPermissions() {
  for (const code of ROLES) {
    await prisma.role.upsert({
      where: { code },
      update: { name: roleNames[code] },
      create: { code, name: roleNames[code], description: `${roleNames[code]} role` }
    });
  }
  for (const code of Object.values(PERMISSIONS)) {
    await prisma.permission.upsert({
      where: { code },
      update: { description: permissionDescriptions[code] },
      create: { code, description: permissionDescriptions[code] }
    });
  }
  for (const [roleCode, perms] of Object.entries(ROLE_PERMISSIONS)) {
    const role = await prisma.role.findUnique({ where: { code: roleCode } });
    for (const permissionCode of perms) {
      const permission = await prisma.permission.findUnique({ where: { code: permissionCode } });
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
        update: {},
        create: { roleId: role.id, permissionId: permission.id }
      });
    }
  }
}

async function seedCatalog() {
  const categoryByCode = {};
  for (const category of categories) {
    categoryByCode[category.code] = await prisma.category.upsert({
      where: { code: category.code },
      update: { name: category.name, icon: category.icon, description: category.description, sortOrder: category.sortOrder, isActive: true },
      create: category
    });
  }
  const serviceByCode = {};
  for (const service of services) {
    const { categoryCode, ...data } = service;
    serviceByCode[service.code] = await prisma.service.upsert({
      where: { code: service.code },
      update: { ...data, categoryId: categoryByCode[categoryCode].id, isActive: true },
      create: { ...data, categoryId: categoryByCode[categoryCode].id }
    });
  }
  return { categoryByCode, serviceByCode };
}

async function seedUser({ email, password, fullName, phone, city, roleCode, status = 'ACTIVE' }) {
  const role = await prisma.role.findUnique({ where: { code: roleCode } });
  const passwordHash = await hashPassword(password);
  return prisma.user.upsert({
    where: { email },
    update: { fullName, phone, city, roleId: role.id, status },
    create: {
      email,
      passwordHash,
      fullName,
      phone,
      city,
      roleId: role.id,
      status,
      emailVerifiedAt: new Date()
    }
  });
}

async function seedProviderProfile(user, categoryId, { bio, experienceYears, approvalStatus = 'APPROVED', rejectionReason = null }) {
  return prisma.providerProfile.upsert({
    where: { userId: user.id },
    update: { categoryId, bio, experienceYears, approvalStatus, rejectionReason, isActive: true },
    create: { userId: user.id, categoryId, bio, experienceYears, approvalStatus, rejectionReason }
  });
}

function writeSeedFile(storedName) {
  ensureStorageDirs();
  const fullPath = path.join(DOCUMENTS_DIR, storedName);
  if (!fs.existsSync(fullPath)) fs.writeFileSync(fullPath, TINY_PNG, { mode: 0o600 });
}

async function seedDocument(profile, adminId, { storedName, type, originalName, verificationStatus, reviewNote = null }) {
  writeSeedFile(storedName);
  return prisma.document.upsert({
    where: { storedName },
    update: { verificationStatus, reviewNote },
    create: {
      providerProfileId: profile.id,
      type,
      originalName,
      storedName,
      mimeType: 'image/png',
      size: TINY_PNG.length,
      verificationStatus,
      reviewNote,
      verifiedById: verificationStatus === 'PENDING' ? null : adminId,
      verifiedAt: verificationStatus === 'PENDING' ? null : new Date()
    }
  });
}

async function ensureSlot(profileId, date, startTime, endTime, isBooked = false) {
  const existing = await prisma.slot.findFirst({ where: { providerProfileId: profileId, date, startTime, endTime } });
  if (existing) return existing;
  return prisma.slot.create({ data: { providerProfileId: profileId, date, startTime, endTime, isBooked } });
}

async function ensureBooking({ code, customer, provider, providerProfile, service, date, time, slotId = null, status, isEmergency = false, city = 'Kathmandu', review = null, daysAgo = 0 }) {
  const existing = await prisma.booking.findUnique({ where: { bookingCode: code } });
  if (existing) return existing;

  const basePrice = service.basePrice;
  const visitFee = env.VISIT_FEE;
  const emergencyFee = isEmergency ? env.EMERGENCY_FEE : 0;
  const totalPrice = basePrice + visitFee + emergencyFee;
  const isCompleted = status === 'COMPLETED';
  const createdAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);

  const booking = await prisma.booking.create({
    data: {
      bookingCode: code,
      customerId: customer.id,
      providerId: provider.id,
      serviceId: service.id,
      slotId,
      scheduledDate: date,
      scheduledTime: time,
      address: 'House 45, New Baneshwor, Kathmandu',
      city,
      notes: isEmergency ? 'Emergency call — water leakage near kitchen sink.' : null,
      isEmergency,
      basePrice,
      visitFee,
      emergencyFee,
      totalPrice,
      paymentMethod: 'CASH',
      paymentStatus: isCompleted ? 'COLLECTED' : 'PENDING',
      status,
      completedAt: isCompleted ? new Date(createdAt.getTime() + 3 * 60 * 60 * 1000) : null,
      createdAt,
      statusHistory: {
        create: isCompleted
          ? [
              { fromStatus: null, toStatus: 'CONFIRMED', changedById: customer.id, note: 'Booking created' },
              { fromStatus: 'CONFIRMED', toStatus: 'ON_THE_WAY', changedById: provider.id, note: 'Provider on the way' },
              { fromStatus: 'ON_THE_WAY', toStatus: 'IN_PROGRESS', changedById: provider.id, note: 'Work started' },
              { fromStatus: 'IN_PROGRESS', toStatus: 'COMPLETED', changedById: provider.id, note: 'Work completed' }
            ]
          : [{ fromStatus: null, toStatus: 'CONFIRMED', changedById: customer.id, note: 'Booking created' }]
      }
    }
  });

  if (slotId) await prisma.slot.update({ where: { id: slotId }, data: { isBooked: true } });

  if (review) {
    await prisma.review.upsert({
      where: { bookingId: booking.id },
      update: {},
      create: {
        bookingId: booking.id,
        customerId: customer.id,
        providerProfileId: providerProfile.id,
        rating: review.rating,
        comment: review.comment
      }
    });
  }
  return booking;
}

async function seed() {
  console.log('Seeding Saral Sewa database...');
  await seedRolesAndPermissions();
  const { categoryByCode, serviceByCode } = await seedCatalog();

  const admin = await seedUser({ email: 'admin@saralsewa.np', password: 'Admin@12345', fullName: 'Saral Sewa Admin', phone: '9800000000', city: 'Kathmandu', roleCode: 'ADMIN' });
  const customer = await seedUser({ email: 'aarav@example.com', password: 'Customer@12345', fullName: 'Aarav Sharma', phone: '9841234567', city: 'Kathmandu', roleCode: 'CUSTOMER' });

  const ram = await seedUser({ email: 'ram@example.com', password: 'Provider@12345', fullName: 'Ram Shrestha', phone: '9851098765', city: 'Lalitpur', roleCode: 'PROVIDER' });
  const sita = await seedUser({ email: 'sita@example.com', password: 'Provider@12345', fullName: 'Sita Gurung', phone: '9812345678', city: 'Kathmandu', roleCode: 'PROVIDER' });
  const bikash = await seedUser({ email: 'bikash@example.com', password: 'Provider@12345', fullName: 'Bikash Thapa', phone: '9846001122', city: 'Pokhara', roleCode: 'PROVIDER' });
  const gita = await seedUser({ email: 'gita@example.com', password: 'Provider@12345', fullName: 'Gita Maharjan', phone: '9808123456', city: 'Bhaktapur', roleCode: 'PROVIDER' });
  const nabin = await seedUser({ email: 'nabin@example.com', password: 'Provider@12345', fullName: 'Nabin Karki', phone: '9860123456', city: 'Kathmandu', roleCode: 'PROVIDER' });

  const ramProfile = await seedProviderProfile(ram, categoryByCode.PLUMBING.id, {
    bio: 'Certified Master Plumber with CTEVT Level-3 verification. Specialized in concealed pipe leak detection, bathroom sanitary fittings, overhead water tanks & automatic water motor pump repairs across Kathmandu & Lalitpur.',
    experienceYears: 7
  });
  const sitaProfile = await seedProviderProfile(sita, categoryByCode.ELECTRICAL.id, {
    bio: 'CTEVT certified residential and industrial electrician. Expert in emergency short circuit repair, modular switchboard setup, heavy MCB wiring, solar backup & inverter battery installations across Kathmandu & Bhaktapur.',
    experienceYears: 5
  });
  const bikashProfile = await seedProviderProfile(bikash, categoryByCode.APPLIANCE.id, {
    bio: 'CTEVT certified refrigeration & air conditioning specialist. Experienced in split AC deep servicing, compressor gas refill, inverter geysers, and home appliance maintenance in Pokhara & Western Nepal.',
    experienceYears: 6
  });
  const gitaProfile = await seedProviderProfile(gita, categoryByCode.CARPENTRY.id, {
    bio: 'Skilled carpenter and home maintenance technician handling door locks, furniture repair, modular kitchen alignment and drilling works across Bhaktapur.',
    experienceYears: 4
  });
  const nabinProfile = await seedProviderProfile(nabin, categoryByCode.PLUMBING.id, {
    bio: 'Plumbing technician with 3 years of field experience. Awaiting document verification and platform approval.',
    experienceYears: 3,
    approvalStatus: 'PENDING'
  });

  await seedDocument(ramProfile, admin.id, { storedName: 'seed-ctevt-ram.png', type: 'CTEVT_LICENSE', originalName: 'Ram-CTEVT-License.png', verificationStatus: 'VERIFIED' });
  await seedDocument(ramProfile, admin.id, { storedName: 'seed-citizenship-ram.png', type: 'CITIZENSHIP', originalName: 'Ram-Citizenship.png', verificationStatus: 'VERIFIED' });
  await seedDocument(sitaProfile, admin.id, { storedName: 'seed-ctevt-sita.png', type: 'CTEVT_LICENSE', originalName: 'Sita-CTEVT-License.png', verificationStatus: 'VERIFIED' });
  await seedDocument(sitaProfile, admin.id, { storedName: 'seed-citizenship-sita.png', type: 'CITIZENSHIP', originalName: 'Sita-Citizenship.png', verificationStatus: 'PENDING' });
  await seedDocument(bikashProfile, admin.id, { storedName: 'seed-ctevt-bikash.png', type: 'CTEVT_LICENSE', originalName: 'Bikash-CTEVT-License.png', verificationStatus: 'VERIFIED' });
  await seedDocument(gitaProfile, admin.id, { storedName: 'seed-ctevt-gita.png', type: 'CTEVT_LICENSE', originalName: 'Gita-CTEVT-License.png', verificationStatus: 'PENDING' });
  await seedDocument(nabinProfile, admin.id, { storedName: 'seed-citizenship-nabin.png', type: 'CITIZENSHIP', originalName: 'Nabin-Citizenship.png', verificationStatus: 'PENDING' });

  const today = kathmanduNow().date;
  const tomorrow = addDaysToDateString(today, 1);
  const dayAfter = addDaysToDateString(today, 2);
  const threeDaysAgo = addDaysToDateString(today, -3);
  const fiveDaysAgo = addDaysToDateString(today, -5);

  const ramSlot1 = await ensureSlot(ramProfile.id, tomorrow, '09:00', '11:00');
  await ensureSlot(ramProfile.id, tomorrow, '13:00', '15:00');
  await ensureSlot(ramProfile.id, dayAfter, '10:00', '12:00');
  await ensureSlot(sitaProfile.id, tomorrow, '10:00', '12:00');
  await ensureSlot(sitaProfile.id, tomorrow, '15:00', '17:00');
  await ensureSlot(sitaProfile.id, dayAfter, '14:00', '16:00');
  await ensureSlot(bikashProfile.id, dayAfter, '11:00', '13:00');
  await ensureSlot(gitaProfile.id, tomorrow, '11:00', '13:00');

  await ensureBooking({
    code: 'BK-A1B2C3D4',
    customer,
    provider: ram,
    providerProfile: ramProfile,
    service: serviceByCode['SRV-PLUMB-02'],
    date: fiveDaysAgo,
    time: '11:00',
    status: 'COMPLETED',
    city: 'Kathmandu',
    daysAgo: 5,
    review: { rating: 5, comment: 'Ram dai fixed the water pump quickly and explained how to maintain it. Very professional service.' }
  });
  await ensureBooking({
    code: 'BK-B2C3D4E5',
    customer,
    provider: sita,
    providerProfile: sitaProfile,
    service: serviceByCode['SRV-ELEC-01'],
    date: threeDaysAgo,
    time: '16:00',
    status: 'COMPLETED',
    isEmergency: true,
    city: 'Kathmandu',
    daysAgo: 3,
    review: { rating: 5, comment: 'Sita arrived within 40 minutes for a short circuit and fixed the wiring neatly. Highly recommended!' }
  });
  await ensureBooking({
    code: 'BK-C3D4E5F6',
    customer,
    provider: ram,
    providerProfile: ramProfile,
    service: serviceByCode['SRV-PLUMB-01'],
    date: tomorrow,
    time: '09:00',
    slotId: ramSlot1.id,
    status: 'CONFIRMED',
    city: 'Kathmandu',
    daysAgo: 0
  });

  const existingNotifications = await prisma.notification.count({ where: { userId: customer.id } });
  if (existingNotifications === 0) {
    await prisma.notification.createMany({
      data: [
        { userId: customer.id, title: 'Welcome to Saral Sewa', message: 'Browse verified technicians and book trusted home services in a few taps.', type: 'SYSTEM' },
        { userId: customer.id, title: 'Booking confirmed', message: 'Your booking BK-C3D4E5F6 for Tap & Pipe Leakage Repair is confirmed.', type: 'BOOKING' },
        { userId: ram.id, title: 'New job assigned', message: 'Tap & Pipe Leakage Repair in Kathmandu is scheduled for tomorrow at 09:00.', type: 'BOOKING' }
      ]
    });
  }

  console.log('Seed complete.');
  console.log('Demo accounts:');
  console.log('  Admin:    admin@saralsewa.np / Admin@12345');
  console.log('  Customer: aarav@example.com  / Customer@12345');
  console.log('  Provider: ram@example.com    / Provider@12345 (approved)');
  console.log('  Provider: nabin@example.com  / Provider@12345 (pending approval)');
  console.log('Sign-in requires an email OTP. In development the OTP is printed by the API console and can be read with: npm run otp:last');
}

seed()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
