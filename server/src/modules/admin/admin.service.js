import prisma from '../../config/prisma.js';
import { badRequest, conflict, forbidden, notFound } from '../../utils/ApiError.js';
import { paged, parsePagination } from '../../utils/http.js';
import { publicUser, safeJson, toCsv } from '../../utils/serializers.js';
import { writeAudit } from '../audit/audit.service.js';
import { serializeBooking, bookingInclude } from '../bookings/bookings.service.js';
import { revokeAllUserSessions } from '../auth/token.service.js';

// ---------- Users ----------
export async function listUsers(query) {
  const { page, limit, skip, take } = parsePagination(query);
  const where = {
    ...(query.role ? { role: { code: query.role } } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.search
      ? {
          OR: [
            { fullName: { contains: String(query.search) } },
            { email: { contains: String(query.search) } },
            { phone: { contains: String(query.search) } }
          ]
        }
      : {})
  };
  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      include: {
        role: true,
        providerProfile: { include: { category: { select: { id: true, name: true, icon: true } } } }
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take
    }),
    prisma.user.count({ where })
  ]);
  return paged(
    users.map((u) => ({
      ...publicUser(u),
      providerProfile: u.providerProfile
        ? {
            id: u.providerProfile.id,
            approvalStatus: u.providerProfile.approvalStatus,
            isActive: u.providerProfile.isActive,
            category: u.providerProfile.category
          }
        : null
    })),
    total,
    page,
    limit
  );
}

export async function updateUserStatus(actorId, userId, status, ip) {
  const target = await prisma.user.findUnique({ where: { id: userId }, include: { role: true } });
  if (!target) throw notFound('User not found');
  if (target.id === actorId) throw badRequest('You cannot change the status of your own account');
  if (target.role.code === 'ADMIN') throw forbidden('Administrator accounts cannot be blocked or modified from this screen');

  const updated = await prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: userId },
      data: { status },
      include: { role: true, providerProfile: { include: { category: true } } }
    });
    if (status === 'BLOCKED') await revokeAllUserSessions(userId, tx);
    await tx.notification.create({
      data: {
        userId,
        title: status === 'BLOCKED' ? 'Account blocked' : 'Account reactivated',
        message:
          status === 'BLOCKED'
            ? 'Your Saral Sewa account has been blocked by support. Contact the helpline for help.'
            : 'Your Saral Sewa account is active again.',
        type: 'ACCOUNT'
      }
    });
    return user;
  });

  await writeAudit({ actorId, action: 'ADMIN_USER_STATUS_UPDATED', entityType: 'User', entityId: userId, metadata: { status }, ip });
  return { ...publicUser(updated), providerProfile: updated.providerProfile ? { id: updated.providerProfile.id, approvalStatus: updated.providerProfile.approvalStatus } : null };
}

// ---------- Providers ----------
export async function listAdminProviders(query) {
  const { page, limit, skip, take } = parsePagination(query, { defaultLimit: 50 });
  const where = {
    ...(query.approvalStatus ? { approvalStatus: query.approvalStatus } : {}),
    ...(query.search
      ? {
          OR: [
            { user: { fullName: { contains: String(query.search) } } },
            { user: { email: { contains: String(query.search) } } },
            { category: { name: { contains: String(query.search) } } }
          ]
        }
      : {})
  };
  const [profiles, total] = await Promise.all([
    prisma.providerProfile.findMany({
      where,
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true, city: true, status: true, createdAt: true } },
        category: true,
        documents: { orderBy: { createdAt: 'desc' } },
        reviews: { where: { isVisible: true }, select: { rating: true } }
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take
    }),
    prisma.providerProfile.count({ where })
  ]);

  const items = profiles.map((p) => {
    const ratings = p.reviews.map((r) => r.rating);
    return {
      id: p.id,
      userId: p.userId,
      fullName: p.user.fullName,
      email: p.user.email,
      phone: p.user.phone,
      city: p.user.city,
      userStatus: p.user.status,
      category: p.category,
      bio: p.bio,
      experienceYears: p.experienceYears,
      approvalStatus: p.approvalStatus,
      rejectionReason: p.rejectionReason,
      isActive: p.isActive,
      isVerified: p.documents.some((d) => d.type === 'CTEVT_LICENSE' && d.verificationStatus === 'VERIFIED'),
      averageRating: ratings.length ? Number((ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1)) : 0,
      reviewCount: ratings.length,
      documentsCount: p.documents.length,
      pendingDocumentsCount: p.documents.filter((d) => d.verificationStatus === 'PENDING').length,
      createdAt: p.createdAt
    };
  });
  return paged(items, total, page, limit);
}

