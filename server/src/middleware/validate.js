import { badRequest } from '../utils/errors.js';

function formatIssues(error) {
  const issues = error?.issues || error?.errors || [];
  return issues.map((issue) => ({
    field: Array.isArray(issue.path) ? issue.path.join('.') : '',
    message: issue.message,
  }));
}

export function validateBody(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return next(badRequest('Please check the submitted fields.', formatIssues(result.error), 'VALIDATION_ERROR'));
    }
    req.validatedBody = result.data;
    return next();
  };
}

export function validateQuery(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      return next(badRequest('Invalid query parameters.', formatIssues(result.error), 'VALIDATION_ERROR'));
    }
    req.validatedQuery = result.data;
    return next();
  };
}

export function parseIdParam(raw, label = 'id') {
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) {
    throw badRequest(`Invalid ${label} parameter.`, undefined, 'INVALID_ID');
  }
  return num;
}
