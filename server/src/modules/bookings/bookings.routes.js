import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ok, created } from '../../utils/http.js';
import { authenticate, authorize } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { trackingLimiter } from '../../middleware/rateLimit.js';
import { CITIES, PERMISSIONS } from '../../config/constants.js';
import * as bookingService from './bookings.service.js';

const router = Router();

const createBookingSchema = z.object({
  serviceId: z.string().uuid('Select a valid service'),
  providerId: z.string().uuid().optional().or(z.literal('')),
  slotId: z.string().uuid().optional().or(z.literal('')),
  scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  scheduledTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be HH:mm'),
  address: z.string().trim().min(10, 'Please enter a complete address').max(300),
  city: z.enum(CITIES),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
  isEmergency: z.boolean().optional().default(false),
  paymentMethod: z.enum(['CASH']).optional().default('CASH')
});

const updateStatusSchema = z.object({
  status: z.enum(['ON_THE_WAY', 'IN_PROGRESS', 'COMPLETED'])
});

const cancelSchema = z.object({
  reason: z.string().trim().max(500).optional().or(z.literal(''))
});

const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1, 'Rating is required').max(5),
  comment: z.string().trim().max(1000).optional().or(z.literal(''))
});

router.get(
  '/',
  authenticate,
  asyncHandler(async (req, res) => {
    const bookings = await bookingService.listBookingsForUser(req.user);
    return ok(res, { bookings });
  })
);

router.post(
  '/',
  authenticate,
  authorize(PERMISSIONS.BOOKING_CREATE),
  validate(createBookingSchema),
  asyncHandler(async (req, res) => {
    const booking = await bookingService.createBooking(req.user.id, req.body);
    return created(res, { booking }, 'Booking confirmed');
  })
);

// Public tracking route must stay above /:id
router.get(
  '/track/:code',
  trackingLimiter,
  asyncHandler(async (req, res) => {
    const booking = await bookingService.trackBookingByCode(req.params.code);
    return ok(res, { booking });
  })
);

router.get(
  '/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const booking = await bookingService.getBookingForUser(req.user, req.params.id);
    return ok(res, { booking });
  })
);

router.patch(
  '/:id/status',
  authenticate,
  authorize(PERMISSIONS.PROVIDER_JOBS),
  validate(updateStatusSchema),
  asyncHandler(async (req, res) => {
    const booking = await bookingService.updateBookingStatusByProvider(req.user.id, req.params.id, req.body.status);
    return ok(res, { booking }, 'Job status updated');
  })
);

router.post(
  '/:id/cancel',
  authenticate,
  authorize(PERMISSIONS.BOOKING_CANCEL_OWN),
  validate(cancelSchema),
  asyncHandler(async (req, res) => {
    const booking = await bookingService.cancelBookingAsCustomer(req.user.id, req.params.id, req.body.reason);
    return ok(res, { booking }, 'Booking cancelled');
  })
);

router.post(
  '/:id/review',
  authenticate,
  authorize(PERMISSIONS.BOOKING_REVIEW_OWN),
  validate(reviewSchema),
  asyncHandler(async (req, res) => {
    const booking = await bookingService.reviewBooking(req.user.id, req.params.id, req.body);
    return ok(res, { booking }, 'Thank you for your review');
  })
);

export default router;