export async function updateProviderApproval(actorId, profileId, { approvalStatus, reason }, ip) {
  const profile = await prisma.providerProfile.findUnique({
    where: { id: profileId },
    include: { user: true, category: true }
  });
  if (!profile) throw notFound('Provider not found');
  if (approvalStatus === 'REJECTED' && !reason?.trim()) {
    throw badRequest('A rejection reason is required', [{ field: 'reason', message: 'Explain why the provider was rejected' }]);
  }

  await prisma.$transaction([
    prisma.providerProfile.update({
      where: { id: profileId },
      data: {
        approvalStatus,
        rejectionReason: approvalStatus === 'REJECTED' ? reason.trim() : null,
        isActive: approvalStatus === 'APPROVED' ? true : profile.isActive
      }
    }),
    prisma.notification.create({
      data: {
        userId: profile.userId,
        title: approvalStatus === 'APPROVED' ? 'Provider application approved' : 'Provider application rejected',
        message:
          approvalStatus === 'APPROVED'
            ? `Your ${profile.category.name} provider profile is approved. You can now receive jobs.`
            : `Your provider application was rejected: ${reason.trim()}`,
        type: 'APPROVAL'
      }
    })
  ]);

  await writeAudit({ actorId, action: 'ADMIN_PROVIDER_APPROVAL', entityType: 'ProviderProfile', entityId: profileId, metadata: { approvalStatus, reason: reason || null }, ip });
  return { id: profileId, approvalStatus, rejectionReason: approvalStatus === 'REJECTED' ? reason.trim() : null };
}

// ---------- Bookings ----------
export async function listAdminBookings(query) {
  const { page, limit, skip, take } = parsePagination(query);
  const where = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.search
      ? {
          OR: [
            { bookingCode: { contains: String(query.search).toUpperCase() } },
            { customer: { fullName: { contains: String(query.search) } } },
            { customer: { email: { contains: String(query.search) } } },
            { provider: { fullName: { contains: String(query.search) } } },
            { service: { name: { contains: String(query.search) } } }
          ]
        }
      : {})
  };
  const [bookings, total] = await Promise.all([
    prisma.booking.findMany({ where, include: bookingInclude, orderBy: { createdAt: 'desc' }, skip, take }),
    prisma.booking.count({ where })
  ]);
  return paged(bookings.map(serializeBooking), total, page, limit);
}

