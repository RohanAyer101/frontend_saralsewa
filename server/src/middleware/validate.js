import { badRequest } from '../utils/ApiError.js';

export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        message: issue.message
      }));
      return next(badRequest('Validation failed', details));
    }
    req[source] = result.data;
    return next();
  };
}

export function validateFile(fieldName, { required = true } = {}) {
  return (req, _res, next) => {
    if (required && !req.file) return next(badRequest('A document file is required', [{ field: fieldName, message: 'File is required' }]));
    return next();
  };
}
