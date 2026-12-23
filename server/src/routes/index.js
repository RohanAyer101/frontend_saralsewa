import { Router } from 'express';
import authRoutes from '../modules/auth/auth.routes.js';
import userRoutes from '../modules/users/users.routes.js';
import providerRoutes from '../modules/providers/provider.routes.js';
import slotRoutes from '../modules/slots/slots.routes.js';
import documentRoutes from '../modules/documents/documents.routes.js';
import bookingRoutes from '../modules/bookings/bookings.routes.js';
import notificationRoutes from '../modules/notifications/notifications.routes.js';
import reviewRoutes from '../modules/reviews/reviews.routes.js';
import adminRoutes from '../modules/admin/admin.routes.js';
import catalogRoutes from '../modules/catalog/catalog.routes.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/providers', providerRoutes);
router.use('/slots', slotRoutes);
router.use('/documents', documentRoutes);
router.use('/bookings', bookingRoutes);
router.use('/notifications', notificationRoutes);
router.use('/reviews', reviewRoutes);
router.use('/admin', adminRoutes);
router.use('/', catalogRoutes);

export default router;