// ---------- Reviews ----------
export async function listAdminReviews(query) {
  const { page, limit, skip, take } = parsePagination(query, { defaultLimit: 50 });
  const where = query.visibility === 'VISIBLE' ? { isVisible: true } : query.visibility === 'HIDDEN' ? { isVisible: false } : {};
  const [reviews, total] = await Promise.all([
    prisma.review.findMany({
      where,
      include: {
        customer: { select: { id: true, fullName: true, email: true } },
        providerProfile: { include: { user: { select: { id: true, fullName: true } }, category: { select: { name: true } } } },
        booking: { include: { service: { select: { name: true } } } }
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take
    }),
    prisma.review.count({ where })
  ]);
  const items = reviews.map((r) => ({
    id: r.id,
    rating: r.rating,
    comment: r.comment,
    isVisible: r.isVisible,
    createdAt: r.createdAt,
    customer: r.customer,
    provider: { id: r.providerProfile.user.id, profileId: r.providerProfile.id, fullName: r.providerProfile.user.fullName, categoryName: r.providerProfile.category.name },
    booking: { id: r.booking.id, bookingCode: r.booking.bookingCode, serviceName: r.booking.service.name }
  }));
  return paged(items, total, page, limit);
}

export async function setReviewVisibility(actorId, reviewId, isVisible, ip) {
  const review = await prisma.review.findUnique({ where: { id: reviewId } });
  if (!review) throw notFound('Review not found');
  const updated = await prisma.review.update({ where: { id: reviewId }, data: { isVisible } });
  await writeAudit({
    actorId,
    action: isVisible ? 'ADMIN_REVIEW_RESTORED' : 'ADMIN_REVIEW_HIDDEN',
    entityType: 'Review',
    entityId: reviewId,
    metadata: { bookingId: review.bookingId, isVisible },
    ip
  });
  return { id: updated.id, isVisible: updated.isVisible };
}

// ---------- Documents ----------
export async function listAdminDocuments(query) {
  const { page, limit, skip, take } = parsePagination(query, { defaultLimit: 50 });
  const where = {
    ...(query.status ? { verificationStatus: query.status } : {}),
    ...(query.type ? { type: query.type } : {}),
    ...(query.search
      ? {
          OR: [
            { originalName: { contains: String(query.search) } },
            { providerProfile: { user: { fullName: { contains: String(query.search) } } } },
            { providerProfile: { user: { email: { contains: String(query.search) } } } }
          ]
        }
      : {})
  };
  const [documents, total] = await Promise.all([
    prisma.document.findMany({
      where,
      include: {
        providerProfile: {
          include: {
            user: { select: { id: true, fullName: true, email: true, phone: true, city: true } },
            category: { select: { id: true, name: true, icon: true } }
          }
        }
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take
    }),
    prisma.document.count({ where })
  ]);
  const items = documents.map((d) => ({
    id: d.id,
    type: d.type,
    originalName: d.originalName,
    mimeType: d.mimeType,
    size: d.size,
    verificationStatus: d.verificationStatus,
    reviewNote: d.reviewNote,
    verifiedAt: d.verifiedAt,
    createdAt: d.createdAt,
    provider: {
      id: d.providerProfile.user.id,
      profileId: d.providerProfile.id,
      fullName: d.providerProfile.user.fullName,
      email: d.providerProfile.user.email,
      phone: d.providerProfile.user.phone,
      city: d.providerProfile.user.city,
      categoryName: d.providerProfile.category.name,
      approvalStatus: d.providerProfile.approvalStatus
    }
  }));
  return paged(items, total, page, limit);
}

export async function verifyDocument(actorId, documentId, { verificationStatus, note }, ip) {
  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    include: { providerProfile: { include: { user: true } } }
  });
  if (!doc) throw notFound('Document not found');
  if (verificationStatus === 'REJECTED' && !note?.trim()) {
    throw badRequest('A reason is required when rejecting a document', [{ field: 'note', message: 'Reason is required' }]);
  }
  await prisma.$transaction([
    prisma.document.update({
      where: { id: documentId },
      data: {
        verificationStatus,
        reviewNote: note?.trim() || null,
        verifiedById: actorId,
        verifiedAt: new Date()
      }
    }),
    prisma.notification.create({
      data: {
        userId: doc.providerProfile.userId,
        title: verificationStatus === 'VERIFIED' ? 'Document verified' : 'Document rejected',
        message:
          verificationStatus === 'VERIFIED'
            ? `Your ${doc.type.replace('_', ' ').toLowerCase()} document has been verified.`
            : `Your ${doc.type.replace('_', ' ').toLowerCase()} document was rejected: ${note.trim()}`,
        type: 'DOCUMENT'
      }
    })
  ]);
  await writeAudit({ actorId, action: 'ADMIN_DOCUMENT_VERIFICATION', entityType: 'Document', entityId: documentId, metadata: { verificationStatus, note: note || null }, ip });
  return { id: documentId, verificationStatus, reviewNote: note?.trim() || null };
}

// ---------- Catalog ----------
export async function listAdminCategories() {
  const categories = await prisma.category.findMany({
    include: {
      services: { orderBy: { basePrice: 'asc' } },
      _count: { select: { providers: true } }
    },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }]
  });
  return categories.map((c) => ({
    ...c,
    serviceCount: c.services.length,
    providerCount: c._count.providers,
    _count: undefined
  }));
}

