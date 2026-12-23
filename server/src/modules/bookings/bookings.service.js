import crypto from 'node:crypto';
import prisma from '../../config/prisma.js';
import { badRequest, conflict, forbidden, notFound } from '../../utils/ApiError.js';
import { isFutureSchedule } from '../../utils/dates.js';
import { calculatePricing } from './pricing.js';
import { canTransition } from './booking-state-machine.js';

const bookingInclude = {
  customer: { select: { id: true, fullName: true, email: true, phone: true, city: true } },
  provider: {
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      city: true,
      providerProfile: {
        select: {
          id: true,
          category: { select: { id: true, name: true, icon: true } },
          documents: { select: { type: true, verificationStatus: true } }
        }
      }
    }
  },
  service: { include: { category: { select: { id: true, name: true, code: true, icon: true } } } },
  slot: true,
  review: true,
  statusHistory: { orderBy: { createdAt: 'asc' } }
};

function serializeBooking(booking) {
  const profile = booking.provider?.providerProfile;
  const isVerified = Boolean(
    profile?.documents?.some((d) => d.type === 'CTEVT_LICENSE' && d.verificationStatus === 'VERIFIED')
  );

  return {
    id: booking.id,
    bookingCode: booking.bookingCode,
    status: booking.status,
    scheduledDate: booking.scheduledDate,
    scheduledTime: booking.scheduledTime,
    address: booking.address,
    city: booking.city,
    notes: booking.notes,
    isEmergency: booking.isEmergency,
    basePrice: booking.basePrice,
    visitFee: booking.visitFee,
    emergencyFee: booking.emergencyFee,
    totalPrice: booking.totalPrice,
    paymentMethod: booking.paymentMethod,
    paymentStatus: booking.paymentStatus,
    cancellationReason: booking.cancellationReason,
    cancelledBy: booking.cancelledBy,
    completedAt: booking.completedAt,
    cancelledAt: booking.cancelledAt,
    createdAt: booking.createdAt,
    updatedAt: booking.updatedAt,
    customer: booking.customer,
    provider: {
      id: booking.provider.id,
      providerProfileId: profile?.id ?? null,
      fullName: booking.provider.fullName,
      email: booking.provider.email,
      phone: booking.provider.phone,
      city: booking.provider.city,
      categoryName: profile?.category?.name ?? null,
      categoryIcon: profile?.category?.icon ?? null,
      isVerified
    },
    service: {
      id: booking.service.id,
      code: booking.service.code,
      name: booking.service.name,
      description: booking.service.description,
      basePrice: booking.service.basePrice,
      estimatedMinutes: booking.service.estimatedMinutes,
      categoryId: booking.service.categoryId,
      categoryName: booking.service.category?.name ?? null,
      categoryIcon: booking.service.category?.icon ?? null
    },
    slot: booking.slot
      ? { id: booking.slot.id, date: booking.slot.date, startTime: booking.slot.startTime, endTime: booking.slot.endTime }
      : null,
    review: booking.review
      ? {
          id: booking.review.id,
          rating: booking.review.rating,
          comment: booking.review.comment,
          createdAt: booking.review.createdAt,
          isVisible: booking.review.isVisible
        }
      : null,
    statusHistory: (booking.statusHistory || []).map((h) => ({
      id: h.id,
      fromStatus: h.fromStatus,
      toStatus: h.toStatus,
      note: h.note,
      createdAt: h.createdAt
    }))
  };
}

function publicTrackingProjection(booking) {
  return {
    bookingCode: booking.bookingCode,
    status: booking.status,
    service: {
      name: booking.service.name,
      categoryName: booking.service.category?.name ?? null,
      categoryIcon: booking.service.category?.icon ?? null
    },
    scheduledDate: booking.scheduledDate,
    scheduledTime: booking.scheduledTime,
    city: booking.city,
    isEmergency: booking.isEmergency,
    totalPrice: booking.totalPrice,
    paymentMethod: booking.paymentMethod,
    paymentStatus: booking.paymentStatus,
    provider: {
      fullName: booking.provider.fullName,
      categoryName: booking.provider.providerProfile?.category?.name ?? null,
      isVerified: Boolean(
        booking.provider.providerProfile?.documents?.some(
          (d) => d.type === 'CTEVT_LICENSE' && d.verificationStatus === 'VERIFIED'
        )
      )
    },
    statusHistory: (booking.statusHistory || []).map((h) => ({
      toStatus: h.toStatus,
      createdAt: h.createdAt
    })),
    createdAt: booking.createdAt,
    completedAt: booking.completedAt,
    cancelledAt: booking.cancelledAt
  };
}

