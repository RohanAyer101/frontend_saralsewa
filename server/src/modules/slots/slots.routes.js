import { Router } from 'express';
import { z } from 'zod';
import prisma from '../../config/prisma.js';
import { asyncHandler, ok, created } from '../../utils/http.js';
import { badRequest, forbidden, notFound } from '../../utils/ApiError.js';
import { authenticate, authorize } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { PERMISSIONS } from '../../config/constants.js';
import { kathmanduNow, addDaysToDateString, isFutureSchedule } from '../../utils/dates.js';

const router = Router();

const slotSchema = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
    startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Start time must be HH:mm'),
    endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'End time must be HH:mm')
  })
  .refine((s) => s.startTime < s.endTime, { message: 'End time must be after start time', path: ['endTime'] });

function minutes(time) {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

async function getOwnProfile(userId) {
  const profile = await prisma.providerProfile.findUnique({ where: { userId } });
  if (!profile) throw forbidden('Provider profile not found');
  if (profile.approvalStatus !== 'APPROVED' || !profile.isActive) {
    throw forbidden('Your provider account must be approved before managing slots');
  }
  return profile;
}

router.get(
  '/me',
  authenticate,
  authorize(PERMISSIONS.PROVIDER_SLOTS),
  asyncHandler(async (req, res) => {
    const profile = await getOwnProfile(req.user.id);
    const slots = await prisma.slot.findMany({
      where: { providerProfileId: profile.id },
      orderBy: [{ date: 'asc' }, { startTime: 'asc' }]
    });
    return ok(res, { slots });
  })
);

router.post(
  '/',
  authenticate,
  authorize(PERMISSIONS.PROVIDER_SLOTS),
  validate(slotSchema),
  asyncHandler(async (req, res) => {
    const profile = await getOwnProfile(req.user.id);
    const { date, startTime, endTime } = req.body;

    const now = kathmanduNow();
    if (!isFutureSchedule(date, startTime)) {
      throw badRequest('Slot must be scheduled in the future', [{ field: 'startTime', message: 'Slot time has already passed' }]);
    }
    const maxDate = addDaysToDateString(now.date, 90);
    if (date > maxDate) throw badRequest('Slots can be scheduled at most 90 days ahead', [{ field: 'date', message: 'Date is too far ahead' }]);

    const existing = await prisma.slot.findMany({ where: { providerProfileId: profile.id, date } });
    const start = minutes(startTime);
    const end = minutes(endTime);
    const overlap = existing.find((slot) => start < minutes(slot.endTime) && end > minutes(slot.startTime));
    if (overlap) throw badRequest('This slot overlaps with an existing slot', [{ field: 'startTime', message: 'Overlaps an existing slot' }]);

    const slot = await prisma.slot.create({
      data: { providerProfileId: profile.id, date, startTime, endTime }
    });
    return created(res, { slot }, 'Availability slot added');
  })
);

router.delete(
  '/:id',
  authenticate,
  authorize(PERMISSIONS.PROVIDER_SLOTS),
  asyncHandler(async (req, res) => {
    const profile = await getOwnProfile(req.user.id);
    const slot = await prisma.slot.findUnique({ where: { id: req.params.id } });
    if (!slot) throw notFound('Slot not found');
    if (slot.providerProfileId !== profile.id) throw forbidden('You can only delete your own slots');
    if (slot.isBooked) throw badRequest('Booked slots cannot be deleted');
    await prisma.slot.delete({ where: { id: slot.id } });
    return ok(res, null, 'Slot removed');
  })
);

export default router;