export async function createCategory(actorId, input, ip) {
  const code = input.code.trim().toUpperCase();
  const existing = await prisma.category.findUnique({ where: { code } });
  if (existing) throw conflict('A category with this code already exists');
  const category = await prisma.category.create({
    data: {
      code,
      name: input.name.trim(),
      icon: input.icon?.trim() || '🛠️',
      description: input.description?.trim() || null,
      sortOrder: input.sortOrder ?? 0,
      isActive: true
    }
  });
  await writeAudit({ actorId, action: 'ADMIN_CATEGORY_CREATED', entityType: 'Category', entityId: category.id, metadata: { code }, ip });
  return category;
}

export async function updateCategory(actorId, categoryId, input, ip) {
  const existing = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!existing) throw notFound('Category not found');
  const data = {};
  if (input.name !== undefined) data.name = input.name.trim();
  if (input.icon !== undefined) data.icon = input.icon.trim() || '🛠️';
  if (input.description !== undefined) data.description = input.description?.trim() || null;
  if (input.sortOrder !== undefined) data.sortOrder = input.sortOrder;
  if (input.isActive !== undefined) data.isActive = input.isActive;
  const category = await prisma.category.update({ where: { id: categoryId }, data });
  await writeAudit({ actorId, action: 'ADMIN_CATEGORY_UPDATED', entityType: 'Category', entityId: categoryId, metadata: data, ip });
  return category;
}

export async function deleteCategory(actorId, categoryId, ip) {
  const existing = await prisma.category.findUnique({ where: { id: categoryId }, include: { _count: { select: { services: true, providers: true } } } });
  if (!existing) throw notFound('Category not found');
  if (existing._count.services === 0 && existing._count.providers === 0) {
    await prisma.category.delete({ where: { id: categoryId } });
  } else {
    // Keep historical references intact: deactivate category and its services instead.
    await prisma.$transaction([
      prisma.service.updateMany({ where: { categoryId }, data: { isActive: false } }),
      prisma.category.update({ where: { id: categoryId }, data: { isActive: false } })
    ]);
  }
  await writeAudit({ actorId, action: 'ADMIN_CATEGORY_DELETED', entityType: 'Category', entityId: categoryId, metadata: { code: existing.code }, ip });
  return null;
}

export async function listAdminServices() {
  return prisma.service.findMany({
    include: { category: { select: { id: true, name: true, code: true, icon: true } } },
    orderBy: [{ category: { sortOrder: 'asc' } }, { basePrice: 'asc' }]
  });
}

export async function createService(actorId, input, ip) {
  const category = await prisma.category.findUnique({ where: { id: input.categoryId } });
  if (!category) throw badRequest('Invalid category', [{ field: 'categoryId', message: 'Category not found' }]);
  const code = input.code.trim().toUpperCase();
  const existing = await prisma.service.findUnique({ where: { code } });
  if (existing) throw conflict('A service with this code already exists');
  const service = await prisma.service.create({
    data: {
      categoryId: input.categoryId,
      code,
      name: input.name.trim(),
      description: input.description?.trim() || null,
      basePrice: input.basePrice,
      estimatedMinutes: input.estimatedMinutes ?? 60,
      isActive: true
    },
    include: { category: { select: { id: true, name: true, code: true, icon: true } } }
  });
  await writeAudit({ actorId, action: 'ADMIN_SERVICE_CREATED', entityType: 'Service', entityId: service.id, metadata: { code, basePrice: service.basePrice }, ip });
  return service;
}

export async function updateService(actorId, serviceId, input, ip) {
  const existing = await prisma.service.findUnique({ where: { id: serviceId } });
  if (!existing) throw notFound('Service not found');
  if (input.categoryId) {
    const category = await prisma.category.findUnique({ where: { id: input.categoryId } });
    if (!category) throw badRequest('Invalid category');
  }
  const data = {};
  if (input.categoryId !== undefined) data.categoryId = input.categoryId;
  if (input.name !== undefined) data.name = input.name.trim();
  if (input.description !== undefined) data.description = input.description?.trim() || null;
  if (input.basePrice !== undefined) data.basePrice = input.basePrice;
  if (input.estimatedMinutes !== undefined) data.estimatedMinutes = input.estimatedMinutes;
  if (input.isActive !== undefined) data.isActive = input.isActive;
  const service = await prisma.service.update({
    where: { id: serviceId },
    data,
    include: { category: { select: { id: true, name: true, code: true, icon: true } } }
  });
  await writeAudit({ actorId, action: 'ADMIN_SERVICE_UPDATED', entityType: 'Service', entityId: serviceId, metadata: data, ip });
  return service;
}

