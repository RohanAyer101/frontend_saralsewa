import { Router } from 'express';
import prisma from '../../config/prisma.js';
import { asyncHandler, ok } from '../../utils/http.js';
import { notFound } from '../../utils/ApiError.js';

const router = Router();

export const listCategories = asyncHandler(async (_req, res) => {
  const categories = await prisma.category.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: {
      services: {
        where: { isActive: true },
        orderBy: { basePrice: 'asc' }
      }
    }
  });
  return ok(res, { categories });
});

router.get('/categories', listCategories);

router.get(
  '/categories/:id/services',
  asyncHandler(async (req, res) => {
    const category = await prisma.category.findFirst({ where: { id: req.params.id, isActive: true } });
    if (!category) throw notFound('Category not found');
    const services = await prisma.service.findMany({
      where: { categoryId: category.id, isActive: true },
      orderBy: { basePrice: 'asc' }
    });
    return ok(res, { category, services });
  })
);

router.get(
  '/services',
  asyncHandler(async (req, res) => {
    const { categoryId, search } = req.query;
    const services = await prisma.service.findMany({
      where: {
        isActive: true,
        category: { isActive: true },
        ...(categoryId ? { categoryId: String(categoryId) } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: String(search) } },
                { description: { contains: String(search) } },
                { code: { contains: String(search) } }
              ]
            }
          : {})
      },
      include: { category: { select: { id: true, code: true, name: true, icon: true } } },
      orderBy: [{ categoryId: 'asc' }, { basePrice: 'asc' }]
    });
    return ok(res, { services });
  })
);

router.get(
  '/services/:id',
  asyncHandler(async (req, res) => {
    const service = await prisma.service.findFirst({
      where: { id: req.params.id, isActive: true },
      include: { category: { select: { id: true, code: true, name: true, icon: true } } }
    });
    if (!service) throw notFound('Service not found');
    return ok(res, { service });
  })
);

export default router;
