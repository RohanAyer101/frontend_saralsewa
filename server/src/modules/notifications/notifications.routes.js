import { Router } from 'express';
import prisma from '../../config/prisma.js';
import { asyncHandler, ok } from '../../utils/http.js';
import { forbidden, notFound } from '../../utils/ApiError.js';
import { authenticate, authorize } from '../../middleware/authenticate.js';
import { PERMISSIONS } from '../../config/constants.js';

const router = Router();

router.get(
  '/',
  authenticate,
  authorize(PERMISSIONS.NOTIFICATION_OWN),
  asyncHandler(async (req, res) => {
    const notifications = await prisma.notification.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      take: 100
    });
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    return ok(res, { notifications, unreadCount });
  })
);

router.patch(
  '/:id/read',
  authenticate,
  authorize(PERMISSIONS.NOTIFICATION_OWN),
  asyncHandler(async (req, res) => {
    const notification = await prisma.notification.findUnique({ where: { id: req.params.id } });
    if (!notification) throw notFound('Notification not found');
    if (notification.userId !== req.user.id) throw forbidden('You can only update your own notifications');
    const updated = await prisma.notification.update({ where: { id: notification.id }, data: { isRead: true } });
    return ok(res, { notification: updated });
  })
);

router.post(
  '/read-all',
  authenticate,
  authorize(PERMISSIONS.NOTIFICATION_OWN),
  asyncHandler(async (req, res) => {
    await prisma.notification.updateMany({ where: { userId: req.user.id, isRead: false }, data: { isRead: true } });
    return ok(res, null, 'All notifications marked as read');
  })
);

export default router;
