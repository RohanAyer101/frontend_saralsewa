import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ok } from '../../utils/http.js';
import { authenticate, authorize } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { PERMISSIONS } from '../../config/constants.js';
import { writeAudit } from '../audit/audit.service.js';
import * as adminService from './admin.service.js';
import {
  cancelBookingAsAdmin,
  completeBookingAsAdmin
} from '../bookings/bookings.service.js';

const router = Router();

router.use(authenticate);

// ---------- Stats ----------
router.get(
  '/stats/summary',
  authorize(PERMISSIONS.ADMIN_STATS_READ),
  asyncHandler(async (_req, res) => ok(res, await adminService.getStatsSummary()))
);
router.get(
  '/statistics/summary',
  authorize(PERMISSIONS.ADMIN_STATS_READ),
  asyncHandler(async (_req, res) => ok(res, await adminService.getStatsSummary()))
);

// ---------- Users ----------
router.get(
  '/users',
  authorize(PERMISSIONS.ADMIN_USERS_MANAGE),
  asyncHandler(async (req, res) => ok(res, await adminService.listUsers(req.query)))
);

router.patch(
  '/users/:id/status',
  authorize(PERMISSIONS.ADMIN_USERS_MANAGE),
  validate(z.object({ status: z.enum(['ACTIVE', 'BLOCKED']) })),
  asyncHandler(async (req, res) => {
    const user = await adminService.updateUserStatus(req.user.id, req.params.id, req.body.status, req.ip);
    return ok(res, { user }, req.body.status === 'BLOCKED' ? 'User blocked' : 'User activated');
  })
);

// ---------- Providers ----------
router.get(
  '/providers',
  authorize(PERMISSIONS.ADMIN_PROVIDERS_MANAGE),
  asyncHandler(async (req, res) => ok(res, await adminService.listAdminProviders(req.query)))
);

router.patch(
  '/providers/:id/approval',
  authorize(PERMISSIONS.ADMIN_PROVIDERS_MANAGE),
  validate(
    z.object({
      approvalStatus: z.enum(['APPROVED', 'REJECTED']),
      reason: z.string().trim().max(500).optional().or(z.literal(''))
    })
  ),
  asyncHandler(async (req, res) => {
    const provider = await adminService.updateProviderApproval(req.user.id, req.params.id, req.body, req.ip);
    return ok(res, { provider }, req.body.approvalStatus === 'APPROVED' ? 'Provider approved' : 'Provider rejected');
  })
);

// ---------- Bookings ----------
router.get(
  '/bookings',
  authorize(PERMISSIONS.ADMIN_BOOKINGS_MANAGE),
  asyncHandler(async (req, res) => ok(res, await adminService.listAdminBookings(req.query)))
);

router.post(
  '/bookings/:id/cancel',
  authorize(PERMISSIONS.ADMIN_BOOKINGS_MANAGE),
  validate(z.object({ reason: z.string().trim().max(500).optional().or(z.literal('')) })),
  asyncHandler(async (req, res) => {
    const booking = await cancelBookingAsAdmin(req.user.id, req.params.id, req.body.reason);
    await writeAudit({ actorId: req.user.id, action: 'ADMIN_BOOKING_CANCELLED', entityType: 'Booking', entityId: req.params.id, metadata: { reason: req.body.reason || null }, ip: req.ip });
    return ok(res, { booking }, 'Booking cancelled by admin');
  })
);

router.post(
  '/bookings/:id/complete',
  authorize(PERMISSIONS.ADMIN_BOOKINGS_MANAGE),
  asyncHandler(async (req, res) => {
    const booking = await completeBookingAsAdmin(req.user.id, req.params.id);
    await writeAudit({ actorId: req.user.id, action: 'ADMIN_BOOKING_COMPLETED', entityType: 'Booking', entityId: req.params.id, ip: req.ip });
    return ok(res, { booking }, 'Booking force-completed');
  })
);

// ---------- Reviews ----------
router.get(
  '/reviews',
  authorize(PERMISSIONS.ADMIN_REVIEWS_MANAGE),
  asyncHandler(async (req, res) => ok(res, await adminService.listAdminReviews(req.query)))
);

router.patch(
  '/reviews/:id/visibility',
  authorize(PERMISSIONS.ADMIN_REVIEWS_MANAGE),
  validate(z.object({ isVisible: z.boolean() })),
  asyncHandler(async (req, res) => {
    const review = await adminService.setReviewVisibility(req.user.id, req.params.id, req.body.isVisible, req.ip);
    return ok(res, { review }, req.body.isVisible ? 'Review restored' : 'Review hidden from public profile');
  })
);

router.delete(
  '/reviews/:id',
  authorize(PERMISSIONS.ADMIN_REVIEWS_MANAGE),
  asyncHandler(async (req, res) => {
    const review = await adminService.setReviewVisibility(req.user.id, req.params.id, false, req.ip);
    return ok(res, { review }, 'Review removed');
  })
);

// ---------- Documents ----------
router.get(
  '/documents',
  authorize(PERMISSIONS.ADMIN_DOCUMENTS_MANAGE),
  asyncHandler(async (req, res) => ok(res, await adminService.listAdminDocuments(req.query)))
);

