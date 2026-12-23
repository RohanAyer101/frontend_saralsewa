import { Router } from 'express';
import { z } from 'zod';
import prisma from '../../config/prisma.js';
import { CITIES } from '../../config/constants.js';
import { asyncHandler, ok } from '../../utils/http.js';
import { notFound } from '../../utils/ApiError.js';
import { authenticate, authorize } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { PERMISSIONS } from '../../config/constants.js';
import { getSessionUser } from './user.serializer.js';

const updateMeSchema = z
  .object({
    fullName: z.string().trim().min(2).max(80).optional(),
    phone: z
      .string()
      .trim()
      .regex(/^(\+?977[-\s]?)?9\d{9}$/, 'Enter a valid Nepali mobile number')
      .optional()
      .or(z.literal('')),
    city: z.enum(CITIES).optional().or(z.literal(''))
  })
  .refine((data) => Object.keys(data).length > 0, { message: 'At least one field is required' });

const router = Router();

router.get(
  '/me',
  authenticate,
  authorize(PERMISSIONS.PROFILE_MANAGE),
  asyncHandler(async (req, res) => {
    const user = await getSessionUser(req.user.id);
    if (!user) throw notFound('Account not found');
    return ok(res, { user });
  })
);

router.patch(
  '/me',
  authenticate,
  authorize(PERMISSIONS.PROFILE_MANAGE),
  validate(updateMeSchema),
  asyncHandler(async (req, res) => {
    const { fullName, phone, city } = req.body;
    await prisma.user.update({
      where: { id: req.user.id },
      data: {
        ...(fullName !== undefined ? { fullName } : {}),
        ...(phone !== undefined ? { phone: phone || null } : {}),
        ...(city !== undefined ? { city: city || null } : {})
      }
    });
    const user = await getSessionUser(req.user.id);
    return ok(res, { user }, 'Profile updated');
  })
);

export default router;