export async function deleteService(actorId, serviceId, ip) {
  const existing = await prisma.service.findUnique({ where: { id: serviceId }, include: { _count: { select: { bookings: true } } } });
  if (!existing) throw notFound('Service not found');
  if (existing._count.bookings === 0) {
    await prisma.service.delete({ where: { id: serviceId } });
  } else {
    await prisma.service.update({ where: { id: serviceId }, data: { isActive: false } });
  }
  await writeAudit({ actorId, action: 'ADMIN_SERVICE_DELETED', entityType: 'Service', entityId: serviceId, metadata: { code: existing.code }, ip });
  return null;
}

// ---------- Stats ----------
export async function getStatsSummary() {
  const activeStatuses = ['CONFIRMED', 'ON_THE_WAY', 'IN_PROGRESS'];
  const [
    totalUsers,
    customers,
    providers,
    blockedUsers,
    pendingProviders,
    approvedProviders,
    totalBookings,
    activeBookings,
    completedBookings,
    cancelledBookings,
    revenueAgg,
    pendingDocuments,
    hiddenReviews,
    ratingAgg,
    recentBookings,
    statusGroups,
    serviceGroups,
    categories
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { role: { code: 'CUSTOMER' } } }),
    prisma.user.count({ where: { role: { code: 'PROVIDER' } } }),
    prisma.user.count({ where: { status: 'BLOCKED' } }),
    prisma.providerProfile.count({ where: { approvalStatus: 'PENDING' } }),
    prisma.providerProfile.count({ where: { approvalStatus: 'APPROVED', isActive: true } }),
    prisma.booking.count(),
    prisma.booking.count({ where: { status: { in: activeStatuses } } }),
    prisma.booking.count({ where: { status: 'COMPLETED' } }),
    prisma.booking.count({ where: { status: 'CANCELLED' } }),
    prisma.booking.aggregate({ where: { status: 'COMPLETED' }, _sum: { totalPrice: true } }),
    prisma.document.count({ where: { verificationStatus: 'PENDING' } }),
    prisma.review.count({ where: { isVisible: false } }),
    prisma.review.aggregate({ where: { isVisible: true }, _avg: { rating: true }, _count: { _all: true } }),
    prisma.booking.findMany({ include: bookingInclude, orderBy: { createdAt: 'desc' }, take: 6 }),
    prisma.booking.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.booking.groupBy({ by: ['serviceId'], _count: { _all: true }, _sum: { totalPrice: true } }),
    prisma.category.findMany({ include: { services: { select: { id: true } } } })
  ]);

  const serviceToCategory = new Map();
  for (const c of categories) for (const s of c.services) serviceToCategory.set(s.id, c.id);
  const categoryTotals = new Map(categories.map((c) => [c.id, { bookings: 0, revenue: 0 }]));
  for (const g of serviceGroups) {
    const cid = serviceToCategory.get(g.serviceId);
    if (!cid) continue;
    const entry = categoryTotals.get(cid);
    entry.bookings += g._count._all;
    entry.revenue += g._sum.totalPrice || 0;
  }

  return {
    stats: {
      totalUsers,
      customers,
      providers,
      blockedUsers,
      pendingProviders,
      approvedProviders,
      totalBookings,
      activeBookings,
      completedBookings,
      cancelledBookings,
      totalRevenue: revenueAgg._sum.totalPrice || 0,
      pendingDocuments,
      hiddenReviews,
      averageRating: ratingAgg._avg.rating ? Number(ratingAgg._avg.rating.toFixed(1)) : 0,
      reviewCount: ratingAgg._count._all
    },
    bookingsByStatus: Object.fromEntries(statusGroups.map((g) => [g.status, g._count._all])),
    categoryStats: categories.map((c) => ({
      id: c.id,
      name: c.name,
      icon: c.icon,
      ...categoryTotals.get(c.id)
    })),
    recentBookings: recentBookings.map(serializeBooking)
  };
}

