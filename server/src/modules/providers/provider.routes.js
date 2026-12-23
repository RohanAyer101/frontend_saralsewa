import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ok } from '../../utils/http.js';
import { authenticate, authorize } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { PERMISSIONS } from '../../config/constants.js';
import * as providerService from './provider.service.js';
import { listAvailableSlotsForProvider } from './provider.repository.js';

const router = Router();

const listQuerySchema = z.object({
  categoryId: z.string().optional(),
  city: z.string().optional(),
  search: z.string().trim().max(100).optional()
});

router.get(
  '/',
  validate(listQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const providers = await providerService.listApprovedProviders(req.query);
    return ok(res, { providers });
  })
);

// Provider self-service routes must be declared before /:id
router.get(
  '/me/dashboard',
  authenticate,
  authorize(PERMISSIONS.PROVIDER_DASHBOARD),
  asyncHandler(async (req, res) => {
    const data = await providerService.getProviderDashboard(req.user.id);
    return ok(res, data);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const provider = await providerService.getPublicProvider(req.params.id);
    return ok(res, { provider });
  })
);

router.get(
  '/:id/slots',
  asyncHandler(async (req, res) => {
    const slots = await listAvailableSlotsForProvider(req.params.id, req.query.date);
    return ok(res, { slots });
  })
);

export default router;
