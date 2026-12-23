import prisma from '../../config/prisma.js';
import { notFound } from '../../utils/ApiError.js';
import { kathmanduNow } from '../../utils/dates.js';

const publicProfileInclude = {
  user: { select: { id: true, fullName: true, city: true, phone: true, email: true, status: true } },
  category: { select: { id: true, code: true, name: true, icon: true } },
  documents: { select: { type: true, verificationStatus: true } },
  reviews: {
    where: { isVisible: true },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      rating: true,
      comment: true,
      createdAt: true,
      customer: { select: { fullName: true } }
    }
  }
};

function decorateProfile(profile, completedJobs = 0) {
  const ratings = profile.reviews?.map((r) => r.rating) ?? [];
  const reviewCount = ratings.length;
  const averageRating = reviewCount ? Number((ratings.reduce((a, b) => a + b, 0) / reviewCount).toFixed(1)) : 0;
  const isVerified = (profile.documents || []).some(
    (d) => d.type === 'CTEVT_LICENSE' && d.verificationStatus === 'VERIFIED'
  );

  return {
    id: profile.id,
    userId: profile.userId,
    fullName: profile.user.fullName,
    city: profile.user.city,
    phone: profile.user.phone,
    email: profile.user.email,
    bio: profile.bio,
    experienceYears: profile.experienceYears,
    approvalStatus: profile.approvalStatus,
    isActive: profile.isActive,
    category: profile.category,
    isVerified,
    averageRating,
    reviewCount,
    completedJobs,
    reviews: (profile.reviews || []).map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt,
      customerName: r.customer?.fullName?.split(' ')[0] || 'Customer'
    })),
    createdAt: profile.createdAt
  };
}

async function completedJobsByProvider(userIds) {
  if (userIds.length === 0) return new Map();
  const rows = await prisma.booking.groupBy({
    by: ['providerId'],
    where: { providerId: { in: userIds }, status: 'COMPLETED' },
    _count: { _all: true }
  });
  return new Map(rows.map((row) => [row.providerId, row._count._all]));
}

export async function listApprovedProviders({ categoryId, city, search } = {}) {
  const profiles = await prisma.providerProfile.findMany({
    where: {
      approvalStatus: 'APPROVED',
      isActive: true,
      user: { status: 'ACTIVE', ...(city && city !== 'ALL' ? { city } : {}) },
      ...(categoryId ? { categoryId: String(categoryId) } : {}),
      ...(search
        ? {
            OR: [
              { user: { fullName: { contains: String(search) } } },
              { bio: { contains: String(search) } },
              { category: { name: { contains: String(search) } } }
            ]
          }
        : {})
    },
    include: publicProfileInclude,
    orderBy: { createdAt: 'asc' }
  });

  const counts = await completedJobsByProvider(profiles.map((p) => p.userId));
  return profiles.map((p) => decorateProfile(p, counts.get(p.userId) || 0));
}

export async function getPublicProvider(id) {
  const profile = await prisma.providerProfile.findFirst({
    where: {
      OR: [{ id }, { userId: id }],
      approvalStatus: 'APPROVED',
      isActive: true,
      user: { status: 'ACTIVE' }
    },
    include: publicProfileInclude
  });
  if (!profile) throw notFound('Provider not found');
  const counts = await completedJobsByProvider([profile.userId]);
  return decorateProfile(profile, counts.get(profile.userId) || 0);
}

export async function listAvailableSlotsForProvider(providerId, date) {
  const profile = await prisma.providerProfile.findFirst({
    where: {
      OR: [{ id: providerId }, { userId: providerId }],
      approvalStatus: 'APPROVED',
      isActive: true,
      user: { status: 'ACTIVE' }
    },
    select: { id: true }
  });
  if (!profile) throw notFound('Provider not found');

  const today = kathmanduNow().date;
  return prisma.slot.findMany({
    where: {
      providerProfileId: profile.id,
      isBooked: false,
      date: date ? String(date) : { gte: today }
    },
    orderBy: [{ date: 'asc' }, { startTime: 'asc' }]
  });
}