// ---------- Exports ----------
export async function buildExport(resource, format) {
  const fmt = format === 'json' ? 'json' : 'csv';
  let rows;
  let columns;
  const filename = `${resource}-${new Date().toISOString().slice(0, 10)}`;

  if (resource === 'users') {
    const users = await prisma.user.findMany({ include: { role: true }, orderBy: { createdAt: 'desc' } });
    rows = users.map((u) => ({
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      phone: u.phone,
      city: u.city,
      role: u.role.code,
      status: u.status,
      emailVerified: Boolean(u.emailVerifiedAt),
      createdAt: u.createdAt
    }));
    columns = [
      { key: 'id', label: 'ID' },
      { key: 'fullName', label: 'Full Name' },
      { key: 'email', label: 'Email' },
      { key: 'phone', label: 'Phone' },
      { key: 'city', label: 'City' },
      { key: 'role', label: 'Role' },
      { key: 'status', label: 'Status' },
      { key: 'emailVerified', label: 'Email Verified' },
      { key: 'createdAt', label: 'Created At' }
    ];
  } else if (resource === 'providers') {
    const providers = await prisma.providerProfile.findMany({
      include: { user: true, category: true, reviews: { where: { isVisible: true }, select: { rating: true } } },
      orderBy: { createdAt: 'desc' }
    });
    rows = providers.map((p) => ({
      id: p.id,
      fullName: p.user.fullName,
      email: p.user.email,
      phone: p.user.phone,
      city: p.user.city,
      category: p.category.name,
      experienceYears: p.experienceYears,
      approvalStatus: p.approvalStatus,
      isActive: p.isActive,
      averageRating: p.reviews.length ? (p.reviews.reduce((a, b) => a + b.rating, 0) / p.reviews.length).toFixed(1) : '0.0',
      reviewCount: p.reviews.length,
      createdAt: p.createdAt
    }));
    columns = [
      { key: 'id', label: 'Provider Profile ID' },
      { key: 'fullName', label: 'Full Name' },
      { key: 'email', label: 'Email' },
      { key: 'phone', label: 'Phone' },
      { key: 'city', label: 'City' },
      { key: 'category', label: 'Category' },
      { key: 'experienceYears', label: 'Experience (Years)' },
      { key: 'approvalStatus', label: 'Approval Status' },
      { key: 'isActive', label: 'Active' },
      { key: 'averageRating', label: 'Average Rating' },
      { key: 'reviewCount', label: 'Reviews' },
      { key: 'createdAt', label: 'Created At' }
    ];
  } else if (resource === 'bookings') {
    const bookings = await prisma.booking.findMany({
      include: { customer: true, provider: true, service: true },
      orderBy: { createdAt: 'desc' }
    });
    rows = bookings.map((b) => ({
      bookingCode: b.bookingCode,
      status: b.status,
      customer: b.customer.fullName,
      customerEmail: b.customer.email,
      provider: b.provider.fullName,
      service: b.service.name,
      scheduledDate: b.scheduledDate,
      scheduledTime: b.scheduledTime,
      city: b.city,
      isEmergency: b.isEmergency,
      basePrice: b.basePrice,
      visitFee: b.visitFee,
      emergencyFee: b.emergencyFee,
      totalPrice: b.totalPrice,
      paymentMethod: b.paymentMethod,
      paymentStatus: b.paymentStatus,
      createdAt: b.createdAt
    }));
    columns = [
      { key: 'bookingCode', label: 'Booking Code' },
      { key: 'status', label: 'Status' },
      { key: 'customer', label: 'Customer' },
      { key: 'customerEmail', label: 'Customer Email' },
      { key: 'provider', label: 'Provider' },
      { key: 'service', label: 'Service' },
      { key: 'scheduledDate', label: 'Date' },
      { key: 'scheduledTime', label: 'Time' },
      { key: 'city', label: 'City' },
      { key: 'isEmergency', label: 'Emergency' },
      { key: 'basePrice', label: 'Base Price (NPR)' },
      { key: 'visitFee', label: 'Visit Fee (NPR)' },
      { key: 'emergencyFee', label: 'Emergency Fee (NPR)' },
      { key: 'totalPrice', label: 'Total (NPR)' },
      { key: 'paymentMethod', label: 'Payment Method' },
      { key: 'paymentStatus', label: 'Payment Status' },
      { key: 'createdAt', label: 'Created At' }
    ];
  } else if (resource === 'reviews') {
    const reviews = await prisma.review.findMany({
      include: { customer: true, providerProfile: { include: { user: true } }, booking: { include: { service: true } } },
      orderBy: { createdAt: 'desc' }
    });
    rows = reviews.map((r) => ({
      bookingCode: r.booking.bookingCode,
      rating: r.rating,
      comment: r.comment,
      customer: r.customer.fullName,
      provider: r.providerProfile.user.fullName,
      service: r.booking.service.name,
      isVisible: r.isVisible,
      createdAt: r.createdAt
    }));
    columns = [
      { key: 'bookingCode', label: 'Booking Code' },
      { key: 'rating', label: 'Rating' },
      { key: 'comment', label: 'Comment' },
      { key: 'customer', label: 'Customer' },
      { key: 'provider', label: 'Provider' },
      { key: 'service', label: 'Service' },
      { key: 'isVisible', label: 'Visible' },
      { key: 'createdAt', label: 'Created At' }
    ];
  } else if (resource === 'documents') {
    const docs = await prisma.document.findMany({
      include: { providerProfile: { include: { user: true, category: true } } },
      orderBy: { createdAt: 'desc' }
    });
    rows = docs.map((d) => ({
      id: d.id,
      provider: d.providerProfile.user.fullName,
      providerEmail: d.providerProfile.user.email,
      category: d.providerProfile.category.name,
      type: d.type,
      originalName: d.originalName,
      mimeType: d.mimeType,
      sizeBytes: d.size,
      verificationStatus: d.verificationStatus,
      reviewNote: d.reviewNote,
      createdAt: d.createdAt
    }));
    columns = [
      { key: 'id', label: 'Document ID' },
      { key: 'provider', label: 'Provider' },
      { key: 'providerEmail', label: 'Provider Email' },
      { key: 'category', label: 'Category' },
      { key: 'type', label: 'Type' },
      { key: 'originalName', label: 'File Name' },
      { key: 'mimeType', label: 'MIME Type' },
      { key: 'sizeBytes', label: 'Size (bytes)' },
      { key: 'verificationStatus', label: 'Verification Status' },
      { key: 'reviewNote', label: 'Review Note' },
      { key: 'createdAt', label: 'Uploaded At' }
    ];
  } else {
    throw badRequest('Unsupported export resource');
  }

  if (fmt === 'json') {
    return { filename: `${filename}.json`, contentType: 'application/json; charset=utf-8', body: JSON.stringify(rows, null, 2) };
  }
  return { filename: `${filename}.csv`, contentType: 'text/csv; charset=utf-8', body: `\uFEFF${toCsv(rows, columns)}` };
}

// ---------- Audit ----------
export async function listAuditLogs(query) {
  const { page, limit, skip, take } = parsePagination(query, { defaultLimit: 50 });
  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      include: { actor: { select: { fullName: true, email: true, role: { select: { code: true } } } } },
      orderBy: { createdAt: 'desc' },
      skip,
      take
    }),
    prisma.auditLog.count()
  ]);
  return paged(
    logs.map((l) => ({
      id: l.id,
      action: l.action,
      entityType: l.entityType,
      entityId: l.entityId,
      metadata: safeJson(l.metadata),
      ip: l.ip,
      createdAt: l.createdAt,
      actor: l.actor ? { fullName: l.actor.fullName, email: l.actor.email, role: l.actor.role.code } : null
    })),
    total,
    page,
    limit
  );
}
