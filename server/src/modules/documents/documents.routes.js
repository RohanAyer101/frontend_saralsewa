import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { asyncHandler, ok, created } from '../../utils/http.js';
import { badRequest } from '../../utils/ApiError.js';
import { authenticate, authorize } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { PERMISSIONS } from '../../config/constants.js';
import { ALLOWED_DOCUMENT_MIME } from '../../infra/storage.js';
import * as documentService from './documents.service.js';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_DOCUMENT_MIME.includes(file.mimetype)) {
      return cb(badRequest('Only PDF, JPG, PNG or WEBP files are allowed'));
    }
    return cb(null, true);
  }
});

const uploadBodySchema = z.object({
  type: z.enum(['CITIZENSHIP', 'CTEVT_LICENSE', 'OTHER'])
});

router.get(
  '/me',
  authenticate,
  authorize(PERMISSIONS.PROVIDER_DOCUMENTS),
  asyncHandler(async (req, res) => {
    const documents = await documentService.listOwnDocuments(req.user.id);
    return ok(res, { documents });
  })
);

router.post(
  '/',
  authenticate,
  authorize(PERMISSIONS.PROVIDER_DOCUMENTS),
  upload.single('file'),
  validate(uploadBodySchema),
  asyncHandler(async (req, res) => {
    const document = await documentService.uploadDocument(req.user.id, { type: req.body.type, file: req.file });
    return created(res, { document }, 'Document uploaded and queued for verification');
  })
);

router.delete(
  '/:id',
  authenticate,
  authorize(PERMISSIONS.PROVIDER_DOCUMENTS),
  asyncHandler(async (req, res) => {
    await documentService.deleteOwnDocument(req.user.id, req.params.id);
    return ok(res, null, 'Document removed');
  })
);

router.get(
  '/:id/file',
  authenticate,
  asyncHandler(async (req, res) => {
    const { doc, filePath } = await documentService.getAuthorizedDocument(req.user, req.params.id);
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${doc.originalName.replace(/["\r\n]/g, '')}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.sendFile(filePath);
  })
);

export default router;
