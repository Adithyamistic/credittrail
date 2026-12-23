export class AppError extends Error {
  constructor(statusCode, message, code = 'APP_ERROR', details = undefined) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Error.captureStackTrace?.(this, AppError);
  }
}

export const badRequest = (message, details, code = 'BAD_REQUEST') =>
  new AppError(400, message, code, details);

export const unauthorized = (message = 'Authentication required.', code = 'UNAUTHORIZED') =>
  new AppError(401, message, code);

export const forbidden = (message = 'Access denied.', code = 'FORBIDDEN') =>
  new AppError(403, message, code);

export const notFound = (message = 'Resource not found.', code = 'NOT_FOUND') =>
  new AppError(404, message, code);

export const conflict = (message = 'Resource already exists.', code = 'CONFLICT') =>
  new AppError(409, message, code);
