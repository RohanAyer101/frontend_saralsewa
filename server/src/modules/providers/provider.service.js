import prisma from '../../config/prisma.js';
import { notFound, forbidden } from '../../utils/ApiError.js';
import { listApprovedProviders, getPublicProvider } from './provider.repository.js';

export async function getProviderDashboard(userId) {
  const profile = await prisma.providerProfile.findUnique({
    where: { userId },
    include: {
      category: true,
      documents: { orderBy: { createdAt: 'desc' } },
      user: { select: { id: true, fullName: true, email: true, phone: true, city: true, status: true } }
    }
  });
  if (!profile) throw notFound('Provider profile not found');

  const [ratingAgg, completedAgg, earningsAgg, activeJobs, totalJobs, reviews] = await Promise.all([
    prisma.review.aggregate({
      where: { providerProfileId: profile.id, isVisible: true },
      _avg: { rating: true },
      _count: { _all: true }
    }),
    prisma.booking.count({ where: { providerId: userId, status: 'COMPLETED' } }),
    prisma.booking.aggregate({
      where: { providerId: userId, status: 'COMPLETED' },
      _sum: { totalPrice: true }
    }),
    prisma.booking.count({
      where: { providerId: userId, status: { in: ['CONFIRMED', 'ON_THE_WAY', 'IN_PROGRESS'] } }
    }),
    prisma.booking.count({ where: { providerId: userId } }),
    prisma.review.findMany({
      where: { providerProfileId: profile.id, isVisible: true },
      orderBy: { createdAt: 'desc' },
      take: 5,
      include: { customer: { select: { fullName: true } } }
    })
  ]);

  const isVerified = profile.documents.some(
    (d) => d.type === 'CTEVT_LICENSE' && d.verificationStatus === 'VERIFIED'
  );

  return {
    profile: {
      id: profile.id,
      userId: profile.userId,
      fullName: profile.user.fullName,
      email: profile.user.email,
      phone: profile.user.phone,
      city: profile.user.city,
      bio: profile.bio,
      experienceYears: profile.experienceYears,
      approvalStatus: profile.approvalStatus,
      rejectionReason: profile.rejectionReason,
      isActive: profile.isActive,
      category: profile.category,
      isVerified
    },
    stats: {
      activeJobs,
      totalJobs,
      completedJobs: completedAgg,
      totalEarnings: earningsAgg._sum.totalPrice || 0,
      averageRating: ratingAgg._avg.rating ? Number(ratingAgg._avg.rating.toFixed(1)) : 0,
      reviewCount: ratingAgg._count._all
    },
    documents: profile.documents,
    recentReviews: reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt,
      customerName: r.customer.fullName.split(' ')[0]
    }))
  };
}

export async function requireApprovedProvider(userId) {
  const profile = await prisma.providerProfile.findUnique({ where: { userId } });
  if (!profile) throw forbidden('Provider profile not found');
  if (profile.approvalStatus !== 'APPROVED' || !profile.isActive) {
    throw forbidden('Your provider account is pending approval or inactive');
  }
  return profile;
}

export { listApprovedProviders, getPublicProvider };