router.patch(
  '/documents/:id/verification',
  authorize(PERMISSIONS.ADMIN_DOCUMENTS_MANAGE),
  validate(
    z.object({
      verificationStatus: z.enum(['VERIFIED', 'REJECTED']),
      note: z.string().trim().max(500).optional().or(z.literal(''))
    })
  ),
  asyncHandler(async (req, res) => {
    const document = await adminService.verifyDocument(req.user.id, req.params.id, req.body, req.ip);
    return ok(res, { document }, req.body.verificationStatus === 'VERIFIED' ? 'Document verified' : 'Document rejected');
  })
);

// ---------- Catalog ----------
const categoryCreateSchema = z.object({
  code: z.string().trim().regex(/^[A-Za-z0-9_-]{2,30}$/, 'Code must be 2-30 letters, numbers, _ or -'),
  name: z.string().trim().min(2).max(80),
  icon: z.string().trim().max(16).optional().or(z.literal('')),
  description: z.string().trim().max(500).optional().or(z.literal('')),
  sortOrder: z.coerce.number().int().min(0).max(999).optional()
});
const categoryUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  icon: z.string().trim().max(16).optional(),
  description: z.string().trim().max(500).optional().or(z.literal('')),
  sortOrder: z.coerce.number().int().min(0).max(999).optional(),
  isActive: z.boolean().optional()
});
const serviceCreateSchema = z.object({
  categoryId: z.string().uuid('Select a category'),
  code: z.string().trim().regex(/^[A-Za-z0-9_-]{2,40}$/, 'Code must be 2-40 letters, numbers, _ or -'),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(1000).optional().or(z.literal('')),
  basePrice: z.coerce.number().int().min(0).max(100000),
  estimatedMinutes: z.coerce.number().int().min(15).max(600).optional()
});
const serviceUpdateSchema = z.object({
  categoryId: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(1000).optional().or(z.literal('')),
  basePrice: z.coerce.number().int().min(0).max(100000).optional(),
  estimatedMinutes: z.coerce.number().int().min(15).max(600).optional(),
  isActive: z.boolean().optional()
});

router.get(
  '/categories',
  authorize(PERMISSIONS.ADMIN_CATALOG_MANAGE),
  asyncHandler(async (_req, res) => ok(res, { categories: await adminService.listAdminCategories() }))
);
router.post(
  '/categories',
  authorize(PERMISSIONS.ADMIN_CATALOG_MANAGE),
  validate(categoryCreateSchema),
  asyncHandler(async (req, res) => ok(res, { category: await adminService.createCategory(req.user.id, req.body, req.ip) }, 'Category created', 201))
);
router.patch(
  '/categories/:id',
  authorize(PERMISSIONS.ADMIN_CATALOG_MANAGE),
  validate(categoryUpdateSchema),
  asyncHandler(async (req, res) => ok(res, { category: await adminService.updateCategory(req.user.id, req.params.id, req.body, req.ip) }, 'Category updated'))
);
router.delete(
  '/categories/:id',
  authorize(PERMISSIONS.ADMIN_CATALOG_MANAGE),
  asyncHandler(async (req, res) => {
    await adminService.deleteCategory(req.user.id, req.params.id, req.ip);
    return ok(res, null, 'Category removed');
  })
);

router.get(
  '/services',
  authorize(PERMISSIONS.ADMIN_CATALOG_MANAGE),
  asyncHandler(async (_req, res) => ok(res, { services: await adminService.listAdminServices() }))
);
router.post(
  '/services',
  authorize(PERMISSIONS.ADMIN_CATALOG_MANAGE),
  validate(serviceCreateSchema),
  asyncHandler(async (req, res) => ok(res, { service: await adminService.createService(req.user.id, req.body, req.ip) }, 'Service created', 201))
);
router.patch(
  '/services/:id',
  authorize(PERMISSIONS.ADMIN_CATALOG_MANAGE),
  validate(serviceUpdateSchema),
  asyncHandler(async (req, res) => ok(res, { service: await adminService.updateService(req.user.id, req.params.id, req.body, req.ip) }, 'Service updated'))
);
router.delete(
  '/services/:id',
  authorize(PERMISSIONS.ADMIN_CATALOG_MANAGE),
  asyncHandler(async (req, res) => {
    await adminService.deleteService(req.user.id, req.params.id, req.ip);
    return ok(res, null, 'Service removed');
  })
);

// ---------- Exports ----------
router.get(
  '/exports/:resource',
  authorize(PERMISSIONS.ADMIN_EXPORTS_READ),
  asyncHandler(async (req, res) => {
    const file = await adminService.buildExport(req.params.resource, req.query.format);
    await writeAudit({ actorId: req.user.id, action: 'ADMIN_DATA_EXPORTED', entityType: 'Export', entityId: req.params.resource, metadata: { format: req.query.format === 'json' ? 'json' : 'csv' }, ip: req.ip });
    res.setHeader('Content-Type', file.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    return res.send(file.body);
  })
);

// ---------- Audit ----------
router.get(
  '/audit-logs',
  authorize(PERMISSIONS.ADMIN_AUDIT_READ),
  asyncHandler(async (req, res) => ok(res, await adminService.listAuditLogs(req.query)))
);

export default router;
