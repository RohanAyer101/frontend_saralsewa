import { Router } from 'express';
import prisma from '../../config/prisma.js';
import { asyncHandler, ok } from '../../utils/http.js';
import { notFound } from '../../utils/ApiError.js';

const router = Router();

router.get(
  '/provider/:providerId',
  asyncHandler(async (req, res) => {
    const profile = await prisma.providerProfile.findFirst({
      where: {
        OR: [{ id: req.params.providerId }, { userId: req.params.providerId }],
        approvalStatus: 'APPROVED',
        isActive: true
      },
      select: { id: true }
    });
    if (!profile) throw notFound('Provider not found');

    const reviews = await prisma.review.findMany({
      where: { providerProfileId: profile.id, isVisible: true },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        rating: true,
        comment: true,
        createdAt: true,
        customer: { select: { fullName: true } }
      }
    });
    return ok(res, {
      reviews: reviews.map((r) => ({
        id: r.id,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt,
        customerName: r.customer.fullName.split(' ')[0]
      }))
    });
  })
);

export default router;
