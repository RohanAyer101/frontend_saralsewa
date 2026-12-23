import { Prisma } from '@prisma/client';
import multer from 'multer';
import { ZodError } from 'zod';
import { ApiError } from '../utils/ApiError.js';
import { isProduction } from '../config/env.js';

export function notFound(req, _res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`, undefined, 'NOT_FOUND'));
}

export function errorHandler(err, req, res, _next) {
  let status = 500;
  let message = 'Internal server error';
  let details;
  let code = 'INTERNAL_ERROR';

  if (err instanceof ApiError) {
    status = err.statusCode;
    message = err.message;
    details = err.details;
    code = err.code || code;
  } else if (err instanceof ZodError) {
    status = 400;
    message = 'Validation failed';
    details = err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    code = 'BAD_REQUEST';
  } else if (err instanceof multer.MulterError) {
    status = 400;
    message = err.code === 'LIMIT_FILE_SIZE' ? 'File is too large' : `Upload error: ${err.message}`;
    code = 'UPLOAD_ERROR';
  } else if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      status = 409;
      message = 'A record with this value already exists';
      code = 'CONFLICT';
    } else if (err.code === 'P2025') {
      status = 404;
      message = 'Resource not found';
      code = 'NOT_FOUND';
    }
  } else if (err?.type === 'entity.parse.failed') {
    status = 400;
    message = 'Malformed JSON body';
    code = 'BAD_REQUEST';
  }

  if (status >= 500) {
    console.error(`[error] ${req.id || ''} ${req.method} ${req.originalUrl}`, err);
  }

  res.status(status).json({
    success: false,
    message,
    ...(details ? { details } : {}),
    code,
    ...(!isProduction && status >= 500 ? { debug: err.message } : {})
  });
}