function generateBookingCode() {
  return `BK-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

async function resolveApprovedProviderProfile({ providerId, categoryId, city }) {
  if (providerId) {
    const profile = await prisma.providerProfile.findFirst({
      where: {
        OR: [{ id: providerId }, { userId: providerId }],
        approvalStatus: 'APPROVED',
        isActive: true,
        user: { status: 'ACTIVE' }
      },
      include: { user: { select: { id: true, fullName: true, city: true } } }
    });
    if (!profile) throw badRequest('Selected provider is not available for booking');
    if (profile.categoryId !== categoryId) throw badRequest('Selected provider does not offer this service category');
    return profile;
  }

  const candidates = await prisma.providerProfile.findMany({
    where: {
      categoryId,
      approvalStatus: 'APPROVED',
      isActive: true,
      user: { status: 'ACTIVE' }
    },
    include: {
      user: { select: { id: true, fullName: true, city: true } },
      reviews: { where: { isVisible: true }, select: { rating: true } }
    }
  });
  if (candidates.length === 0) {
    throw conflict('No approved providers are currently available for this service. Please try again later.');
  }

  const workloads = await prisma.booking.groupBy({
    by: ['providerId'],
    where: {
      providerId: { in: candidates.map((c) => c.userId) },
      status: { in: ['CONFIRMED', 'ON_THE_WAY', 'IN_PROGRESS'] }
    },
    _count: { _all: true }
  });
  const workloadMap = new Map(workloads.map((w) => [w.providerId, w._count._all]));

  candidates.sort((a, b) => {
    const cityA = city && a.user.city === city ? 0 : 1;
    const cityB = city && b.user.city === city ? 0 : 1;
    if (cityA !== cityB) return cityA - cityB;

    const loadDiff = (workloadMap.get(a.userId) || 0) - (workloadMap.get(b.userId) || 0);
    if (loadDiff !== 0) return loadDiff;

    const rating = (p) => (p.reviews.length ? p.reviews.reduce((s, r) => s + r.rating, 0) / p.reviews.length : 0);
    const ratingDiff = rating(b) - rating(a);
    if (ratingDiff !== 0) return ratingDiff;

    return a.createdAt.getTime() - b.createdAt.getTime();
  });

  return candidates[0];
}

export async function createBooking(customerId, input) {
  const service = await prisma.service.findFirst({
    where: { id: input.serviceId, isActive: true, category: { isActive: true } }
  });
  if (!service) throw badRequest('Selected service is not available', [{ field: 'serviceId', message: 'Invalid service' }]);

  if (!isFutureSchedule(input.scheduledDate, input.scheduledTime)) {
    throw badRequest('Booking must be scheduled in the future', [{ field: 'scheduledTime', message: 'Choose a future date and time' }]);
  }

  const customer = await prisma.user.findUnique({ where: { id: customerId }, select: { id: true, city: true } });
  if (!customer) throw notFound('Customer not found');

  let slot = null;
  if (input.slotId) {
    if (!input.providerId) {
      throw badRequest('Select a provider before choosing a time slot', [{ field: 'providerId', message: 'Provider is required with a slot' }]);
    }
    slot = await prisma.slot.findUnique({ where: { id: input.slotId }, include: { providerProfile: true } });
    if (!slot) throw badRequest('Selected time slot no longer exists', [{ field: 'slotId', message: 'Slot not found' }]);
    if (slot.isBooked) throw conflict('Selected time slot is no longer available. Please choose another slot.');
    const matchesProvider = input.providerId === slot.providerProfile.id || input.providerId === slot.providerProfile.userId;
    if (!matchesProvider) throw badRequest('Selected slot does not belong to this provider');
    if (slot.date !== input.scheduledDate || slot.startTime !== input.scheduledTime) {
      throw badRequest('Booking time must match the selected slot');
    }
  }

  const profile = await resolveApprovedProviderProfile({
    providerId: input.providerId || slot?.providerProfile.userId,
    categoryId: service.categoryId,
    city: input.city || customer.city
  });

  const pricing = calculatePricing(service, { isEmergency: input.isEmergency });

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const bookingCode = generateBookingCode();
    try {
      const booking = await prisma.$transaction(async (tx) => {
        if (slot) {
          const reserved = await tx.slot.updateMany({
            where: { id: slot.id, isBooked: false, providerProfileId: profile.id },
            data: { isBooked: true }
          });
          if (reserved.count !== 1) throw conflict('Selected time slot is no longer available. Please choose another slot.');
        }

        const createdBooking = await tx.booking.create({
          data: {
            bookingCode,
            customerId,
            providerId: profile.userId,
            serviceId: service.id,
            slotId: slot?.id ?? null,
            scheduledDate: input.scheduledDate,
            scheduledTime: input.scheduledTime,
            address: input.address.trim(),
            city: input.city,
            notes: input.notes?.trim() || null,
            isEmergency: Boolean(input.isEmergency),
            ...pricing,
            paymentMethod: 'CASH',
            paymentStatus: 'PENDING',
            status: 'CONFIRMED'
          }
        });

        await tx.bookingStatusHistory.create({
          data: {
            bookingId: createdBooking.id,
            fromStatus: null,
            toStatus: 'CONFIRMED',
            changedById: customerId,
            note: 'Booking created'
          }
        });

        await tx.notification.createMany({
          data: [
            {
              userId: profile.userId,
              title: 'New job assigned',
              message: `${service.name} on ${input.scheduledDate} at ${input.scheduledTime} in ${input.city}.`,
              type: 'BOOKING'
            },
            {
              userId: customerId,
              title: 'Booking confirmed',
              message: `Your booking ${bookingCode} for ${service.name} is confirmed.`,
              type: 'BOOKING'
            }
          ]
        });

        return tx.booking.findUnique({ where: { id: createdBooking.id }, include: bookingInclude });
      });
      return serializeBooking(booking);
    } catch (error) {
      if (error?.code === 'P2002' && String(error.meta?.target || '').includes('bookingCode')) continue;
      throw error;
    }
  }
  throw conflict('Could not generate a unique booking code. Please retry.');
}

export async function listBookingsForUser(user) {
  const where =
    user.role === 'CUSTOMER' ? { customerId: user.id } : user.role === 'PROVIDER' ? { providerId: user.id } : {};
  const bookings = await prisma.booking.findMany({
    where,
    include: bookingInclude,
    orderBy: { createdAt: 'desc' }
  });
  return bookings.map(serializeBooking);
}

async function findBookingOrThrow(id) {
  const booking = await prisma.booking.findUnique({ where: { id }, include: bookingInclude });
  if (!booking) throw notFound('Booking not found');
  return booking;
}

export async function getBookingForUser(user, id) {
  const booking = await findBookingOrThrow(id);
  const allowed =
    user.role === 'ADMIN' ||
    (user.role === 'CUSTOMER' && booking.customerId === user.id) ||
    (user.role === 'PROVIDER' && booking.providerId === user.id);
  if (!allowed) throw forbidden('You are not allowed to view this booking');
  return serializeBooking(booking);
}

export async function trackBookingByCode(rawCode) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!/^BK-[A-F0-9]{8}$/.test(code)) throw notFound('Booking not found. Check the code and try again.');
  const booking = await prisma.booking.findUnique({ where: { bookingCode: code }, include: bookingInclude });
  if (!booking) throw notFound('Booking not found. Check the code and try again.');
  return publicTrackingProjection(booking);
}

export async function updateBookingStatusByProvider(userId, bookingId, nextStatus) {
  const booking = await findBookingOrThrow(bookingId);
  if (booking.providerId !== userId) throw forbidden('You can only update jobs assigned to you');
  if (!canTransition(booking.status, nextStatus, 'PROVIDER')) {
    throw badRequest(`Cannot change booking from ${booking.status} to ${nextStatus}`, [{ field: 'status', message: 'Invalid status transition' }]);
  }

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    const updated = await tx.booking.updateMany({
      where: { id: bookingId, status: booking.status },
      data: {
        status: nextStatus,
        ...(nextStatus === 'COMPLETED' ? { completedAt: now, paymentStatus: 'COLLECTED' } : {})
      }
    });
    if (updated.count !== 1) throw conflict('Booking status changed concurrently. Refresh and try again.');

    await tx.bookingStatusHistory.create({
      data: {
        bookingId,
        fromStatus: booking.status,
        toStatus: nextStatus,
        changedById: userId,
        note: `Provider marked job as ${nextStatus}`
      }
    });

    const labels = {
      ON_THE_WAY: 'Your technician is on the way.',
      IN_PROGRESS: 'Your technician has started the work.',
      COMPLETED: 'Your job is completed. Please leave a review.'
    };
    await tx.notification.create({
      data: {
        userId: booking.customerId,
        title: `Booking ${booking.bookingCode} updated`,
        message: labels[nextStatus] || `Status changed to ${nextStatus}.`,
        type: 'BOOKING'
      }
    });
  });

  return serializeBooking(await findBookingOrThrow(bookingId));
}

export async function cancelBookingAsCustomer(userId, bookingId, reason) {
  const booking = await findBookingOrThrow(bookingId);
  if (booking.customerId !== userId) throw forbidden('You can only cancel your own bookings');
  if (!canTransition(booking.status, 'CANCELLED', 'CUSTOMER')) {
    throw badRequest('Bookings can only be cancelled while they are confirmed and before the technician is on the way');
  }
  return cancelBookingInternal(booking, { actorId: userId, actorRole: 'CUSTOMER', reason });
}

export async function cancelBookingAsAdmin(actorId, bookingId, reason) {
  const booking = await findBookingOrThrow(bookingId);
  if (booking.status === 'COMPLETED' || booking.status === 'CANCELLED') {
    throw badRequest('Completed or already cancelled bookings cannot be cancelled');
  }
  return cancelBookingInternal(booking, { actorId, actorRole: 'ADMIN', reason });
}

async function cancelBookingInternal(booking, { actorId, actorRole, reason }) {
  const now = new Date();
  const slotId = booking.slotId;

  await prisma.$transaction(async (tx) => {
    const updated = await tx.booking.updateMany({
      where: { id: booking.id, status: booking.status },
      data: {
        status: 'CANCELLED',
        cancelledAt: now,
        cancelledBy: actorRole,
        cancellationReason: reason?.trim() || null,
        slotId: null
      }
    });
    if (updated.count !== 1) throw conflict('Booking status changed concurrently. Refresh and try again.');

    if (slotId) {
      await tx.slot.update({ where: { id: slotId }, data: { isBooked: false } });
    }

    await tx.bookingStatusHistory.create({
      data: {
        bookingId: booking.id,
        fromStatus: booking.status,
        toStatus: 'CANCELLED',
        changedById: actorId,
        note: reason?.trim() || (actorRole === 'ADMIN' ? 'Cancelled by administrator' : 'Cancelled by customer')
      }
    });

    await tx.notification.createMany({
      data: [
        {
          userId: booking.customerId,
          title: `Booking ${booking.bookingCode} cancelled`,
          message: actorRole === 'ADMIN' ? 'Your booking was cancelled by Saral Sewa support.' : 'Your booking has been cancelled.',
          type: 'BOOKING'
        },
        {
          userId: booking.providerId,
          title: `Job ${booking.bookingCode} cancelled`,
          message: `${booking.service.name} on ${booking.scheduledDate} was cancelled.`,
          type: 'BOOKING'
        }
      ]
    });
  });

  return serializeBooking(await findBookingOrThrow(booking.id));
}

export async function completeBookingAsAdmin(actorId, bookingId) {
  const booking = await findBookingOrThrow(bookingId);
  if (booking.status === 'COMPLETED') throw badRequest('Booking is already completed');
  if (booking.status === 'CANCELLED') throw badRequest('Cancelled bookings cannot be completed');

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    const updated = await tx.booking.updateMany({
      where: { id: booking.id, status: booking.status },
      data: { status: 'COMPLETED', completedAt: now, paymentStatus: 'COLLECTED' }
    });
    if (updated.count !== 1) throw conflict('Booking status changed concurrently. Refresh and try again.');

    await tx.bookingStatusHistory.create({
      data: {
        bookingId: booking.id,
        fromStatus: booking.status,
        toStatus: 'COMPLETED',
        changedById: actorId,
        note: 'Force-completed by administrator'
      }
    });
    await tx.notification.create({
      data: {
        userId: booking.customerId,
        title: `Booking ${booking.bookingCode} completed`,
        message: 'Your booking was marked completed by Saral Sewa support. You can now leave a review.',
        type: 'BOOKING'
      }
    });
  });

  return serializeBooking(await findBookingOrThrow(bookingId));
}

export async function reviewBooking(customerId, bookingId, { rating, comment }) {
  const booking = await findBookingOrThrow(bookingId);
  if (booking.customerId !== customerId) throw forbidden('You can only review your own bookings');
  if (booking.status !== 'COMPLETED') throw badRequest('Only completed bookings can be reviewed');
  if (booking.review) throw conflict('This booking has already been reviewed');

  const providerProfileId = booking.provider.providerProfile?.id;
  if (!providerProfileId) throw badRequest('Provider profile is unavailable for review');

  await prisma.$transaction([
    prisma.review.create({
      data: {
        bookingId: booking.id,
        customerId,
        providerProfileId,
        rating,
        comment: comment?.trim() || null
      }
    }),
    prisma.notification.create({
      data: {
        userId: booking.providerId,
        title: 'New customer review',
        message: `You received a ${rating}-star review for booking ${booking.bookingCode}.`,
        type: 'REVIEW'
      }
    })
  ]);

  return serializeBooking(await findBookingOrThrow(bookingId));
}

export { serializeBooking, bookingInclude };
