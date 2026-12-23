export class ApiError extends Error {
  constructor(statusCode, message, details = undefined, code = undefined) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.code = code;
    this.isOperational = true;
  }
}

export const badRequest = (message = 'Invalid request', details) => new ApiError(400, message, details, 'BAD_REQUEST');
export const unauthorized = (message = 'Authentication required') => new ApiError(401, message, undefined, 'UNAUTHORIZED');
export const forbidden = (message = 'You do not have permission to perform this action') =>
  new ApiError(403, message, undefined, 'FORBIDDEN');
export const notFound = (message = 'Resource not found') => new ApiError(404, message, undefined, 'NOT_FOUND');
export const conflict = (message = 'Resource conflict', details) => new ApiError(409, message, details, 'CONFLICT');
export const tooMany = (message = 'Too many requests') => new ApiError(429, message, undefined, 'RATE_LIMITED');
